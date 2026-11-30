import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../models/User.ts';
import { dbRepo } from '../utils/dbRepository.ts';
import { verifyAuthToken } from '../utils/jwt.ts';
import { AppError } from './errorHandler.ts';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
  };
}

export async function protect(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Please sign in.', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Invalid authentication token.', 401);
    }

    const decoded = verifyAuthToken(token);
    const user = await dbRepo.findUserById(decoded.userId);
    if (!user) {
      throw new AppError('User account no longer exists.', 401);
    }
    if (!user.isActive) {
      throw new AppError('This account has been deactivated by an administrator.', 403);
    }

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    };
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(new AppError('Session expired or invalid. Please sign in again.', 401));
  }
}

export async function optionalProtect(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      next();
      return;
    }
    const decoded = verifyAuthToken(token);
    const user = await dbRepo.findUserById(decoded.userId);
    if (user && user.isActive) {
      req.user = {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      };
    }
    next();
  } catch {
    // Proceed unauthenticated if optional token is absent/expired
    next();
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required.', 401));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('You do not have permission to perform this action.', 403));
      return;
    }
    next();
  };
}
