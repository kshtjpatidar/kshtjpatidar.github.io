import 'dotenv/config';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import type { EnvironmentConfig } from '../config/env.js';
import { connectDatabase } from '../db/connection.js';
import { loadConfig } from '../config/env.js';
import { migrate } from '../db/migrate.js';
import { UserRepository } from '../repositories/userRepository.js';
import { AuthService } from '../services/authService.js';

/** Creates the configured admin account unless that email already exists. */
export async function seedAdmin(
  db: Database.Database,
  config: EnvironmentConfig,
  hash: (password: string) => Promise<string>,
): Promise<void> {
  const users = new UserRepository(db);
  const email = config.adminEmail.trim().toLowerCase();
  if (users.findByEmail(email)) {
    return;
  }

  const passwordHash = await hash(config.adminPassword);
  users.createUser({
    name: 'Administrator',
    email,
    passwordHash,
    role: 'admin',
    createdAt: new Date().toISOString(),
  });
}

async function runSeedAdmin(): Promise<void> {
  const config = loadConfig();
  const db = connectDatabase(config.databasePath);
  try {
    migrate(db);
    await seedAdmin(db, config, (password) => AuthService.hashPassword(password, config.bcryptCost));
  } finally {
    db.close();
  }
}

const invokedScript = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href === import.meta.url
  : false;

if (invokedScript) {
  await runSeedAdmin();
}
