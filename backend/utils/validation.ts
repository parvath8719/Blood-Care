import { BLOOD_GROUPS, type BloodGroup, type Gender } from '../models/Donor.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+]?[\d\s()-]{8,18}$/;

export function asCleanString(value: unknown, maxLength = 300): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim().slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim().toLowerCase());
}

export function isValidPhone(phone: string): boolean {
  const digitsOnly = phone.replace(/\D/g, '');
  return PHONE_REGEX.test(phone.trim()) && digitsOnly.length >= 8 && digitsOnly.length <= 15;
}

export function isValidBloodGroup(value: unknown): value is BloodGroup {
  return typeof value === 'string' && (BLOOD_GROUPS as readonly string[]).includes(value);
}

export function isValidGender(value: unknown): value is Gender {
  return value === 'Male' || value === 'Female' || value === 'Other';
}

export function parseValidAge(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < 18 || parsed > 65) {
    return null;
  }
  return parsed;
}

export function parseOptionalDate(value: unknown): Date | null | 'invalid' {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  if (typeof value !== 'string' && !(value instanceof Date)) {
    return 'invalid';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'invalid';
  }
  const now = new Date();
  if (date.getTime() > now.getTime() + 86400000) {
    return 'invalid';
  }
  return date;
}

export function parseRequiredDonationDate(value: unknown): Date | null {
  if (typeof value !== 'string' && !(value instanceof Date)) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  // Allow today or future dates (up to 1 year ahead)
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const maxFuture = new Date(Date.now() + 366 * 24 * 60 * 60 * 1000);
  if (date.getTime() < todayStart.getTime() || date.getTime() > maxFuture.getTime()) {
    return null;
  }
  return date;
}

export function maskPhoneNumber(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) {
    return 'Protected';
  }
  const lastFour = trimmed.slice(-4);
  return `••••••${lastFour}`;
}

export function maskEmailAddress(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return 'Protected';
  const local = parts[0];
  const domain = parts[1];
  const visible = local.length <= 2 ? local[0] || '*' : `${local.slice(0, 2)}•••`;
  return `${visible}@${domain}`;
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
