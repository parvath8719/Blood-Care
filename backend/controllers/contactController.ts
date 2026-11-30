import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.ts';
import { dbRepo } from '../utils/dbRepository.ts';
import { asCleanString, isValidEmail } from '../utils/validation.ts';

export async function submitContactMessage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as Record<string, unknown>;
    const name = asCleanString(body.name, 100);
    const email = asCleanString(body.email, 160).toLowerCase();
    const subject = asCleanString(body.subject, 160);
    const message = asCleanString(body.message, 2000);

    if (name.length < 2) {
      throw new AppError('Please enter your name (at least 2 characters).', 400);
    }
    if (!isValidEmail(email)) {
      throw new AppError('Please enter a valid email address.', 400);
    }
    if (subject.length < 3) {
      throw new AppError('Please provide a brief subject for your inquiry.', 400);
    }
    if (message.length < 10) {
      throw new AppError('Message must be at least 10 characters long.', 400);
    }

    const saved = await dbRepo.createContactMessage({
      name,
      email,
      subject,
      message,
    });

    res.status(201).json({
      success: true,
      message: 'Your inquiry has been received. Our coordination desk will respond shortly.',
      contactMessage: saved,
    });
  } catch (error) {
    next(error);
  }
}
