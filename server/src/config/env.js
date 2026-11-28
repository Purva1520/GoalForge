import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5050),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/goalforge'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  // "mock" forces deterministic sample AI; "gemini" uses the live API (requires key); "auto" picks gemini when a key exists.
  AI_MODE: z.enum(['auto', 'mock', 'gemini']).default('auto'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-3.8-flash'),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(45000),
  AI_RATE_LIMIT_PER_10_MIN: z.coerce.number().int().positive().default(20),
  AUTH_RATE_LIMIT_PER_15_MIN: z.coerce.number().int().positive().default(30),
});

const parsed = schema.safeParse({
  ...process.env,
  JWT_SECRET:
    process.env.JWT_SECRET ??
    (process.env.NODE_ENV === 'test' ? 'test-secret-value-for-vitest-only' : undefined),
});

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  clientOrigins: parsed.data.CLIENT_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};
