export function validateEnvironment(
  environment: Record<string, unknown>,
): Record<string, unknown> {
  const mongoUri = environment.MONGODB_URI;
  const jwtSecret = environment.JWT_SECRET;
  const corsOrigin = environment.CORS_ORIGIN ?? 'http://localhost:4200';

  if (typeof mongoUri !== 'string' || mongoUri.length === 0) {
    throw new Error('MONGODB_URI must be configured');
  }

  if (typeof jwtSecret !== 'string' || Buffer.byteLength(jwtSecret) < 32) {
    throw new Error('JWT_SECRET must be configured and at least 32 bytes long');
  }

  if (typeof corsOrigin !== 'string' || corsOrigin.trim().length === 0) {
    throw new Error('CORS_ORIGIN must be a non-empty origin or comma-separated list');
  }

  return {
    ...environment,
    CORS_ORIGIN: corsOrigin,
  };
}
