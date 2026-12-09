import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';
import { seedIfEmpty } from './seed/seed.js';

const app = createApp();
app.listen(config.port, process.env.HOST || '127.0.0.1', (err) => {
  if (err) {
    const hint = err.code === 'EADDRINUSE' ? ' Another copy of the API is probably running - stop it, or set API_PORT.' : '';
    console.error(`[api] Cannot listen on port ${config.port}: ${err.message}.${hint}`);
    process.exit(1);
  }
  console.log(`[api] Price Watch API on http://localhost:${config.port}`);
});

async function connect() {
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 4000 });
    console.log(`[db] Connected to ${config.mongoUri.replace(/\/\/[^@]*@/, '//***@')}`);
    await seedIfEmpty();
  } catch (err) {
    console.error(`[db] Cannot reach MongoDB (${err.message}). Is it running? Try: npm run db:up - retrying in 5 s.`);
    setTimeout(connect, 5000);
  }
}
connect();
