// Types for the DDS Expo marketplace: service packages, orders with live tracking,
// and freelancer identity verification (KYC).

export type ServiceCategoryKey =
  | 'FLYERS_DESIGN'
  | 'SOCIAL_MEDIA'
  | 'BRANDING'
  | 'REELS_VIDEO'
  | 'ADS_LEADS'
  | 'WEBSITES_APPS'
  | 'OTHER';

export interface ServiceFieldOption {
  value: string;
  label: string;
  icon?: string;
}

export interface ServiceField {
  key: string;
  label: string;
  /** chips = choose one, multi = choose many, text = short text, number = number */
  type: 'chips' | 'multi' | 'text' | 'number';
  options?: ServiceFieldOption[];
  required?: boolean;
  hint?: string;
}

export interface ServiceCategoryDefinition {
  key: ServiceCategoryKey;
  title: string;
  shortTitle: string;
  description: string;
  icon: string;
  color: string;
  fields: ServiceField[];
}

export interface ServicePackage {
  id: string;
  slug: string;
  title: string;
  category: ServiceCategoryKey;
  billingBasis: string;
  price: number;
  priceType: string;
  notes: string;
  includes: string[];
  /** Days to the first delivery (for monthly / yearly packages) or full delivery */
  deliveryDays: number;
  revisions: number;
  isDDSProduct: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'PLACED'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'IN_PROGRESS'
  | 'DELIVERED'
  | 'REVISION_REQUESTED'
  | 'COMPLETED'
  | 'CANCELLED';

export type OrderActorRole = 'CUSTOMER' | 'FREELANCER' | 'ADMIN' | 'SYSTEM';

export interface OrderEvent {
  id: string;
  type: 'STATUS' | 'NOTE' | 'ISSUE' | 'ASSIGNMENT' | 'PRICE';
  status?: OrderStatus;
  title: string;
  detail?: string;
  byRole: OrderActorRole;
  byName?: string;
  at: string;
  /** Seen only by the DDS team */
  internal?: boolean;
}

export interface OrderMessage {
  id: string;
  senderId: string;
  senderRole: OrderActorRole;
  senderName: string;
  text: string;
  fileIds: string[];
  at: string;
}

export interface OrderDelivery {
  id: string;
  version: number;
  message: string;
  fileIds: string[];
  links: string[];
  at: string;
}

/** How the DDS team reaches the customer. Prices are discussed on that call, never on the website. */
export interface OrderContact {
  name: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  businessName: string;
  businessType?: string;
  city?: string;
  bestTime?: string;
}

export type TeamContactStatus = 'WAITING' | 'CONTACTED' | 'CONFIRMED' | 'NOT_REACHABLE';

export interface OrderDocument {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  contact?: OrderContact;
  /** DDS team call: WAITING → CONTACTED → CONFIRMED (then work starts). */
  teamContact?: { status: TeamContactStatus; at?: string; byName?: string; note?: string };
  packageId?: string;
  packageTitle?: string;
  category: ServiceCategoryKey;
  title: string;
  answers: Record<string, string | string[]>;
  description: string;
  voiceTranscript?: string;
  /** The customer's own voice note, kept so the freelancer and DDS can listen to it */
  voiceNoteFileId?: string;
  language?: string;
  attachmentFileIds: string[];
  /** null = price to be confirmed by DDS */
  price: number | null;
  billingBasis: string;
  priceNote: string;
  freelancerId?: string;
  freelancerName?: string;
  assignedAt?: string;
  acceptBy?: string;
  declinedFreelancerIds: string[];
  status: OrderStatus;
  events: OrderEvent[];
  messages: OrderMessage[];
  deliveries: OrderDelivery[];
  deliveryDays: number;
  promisedBy?: string;
  revisionsAllowed: number;
  revisionsUsed: number;
  deliveredAt?: string;
  acknowledgedAt?: string;
  autoCompleted?: boolean;
  deliveredOnTime?: boolean;
  rating?: { stars: number; comment: string; at: string };
  issue?: { open: boolean; text: string; at: string; resolvedAt?: string; resolution?: string };
  needsAdminAttention: boolean;
  cancelledReason?: string;
  createdAt: string;
  updatedAt: string;
}

export type KycStatus =
  | 'NOT_SUBMITTED'
  | 'SUBMITTED'
  | 'INTERVIEW_SCHEDULED'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED';

export interface KycNote {
  id: string;
  byId: string;
  byName: string;
  text: string;
  at: string;
}

export interface KycHistoryItem {
  at: string;
  byName: string;
  action: string;
  note?: string;
}

export interface FreelancerKycDocument {
  userId: string;
  status: KycStatus;
  fullName: string;
  phone: string;
  whatsapp?: string;
  city: string;
  state: string;
  serviceCategories: ServiceCategoryKey[];
  languages: string[];
  experienceYears: number;
  about: string;
  portfolioLinks: string[];
  aadhaarLast4: string;
  aadhaarFrontFileId?: string;
  aadhaarBackFileId?: string;
  selfieFileId?: string;
  panFileId?: string;
  sampleWorkFileIds: string[];
  consentAt?: string;
  submittedAt?: string;
  messageToFreelancer?: string;
  interview?: { at: string; mode: 'PHONE' | 'VIDEO' | 'IN_PERSON'; note?: string };
  adminNotes: KycNote[];
  history: KycHistoryItem[];
  reviewedAt?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}
