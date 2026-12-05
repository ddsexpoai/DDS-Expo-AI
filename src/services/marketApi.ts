// Client for the DDS Expo marketplace API (/api/market): services, orders, verification.

const TOKEN_KEY = 'ddsexpo_token';

function headers(json = true): Record<string, string> {
  const token = localStorage.getItem(TOKEN_KEY);
  const h: Record<string, string> = {};
  if (json) h['Content-Type'] = 'application/json';
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

export class MarketApiError extends Error {
  code?: string;
  status?: number;
  missing?: string[];
  voiceNote?: { id: string; token: string };
}

async function request<T = any>(url: string, init: RequestInit = {}): Promise<{ data: T; message?: string }> {
  const res = await fetch(url, { credentials: 'include', ...init });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // non-JSON
  }
  if (!res.ok || !json?.success) {
    const err = new MarketApiError(json?.message || `Request failed (${res.status})`);
    err.code = json?.code;
    err.status = res.status;
    err.missing = json?.missing;
    err.voiceNote = json?.voiceNote || undefined;
    throw err;
  }
  return { data: json.data as T, message: json.message };
}

const get = <T,>(url: string) => request<T>(url, { headers: headers(false) });
const send = <T,>(url: string, method: string, body?: unknown) =>
  request<T>(url, { method, headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) });

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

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
  type: 'chips' | 'multi' | 'text' | 'number';
  options?: ServiceFieldOption[];
  required?: boolean;
  hint?: string;
}

export interface ServiceCategory {
  key: ServiceCategoryKey;
  title: string;
  shortTitle: string;
  description: string;
  icon: string;
  color: string;
  fields: ServiceField[];
}

/** A DDS package as the public sees it: what is included. Prices are discussed by the DDS team on a call. */
export interface ServicePackage {
  id: string;
  slug: string;
  title: string;
  category: ServiceCategoryKey;
  /** "Every month", "For one year" … (not a price) */
  frequency?: string;
  /** Admin only (kept for the DDS team's records; never shown on the website) */
  billingBasis?: string;
  price?: number;
  priceType?: string;
  notes?: string;
  includes: string[];
  deliveryDays: number;
  revisions: number;
  isDDSProduct: boolean;
  isActive: boolean;
  sortOrder: number;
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

export interface FileRef {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  url: string;
}

export interface OrderEvent {
  id: string;
  type: 'STATUS' | 'NOTE' | 'ISSUE' | 'ASSIGNMENT' | 'PRICE';
  status?: OrderStatus;
  title: string;
  detail?: string;
  byRole: 'CUSTOMER' | 'FREELANCER' | 'ADMIN' | 'SYSTEM';
  byName?: string;
  at: string;
  internal?: boolean;
}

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

export const TEAM_CONTACT_LABEL: Record<TeamContactStatus, string> = {
  WAITING: 'Waiting for our call',
  CONTACTED: 'Spoke with the DDS team',
  CONFIRMED: 'Confirmed with the DDS team',
  NOT_REACHABLE: 'Could not reach you',
};

export interface FreelancerCard {
  id: string;
  name: string;
  avatarUrl: string | null;
  city: string | null;
  languages: string[];
  experienceYears: number | null;
  isVerified: boolean;
  verifiedSince: string | null;
  activeOrders: number;
  completedOrders: number;
  reviewCount: number;
  averageRating: number | null;
  onTimeRate: number | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone?: string | null;
  packageId?: string;
  packageTitle?: string;
  category: ServiceCategoryKey;
  categoryTitle: string;
  title: string;
  answers: Record<string, string | string[]>;
  answerLines: string[];
  description: string;
  voiceTranscript?: string;
  language?: string;
  attachments: FileRef[];
  voiceNote?: FileRef | null;
  contact: Partial<OrderContact> | null;
  teamContact: { status: TeamContactStatus; at?: string; byName?: string; note?: string };
  frequency?: string;
  freelancerId?: string;
  freelancerName?: string;
  freelancer: FreelancerCard | null;
  freelancerPhone?: string | null;
  customerCard: { name: string; city: string | null };
  assignedAt?: string;
  acceptBy?: string;
  status: OrderStatus;
  events: OrderEvent[];
  messages: Array<{
    id: string;
    senderId: string;
    senderRole: OrderEvent['byRole'];
    senderName: string;
    text: string;
    files: FileRef[];
    at: string;
  }>;
  deliveries: Array<{ id: string; version: number; message: string; links: string[]; files: FileRef[]; at: string }>;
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
  viewerRole: 'CUSTOMER' | 'FREELANCER' | 'ADMIN';
}

/** What a customer without an account sees from the tracking link. */
export interface TrackedOrder {
  id: string;
  orderNumber: string;
  title: string;
  category: ServiceCategoryKey;
  categoryTitle: string;
  packageTitle?: string;
  status: OrderStatus;
  teamContact: { status: TeamContactStatus; at?: string };
  contact: { name: string; businessName: string } | null;
  answerLines: string[];
  description: string;
  events: OrderEvent[];
  freelancer: { name: string } | null;
  promisedBy?: string;
  deliveredAt?: string;
  acknowledgedAt?: string;
  revisionsAllowed: number;
  revisionsUsed: number;
  frequency?: string;
  cancelledReason?: string;
  createdAt: string;
  updatedAt: string;
  viewerRole: 'GUEST';
}

export type KycStatus = 'NOT_SUBMITTED' | 'SUBMITTED' | 'INTERVIEW_SCHEDULED' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED';

export interface Kyc {
  userId: string;
  status: KycStatus;
  statusLabel: string;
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
  submittedAt?: string;
  messageToFreelancer?: string;
  interview?: { at: string; mode: 'PHONE' | 'VIDEO' | 'IN_PERSON'; note?: string };
  history: Array<{ at: string; byName: string; action: string; note?: string }>;
  reviewedAt?: string;
  reviewedBy?: string;
  files: {
    aadhaarFront: FileRef | null;
    aadhaarBack: FileRef | null;
    selfie: FileRef | null;
    pan: FileRef | null;
    samples: FileRef[];
  };
  canEdit?: boolean;
  // admin-only
  adminNotes?: Array<{ id: string; byName: string; text: string; at: string }>;
  email?: string | null;
  accountPhone?: string | null;
  joinedAt?: string | null;
  isSuspended?: boolean;
  stats?: { activeOrders: number; completedOrders: number; reviewCount: number; averageRating: number | null; onTimeRate: number | null };
}

export interface VoiceFillResult {
  category: ServiceCategoryKey;
  categoryTitle: string;
  answers: Record<string, string | string[]>;
  filledKeys: string[];
  title: string;
  description: string;
  readBack: string;
  /** slug of the DDS package that fits what they said, if any */
  suggestedPackage?: string | null;
  transcript: string;
  transcribedBy?: 'gemini' | 'browser' | 'typed' | '';
  detectedLanguage: string;
  /** true when the words were saved but the form could not be filled automatically */
  partial?: boolean;
  problem?: { code: string; message: string } | null;
  voiceNote?: { id: string; token: string; playbackUrl?: string } | null;
}

// ---------------------------------------------------------------------------
// Calls
// ---------------------------------------------------------------------------

export const marketApi = {
  catalog: () => get<{ categories: ServiceCategory[]; packages: ServicePackage[] }>('/api/market/catalog').then((r) => r.data),
  publicStats: () =>
    get<{ verifiedFreelancers: number; completedOrders: number; activeOrders: number }>('/api/market/public-stats').then((r) => r.data),

  async voiceFill(input: { audio?: Blob; text?: string; browserTranscript?: string; category?: string; language?: string }): Promise<VoiceFillResult> {
    const form = new FormData();
    if (input.audio) {
      const t = input.audio.type;
      const ext = t.includes('wav') ? 'wav' : t.includes('mp4') ? 'm4a' : t.includes('ogg') ? 'ogg' : 'webm';
      form.append('audio', input.audio, `voice.${ext}`);
      form.append('consent', 'true');
    }
    if (input.text) form.append('text', input.text);
    if (input.browserTranscript) form.append('browserTranscript', input.browserTranscript);
    form.append('category', input.category || 'AUTO');
    if (input.language) form.append('language', input.language);
    const r = await request<VoiceFillResult>('/api/market/voice-fill', { method: 'POST', headers: headers(false), body: form });
    return r.data;
  },

  async uploadOrderFile(file: File): Promise<FileRef> {
    const form = new FormData();
    form.append('file', file);
    return (await request<FileRef>('/api/market/files', { method: 'POST', headers: headers(false), body: form })).data;
  },

  async uploadKycFile(file: File): Promise<FileRef> {
    const form = new FormData();
    form.append('file', file);
    return (await request<FileRef>('/api/market/kyc/files', { method: 'POST', headers: headers(false), body: form })).data;
  },

  placeOrder: (body: {
    packageId?: string;
    category: ServiceCategoryKey;
    answers: Record<string, string | string[]>;
    description?: string;
    voiceTranscript?: string;
    language?: string;
    title?: string;
    contact: OrderContact;
    acceptTerms: boolean;
    attachmentFileIds?: string[];
    voiceNoteId?: string;
    voiceNoteToken?: string;
  }) => send<(Order | TrackedOrder) & { trackUrl: string }>('/api/market/orders', 'POST', body),

  track: (orderNumber: string, key: string) =>
    get<TrackedOrder>(`/api/market/track/${encodeURIComponent(orderNumber)}?key=${encodeURIComponent(key)}`).then((r) => r.data),

  myOrders: () => get<Order[]>('/api/market/orders').then((r) => r.data),
  order: (id: string) => get<Order>(`/api/market/orders/${id}`).then((r) => r.data),
  message: (id: string, text: string, fileIds: string[] = []) => send<Order>(`/api/market/orders/${id}/messages`, 'POST', { text, fileIds }),
  acknowledge: (id: string) => send<Order>(`/api/market/orders/${id}/acknowledge`, 'POST', {}),
  revision: (id: string, note: string) => send<Order>(`/api/market/orders/${id}/revision`, 'POST', { note }),
  review: (id: string, stars: number, comment: string) => send<Order>(`/api/market/orders/${id}/review`, 'POST', { stars, comment }),
  reportIssue: (id: string, text: string) => send<Order>(`/api/market/orders/${id}/issue`, 'POST', { text }),
  cancel: (id: string, reason: string) => send<Order>(`/api/market/orders/${id}/cancel`, 'POST', { reason }),
  accept: (id: string) => send<Order>(`/api/market/orders/${id}/accept`, 'POST', {}),
  decline: (id: string, reason: string) => send<null>(`/api/market/orders/${id}/decline`, 'POST', { reason }),
  start: (id: string) => send<Order>(`/api/market/orders/${id}/start`, 'POST', {}),
  deliver: (id: string, body: { message: string; fileIds: string[]; links: string[] }) =>
    send<Order>(`/api/market/orders/${id}/deliver`, 'POST', body),

  myKyc: () => get<Kyc>('/api/market/kyc/me').then((r) => r.data),
  saveKyc: (body: Partial<Kyc>) => send<Kyc>('/api/market/kyc/me', 'PUT', body),
  submitKyc: () => send<Kyc>('/api/market/kyc/me/submit', 'POST', { consent: true }),

  admin: {
    orders: (q: { status?: string; attention?: boolean } = {}) => {
      const p = new URLSearchParams();
      if (q.status) p.set('status', q.status);
      if (q.attention) p.set('attention', 'true');
      return get<Order[]>(`/api/market/admin/orders?${p.toString()}`).then((r) => r.data);
    },
    candidates: (id: string) =>
      get<Array<{ userId: string; name: string; activeOrders: number; completedOrders: number; averageRating: number | null; onTimeRate: number | null; score: number }>>(
        `/api/market/admin/orders/${id}/candidates`
      ).then((r) => r.data),
    assign: (id: string, freelancerId: string) => send<Order>(`/api/market/admin/orders/${id}/assign`, 'POST', { freelancerId }),
    teamContact: (id: string, status: TeamContactStatus, note: string) =>
      send<Order>(`/api/market/admin/orders/${id}/team-contact`, 'POST', { status, note }),
    resolve: (id: string, resolution: string) => send<Order>(`/api/market/admin/orders/${id}/resolve`, 'POST', { resolution }),
    note: (id: string, text: string) => send<Order>(`/api/market/admin/orders/${id}/note`, 'POST', { text }),
    cancel: (id: string, reason: string) => send<Order>(`/api/market/admin/orders/${id}/cancel`, 'POST', { reason }),
    kycList: (status?: string) => get<Kyc[]>(`/api/market/admin/kyc${status ? `?status=${status}` : ''}`).then((r) => r.data),
    kyc: (userId: string) => get<Kyc>(`/api/market/admin/kyc/${userId}`).then((r) => r.data),
    decide: (userId: string, decision: 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED', message: string) =>
      send<Kyc>(`/api/market/admin/kyc/${userId}/decision`, 'POST', { decision, message }),
    interview: (userId: string, at: string, mode: string, note: string) =>
      send<Kyc>(`/api/market/admin/kyc/${userId}/interview`, 'POST', { at, mode, note }),
    kycNote: (userId: string, text: string, kind: 'NOTE' | 'CALL') => send<Kyc>(`/api/market/admin/kyc/${userId}/notes`, 'POST', { text, kind }),
    people: (kind: 'customers' | 'freelancers', q = '') =>
      get<any[]>(`/api/market/admin/people?kind=${kind}&q=${encodeURIComponent(q)}`).then((r) => r.data),
    packages: () => get<ServicePackage[]>('/api/market/admin/packages').then((r) => r.data),
    createAccount: (input: { role: 'ADMIN' | 'CUSTOMER' | 'FREELANCER'; firstName: string; lastName: string; email: string; phone: string; businessName?: string }) =>
      send<{ user: { id: string; email: string; role: string }; temporaryPassword: string; signInAt: string }>('/api/market/admin/accounts', 'POST', input),
    supabaseSync: () => send<{ written: number; removed: number }>('/api/market/admin/supabase/sync', 'POST', {}),
    schemaSql: async () => {
      const r = await fetch('/api/market/admin/supabase/schema.sql', { credentials: 'include', headers: headers(false) });
      if (!r.ok) throw new Error('Could not load the SQL');
      return r.text();
    },
    systemCheck: (ai = true) =>
      get<{ checkedAt: string; items: Array<{ key: string; label: string; status: 'ok' | 'warn' | 'fail' | 'off'; detail: string; fix?: string; ms?: number }> }>(
        `/api/market/admin/system-check?ai=${ai}`
      ).then((r) => r.data),
    savePackage: (pkg: Partial<ServicePackage>) =>
      pkg.id ? send<ServicePackage>(`/api/market/admin/packages/${pkg.id}`, 'PUT', pkg) : send<ServicePackage>('/api/market/admin/packages', 'POST', pkg),
  },
};

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------


export function formatDay(iso?: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Monthly or yearly work (deliveries keep coming) */
export function isRecurring(frequency?: string): boolean {
  return Boolean(frequency && /month|year/i.test(frequency));
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PLACED: 'Order placed',
  ASSIGNED: 'Freelancer found',
  ACCEPTED: 'Accepted',
  IN_PROGRESS: 'Work in progress',
  DELIVERED: 'Delivered',
  REVISION_REQUESTED: 'Changes requested',
  COMPLETED: 'Received',
  CANCELLED: 'Cancelled',
};

export const KYC_STATUS_LABEL: Record<KycStatus, string> = {
  NOT_SUBMITTED: 'Not submitted',
  SUBMITTED: 'Waiting for check',
  INTERVIEW_SCHEDULED: 'Interview scheduled',
  CHANGES_REQUESTED: 'Changes requested',
  APPROVED: 'Verified',
  REJECTED: 'Not approved',
};

/** Icon and colour for each service, matching the server catalog (used where the catalog is not loaded). */
export const CATEGORY_LOOK: Record<ServiceCategoryKey, { icon: string; color: string }> = {
  FLYERS_DESIGN: { icon: 'Image', color: '#7C3AED' },
  SOCIAL_MEDIA: { icon: 'Megaphone', color: '#DB2777' },
  BRANDING: { icon: 'Palette', color: '#0EA5E9' },
  REELS_VIDEO: { icon: 'Clapperboard', color: '#EA580C' },
  ADS_LEADS: { icon: 'Target', color: '#16A34A' },
  WEBSITES_APPS: { icon: 'Globe', color: '#4F46E5' },
  OTHER: { icon: 'HelpCircle', color: '#64748B' },
};
