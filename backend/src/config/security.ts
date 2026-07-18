import crypto from 'crypto';

const configuredSecret = String(process.env.JWT_SECRET || '').trim();

// Avoid weak static fallbacks while keeping local development functional.
const runtimeSecret = configuredSecret || crypto.randomBytes(48).toString('hex');

if (!configuredSecret) {
  console.warn('[Security] JWT_SECRET is not set. Using an ephemeral runtime secret for local session only.');
}

export const JWT_SECRET = runtimeSecret;
