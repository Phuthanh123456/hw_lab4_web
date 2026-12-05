import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { Appeal } from './models/Appeal.js';
import { Dossier } from './models/Dossier.js';

const currentDirectory = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(currentDirectory, '../../.env') });

const { MONGODB_URI } = process.env;
if (!MONGODB_URI) {
  console.error('Startup error: MONGODB_URI is required. Copy .env.example to .env and configure the database URI.');
  process.exit(1);
}

const port = Number(process.env.PORT) || 3001;

try {
  await mongoose.connect(MONGODB_URI);
  await Promise.all([Dossier.init(), Appeal.init()]);
  const app = createApp();
  app.listen(port, '127.0.0.1', () => {
    console.log(`HW2 API listening on http://127.0.0.1:${port}`);
  });
} catch {
  console.error('Startup error: could not connect to the configured MongoDB database. Check that MongoDB is available and MONGODB_URI is correct.');
  process.exit(1);
}
