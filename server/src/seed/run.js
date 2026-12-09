import mongoose from 'mongoose';
import { config } from '../config.js';
import { seedDatabase } from './seed.js';

await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
try { await seedDatabase(); } finally { await mongoose.disconnect(); }
