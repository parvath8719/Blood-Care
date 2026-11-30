import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { dbRepo } from '../utils/dbRepository.ts';
import { signAuthToken } from '../utils/jwt.ts';
import {
  asCleanString,
  isValidBloodGroup,
  isValidEmail,
  isValidGender,
  isValidPhone,
  parseOptionalDate,
  parseValidAge,
} from '../utils/validation.ts';

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function registerStandardUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown>;
    const fullName = asCleanString(body.fullName, 100);
    const email = asCleanString(body.email, 160).toLowerCase();
    const phone = asCleanString(body.phone, 24);
    const password = typeof body.password === 'string' ? body.password : '';

    if (fullName.length < 2) {
      throw new AppError('Full name must be at least 2 characters.', 400);
    }
    if (!isValidEmail(email)) {
      throw new AppError('Please enter a valid email address.', 400);
    }
    if (!isValidPhone(phone)) {
      throw new AppError('Please enter a valid phone number (8 to 15 digits).', 400);
    }
    if (password.length < 8) {
      throw new AppError('Password must be at least 8 characters long.', 400);
    }

    const existingUser = await dbRepo.findUserByEmail(email);
    if (existingUser) {
      throw new AppError('An account with this email address is already registered.', 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await dbRepo.createUser({
      fullName,
      email,
      phone,
      passwordHash,
      role: 'user',
    });

    const token = signAuthToken({
      userId: user.id,
      role: user.role,
      email: user.email,
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      donor: null,
    });
  } catch (error) {
    next(error);
  }
}

export async function registerDonor(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown>;
    const fullName = asCleanString(body.fullName, 100);
    const email = asCleanString(body.email, 160).toLowerCase();
    const phone = asCleanString(body.phone, 24);
    const password = typeof body.password === 'string' ? body.password : '';
    const age = parseValidAge(body.age);
    const gender = body.gender;
    const bloodGroup = body.bloodGroup;
    const state = asCleanString(body.state, 80);
    const district = asCleanString(body.district, 80);
    const city = asCleanString(body.city, 80);
    const address = asCleanString(body.address, 300);
    const lastDonationDate = parseOptionalDate(body.lastDonationDate);
    const isAvailable =
      typeof body.isAvailable === 'boolean'
        ? body.isAvailable
        : body.isAvailable === 'false'
        ? false
        : true;

    const rawConsent = (body.privacyConsent as Record<string, unknown> | undefined) ?? {};
    const privacyConsent = {
      allowContactRevealOnAccept:
        typeof rawConsent.allowContactRevealOnAccept === 'boolean'
          ? rawConsent.allowContactRevealOnAccept
          : true,
      showPhonePublicly:
        typeof rawConsent.showPhonePublicly === 'boolean' ? rawConsent.showPhonePublicly : false,
      showEmailPublicly:
        typeof rawConsent.showEmailPublicly === 'boolean' ? rawConsent.showEmailPublicly : false,
    };

    if (fullName.length < 2) {
      throw new AppError('Full name must be at least 2 characters.', 400);
    }
    if (!isValidEmail(email)) {
      throw new AppError('Please enter a valid email address.', 400);
    }
    if (!isValidPhone(phone)) {
      throw new AppError('Please enter a valid phone number (8 to 15 digits).', 400);
    }
    if (password.length < 8) {
      throw new AppError('Password must be at least 8 characters long.', 400);
    }
    if (age === null) {
      throw new AppError('Donor age must be a whole number between 18 and 65.', 400);
    }
    if (!isValidGender(gender)) {
      throw new AppError('Please select a valid gender option.', 400);
    }
    if (!isValidBloodGroup(bloodGroup)) {
      throw new AppError('Please select a valid blood group (A+ through O-).', 400);
    }
    if (!state || !district || !city) {
      throw new AppError('State, district, and city are all required.', 400);
    }
    if (address.length < 5) {
      throw new AppError('Please provide a complete residential address.', 400);
    }
    if (lastDonationDate === 'invalid') {
      throw new AppError('Last blood donation date cannot be in the future.', 400);
    }

    const existingUser = await dbRepo.findUserByEmail(email);
    const existingDonor = await dbRepo.findDonorByEmail(email);
    if (existingUser || existingDonor) {
      throw new AppError('An account with this email address is already registered.', 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await dbRepo.createUser({
      fullName,
      email,
      phone,
      passwordHash,
      role: 'donor',
    });

    const donor = await dbRepo.createDonor({
      userId: user.id,
      fullName,
      email,
      phone,
      age,
      gender,
      bloodGroup,
      state,
      district,
      city,
      address,
      lastDonationDate,
      isAvailable,
      privacyConsent,
    });

    const token = signAuthToken({
      userId: user.id,
      role: user.role,
      email: user.email,
    });

    res.status(201).json({
      success: true,
      message: 'Donor registration completed successfully.',
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      donor,
    });
  } catch (error) {
    next(error);
  }
}

export async function loginUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown>;
    const email = asCleanString(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const portal = body.portal === 'admin' ? 'admin' : 'standard';

    if (!isValidEmail(email)) {
      throw new AppError('Please enter a valid email address.', 400);
    }
    if (!password) {
      throw new AppError('Password is required.', 400);
    }

    const configuredAdminCode = process.env.ADMIN_ACCESS_CODE?.trim();

    if (configuredAdminCode && timingSafeEquals(password, configuredAdminCode)) {
      let adminUser = await dbRepo.findUserByEmail(email, true);
      if (!adminUser) {
        const hash = await bcrypt.hash(password, 12);
        adminUser = await dbRepo.createUser({
          fullName: 'System Administrator',
          email,
          phone: '',
          passwordHash: hash,
          role: 'admin',
        });
      } else if (adminUser.role !== 'admin') {
        throw new AppError('This email belongs to a non-admin account.', 403);
      }

      const token = signAuthToken({
        userId: adminUser.id,
        role: 'admin',
        email: adminUser.email,
      });

      res.json({
        success: true,
        token,
        user: {
          id: adminUser.id,
          fullName: adminUser.fullName,
          email: adminUser.email,
          phone: adminUser.phone,
          role: adminUser.role,
        },
        donor: null,
      });
      return;
    }

    const user = await dbRepo.findUserByEmail(email, true);
    if (!user) {
      throw new AppError('Invalid email address or password.', 401);
    }
    if (!user.isActive) {
      throw new AppError('Your account has been suspended. Please contact support.', 403);
    }
    if (portal === 'admin' && user.role !== 'admin') {
      throw new AppError('Administrator privileges are required for this portal.', 403);
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Invalid email address or password.', 401);
    }

    const donor = await dbRepo.findDonorByUserId(user.id);
    const token = signAuthToken({
      userId: user.id,
      role: user.role,
      email: user.email,
    });

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      donor,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminSetupStatus(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminCount = await dbRepo.countAdmins();
    const usesEnvAccessCode = Boolean(process.env.ADMIN_ACCESS_CODE?.trim());
    res.json({
      success: true,
      adminConfigured: adminCount > 0 || usesEnvAccessCode,
      usesEnvAccessCode,
    });
  } catch (error) {
    next(error);
  }
}

export async function setupFirstAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (process.env.ADMIN_ACCESS_CODE?.trim()) {
      throw new AppError('Admin access is already governed by server configuration.', 403);
    }

    const existingAdmins = await dbRepo.countAdmins();
    if (existingAdmins > 0) {
      throw new AppError('An administrator account has already been configured.', 403);
    }

    const body = req.body as Record<string, unknown>;
    const fullName = asCleanString(body.fullName, 100);
    const email = asCleanString(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (fullName.length < 2) {
      throw new AppError('Administrator name must be at least 2 characters.', 400);
    }
    if (!isValidEmail(email)) {
      throw new AppError('Please enter a valid administrator email address.', 400);
    }
    if (password.length < 8) {
      throw new AppError('Administrator password must be at least 8 characters long.', 400);
    }

    const existingUser = await dbRepo.findUserByEmail(email);
    if (existingUser) {
      throw new AppError('This email is already associated with another account.', 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const adminUser = await dbRepo.createUser({
      fullName,
      email,
      phone: '',
      passwordHash,
      role: 'admin',
    });

    const token = signAuthToken({
      userId: adminUser.id,
      role: 'admin',
      email: adminUser.email,
    });

    res.status(201).json({
      success: true,
      message: 'Administrator account created and signed in.',
      token,
      user: {
        id: adminUser.id,
        fullName: adminUser.fullName,
        email: adminUser.email,
        phone: adminUser.phone,
        role: adminUser.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getCurrentUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const [fullUser, donor, notifications] = await Promise.all([
      dbRepo.findUserById(req.user.id),
      dbRepo.findDonorByUserId(req.user.id),
      dbRepo.listNotificationsForUser({ userId: req.user.id, email: req.user.email }),
    ]);

    res.json({
      success: true,
      user: fullUser
        ? {
            id: fullUser.id,
            fullName: fullUser.fullName,
            email: fullUser.email,
            phone: fullUser.phone,
            role: fullUser.role,
            isActive: fullUser.isActive,
            createdAt: fullUser.createdAt,
          }
        : req.user,
      donor,
      unreadNotifications: notifications.filter((n) => !n.isRead).length,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAccountProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }
    const body = req.body as Record<string, unknown>;
    const updates: Partial<{ fullName: string; phone: string }> = {};

    if (body.fullName !== undefined) {
      const fullName = asCleanString(body.fullName, 100);
      if (fullName.length < 2) {
        throw new AppError('Full name must be at least 2 characters.', 400);
      }
      updates.fullName = fullName;
    }

    if (body.phone !== undefined) {
      const phone = asCleanString(body.phone, 24);
      if (phone && !isValidPhone(phone)) {
        throw new AppError('Please enter a valid phone number.', 400);
      }
      updates.phone = phone;
    }

    const updated = await dbRepo.updateUser(req.user.id, updates);
    if (!updated) {
      throw new AppError('User account not found.', 404);
    }

    res.json({
      success: true,
      message: 'Account profile updated.',
      user: {
        id: updated.id,
        fullName: updated.fullName,
        email: updated.email,
        phone: updated.phone,
        role: updated.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function changePassword(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required.', 401);
    }

    const body = req.body as Record<string, unknown>;
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || !newPassword) {
      throw new AppError('Both current and new passwords are required.', 400);
    }
    if (newPassword.length < 8) {
      throw new AppError('New password must be at least 8 characters long.', 400);
    }

    const user = await dbRepo.findUserById(req.user.id, true);
    if (!user) {
      throw new AppError('User account not found.', 404);
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Current password is incorrect.', 401);
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await dbRepo.updateUserPassword(user.id, newHash);

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
}
