import { z } from 'zod';

const environmentSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535),
  DATABASE_PATH: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().min(1),
  BCRYPT_COST: z.coerce.number().int().min(4).max(31).default(10),
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(1),
  CORS_ORIGIN: z.string().url(),
});

export interface EnvironmentConfig {
  port: number;
  databasePath: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  bcryptCost: number;
  adminEmail: string;
  adminPassword: string;
  corsOrigin: string;
}

/** Parses the process environment and reports missing or invalid settings. */
export function loadConfig(environment: NodeJS.ProcessEnv = process.env): EnvironmentConfig {
  const parsed = environmentSchema.safeParse(environment);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  return {
    port: parsed.data.PORT,
    databasePath: parsed.data.DATABASE_PATH,
    jwtSecret: parsed.data.JWT_SECRET,
    jwtExpiresIn: parsed.data.JWT_EXPIRES_IN,
    bcryptCost: parsed.data.BCRYPT_COST,
    adminEmail: parsed.data.ADMIN_EMAIL,
    adminPassword: parsed.data.ADMIN_PASSWORD,
    corsOrigin: parsed.data.CORS_ORIGIN,
  };
}
