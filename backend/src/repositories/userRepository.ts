import Database from 'better-sqlite3';

export type UserRole = 'user' | 'admin';

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

/** Stores and retrieves user records using parameterized SQLite queries. */
export class UserRepository {
  constructor(private readonly db: Database.Database) {}

  /** Looks up a user by case-insensitive email. */
  findByEmail(email: string): UserRecord | undefined {
    const row = this.db.prepare(
      `SELECT id, name, email, password_hash, role, created_at
       FROM users WHERE email = ?`,
    ).get(email) as UserRow | undefined;
    return row ? this.toRecord(row) : undefined;
  }

  /** Persists a user and returns the inserted record. */
  createUser(user: NewUser): UserRecord {
    const result = this.db.prepare(
      `INSERT INTO users (name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(user.name, user.email, user.passwordHash, user.role, user.createdAt);

    return {
      id: Number(result.lastInsertRowid),
      ...user,
    };
  }

  private toRecord(row: UserRow): UserRecord {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      role: row.role,
      createdAt: row.created_at,
    };
  }
}
