import { Request, Response } from 'express';
import { fileStorage } from '../services/supabase/fileStorage';
import crypto from 'crypto';
import { db } from '../models/db';
import { sqliteStore } from '../models/sqliteStore';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { calculateFreelancerCompletion } from '../utils/profileCompletion';
import { freelancerOnboardingSchema } from '../validators/authValidators';

function buildPublicFreelancerRecord(profile: ReturnType<typeof db.listFreelancerProfiles>[number]) {
  const user = db.findUserById(profile.userId);
  if (!user || !user.isActive || user.isSuspended) return null;

  const reviewAgg = db.getReviewAggregation(user.id);
  const completedContracts = db
    .listContracts({ freelancerUserId: user.id })
    .filter((c) => c.status === 'COMPLETED').length;
  const reviews = db.listReviewsForUser(user.id);
  const portfolioItems = sqliteStore.listPortfolioItems(user.id);
  const isVerified = Boolean(user.isIdentityVerified || (user.isEmailVerified && user.isPhoneVerified));

  return {
    id: profile.id,
    userId: user.id,
    name: `${user.firstName} ${user.lastName}`.trim(),
    title: profile.professionalTitle || 'Independent Developer',
    avatar: user.profileImage || '',
    location: profile.location || 'Remote, India',
    hourlyRate: profile.hourlyRate || 0,
    currency: 'INR',
    rating: reviewAgg.totalReviews > 0 ? reviewAgg.averageRating : 0,
    reviewCount: reviewAgg.totalReviews,
    completedProjects: completedContracts,
    responseTime: user.averageResponseTimeHours ? `~${user.averageResponseTimeHours}h` : 'Within 24h',
    availability: profile.availability || 'Available Now',
    experienceLevel: profile.experienceLevel || 'Intermediate',
    yearsOfExperience: profile.yearsOfExperience || 0,
    bio: profile.bio || '',
    skills: profile.skills || [],
    languages: profile.languages || [],
    education: profile.education || [],
    certifications: (profile.certifications || []).map((c) => `${c.title} (${c.issuer}, ${c.year})`),
    portfolio:
      portfolioItems.length > 0
        ? portfolioItems.map((item) => ({
            id: item.id,
            title: item.title,
            category: item.category,
            image: item.screenshots?.[0] || '',
            description: item.description,
            technologies: item.technologies || [],
            verificationStatus: item.verificationStatus,
          }))
        : (profile.portfolio || []).map((item) => ({
            id: item.id,
            title: item.title,
            category: item.category || 'General',
            image: '',
            description: item.description,
            technologies: item.skills || [],
            verificationStatus: 'SELF_REPORTED',
          })),
    reviews: reviews.map((r) => {
      const reviewer = db.findUserById(r.reviewerId);
      return {
        id: r.id,
        projectId: r.projectId,
        reviewerName: reviewer ? `${reviewer.firstName} ${reviewer.lastName}`.trim() : 'Verified Client',
        reviewerAvatar: reviewer?.profileImage || '',
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        createdAt: r.createdAt,
      };
    }),
    memberSince: user.createdAt
      ? new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
      : 'Recent',
    verified: isVerified,
    topRated: reviewAgg.totalReviews >= 3 && reviewAgg.averageRating >= 4.7,
    profileCompletion: profile.profileCompletion || 0,
  };
}

export async function listPublicFreelancers(req: Request, res: Response): Promise<void> {
  try {
    const { search, category, experienceLevel, availability } = req.query;
    let list = db
      .listFreelancerProfiles()
      .map(buildPublicFreelancerRecord)
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    if (search) {
      const q = String(search).toLowerCase().trim();
      list = list.filter(
        (fl) =>
          fl.name.toLowerCase().includes(q) ||
          fl.title.toLowerCase().includes(q) ||
          fl.bio.toLowerCase().includes(q) ||
          fl.skills.some((s) => s.toLowerCase().includes(q))
      );
    }

    if (category && category !== 'ALL') {
      const cat = db.findCategoryByIdOrSlug(String(category));
      const tokens = cat
        ? `${cat.name} ${cat.slug} ${(cat.subcategories || []).map((s) => s.name).join(' ')}`.toLowerCase()
        : String(category).toLowerCase();
      list = list.filter(
        (fl) =>
          fl.skills.some((s) => tokens.includes(s.toLowerCase())) ||
          tokens.includes(fl.title.toLowerCase())
      );
    }

    if (experienceLevel && experienceLevel !== 'ALL') {
      list = list.filter((fl) => fl.experienceLevel === String(experienceLevel));
    }

    if (availability && availability !== 'ALL') {
      list = list.filter((fl) => fl.availability === String(availability));
    }

    res.json({
      success: true,
      data: { freelancers: list, total: list.length },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to list freelancers', code: 'SERVER_ERROR' });
  }
}

export async function getPublicFreelancerById(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const allProfiles = db.listFreelancerProfiles();
    const matchedProfile = allProfiles.find((p) => p.id === id || p.userId === id);

    if (!matchedProfile) {
      res.status(404).json({ success: false, message: 'Developer profile not found', code: 'NOT_FOUND' });
      return;
    }

    const record = buildPublicFreelancerRecord(matchedProfile);
    if (!record) {
      res.status(404).json({ success: false, message: 'Developer profile is unavailable', code: 'NOT_FOUND' });
      return;
    }

    res.json({
      success: true,
      data: { freelancer: record },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: 'Failed to load developer profile', code: 'SERVER_ERROR' });
  }
}

export async function getFreelancerProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  let profile = db.findFreelancerProfileByUserId(req.user.id);
  if (!profile) {
    profile = db.createFreelancerProfile({
      userId: req.user.id,
      professionalTitle: '',
      bio: '',
      skills: [],
      experienceLevel: 'Intermediate',
      yearsOfExperience: 0,
      hourlyRate: 35,
      location: '',
      languages: [{ language: 'English', proficiency: 'Fluent' }],
      education: [],
      certifications: [],
      portfolio: [],
      availability: 'Available Now',
      profileCompletion: 20,
    });
  }

  const completion = calculateFreelancerCompletion(req.user, profile);
  if (profile.profileCompletion !== completion) {
    profile = db.updateFreelancerProfile(req.user.id, { profileCompletion: completion });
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

export async function updateFreelancerProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const {
    firstName,
    lastName,
    phone,
    professionalTitle,
    bio,
    skills,
    experienceLevel,
    yearsOfExperience,
    hourlyRate,
    location,
    languages,
    education,
    certifications,
    portfolio,
    availability,
  } = req.body;

  // Update user basic info if provided
  if (firstName || lastName || phone) {
    req.user = db.updateUser(req.user.id, {
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(phone ? { phone } : {}),
    });
  }

  const partialProfile: Record<string, unknown> = {};
  if (professionalTitle !== undefined) partialProfile.professionalTitle = professionalTitle;
  if (bio !== undefined) partialProfile.bio = bio;
  if (skills !== undefined) partialProfile.skills = skills;
  if (experienceLevel !== undefined) partialProfile.experienceLevel = experienceLevel;
  if (yearsOfExperience !== undefined) partialProfile.yearsOfExperience = Number(yearsOfExperience);
  if (hourlyRate !== undefined) partialProfile.hourlyRate = Number(hourlyRate);
  if (location !== undefined) partialProfile.location = location;
  if (languages !== undefined) partialProfile.languages = languages;
  if (education !== undefined) partialProfile.education = education;
  if (certifications !== undefined) partialProfile.certifications = certifications;
  if (portfolio !== undefined) partialProfile.portfolio = portfolio;
  if (availability !== undefined) partialProfile.availability = availability;

  let profile = db.updateFreelancerProfile(req.user.id, partialProfile);
  const completion = calculateFreelancerCompletion(req.user, profile);
  profile = db.updateFreelancerProfile(req.user.id, { profileCompletion: completion });

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: 'FREELANCER_PROFILE_UPDATED',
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

export async function completeFreelancerOnboarding(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const parsed = freelancerOnboardingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid onboarding input',
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  const { professionalTitle, skills, experienceLevel, yearsOfExperience, hourlyRate, bio, profileImage, location } = parsed.data;

  if (profileImage) {
    req.user = db.updateUser(req.user.id, { profileImage });
  }

  let profile = db.updateFreelancerProfile(req.user.id, {
    professionalTitle,
    skills,
    experienceLevel,
    yearsOfExperience,
    hourlyRate,
    bio,
    location: location || 'Remote',
  });

  const completion = calculateFreelancerCompletion(req.user, profile);
  profile = db.updateFreelancerProfile(req.user.id, { profileCompletion: completion });

  db.createAuditLog({
    userId: req.user.id,
    userEmail: req.user.email,
    action: 'FREELANCER_ONBOARDING_COMPLETED',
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

export async function uploadFreelancerAvatar(req: AuthenticatedRequest, res: Response): Promise<void> {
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

  let profile = db.findFreelancerProfileByUserId(req.user.id);
  if (profile) {
    const completion = calculateFreelancerCompletion(updatedUser, profile);
    profile = db.updateFreelancerProfile(req.user.id, { profileCompletion: completion });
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
