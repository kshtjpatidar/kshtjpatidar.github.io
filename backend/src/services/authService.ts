import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../domain/appError.js';
import { ERROR_CODES } from '../domain/errorCodes.js';
import type { LoginInput, RegisterInput } from '../domain/authSchemas.js';
import type { EnvironmentConfig } from '../config/env.js';
import { UserRepository, type UserRecord, type UserRole } from '../repositories/userRepository.js';
import type { Clock } from '../utils/clock.js';

export interface AuthenticatedUser {
  id: number;
  role: UserRole;
}

export type PublicUser = Pick<UserRecord, 'id' | 'name' | 'email' | 'role'>;

function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

function isUniqueEmailConflict(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'SQLITE_CONSTRAINT_UNIQUE';
}

/** Implements registration, login, and JWT operations for users. */
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly clock: Clock,
    private readonly config: EnvironmentConfig,
  ) {}

  /** Creates a user account with a hashed password and the user role. */
  async register(input: RegisterInput): Promise<PublicUser> {
    const email = this.normalizeEmail(input.email);
    if (this.users.findByEmail(email)) {
      throw new AppError(409, ERROR_CODES.EMAIL_TAKEN, 'An account with this email already exists.');
    }

    const passwordHash = await AuthService.hashPassword(input.password, this.config.bcryptCost);
    try {
      const user = this.users.createUser({
        name: input.name,
        email,
        passwordHash,
        role: 'user',
        createdAt: this.clock.now().toISOString(),
      });
      return toPublicUser(user);
    } catch (error) {
      if (isUniqueEmailConflict(error)) {
        throw new AppError(409, ERROR_CODES.EMAIL_TAKEN, 'An account with this email already exists.');
      }
      throw error;
    }
  }

  /** Hashes a password using the configured bcrypt work factor. */
  static async hashPassword(password: string, bcryptCost: number): Promise<string> {
    return bcrypt.hash(password, bcryptCost);
  }

  /** Verifies credentials and issues a signed token. */
  async login(input: LoginInput): Promise<{ token: string; user: PublicUser }> {
    const email = this.normalizeEmail(input.email);
    const user = this.users.findByEmail(email);
    const passwordMatches = user
      ? await bcrypt.compare(input.password, user.passwordHash)
      : false;

    if (!user || !passwordMatches) {
      throw new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Invalid email or password.');
    }

    const issuedAt = Math.floor(this.clock.now().getTime() / 1000);
    const token = jwt.sign(
      { role: user.role, iat: issuedAt },
      this.config.jwtSecret,
      {
        subject: String(user.id),
        expiresIn: this.config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
        algorithm: 'HS256',
      },
    );

    return { token, user: toPublicUser(user) };
  }

  /** Verifies a bearer token using the injected clock and the HS256 algorithm. */
  static verifyToken(token: string, jwtSecret: string, clock: Clock): AuthenticatedUser {
    try {
      const payload = jwt.verify(token, jwtSecret, {
        algorithms: ['HS256'],
        clockTimestamp: Math.floor(clock.now().getTime() / 1000),
      });

      if (typeof payload === 'string' || typeof payload.sub !== 'string') {
        throw new Error('Token is missing a user subject.');
      }

      const id = Number(payload.sub);
      if (!Number.isSafeInteger(id) || id < 1 || (payload.role !== 'user' && payload.role !== 'admin')) {
        throw new Error('Token claims are invalid.');
      }

      return { id, role: payload.role };
    } catch {
      throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'A valid bearer token is required.');
    }
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
