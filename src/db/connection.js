
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DATABASE_PATH = fileURLToPath(
  new URL('../../data/ticketing.sqlite', import.meta.url)
);

const SCHEMA_PATH = fileURLToPath(
  new URL('./schema.sql', import.meta.url)
);

function migrateUsersTable(database) {
  const columns = database
    .prepare('PRAGMA table_info(users)')
    .all();

  const existingColumns = new Set(
    columns.map((column) => column.name)
  );

  if (!existingColumns.has('email')) {
    database.exec('ALTER TABLE users ADD COLUMN email TEXT');
  }

  if (!existingColumns.has('password_hash')) {
    database.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
  }

  if (!existingColumns.has('role')) {
    database.exec(`
      ALTER TABLE users
      ADD COLUMN role TEXT NOT NULL DEFAULT 'attendee'
      CHECK (role IN ('attendee', 'organizer', 'staff'))
    `);
  }

  database.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email
    ON users(email)
    WHERE email IS NOT NULL
  `);
}

export function openDatabase(filename = DEFAULT_DATABASE_PATH) {
  mkdirSync(dirname(filename), { recursive: true });

  const database = new DatabaseSync(filename);

  database.exec('PRAGMA foreign_keys = ON');

  const schema = readFileSync(SCHEMA_PATH, 'utf8');
  database.exec(schema);

  migrateUsersTable(database);

  return database;
}
