import { validateEnvironment } from './validate-environment.js';

describe('validateEnvironment', () => {
  it('requires a MongoDB URI and a sufficiently long JWT secret', () => {
    expect(() => validateEnvironment({})).toThrow('MONGODB_URI');
    expect(() =>
      validateEnvironment({
        MONGODB_URI: 'mongodb://localhost:27017/animelist',
        JWT_SECRET: 'too-short',
      }),
    ).toThrow('JWT_SECRET');
  });

  it('preserves application configuration and defaults the local CORS origin', () => {
    const config = validateEnvironment({
      MONGODB_URI: 'mongodb://localhost:27017/animelist',
      JWT_SECRET: 'a'.repeat(32),
    });

    expect(config.CORS_ORIGIN).toBe('http://localhost:4200');
  });
});
