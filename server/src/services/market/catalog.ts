import { ServiceCategoryDefinition, ServiceCategoryKey, ServicePackage, ServiceField } from '../../types/market';

// Shared fields used by every service form. Every option is a tap target with an icon,
// so a customer who cannot read or type can still fill the form (or say it by voice).
const deadlineField: ServiceField = {
  key: 'deadline',
  label: 'When do you need it?',
  type: 'chips',
  required: true,
  options: [
    { value: 'urgent', label: 'Urgent (1–2 days)', icon: 'Zap' },
    { value: 'this_week', label: 'This week', icon: 'CalendarDays' },
    { value: 'two_weeks', label: 'In 2 weeks', icon: 'CalendarRange' },
    { value: 'flexible', label: 'No hurry', icon: 'Coffee' },
  ],
};

const contentLanguageField: ServiceField = {
  key: 'contentLanguage',
  label: 'Language for the design / video',
  type: 'multi',
  options: [
    { value: 'english', label: 'English' },
    { value: 'telugu', label: 'తెలుగు Telugu' },
    { value: 'hindi', label: 'हिन्दी Hindi' },
    { value: 'tamil', label: 'தமிழ் Tamil' },
    { value: 'kannada', label: 'ಕನ್ನಡ Kannada' },
    { value: 'malayalam', label: 'മലയാളം Malayalam' },
  ],
};

const businessTypeField: ServiceField = {
  key: 'businessType',
  label: 'What is your business?',
  type: 'chips',
  options: [
    { value: 'shop', label: 'Shop / Store', icon: 'Store' },
    { value: 'restaurant', label: 'Restaurant / Food', icon: 'UtensilsCrossed' },
    { value: 'clinic', label: 'Clinic / Hospital', icon: 'Stethoscope' },
    { value: 'school', label: 'School / Coaching', icon: 'GraduationCap' },
    { value: 'real_estate', label: 'Real estate', icon: 'Building2' },
    { value: 'salon', label: 'Salon / Beauty', icon: 'Scissors' },
    { value: 'services', label: 'Services', icon: 'Wrench' },
    { value: 'other', label: 'Other', icon: 'MoreHorizontal' },
  ],
};

const businessNameField: ServiceField = {
  key: 'businessName',
  label: 'Business name (optional)',
  type: 'text',
  hint: 'You can also say it in your voice note',
};

export const SERVICE_CATEGORIES: ServiceCategoryDefinition[] = [
  {
    key: 'FLYERS_DESIGN',
    title: 'Flyers & Posters',
    shortTitle: 'Flyers',
    description: 'Offer flyers, festival greetings, event posters and WhatsApp status designs.',
    icon: 'Image',
    color: '#7C3AED',
    fields: [
      {
        key: 'purpose',
        label: 'What is the flyer for?',
        type: 'chips',
        required: true,
        options: [
          { value: 'offer', label: 'Shop offer / Sale', icon: 'BadgePercent' },
          { value: 'festival', label: 'Festival greeting', icon: 'Sparkles' },
          { value: 'event', label: 'Event', icon: 'PartyPopper' },
          { value: 'opening', label: 'New opening', icon: 'Store' },
          { value: 'hiring', label: 'Hiring', icon: 'UserPlus' },
          { value: 'product', label: 'New product', icon: 'Package' },
        ],
      },
      {
        key: 'size',
        label: 'Where will you use it?',
        type: 'multi',
        options: [
          { value: 'instagram_post', label: 'Instagram / Facebook post', icon: 'Square' },
          { value: 'whatsapp_status', label: 'WhatsApp status / Story', icon: 'Smartphone' },
          { value: 'print_a4', label: 'Print (A4 paper)', icon: 'Printer' },
          { value: 'banner', label: 'Shop banner', icon: 'RectangleHorizontal' },
        ],
      },
      {
        key: 'quantity',
        label: 'How many designs?',
        type: 'chips',
        options: [
          { value: '1', label: '1' },
          { value: '2', label: '2' },
          { value: '5', label: '5' },
          { value: '10', label: '10' },
        ],
      },
      businessTypeField,
      contentLanguageField,
      businessNameField,
      deadlineField,
    ],
  },
  {
    key: 'SOCIAL_MEDIA',
    title: 'Social Media Marketing',
    shortTitle: 'Social media',
    description: 'Monthly posts and reels to grow your shop or brand on Instagram, Facebook and YouTube.',
    icon: 'Megaphone',
    color: '#DB2777',
    fields: [
      {
        key: 'platforms',
        label: 'Which apps?',
        type: 'multi',
        required: true,
        options: [
          { value: 'instagram', label: 'Instagram', icon: 'Instagram' },
          { value: 'facebook', label: 'Facebook', icon: 'Facebook' },
          { value: 'youtube', label: 'YouTube', icon: 'Youtube' },
          { value: 'whatsapp', label: 'WhatsApp Business', icon: 'MessageCircle' },
          { value: 'linkedin', label: 'LinkedIn', icon: 'Linkedin' },
        ],
      },
      {
        key: 'goal',
        label: 'What do you want?',
        type: 'chips',
        required: true,
        options: [
          { value: 'customers', label: 'More customers', icon: 'Users' },
          { value: 'awareness', label: 'More people know us', icon: 'Eye' },
          { value: 'followers', label: 'More followers', icon: 'Heart' },
          { value: 'sales', label: 'More sales', icon: 'TrendingUp' },
        ],
      },
      businessTypeField,
      contentLanguageField,
      businessNameField,
      deadlineField,
    ],
  },
  {
    key: 'BRANDING',
    title: 'Branding & Logo',
    shortTitle: 'Branding',
    description: 'Logo, visiting card, letterhead, shop board and a complete social media kit.',
    icon: 'Palette',
    color: '#0EA5E9',
    fields: [
      {
        key: 'items',
        label: 'What do you need?',
        type: 'multi',
        required: true,
        options: [
          { value: 'logo', label: 'Logo', icon: 'Shapes' },
          { value: 'visiting_card', label: 'Visiting card', icon: 'IdCard' },
          { value: 'letterhead', label: 'Letterhead', icon: 'FileText' },
          { value: 'social_kit', label: 'Social media kit', icon: 'LayoutGrid' },
          { value: 'shop_board', label: 'Shop name board', icon: 'RectangleHorizontal' },
        ],
      },
      {
        key: 'style',
        label: 'Which style do you like?',
        type: 'chips',
        options: [
          { value: 'modern', label: 'Modern', icon: 'Sparkles' },
          { value: 'traditional', label: 'Traditional', icon: 'Landmark' },
          { value: 'colorful', label: 'Colourful', icon: 'Palette' },
          { value: 'simple', label: 'Simple / Clean', icon: 'Minus' },
          { value: 'premium', label: 'Premium / Luxury', icon: 'Crown' },
        ],
      },
      businessTypeField,
      businessNameField,
      deadlineField,
    ],
  },
  {
    key: 'REELS_VIDEO',
    title: 'Reels & Video',
    shortTitle: 'Reels & video',
    description: 'Instagram reels, product videos, shop tours and festival videos with voice-over.',
    icon: 'Clapperboard',
    color: '#EA580C',
    fields: [
      {
        key: 'videoType',
        label: 'What kind of video?',
        type: 'chips',
        required: true,
        options: [
          { value: 'product', label: 'Product promo', icon: 'Package' },
          { value: 'shop_tour', label: 'Shop tour', icon: 'Store' },
          { value: 'testimonial', label: 'Customer review', icon: 'MessageSquareQuote' },
          { value: 'festival', label: 'Festival wishes', icon: 'Sparkles' },
          { value: 'explainer', label: 'Explain my service', icon: 'Presentation' },
        ],
      },
      {
        key: 'length',
        label: 'How long?',
        type: 'chips',
        options: [
          { value: '15s', label: '15 seconds' },
          { value: '30s', label: '30 seconds' },
          { value: '60s', label: '1 minute' },
          { value: '2m', label: '2 minutes' },
        ],
      },
      {
        key: 'footage',
        label: 'Videos / photos',
        type: 'chips',
        options: [
          { value: 'i_will_share', label: 'I will send my videos', icon: 'Upload' },
          { value: 'stock', label: 'Use ready-made videos', icon: 'Film' },
          { value: 'need_shoot', label: 'Need a video shoot', icon: 'Video' },
        ],
      },
      {
        key: 'voiceOver',
        label: 'Voice-over?',
        type: 'chips',
        options: [
          { value: 'yes', label: 'Yes, add voice', icon: 'Mic' },
          { value: 'music_only', label: 'Music only', icon: 'Music' },
        ],
      },
      contentLanguageField,
      businessNameField,
      deadlineField,
    ],
  },
  {
    key: 'ADS_LEADS',
    title: 'Ads & Lead Generation',
    shortTitle: 'Ads & leads',
    description: 'Run Facebook, Instagram and Google ads that bring calls, WhatsApp messages and visits.',
    icon: 'Target',
    color: '#16A34A',
    fields: [
      {
        key: 'adPlatform',
        label: 'Where should ads run?',
        type: 'multi',
        required: true,
        options: [
          { value: 'meta', label: 'Facebook & Instagram', icon: 'Facebook' },
          { value: 'google', label: 'Google', icon: 'Search' },
          { value: 'youtube', label: 'YouTube', icon: 'Youtube' },
        ],
      },
      {
        key: 'adGoal',
        label: 'What should customers do?',
        type: 'chips',
        required: true,
        options: [
          { value: 'calls', label: 'Call me', icon: 'Phone' },
          { value: 'whatsapp', label: 'WhatsApp me', icon: 'MessageCircle' },
          { value: 'visit_store', label: 'Visit my shop', icon: 'MapPin' },
          { value: 'website', label: 'Open my website', icon: 'Globe' },
          { value: 'form', label: 'Fill a form', icon: 'ClipboardList' },
        ],
      },
      {
        key: 'dailyBudget',
        label: 'Daily ad budget',
        type: 'chips',
        options: [
          { value: '300', label: '₹300 / day' },
          { value: '500', label: '₹500 / day' },
          { value: '1000', label: '₹1,000 / day' },
          { value: 'custom', label: 'Talk to me' },
        ],
      },
      {
        key: 'area',
        label: 'Which area?',
        type: 'chips',
        options: [
          { value: 'nearby', label: 'Near my shop (5 km)', icon: 'MapPin' },
          { value: 'city', label: 'My city', icon: 'Building' },
          { value: 'state', label: 'My state', icon: 'Map' },
          { value: 'india', label: 'All India', icon: 'Globe' },
        ],
      },
      businessTypeField,
      businessNameField,
      deadlineField,
    ],
  },
  {
    key: 'WEBSITES_APPS',
    title: 'Websites & Apps',
    shortTitle: 'Websites',
    description: 'Business websites, online stores, booking sites and mobile apps.',
    icon: 'Globe',
    color: '#4F46E5',
    fields: [
      {
        key: 'siteType',
        label: 'What do you need?',
        type: 'chips',
        required: true,
        options: [
          { value: 'business_site', label: 'Business website', icon: 'Globe' },
          { value: 'online_store', label: 'Online store', icon: 'ShoppingCart' },
          { value: 'booking', label: 'Booking website', icon: 'CalendarCheck' },
          { value: 'mobile_app', label: 'Mobile app', icon: 'Smartphone' },
          { value: 'fix_existing', label: 'Fix my website', icon: 'Wrench' },
        ],
      },
      {
        key: 'features',
        label: 'Must have',
        type: 'multi',
        options: [
          { value: 'whatsapp_button', label: 'WhatsApp button', icon: 'MessageCircle' },
          { value: 'payments', label: 'Online payments', icon: 'CreditCard' },
          { value: 'gallery', label: 'Photo gallery', icon: 'Images' },
          { value: 'booking', label: 'Appointments', icon: 'CalendarCheck' },
          { value: 'location', label: 'Google map', icon: 'MapPin' },
        ],
      },
      businessTypeField,
      businessNameField,
      deadlineField,
    ],
  },
  {
    key: 'OTHER',
    title: 'Something else',
    shortTitle: 'Other',
    description: 'Tell us in your own words and DDS will find the right freelancer.',
    icon: 'HelpCircle',
    color: '#64748B',
    fields: [businessTypeField, businessNameField, deadlineField],
  },
];

export function getCategoryDefinition(key: string): ServiceCategoryDefinition | undefined {
  return SERVICE_CATEGORIES.find((c) => c.key === key);
}

export function isServiceCategory(key: unknown): key is ServiceCategoryKey {
  return typeof key === 'string' && SERVICE_CATEGORIES.some((c) => c.key === key);
}

/** Turn the chosen answers into readable lines, used in order summaries and AI prompts. */
export function describeAnswers(category: ServiceCategoryKey, answers: Record<string, string | string[]>): string[] {
  const def = getCategoryDefinition(category);
  if (!def) return [];
  const lines: string[] = [];
  for (const field of def.fields) {
    const raw = answers[field.key];
    if (raw === undefined || raw === null || (Array.isArray(raw) && raw.length === 0) || raw === '') continue;
    const values = Array.isArray(raw) ? raw : [raw];
    const labels = values.map((v) => field.options?.find((o) => o.value === v)?.label || String(v));
    lines.push(`${field.label}: ${labels.join(', ')}`);
  }
  return lines;
}

/** Keep only answers that match the category's fields and allowed options. */
export function sanitizeAnswers(
  category: ServiceCategoryKey,
  input: unknown
): Record<string, string | string[]> {
  const def = getCategoryDefinition(category);
  const out: Record<string, string | string[]> = {};
  if (!def || !input || typeof input !== 'object') return out;
  const src = input as Record<string, unknown>;
  for (const field of def.fields) {
    const raw = src[field.key];
    if (raw === undefined || raw === null) continue;
    if (field.type === 'text') {
      const v = String(raw).trim().slice(0, 200);
      if (v) out[field.key] = v;
    } else if (field.type === 'number') {
      const n = Number(raw);
      if (Number.isFinite(n)) out[field.key] = String(n);
    } else if (field.type === 'chips') {
      const v = String(Array.isArray(raw) ? raw[0] : raw);
      if (field.options?.some((o) => o.value === v)) out[field.key] = v;
    } else if (field.type === 'multi') {
      const arr = (Array.isArray(raw) ? raw : [raw]).map(String);
      const valid = arr.filter((v) => field.options?.some((o) => o.value === v));
      if (valid.length) out[field.key] = Array.from(new Set(valid));
    }
  }
  return out;
}

/**
 * DDS packages from DDS_Expo_Credit_System_Proposal (Credit Calculator sheet).
 * Only service, billing basis, price, price type and notes are used — not the credit columns.
 * Delivery days and revisions are starting values that the admin can change in the Services tab.
 */
export function defaultPackages(): Omit<ServicePackage, 'id' | 'createdAt' | 'updatedAt'>[] {
  return [
    {
      slug: 'flyer-design',
      title: 'Flyer Design',
      category: 'FLYERS_DESIGN',
      billingBasis: 'Per design',
      price: 300,
      priceType: 'Starting price',
      notes: 'Includes 4 revisions.',
      includes: ['1 flyer design', '4 revisions', 'Print and social media sizes'],
      deliveryDays: 2,
      revisions: 4,
      isDDSProduct: true,
      isActive: true,
      sortOrder: 1,
    },
    {
      slug: 'social-media-marketing-package',
      title: 'Social Media Marketing Package',
      category: 'SOCIAL_MEDIA',
      billingBasis: 'Per month',
      price: 6500,
      priceType: 'Monthly package',
      notes: '12 flyers + 4 reels every month, including GST.',
      includes: ['12 flyers per month', '4 reels per month', 'Posting plan'],
      deliveryDays: 3,
      revisions: 2,
      isDDSProduct: true,
      isActive: true,
      sortOrder: 2,
    },
    {
      slug: 'complete-social-media-branding-kit',
      title: 'Complete Social Media Branding Kit',
      category: 'BRANDING',
      billingBasis: 'One-time',
      price: 10000,
      priceType: 'Special offer',
      notes: 'Package offer price.',
      includes: ['Logo', 'Profile and cover designs', 'Post templates', 'Brand colours and fonts'],
      deliveryDays: 7,
      revisions: 3,
      isDDSProduct: true,
      isActive: true,
      sortOrder: 3,
    },
    {
      slug: '360-design-package',
      title: '360 Design Package',
      category: 'FLYERS_DESIGN',
      billingBasis: 'Yearly',
      price: 18000,
      priceType: 'Yearly offer',
      notes: 'Yearly package price.',
      includes: ['Designs for the whole year', 'Festival and offer posts', 'Priority support'],
      deliveryDays: 3,
      revisions: 2,
      isDDSProduct: true,
      isActive: true,
      sortOrder: 4,
    },
    {
      slug: '52-reels-package',
      title: '52 Reels Package',
      category: 'REELS_VIDEO',
      billingBasis: 'Yearly',
      price: 26000,
      priceType: 'Yearly offer',
      notes: 'One reel every week for a year.',
      includes: ['52 reels in a year', 'Editing, music and captions'],
      deliveryDays: 5,
      revisions: 2,
      isDDSProduct: true,
      isActive: true,
      sortOrder: 5,
    },
    {
      slug: 'lead-generation-starter',
      title: 'Lead Generation – Starter Plan',
      category: 'ADS_LEADS',
      billingBasis: 'Ad budget per day',
      price: 300,
      priceType: 'Daily ad budget',
      notes: '₹300 per day is the ad budget. Service charge of ₹3,500 is separate (billing period to be confirmed).',
      includes: ['Ad setup on Facebook & Instagram', 'Lead form or WhatsApp button', 'Weekly report'],
      deliveryDays: 2,
      revisions: 1,
      isDDSProduct: true,
      isActive: true,
      sortOrder: 6,
    },
    {
      slug: 'lead-generation-growth',
      title: 'Lead Generation – Growth Plan',
      category: 'ADS_LEADS',
      billingBasis: 'Ad budget per day',
      price: 500,
      priceType: 'Daily ad budget',
      notes: '₹500 per day is the ad budget. Service charge of ₹3,500 is separate (billing period to be confirmed).',
      includes: ['Ad setup on Facebook & Instagram', 'Lead form or WhatsApp button', 'Weekly report'],
      deliveryDays: 2,
      revisions: 1,
      isDDSProduct: true,
      isActive: true,
      sortOrder: 7,
    },
    {
      slug: 'lead-generation-premium',
      title: 'Lead Generation – Premium Plan',
      category: 'ADS_LEADS',
      billingBasis: 'Ad budget per day',
      price: 1000,
      priceType: 'Daily ad budget',
      notes: '₹1,000 per day is the ad budget. Service charge of ₹3,500 is separate (billing period to be confirmed).',
      includes: ['Ads on Facebook, Instagram and Google', 'Lead form or WhatsApp button', 'Weekly report'],
      deliveryDays: 2,
      revisions: 1,
      isDDSProduct: true,
      isActive: true,
      sortOrder: 8,
    },
    {
      slug: 'one-week-free-ad-campaign',
      title: '1 Week Free Ad Campaign',
      category: 'ADS_LEADS',
      billingBasis: 'Promotional offer',
      price: 0,
      priceType: 'Free offer',
      notes: 'Free trial campaign. Terms will be confirmed by the DDS team.',
      includes: ['1 week ad campaign', 'Setup by DDS'],
      deliveryDays: 2,
      revisions: 0,
      isDDSProduct: true,
      isActive: true,
      sortOrder: 9,
    },
  ];
}
