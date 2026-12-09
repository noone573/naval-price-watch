import express from 'express';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { config } from './config.js';
import { loadUser, HttpError } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';
import catalogRoutes from './routes/catalog.js';
import submissionRoutes from './routes/submissions.js';
import reportRoutes from './routes/reports.js';
import systemRoutes from './routes/system.js';
import vendorRoutes from './routes/vendor.js';

const ADMIN_PAGES = ['dashboard', 'price-input', 'price-validation', 'products', 'markets', 'vendors', 'users', 'reports', 'notifications', 'logs', 'settings', 'help'];
const VENDOR_PAGES = ['dashboard', 'price-input', 'profile', 'help'];
const SPA_PATHS = new Set(['/', '/auth', '/admin', '/vendor', ...ADMIN_PAGES.map((p) => `/admin/${p}`), ...VENDOR_PAGES.map((p) => `/vendor/${p}`)]);
const PUBLIC_PATHS = ['/'];

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  const origin = (req) => config.publicUrl || `${req.protocol}://${req.get('host')}`;

  if (config.isProd && config.publicUrl.startsWith('https://')) {
    app.use((req, res, next) => (req.secure || req.path === '/api/health' ? next() : res.redirect(308, config.publicUrl + req.originalUrl)));
  }

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        connectSrc: ["'self'"],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        frameAncestors: ["'none'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        upgradeInsecureRequests: config.isProd ? [] : null,
      },
    },
    frameguard: { action: 'deny' },
  }));
  app.use((_req, res, next) => { res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()'); next(); });
  app.use(compression());

  app.use('/api', rateLimit({ windowMs: 5 * 60000, limit: 600, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many requests. Wait a moment and try again.' } }));
  app.use('/api/system/restore', express.json({ limit: '25mb' }));
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  app.use('/api', (req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !req.is('application/json')) return next(new HttpError(415, 'Requests must be JSON.'));
    next();
  });
  app.get('/api/health', (_req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));
  app.use('/api', (req, _res, next) => (mongoose.connection.readyState === 1 ? next() : next(new HttpError(503, 'Service unavailable. Please try again later.'))));
  app.use('/api', loadUser);
  app.use('/api/auth', authRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', catalogRoutes);
  app.use('/api', submissionRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/system', systemRoutes);
  app.use('/api/vendor', vendorRoutes);
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'API route not found.')));

  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /vendor\nDisallow: /api/\n\nSitemap: ${origin(req)}/sitemap.xml\n`);
  });
  app.get('/sitemap.xml', (req, res) => {
    const day = new Date().toISOString().slice(0, 10);
    const urls = PUBLIC_PATHS.map((p) => `  <url><loc>${origin(req)}${p}</loc><lastmod>${day}</lastmod><changefreq>weekly</changefreq></url>`).join('\n');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  });

  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (fs.existsSync(dist)) {
    const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
    app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y' }));
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get(/^(?!\/api\/).*/, (req, res) => {
      const p = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
      if (!SPA_PATHS.has(p)) res.status(404);
      if (!PUBLIC_PATHS.includes(p)) res.set('X-Robots-Tag', 'noindex');
      res.type('html').set('Cache-Control', 'no-cache').send(html.replaceAll('__ORIGIN__', origin(req)));
    });
  }

  app.use((err, _req, res, _next) => {
    const status = err.status || (err.name === 'ValidationError' ? 400 : err.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500 && !(err instanceof HttpError)) console.error(config.isProd ? `[api] ${err.name}: ${err.message}` : err);
    res.status(status).json({ error: status >= 500 && !(err instanceof HttpError) ? 'Something went wrong on the server.' : status === 413 ? 'The request is too large.' : err.message, ...(err.extra || {}) });
  });
  return app;
}
