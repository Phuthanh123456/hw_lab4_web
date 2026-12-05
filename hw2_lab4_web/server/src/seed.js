import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Dossier } from './models/Dossier.js';

const currentDirectory = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(currentDirectory, '../../.env') });

const { MONGODB_URI } = process.env;
if (!MONGODB_URI) {
  console.error('Seed error: MONGODB_URI is required. Copy .env.example to .env and configure the database URI.');
  process.exit(1);
}

const demoDossiers = [
  {
    playerID: 'himass',
    displayName: 'Himass',
    demo: true,
    case: { sanctionSeverity: 4, evidenceStrength: 2, precedentAlignment: 2, status: 'demo' },
  },
  {
    playerID: 'tanvuu',
    displayName: 'TanVuu',
    demo: true,
    case: { sanctionSeverity: 2, evidenceStrength: 5, precedentAlignment: 5, status: 'demo' },
  },
];

try {
  await mongoose.connect(MONGODB_URI);
  await Dossier.init();
  const results = await Promise.all(demoDossiers.map((dossier) => Dossier.updateOne(
    { playerID: dossier.playerID },
    { $setOnInsert: dossier },
    { upsert: true, runValidators: true },
  )));
  const inserted = results.filter((result) => result.upsertedCount > 0).length;
  console.log(`Seed complete: ${inserted} dossier(s) inserted; existing records preserved.`);
} catch {
  console.error('Seed failed: could not connect to MongoDB or seed the demo dossiers. Check MongoDB availability and MONGODB_URI.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
