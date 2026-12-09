const env = process.env;

export const config = {
  env: env.NODE_ENV || 'development',
  port: Number(env.API_PORT || env.PORT) || 4000,
  mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/naval_price_watch',
  jwtSecret: env.JWT_SECRET || '',
  showOtp: (env.DEMO_SHOW_OTP ?? 'true') !== 'false',
  sessionHours: 12,
  publicUrl: (env.PUBLIC_URL || '').replace(/\/+$/, ''),
  trustProxy: env.TRUST_PROXY ? (/^\d+$/.test(env.TRUST_PROXY) ? Number(env.TRUST_PROXY) : env.TRUST_PROXY) : 'loopback',
};
config.isProd = config.env === 'production';

if (!config.jwtSecret) {
  if (config.isProd) throw new Error('JWT_SECRET must be set when NODE_ENV=production.');
  config.jwtSecret = 'dev-only-insecure-secret-change-me';
  console.warn('[config] JWT_SECRET is not set - using an insecure development secret.');
}
