import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { UserRole } from '../models/User.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SECRET;
}

export interface JwtPayload {
  userId: string;
  role: UserRole;
  email: string;
}

export function signAuthToken(payload: JwtPayload): string {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: '12h',
  });
}

export function verifyAuthToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, getJwtSecret());
  if (typeof decoded !== 'object' || decoded === null) {
    throw new Error('Invalid token payload');
  }
  const { userId, role, email } = decoded as Record<string, unknown>;
  if (
    typeof userId !== 'string' ||
    typeof email !== 'string' ||
    (role !== 'user' && role !== 'donor' && role !== 'admin')
  ) {
    throw new Error('Malformed token claims');
  }
  return { userId, role, email };
}
