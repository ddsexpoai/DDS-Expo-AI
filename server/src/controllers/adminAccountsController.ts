import crypto from 'crypto';
import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { db } from '../models/db';
import { hashPassword } from '../utils/passwordUtils';

/**
 * Admin → People → Add account.
 * The admin adds another admin, a customer or a freelancer. A temporary password is generated and shown
 * once to the admin; the person must choose their own password at first sign-in.
 * New freelancers still go through verification (Aadhaar etc.) before they get orders.
 */

const ROLE_MAP = { ADMIN: 'ADMIN', CUSTOMER: 'SELLER', FREELANCER: 'FREELANCER' } as const;
type NewRole = keyof typeof ROLE_MAP;

/** Easy to read out on a phone call: no 0/O, 1/l/I. */
function temporaryPassword(): string {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const pick = (set: string, n: number) => Array.from({ length: n }, () => set[crypto.randomInt(set.length)]).join('');
  return `${pick(letters, 4)}-${pick(digits, 4)}-${pick(letters, 4)}`;
}

export const adminCreateAccount = async (req: AuthenticatedRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const role = String(body.role || '').toUpperCase() as NewRole;
  const firstName = String(body.firstName || '').trim().slice(0, 60);
  const lastName = String(body.lastName || '').trim().slice(0, 60);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 160);
  const phone = String(body.phone || '').replace(/[^\d+]/g, '').slice(0, 15);
  const businessName = String(body.businessName || '').trim().slice(0, 120);

  if (!(role in ROLE_MAP)) {
    res.status(400).json({ success: false, message: 'Choose Admin, Customer or Freelancer.', code: 'BAD_ROLE' });
    return;
  }
  if (!firstName) {
    res.status(400).json({ success: false, message: 'Please enter the first name.', code: 'NAME_REQUIRED' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ success: false, message: 'Please enter a valid email address.', code: 'EMAIL_INVALID' });
    return;
  }
  if (phone && phone.replace(/\D/g, '').length < 10) {
    res.status(400).json({ success: false, message: 'Please enter a 10-digit mobile number.', code: 'PHONE_INVALID' });
    return;
  }
  if (db.findUserByEmail(email)) {
    res.status(409).json({ success: false, message: 'An account with this email already exists.', code: 'EMAIL_ALREADY_EXISTS' });
    return;
  }

  const tempPassword = temporaryPassword();
  const user = db.createUser({
    firstName,
    lastName,
    email,
    phone,
    passwordHash: await hashPassword(tempPassword),
    role: ROLE_MAP[role],
    ...(role === 'ADMIN' ? { adminPermissions: ['ALL'] } : {}),
    mustChangePassword: true,
    isVerified: role === 'ADMIN',
    isEmailVerified: role === 'ADMIN',
    isActive: true,
    isSuspended: false,
  } as any);

  if (role === 'CUSTOMER') {
    db.createSellerProfile({
      userId: user.id,
      accountType: 'INDIVIDUAL' as any,
      businessName: businessName || `${firstName}'s business`,
      industry: '',
      description: '',
      website: '',
      location: '',
      companySize: '1-10',
      profileCompletion: 40,
    });
  }
  if (role === 'FREELANCER') {
    db.createFreelancerProfile({
      userId: user.id,
      professionalTitle: '',
      bio: '',
      skills: [],
      experienceLevel: 'Intermediate',
      yearsOfExperience: 0,
      hourlyRate: 0,
      location: '',
      languages: [],
      education: [],
      certifications: [],
      portfolio: [],
      availability: 'Available Now',
      profileCompletion: 20,
    } as any);
  }

  db.createAuditLog({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'ADMIN_ACCOUNT_CREATED',
    details: { newUserId: user.id, role, email },
  });

  res.status(201).json({
    success: true,
    message: 'Account created. Share the temporary password privately; they will choose their own at first sign-in.',
    data: {
      user: { id: user.id, email, firstName, lastName, phone, role: ROLE_MAP[role] },
      temporaryPassword: tempPassword,
      signInAt: role === 'ADMIN' ? '/admin/login' : '/login',
    },
  });
};
