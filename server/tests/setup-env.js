process.env.NODE_ENV = 'test';
process.env.AI_MODE = 'mock';
process.env.JWT_SECRET = 'test-secret-value-for-vitest-only';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.AUTH_RATE_LIMIT_PER_15_MIN = '1000';
process.env.AI_RATE_LIMIT_PER_10_MIN = '1000';
