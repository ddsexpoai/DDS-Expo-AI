import { Request, Response } from 'express';
import { fileStorage } from '../services/supabase/fileStorage';
import crypto from 'crypto';
import { db } from '../models/db';
import { sqliteStore } from '../models/sqliteStore';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { calculateSellerCompletion } from '../utils/profileCompletion';
import { sellerOnboardingSchema } from '../validators/authValidators';

export async function getPublicSellerById(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    let user = db.findUserById(id);
    let profile = user ? db.findSellerProfileByUserId(user.id) : undefined;

    if (!user) {
      const allSellerProfiles = db.listSellerProfiles();
      profile = allSellerProfiles.find((p) => p.id === id || p.userId === id);
      if (profile) {
        user = db.findUserById(profile.userId);
      }
    }

    if (!user || user.role !== 'SELLER' || !user.isActive || user.isSuspended) {
      res.status(404).json({ success: false, message: 'Client profile not found', code: 'NOT_FOUND' });
      return;
    }

    const reviewAgg = db.getReviewAggregation(user.id);
    const allProjects = db.listProjects({ sellerId: user.id, status: 'ALL' });
    const openProjects = allProjects.filter((p) => p.status === 'PUBLISHED' || p.status === 'IN_PROGRESS');
    const contracts = db.listContracts({ sellerId: user.id });
    const reviews = db.listReviewsForUser(user.id);
    const hireRate =
      allProjects.length > 0 ? Math.min(100, Math.round((contracts.length / allProjects.length) * 100)) : 0;

    res.json({
      success: true,
      data: {
        seller: {
          id: user.id,
          profileId: profile?.id || '',
          name: `${user.firstName} ${user.lastName}`.trim(),
          companyName: profile?.businessName || `${user.firstName}'s Organization`,
          avatar: user.profileImage || '',
          industry: profile?.industry || 'Technology',
          location: profile?.location || 'Remote',
          website: profile?.website || '',
          companySize: profile?.companySize || '1-10',
          bio: profile?.description || '',
          rating: reviewAgg.totalReviews > 0 ? reviewAgg.averageRating : 0,
          reviewCount: reviewAgg.totalReviews,
          projectsPosted: allProjects.length,
          hireRate,
          memberSince: user.createdAt
            ? new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
            : 'Recent',
          verifiedPayment: Boolean(user.isPaymentVerified),
          verifiedIdentity: Boolean(user.isIdentityVerified || user.isBusinessVerified || user.isEmailVerified),
        },
        projects: openProjects,
        reviews: reviews.map((r) => {
          const reviewer = db.findUserById(r.reviewerId);
          return {
            id: r.id,
            projectId: r.projectId,
            reviewerName: reviewer ? `${reviewer.firstName} ${reviewer.lastName}`.trim() : 'Verified Developer',
            reviewerAvatar: reviewer?.profileImage || '',
            rating: r.rating,
            title: r.title,
            comment: r.comment,
            createdAt: r.createdAt,
          };
        }),
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to load client profile', code: 'SERVER_ERROR' });
  }
}

export async function getSellerProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  let profile = db.findSellerProfileByUserId(req.user.id);
  if (!profile) {
    profile = db.createSellerProfile({
      userId: req.user.id,
      accountType: 'COMPANY',
      businessName: `${req.user.firstName}'s Organization`,
      industry: 'Technology',
      description: '',
      website: '',
      location: '',
      companySize: '1-10',
      profileCompletion: 25,
    });
  }

  const completion = calculateSellerCompletion(req.user, profile);
  if (profile.profileCompletion !== completion) {
    profile = db.updateSellerProfile(req.user.id, { profileCompletion: completion });
  }

  res.json({
    success: true,
    data: {
      profile,
      user: {
        id: req.user.id,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
        phone: req.user.phone,
        profileImage: req.user.profileImage,
        isVerified: req.user.isVerified,
      },
    },
  });
}

export async function updateSellerProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const {
    firstName,
    lastName,
    phone,
    businessName,
    industry,
    description,
    website,
    location,
    companySize,
    accountType,
  } = req.body;

  if (firstName || lastName || phone) {
    req.user = db.updateUser(req.user.id, {
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(phone ? { phone } : {}),
    });
  }

  const partial: Record<string, unknown> = {};
  if (businessName !== undefined) partial.businessName = businessName;
  if (industry !== undefined) partial.industry = industry;
  if (description !== undefined) partial.description = description;
  if (website !== undefined) partial.website = website;
  if (location !== undefined) partial.location = location;
  if (companySize !== undefined) partial.companySize = companySize;
  if (accountType !== undefined) partial.accountType = accountType;

  let profile = db.updateSellerProfile(req.user.id, partial);
  const completion = calculateSellerCompletion(req.user, profile);
  profile = db.updateSellerProfile(req.user.id, { profileCompletion: completion });

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: 'SELLER_PROFILE_UPDATED',
    details: { profileCompletion: completion },
  });

  res.json({
    success: true,
    data: {
      profile,
      user: {
        id: req.user.id,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
        phone: req.user.phone,
        profileImage: req.user.profileImage,
      },
    },
  });
}

export async function completeSellerOnboarding(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const parsed = sellerOnboardingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid onboarding input',
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  const { businessName, industry, description, website, location, companySize, profileImage } = parsed.data;

  if (profileImage) {
    req.user = db.updateUser(req.user.id, { profileImage });
  }

  let profile = db.updateSellerProfile(req.user.id, {
    businessName,
    industry,
    description,
    website: website || '',
    location,
    companySize: companySize || '1-10',
    profileImage: profileImage || req.user.profileImage,
  });

  const completion = calculateSellerCompletion(req.user, profile);
  profile = db.updateSellerProfile(req.user.id, { profileCompletion: completion });

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: 'SELLER_ONBOARDING_COMPLETED',
    details: { profileCompletion: completion },
  });

  res.json({
    success: true,
    data: {
      profile,
      user: {
        id: req.user.id,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
        profileImage: req.user.profileImage,
      },
    },
  });
}

export async function uploadSellerAvatar(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  if (!req.file) {
    res.status(400).json({
      success: false,
      message: 'No image file uploaded.',
      code: 'NO_FILE',
    });
    return;
  }

  const fileId = `file-${crypto.randomUUID().slice(0, 12)}`;
  await fileStorage.store({
    id: fileId,
    ownerId: req.user.id,
    scope: 'AVATAR',
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    storageFilename: req.file.filename,
    createdAt: new Date().toISOString(),
  });

  const imageUrl = `/api/files/${fileId}`;
  const updatedUser = db.updateUser(req.user.id, { profileImage: imageUrl });

  let profile = db.findSellerProfileByUserId(req.user.id);
  if (profile) {
    const completion = calculateSellerCompletion(updatedUser, profile);
    profile = db.updateSellerProfile(req.user.id, {
      profileImage: imageUrl,
      profileCompletion: completion,
    });
  }

  res.json({
    success: true,
    data: {
      imageUrl,
      fileId,
      profileCompletion: profile?.profileCompletion,
    },
  });
}
