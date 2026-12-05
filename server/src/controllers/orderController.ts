import crypto from 'crypto';
import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { db } from '../models/db';
import { marketStore } from '../models/marketStore';
import { sqliteStore } from '../models/sqliteStore';
import {
  SERVICE_CATEGORIES,
  describeAnswers,
  getCategoryDefinition,
  isServiceCategory,
  sanitizeAnswers,
} from '../services/market/catalog';
import {
  addDays,
  assignFreelancer,
  autoAssign,
  broadcastOrder,
  freelancerOrderStats,
  notify,
  pushEvent,
  notifyAdmins,
  rankFreelancersForOrder,
  refreshOrder,
  setStatus,
} from '../services/market/orderEngine';
import { OrderActorRole, OrderContact, OrderDocument, ServiceCategoryKey, ServicePackage, TeamContactStatus } from '../types/market';
import { UserDocument } from '../types';
import { verifyVoiceNoteToken } from './voiceFillController';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function actorRole(user: UserDocument): OrderActorRole {
  if (user.role === 'ADMIN') return 'ADMIN';
  if (user.role === 'FREELANCER') return 'FREELANCER';
  return 'CUSTOMER';
}

function fullName(user: UserDocument): string {
  return `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
}

function canView(order: OrderDocument, user: UserDocument): boolean {
  if (user.role === 'ADMIN') return true;
  if (order.customerId === user.id) return true;
  return Boolean(order.freelancerId && order.freelancerId === user.id);
}

const PHONE_RE = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

/** Keep contact details inside DDS so both sides stay protected. Admins see everything. */
function maskContacts(text: string): { text: string; masked: boolean } {
  let masked = false;
  const out = text
    .replace(PHONE_RE, () => {
      masked = true;
      return '[number hidden by DDS]';
    })
    .replace(EMAIL_RE, () => {
      masked = true;
      return '[email hidden by DDS]';
    });
  return { text: out, masked };
}

function fileView(fileId: string) {
  const f = sqliteStore.getProtectedFileById(fileId);
  if (!f) return null;
  return { id: f.id, name: f.originalName, mimeType: f.mimeType, sizeBytes: f.sizeBytes, url: `/api/files/${f.id}` };
}

function freelancerCard(userId?: string) {
  if (!userId) return null;
  const user = db.findUserById(userId);
  if (!user) return null;
  const kyc = marketStore.getKyc(userId);
  const stats = freelancerOrderStats(userId);
  return {
    id: user.id,
    name: fullName(user),
    avatarUrl: user.avatarUrl || user.profileImage || null,
    city: kyc?.city || null,
    languages: kyc?.languages || [],
    experienceYears: kyc?.experienceYears ?? null,
    isVerified: kyc?.status === 'APPROVED',
    verifiedSince: kyc?.status === 'APPROVED' ? kyc.reviewedAt || null : null,
    ...stats,
  };
}

/** Shape an order for the person asking. Phone numbers are only shown to admins. */
function frequencyOf(order: OrderDocument): string | undefined {
  const basis = (order.billingBasis || '').toLowerCase();
  return /month/.test(basis) ? 'Every month' : /year/.test(basis) ? 'For one year' : undefined;
}

function viewFor(order: OrderDocument, user: UserDocument) {
  const isAdmin = user.role === 'ADMIN';
  const isCustomer = order.customerId === user.id;
  const customer = db.findUserById(order.customerId);
  const categoryDef = getCategoryDefinition(order.category);
  const { price: _price, priceNote: _priceNote, billingBasis: _basis, trackingKey: _key, contact, ...rest } = order as OrderDocument & {
    trackingKey?: string;
  };
  return {
    ...rest,
    // Contact details: the customer and the DDS team only. Freelancers see the business name and city.
    contact: isAdmin || isCustomer ? contact || null : contact ? { businessName: contact.businessName, city: contact.city } : null,
    teamContact: isAdmin ? order.teamContact || { status: 'CONFIRMED' } : { ...(order.teamContact || { status: 'CONFIRMED' }), note: undefined },
    events: isAdmin ? order.events : order.events.filter((e) => !e.internal),
    frequency: frequencyOf(order),
    customerPhone: isAdmin ? order.customerPhone || customer?.phone || null : undefined,
    declinedFreelancerIds: isAdmin ? order.declinedFreelancerIds : [],
    categoryTitle: categoryDef?.title || order.category,
    answerLines: describeAnswers(order.category, order.answers),
    attachments: order.attachmentFileIds.map(fileView).filter(Boolean),
    voiceNote: order.voiceNoteFileId ? fileView(order.voiceNoteFileId) : null,
    deliveries: order.deliveries.map((d) => ({ ...d, files: d.fileIds.map(fileView).filter(Boolean) })),
    messages: order.messages.map((m) => ({ ...m, files: m.fileIds.map(fileView).filter(Boolean) })),
    freelancer: freelancerCard(order.freelancerId),
    freelancerPhone: isAdmin && order.freelancerId ? db.findUserById(order.freelancerId)?.phone || null : undefined,
    customerCard: {
      name: isCustomer || isAdmin ? order.customerName : order.customerName.split(' ')[0],
      city: customer ? db.findSellerProfileByUserId(customer.id)?.location || null : null,
    },
    viewerRole: actorRole(user),
  };
}

function loadOrderFor(req: AuthenticatedRequest, res: Response): OrderDocument | null {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Please sign in.' });
    return null;
  }
  const order = marketStore.getOrder(req.params.id);
  if (!order || !canView(order, req.user)) {
    res.status(404).json({ success: false, message: 'Order not found.' });
    return null;
  }
  return refreshOrder(order);
}

function save(order: OrderDocument, res: Response, user: UserDocument, status = 200, message?: string) {
  marketStore.saveOrder(order);
  broadcastOrder(order);
  res.status(status).json({ success: true, message, data: viewFor(order, user) });
}

const DEADLINE_DAYS: Record<string, number> = { urgent: 2, this_week: 5, two_weeks: 14, flexible: 21 };

// ---------------------------------------------------------------------------
// Public catalog
// ---------------------------------------------------------------------------

/** What the public sees of a package: what is included — never a price (the DDS team discusses that on a call). */
export function publicPackage(p: ServicePackage) {
  const basis = (p.billingBasis || '').toLowerCase();
  const frequency = /month/.test(basis) ? 'Every month' : /year/.test(basis) ? 'For one year' : /week/.test(basis) ? 'One week' : undefined;
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    category: p.category,
    includes: p.includes,
    deliveryDays: p.deliveryDays,
    revisions: p.revisions,
    isDDSProduct: p.isDDSProduct,
    sortOrder: p.sortOrder,
    isActive: p.isActive,
    frequency,
  };
}

export function listServiceCatalog(_req: AuthenticatedRequest, res: Response) {
  res.json({ success: true, data: { categories: SERVICE_CATEGORIES, packages: marketStore.listPackages().map(publicPackage) } });
}

export function getServicePackage(req: AuthenticatedRequest, res: Response) {
  const pkg = marketStore.getPackage(req.params.slug);
  if (!pkg || !pkg.isActive) {
    res.status(404).json({ success: false, message: 'Package not found.' });
    return;
  }
  res.json({ success: true, data: { package: publicPackage(pkg), category: getCategoryDefinition(pkg.category) } });
}

/** Public numbers for the home page: only real counts, never invented. */
export function getMarketplacePublicStats(_req: AuthenticatedRequest, res: Response) {
  const orders = marketStore.listOrders();
  res.json({
    success: true,
    data: {
      verifiedFreelancers: marketStore.listKyc(['APPROVED']).length,
      completedOrders: orders.filter((o) => o.status === 'COMPLETED').length,
      activeOrders: orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)).length,
    },
  });
}

// ---------------------------------------------------------------------------
// Customer
// ---------------------------------------------------------------------------

/** Reads and checks the business and contact details the customer typed or said. */
function readContact(body: Record<string, unknown>, user?: UserDocument): { contact?: OrderContact; problem?: string } {
  const c = (body.contact || {}) as Record<string, unknown>;
  const clean = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  const digits = (v: unknown) => String(v ?? '').replace(/[^\d]/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  const contact: OrderContact = {
    name: clean(c.name, 80) || (user ? fullName(user) : ''),
    phone: digits(c.phone || body.phone || user?.phone),
    whatsapp: digits(c.whatsapp) || undefined,
    email: clean(c.email, 160).toLowerCase() || user?.email || undefined,
    businessName: clean(c.businessName, 120),
    businessType: clean(c.businessType, 80) || undefined,
    city: clean(c.city, 80) || undefined,
    bestTime: clean(c.bestTime, 60) || undefined,
  };
  if (!contact.name) return { problem: 'Please tell us your name.' };
  if (!/^[6-9]\d{9}$/.test(contact.phone)) return { problem: 'Please enter a 10-digit mobile number so our team can call you.' };
  if (contact.whatsapp && !/^[6-9]\d{9}$/.test(contact.whatsapp)) return { problem: 'The WhatsApp number should have 10 digits.' };
  if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) return { problem: 'Please check the email address.' };
  if (!contact.businessName) return { problem: 'Please tell us your business or shop name.' };
  return { contact };
}

/**
 * Places an order. Anyone can order — with or without an account. No price and no payment here:
 * the DDS team calls the customer, agrees the details and price, and only then work starts.
 */
export function createOrder(req: AuthenticatedRequest, res: Response) {
  const user = req.user;
  if (user && user.role !== 'SELLER') {
    res.status(403).json({ success: false, message: 'Please sign out of the freelancer or admin account to place an order.' });
    return;
  }
  const body = req.body || {};
  const pkg = body.packageId ? marketStore.getPackage(String(body.packageId)) : null;
  if (body.packageId && (!pkg || !pkg.isActive)) {
    res.status(400).json({ success: false, message: 'This package is no longer available.' });
    return;
  }
  const category: ServiceCategoryKey | null = pkg ? pkg.category : isServiceCategory(body.category) ? body.category : null;
  if (!category) {
    res.status(400).json({ success: false, message: 'Please choose a service.' });
    return;
  }
  if (!body.acceptTerms) {
    res.status(400).json({ success: false, message: 'Please agree to the Terms and Privacy Policy.', code: 'TERMS_REQUIRED' });
    return;
  }
  const def = getCategoryDefinition(category)!;
  const answers = sanitizeAnswers(category, body.answers);
  const description = String(body.description || '').trim().slice(0, 4000);
  const voiceTranscript = String(body.voiceTranscript || '').trim().slice(0, 8000);
  const missing = def.fields.filter((f) => f.required && !answers[f.key]).map((f) => f.label);
  // A voice note, a package or a description can stand in for missing taps: the team calls anyway.
  if (missing.length && !description && !voiceTranscript && !pkg && !body.voiceNoteId) {
    res.status(400).json({ success: false, message: `Please answer: ${missing.join(', ')} — or speak your need.`, missing });
    return;
  }

  const { contact, problem } = readContact(body, user);
  if (!contact) {
    res.status(400).json({ success: false, message: problem, code: 'CONTACT_REQUIRED' });
    return;
  }
  if (user && !user.phone) db.updateUser(user.id, { phone: contact.phone });
  if (user) {
    const profile = db.findSellerProfileByUserId(user.id);
    if (profile && (!profile.location || /'s Team$|'s business$/.test(profile.businessName || ''))) {
      db.updateSellerProfile(user.id, {
        businessName: contact.businessName,
        ...(contact.city && !profile.location ? { location: contact.city } : {}),
      });
    }
  }

  // Only files the signed-in customer uploaded can be attached.
  const attachmentFileIds: string[] = [];
  if (user) {
    for (const id of Array.isArray(body.attachmentFileIds) ? body.attachmentFileIds.slice(0, 10) : []) {
      const f = sqliteStore.getProtectedFileById(String(id));
      if (f && f.ownerId === user.id && (f.scope === 'ORDER_FILE' || f.scope === 'INTAKE_ATTACHMENT')) {
        attachmentFileIds.push(f.id);
      }
    }
  }

  // The customer's voice note (recorded before or after signing in) travels with the order.
  let voiceNoteFileId: string | undefined;
  if (body.voiceNoteId) {
    const vf = sqliteStore.getProtectedFileById(String(body.voiceNoteId));
    if (
      vf &&
      vf.scope === 'VOICE_NOTE' &&
      !vf.orderId &&
      ((user && vf.ownerId === user.id) || (vf.ownerId === 'guest' && verifyVoiceNoteToken(vf.id, body.voiceNoteToken)))
    ) {
      voiceNoteFileId = vf.id;
    }
  }

  const title =
    String(body.title || '').trim().slice(0, 120) || (pkg ? pkg.title : `${def.title} for ${contact.businessName}`);
  const deadline = typeof answers.deadline === 'string' ? answers.deadline : '';
  const deliveryDays = pkg ? pkg.deliveryDays : DEADLINE_DAYS[deadline] || 7;
  const now = new Date().toISOString();
  const trackingKey = crypto.randomBytes(12).toString('base64url');

  const order: OrderDocument & { trackingKey: string } = {
    id: `ord-${crypto.randomUUID().slice(0, 10)}`,
    orderNumber: marketStore.nextOrderNumber(),
    customerId: user ? user.id : 'guest',
    customerName: contact.name,
    customerPhone: contact.phone,
    contact,
    teamContact: { status: 'WAITING' },
    trackingKey,
    packageId: pkg?.id,
    packageTitle: pkg?.title,
    category,
    title,
    answers,
    description,
    voiceTranscript: voiceTranscript || undefined,
    voiceNoteFileId,
    language: body.language ? String(body.language).slice(0, 40) : undefined,
    attachmentFileIds,
    price: null,
    billingBasis: pkg ? pkg.billingBasis : '',
    priceNote: '',
    declinedFreelancerIds: [],
    status: 'PLACED',
    events: [],
    messages: [],
    deliveries: [],
    deliveryDays,
    revisionsAllowed: pkg ? pkg.revisions : 2,
    revisionsUsed: 0,
    needsAdminAttention: true,
    createdAt: now,
    updatedAt: now,
  };
  setStatus(order, 'PLACED', 'CUSTOMER', contact.name, pkg ? pkg.title : def.title);
  pushEvent(order, {
    type: 'NOTE',
    title: 'The DDS team will call you',
    detail: `We will call ${contact.phone.slice(0, 2)}xxxxxx${contact.phone.slice(-2)}${contact.bestTime ? ` (${contact.bestTime})` : ''} to go over the details and the price. No payment is taken on the website.`,
    byRole: 'SYSTEM',
  });

  for (const id of attachmentFileIds) {
    const f = sqliteStore.getProtectedFileById(id);
    if (f) sqliteStore.saveProtectedFile({ ...f, scope: 'ORDER_FILE', orderId: order.id });
  }
  if (voiceNoteFileId) {
    const vf = sqliteStore.getProtectedFileById(voiceNoteFileId);
    if (vf) sqliteStore.saveProtectedFile({ ...vf, ownerId: user ? user.id : 'guest', orderId: order.id });
  }

  marketStore.saveOrder(order);
  broadcastOrder(order);
  if (user) notify(user.id, 'Order placed', `Your order ${order.orderNumber} has been placed. The DDS team will call you.`, order);
  notifyAdmins('New order — please call the customer', `${order.orderNumber}: ${contact.name}, ${contact.businessName} (${contact.phone}).`, order);
  db.createAuditLog({
    userId: user?.id,
    userEmail: user?.email,
    action: 'ORDER_PLACED',
    details: { orderId: order.id, orderNumber: order.orderNumber, category, guest: !user },
  });

  const view = user
    ? viewFor(order, user)
    : guestView(order);
  res.status(201).json({
    success: true,
    message: 'Order placed. The DDS team will call you.',
    data: { ...view, trackUrl: `/track/${order.orderNumber}?key=${trackingKey}` },
  });
}

/** What a guest sees on the tracking page (no messages, no files, no freelancer contact). */
function guestView(order: OrderDocument) {
  const def = getCategoryDefinition(order.category);
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    title: order.title,
    category: order.category,
    categoryTitle: def?.title || order.category,
    packageTitle: order.packageTitle,
    status: order.status,
    teamContact: { status: (order.teamContact || { status: 'CONFIRMED' }).status, at: order.teamContact?.at },
    contact: order.contact ? { name: order.contact.name, businessName: order.contact.businessName } : null,
    answerLines: describeAnswers(order.category, order.answers),
    description: order.description,
    events: order.events.filter((e) => e.type !== 'ISSUE' && !e.internal),
    freelancer: order.freelancerId ? { name: (order.freelancerName || '').split(' ')[0] } : null,
    promisedBy: order.promisedBy,
    deliveredAt: order.deliveredAt,
    acknowledgedAt: order.acknowledgedAt,
    revisionsAllowed: order.revisionsAllowed,
    revisionsUsed: order.revisionsUsed,
    frequency: frequencyOf(order),
    cancelledReason: order.cancelledReason,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    viewerRole: 'GUEST',
  };
}

/** Public tracking link given after a guest order: /track/DDS-2612-0001?key=… */
export function trackOrder(req: AuthenticatedRequest, res: Response) {
  const order = marketStore.getOrder(String(req.params.number || ''));
  const key = String(req.query.key || '');
  const stored = (order as (OrderDocument & { trackingKey?: string }) | null)?.trackingKey || '';
  const ok =
    order &&
    stored &&
    key.length === stored.length &&
    crypto.timingSafeEqual(Buffer.from(key), Buffer.from(stored));
  if (!order || !ok) {
    res.status(404).json({ success: false, message: 'We could not find this order. Please check the link, or call the DDS team.' });
    return;
  }
  res.json({ success: true, data: guestView(refreshOrder(order)) });
}

export function listMyOrders(req: AuthenticatedRequest, res: Response) {
  const user = req.user!;
  let orders: OrderDocument[];
  if (user.role === 'FREELANCER') {
    orders = marketStore.listOrders({ freelancerId: user.id });
  } else if (user.role === 'SELLER') {
    orders = marketStore.listOrders({ customerId: user.id });
  } else {
    orders = marketStore.listOrders();
  }
  const data = orders.map(refreshOrder).filter((o) => canView(o, user)).map((o) => viewFor(o, user));
  res.json({ success: true, data });
}

export function getOrder(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order) return;
  res.json({ success: true, data: viewFor(order, req.user!) });
}

export function postOrderMessage(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order) return;
  const user = req.user!;
  const raw = String(req.body?.text || '').trim().slice(0, 2000);
  const fileIds: string[] = [];
  for (const id of Array.isArray(req.body?.fileIds) ? req.body.fileIds.slice(0, 5) : []) {
    const f = sqliteStore.getProtectedFileById(String(id));
    if (f && f.ownerId === user.id) {
      sqliteStore.saveProtectedFile({ ...f, scope: 'ORDER_FILE', orderId: order.id });
      fileIds.push(f.id);
    }
  }
  if (!raw && fileIds.length === 0) {
    res.status(400).json({ success: false, message: 'Type a message or attach a file.' });
    return;
  }
  const role = actorRole(user);
  const { text, masked } = role === 'ADMIN' ? { text: raw, masked: false } : maskContacts(raw);
  order.messages.push({
    id: `msg-${crypto.randomUUID().slice(0, 8)}`,
    senderId: user.id,
    senderRole: role,
    senderName: role === 'ADMIN' ? 'DDS Support' : fullName(user),
    text,
    fileIds,
    at: new Date().toISOString(),
  });
  const preview = text.slice(0, 80) || 'Sent a file';
  if (role !== 'CUSTOMER') notify(order.customerId, `Message on ${order.orderNumber}`, preview, order);
  if (role !== 'FREELANCER' && order.freelancerId)
    notify(order.freelancerId, `Message on ${order.orderNumber}`, preview, order, `/freelancer/orders/${order.id}`);
  save(
    order,
    res,
    user,
    201,
    masked ? 'Sent. Phone numbers and emails are hidden to keep both of you protected on DDS.' : 'Sent.'
  );
}

export function acknowledgeOrder(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order) return;
  const user = req.user!;
  if (order.customerId !== user.id) {
    res.status(403).json({ success: false, message: 'Only the customer can confirm receipt.' });
    return;
  }
  if (order.status !== 'DELIVERED') {
    res.status(409).json({ success: false, message: 'You can confirm once the work is delivered.' });
    return;
  }
  order.acknowledgedAt = new Date().toISOString();
  setStatus(order, 'COMPLETED', 'CUSTOMER', order.customerName, 'You confirmed that you received the work.');
  notify(order.freelancerId, 'Customer received the work', `${order.orderNumber} is complete. Thank you!`, order, `/freelancer/orders/${order.id}`);
  save(order, res, user, 200, 'Thank you for confirming. Please rate your freelancer.');
}

export function requestRevision(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order) return;
  const user = req.user!;
  if (order.customerId !== user.id) {
    res.status(403).json({ success: false, message: 'Only the customer can ask for changes.' });
    return;
  }
  if (order.status !== 'DELIVERED') {
    res.status(409).json({ success: false, message: 'You can ask for changes after delivery.' });
    return;
  }
  if (order.revisionsUsed >= order.revisionsAllowed) {
    res.status(409).json({
      success: false,
      message: 'All free changes for this order are used. Please use “Report a problem” and the DDS team will help.',
    });
    return;
  }
  const note = String(req.body?.note || '').trim().slice(0, 2000);
  if (!note) {
    res.status(400).json({ success: false, message: 'Please say or type what should change.' });
    return;
  }
  order.revisionsUsed += 1;
  setStatus(order, 'REVISION_REQUESTED', 'CUSTOMER', order.customerName, note);
  notify(order.freelancerId, 'Changes requested', `${order.orderNumber}: ${note.slice(0, 80)}`, order, `/freelancer/orders/${order.id}`);
  save(order, res, user, 200, 'Your changes were sent to the freelancer.');
}

export function reviewOrder(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order) return;
  const user = req.user!;
  if (order.customerId !== user.id) {
    res.status(403).json({ success: false, message: 'Only the customer can rate this order.' });
    return;
  }
  if (order.status !== 'COMPLETED') {
    res.status(409).json({ success: false, message: 'You can rate after you receive the work.' });
    return;
  }
  if (order.rating) {
    res.status(409).json({ success: false, message: 'You already rated this order.' });
    return;
  }
  const stars = Math.round(Number(req.body?.stars));
  if (!(stars >= 1 && stars <= 5)) {
    res.status(400).json({ success: false, message: 'Choose 1 to 5 stars.' });
    return;
  }
  const comment = maskContacts(String(req.body?.comment || '').trim().slice(0, 1000)).text;
  order.rating = { stars, comment, at: new Date().toISOString() };
  pushEvent(order, { type: 'NOTE', title: `Rated ${stars} star${stars > 1 ? 's' : ''}`, detail: comment || undefined, byRole: 'CUSTOMER', byName: order.customerName });
  notify(order.freelancerId, 'New rating', `You received ${stars}★ on ${order.orderNumber}.`, order, `/freelancer/orders/${order.id}`);
  save(order, res, user, 200, 'Thank you for your rating.');
}

export function reportOrderIssue(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order) return;
  const user = req.user!;
  if (user.role === 'ADMIN') {
    res.status(400).json({ success: false, message: 'Admins resolve issues from the admin portal.' });
    return;
  }
  const text = String(req.body?.text || '').trim().slice(0, 2000);
  if (!text) {
    res.status(400).json({ success: false, message: 'Please tell us what went wrong.' });
    return;
  }
  order.issue = { open: true, text, at: new Date().toISOString() };
  order.needsAdminAttention = true;
  pushEvent(order, { type: 'ISSUE', title: 'Problem reported to DDS', detail: text, byRole: actorRole(user), byName: fullName(user) });
  for (const admin of db.listUsers('ADMIN')) {
    notify(admin.id, 'Order problem reported', `${order.orderNumber}: ${text.slice(0, 80)}`, order, `/admin/dashboard?tab=orders&order=${order.id}`);
  }
  save(order, res, user, 200, 'The DDS team has been told and will call you soon.');
}

export function cancelOrder(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order) return;
  const user = req.user!;
  const isAdmin = user.role === 'ADMIN';
  if (!isAdmin && order.customerId !== user.id) {
    res.status(403).json({ success: false, message: 'Only the customer or DDS can cancel.' });
    return;
  }
  const customerCancellable = ['PLACED', 'ASSIGNED', 'ACCEPTED'];
  if (order.status === 'COMPLETED' || order.status === 'CANCELLED' || (!isAdmin && !customerCancellable.includes(order.status))) {
    res.status(409).json({
      success: false,
      message: isAdmin ? 'This order is already closed.' : 'Work has started. Please use “Report a problem” to talk to DDS.',
    });
    return;
  }
  const reason = String(req.body?.reason || '').trim().slice(0, 500) || 'No reason given';
  order.cancelledReason = reason;
  setStatus(order, 'CANCELLED', actorRole(user), isAdmin ? 'DDS team' : order.customerName, reason);
  notify(order.freelancerId, 'Order cancelled', `${order.orderNumber} was cancelled.`, order, `/freelancer/orders`);
  if (isAdmin) notify(order.customerId, 'Order cancelled', `${order.orderNumber} was cancelled by DDS: ${reason}`, order);
  save(order, res, user, 200, 'Order cancelled.');
}

// ---------------------------------------------------------------------------
// Freelancer
// ---------------------------------------------------------------------------

function requireAssignedFreelancer(order: OrderDocument, req: AuthenticatedRequest, res: Response): boolean {
  if (req.user!.role !== 'FREELANCER' || order.freelancerId !== req.user!.id) {
    res.status(403).json({ success: false, message: 'This order is not assigned to you.' });
    return false;
  }
  return true;
}

export function acceptOrder(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order || !requireAssignedFreelancer(order, req, res)) return;
  if (order.status !== 'ASSIGNED') {
    res.status(409).json({ success: false, message: 'This request is no longer waiting for you.' });
    return;
  }
  const now = new Date().toISOString();
  order.acceptBy = undefined;
  order.promisedBy = addDays(now, order.deliveryDays);
  setStatus(order, 'ACCEPTED', 'FREELANCER', order.freelancerName, `Delivery promised by ${new Date(order.promisedBy).toDateString()}.`);
  notify(
    order.customerId,
    'Your freelancer accepted',
    `${order.freelancerName} accepted ${order.orderNumber}. Expected by ${new Date(order.promisedBy).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}.`,
    order
  );
  save(order, res, req.user!, 200, 'Order accepted. The customer has been told.');
}

export function declineOrder(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order || !requireAssignedFreelancer(order, req, res)) return;
  if (order.status !== 'ASSIGNED') {
    res.status(409).json({ success: false, message: 'Only new requests can be declined.' });
    return;
  }
  const reason = String(req.body?.reason || '').trim().slice(0, 300);
  order.declinedFreelancerIds.push(req.user!.id);
  pushEvent(order, {
    type: 'ASSIGNMENT',
    title: 'Finding another freelancer',
    detail: 'The first freelancer was not available, so the order moved to the next verified freelancer.',
    byRole: 'SYSTEM',
  });
  db.createAuditLog({ userId: req.user!.id, userEmail: req.user!.email, action: 'ORDER_DECLINED', details: { orderId: order.id, reason } });
  autoAssign(order);
  marketStore.saveOrder(order);
  broadcastOrder(order);
  res.json({ success: true, message: 'Declined. The order moved to another freelancer.' });
}

export function startOrder(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order || !requireAssignedFreelancer(order, req, res)) return;
  if (!['ACCEPTED', 'REVISION_REQUESTED'].includes(order.status)) {
    res.status(409).json({ success: false, message: 'Accept the order first.' });
    return;
  }
  setStatus(order, 'IN_PROGRESS', 'FREELANCER', order.freelancerName);
  notify(order.customerId, 'Work started', `${order.freelancerName} started working on ${order.orderNumber}.`, order);
  save(order, res, req.user!, 200, 'Marked as started.');
}

export function deliverOrder(req: AuthenticatedRequest, res: Response) {
  const order = loadOrderFor(req, res);
  if (!order || !requireAssignedFreelancer(order, req, res)) return;
  if (!['ACCEPTED', 'IN_PROGRESS', 'REVISION_REQUESTED'].includes(order.status)) {
    res.status(409).json({ success: false, message: 'This order cannot be delivered right now.' });
    return;
  }
  const message = maskContacts(String(req.body?.message || '').trim().slice(0, 3000)).text;
  const links = (Array.isArray(req.body?.links) ? req.body.links : [])
    .map((l: unknown) => String(l).trim())
    .filter((l: string) => /^https?:\/\//i.test(l))
    .slice(0, 10);
  const fileIds: string[] = [];
  for (const id of Array.isArray(req.body?.fileIds) ? req.body.fileIds.slice(0, 10) : []) {
    const f = sqliteStore.getProtectedFileById(String(id));
    if (f && f.ownerId === req.user!.id) {
      sqliteStore.saveProtectedFile({ ...f, scope: 'ORDER_FILE', orderId: order.id });
      fileIds.push(f.id);
    }
  }
  if (!fileIds.length && !links.length) {
    res.status(400).json({ success: false, message: 'Attach the work files or add a link to them.' });
    return;
  }
  const now = new Date().toISOString();
  order.deliveries.push({
    id: `dlv-${crypto.randomUUID().slice(0, 8)}`,
    version: order.deliveries.length + 1,
    message,
    fileIds,
    links,
    at: now,
  });
  order.deliveredAt = now;
  if (order.deliveries.length === 1) {
    order.deliveredOnTime = !order.promisedBy || new Date(now).getTime() <= new Date(order.promisedBy).getTime();
  }
  setStatus(order, 'DELIVERED', 'FREELANCER', order.freelancerName, message || undefined);
  notify(order.customerId, 'Your order is delivered', `Open ${order.orderNumber} to see the work and confirm you received it.`, order);
  save(order, res, req.user!, 200, 'Delivered. The customer has been told.');
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export function adminListOrders(req: AuthenticatedRequest, res: Response) {
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status.split(',') : undefined;
  let orders = marketStore.listOrders({ status }).map(refreshOrder);
  if (req.query.attention === 'true') orders = orders.filter((o) => o.needsAdminAttention || o.issue?.open);
  res.json({ success: true, data: orders.map((o) => viewFor(o, req.user!)) });
}

export function adminOrderCandidates(req: AuthenticatedRequest, res: Response) {
  const order = marketStore.getOrder(req.params.id);
  if (!order) {
    res.status(404).json({ success: false, message: 'Order not found.' });
    return;
  }
  res.json({ success: true, data: rankFreelancersForOrder({ ...order, declinedFreelancerIds: [] }) });
}

export function adminAssignOrder(req: AuthenticatedRequest, res: Response) {
  const order = marketStore.getOrder(req.params.id);
  if (!order) {
    res.status(404).json({ success: false, message: 'Order not found.' });
    return;
  }
  if (['COMPLETED', 'CANCELLED', 'DELIVERED'].includes(order.status)) {
    res.status(409).json({ success: false, message: 'This order can no longer be reassigned.' });
    return;
  }
  const freelancer = db.findUserById(String(req.body?.freelancerId || ''));
  const kyc = freelancer ? marketStore.getKyc(freelancer.id) : null;
  if (!freelancer || freelancer.role !== 'FREELANCER' || kyc?.status !== 'APPROVED') {
    res.status(400).json({ success: false, message: 'Choose a verified freelancer.' });
    return;
  }
  if (order.freelancerId && order.freelancerId !== freelancer.id) {
    notify(order.freelancerId, 'Order reassigned', `${order.orderNumber} was moved to another freelancer by DDS.`, order, '/freelancer/orders');
  }
  order.declinedFreelancerIds = order.declinedFreelancerIds.filter((id) => id !== freelancer.id);
  if (order.teamContact && order.teamContact.status !== 'CONFIRMED') {
    order.teamContact = { status: 'CONFIRMED', at: new Date().toISOString(), byName: fullName(req.user!) };
    order.needsAdminAttention = false;
    if (!order.promisedBy) order.promisedBy = addDays(new Date().toISOString(), order.deliveryDays);
  }
  assignFreelancer(order, { userId: freelancer.id, name: fullName(freelancer) }, 'ADMIN', 'DDS team');
  save(order, res, req.user!, 200, `Assigned to ${fullName(freelancer)}.`);
}

const TEAM_CONTACT_TEXT: Record<TeamContactStatus, string> = {
  WAITING: 'Waiting for the DDS team to call',
  CONTACTED: 'The DDS team spoke with you',
  CONFIRMED: 'Order confirmed with the DDS team',
  NOT_REACHABLE: 'We could not reach you by phone',
};

/** Admin: record the call with the customer. "Confirmed" starts the work (a freelancer is matched). */
export function adminSetTeamContact(req: AuthenticatedRequest, res: Response) {
  const order = marketStore.getOrder(req.params.id);
  if (!order) {
    res.status(404).json({ success: false, message: 'Order not found.' });
    return;
  }
  const status = String(req.body?.status || '').toUpperCase() as TeamContactStatus;
  if (!(status in TEAM_CONTACT_TEXT)) {
    res.status(400).json({ success: false, message: 'Choose a call result.' });
    return;
  }
  if (['COMPLETED', 'CANCELLED'].includes(order.status)) {
    res.status(409).json({ success: false, message: 'This order is already closed.' });
    return;
  }
  const note = String(req.body?.note || '').trim().slice(0, 1000);
  const by = req.user ? fullName(req.user) : 'DDS team';
  order.teamContact = { status, at: new Date().toISOString(), byName: by, note: note || undefined };
  pushEvent(order, {
    type: 'NOTE',
    title: TEAM_CONTACT_TEXT[status],
    detail:
      status === 'NOT_REACHABLE'
        ? 'We will try again. You can also call the DDS team.'
        : status === 'CONFIRMED'
        ? 'Work starts now: a verified freelancer is being matched.'
        : undefined,
    byRole: 'ADMIN',
    byName: 'DDS team',
  });
  if (note) {
    pushEvent(order, { type: 'NOTE', title: 'Note from the call (DDS team only)', detail: note, byRole: 'ADMIN', byName: by, internal: true } as any);
  }
  if (status === 'CONFIRMED') {
    order.needsAdminAttention = false;
    if (order.status === 'PLACED' && !order.freelancerId) {
      order.promisedBy = addDays(new Date().toISOString(), order.deliveryDays);
      autoAssign(order);
    }
  } else {
    order.needsAdminAttention = true;
  }
  notify(order.customerId, TEAM_CONTACT_TEXT[status], `${order.orderNumber}`, order);
  save(order, res, req.user!, 200, TEAM_CONTACT_TEXT[status] + '.');
}

export function adminResolveIssue(req: AuthenticatedRequest, res: Response) {
  const order = marketStore.getOrder(req.params.id);
  if (!order || !order.issue?.open) {
    res.status(404).json({ success: false, message: 'No open problem on this order.' });
    return;
  }
  const resolution = String(req.body?.resolution || '').trim().slice(0, 1000);
  if (!resolution) {
    res.status(400).json({ success: false, message: 'Write how it was resolved.' });
    return;
  }
  order.issue = { ...order.issue, open: false, resolvedAt: new Date().toISOString(), resolution };
  order.needsAdminAttention = false;
  pushEvent(order, { type: 'ISSUE', title: 'Problem resolved by DDS', detail: resolution, byRole: 'ADMIN', byName: 'DDS team' });
  notify(order.customerId, 'Problem resolved', `${order.orderNumber}: ${resolution.slice(0, 80)}`, order);
  notify(order.freelancerId, 'Problem resolved', `${order.orderNumber}: ${resolution.slice(0, 80)}`, order, `/freelancer/orders/${order.id}`);
  save(order, res, req.user!, 200, 'Marked as resolved.');
}

export function adminAddOrderNote(req: AuthenticatedRequest, res: Response) {
  const order = marketStore.getOrder(req.params.id);
  if (!order) {
    res.status(404).json({ success: false, message: 'Order not found.' });
    return;
  }
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  if (!text) {
    res.status(400).json({ success: false, message: 'Write a note.' });
    return;
  }
  pushEvent(order, { type: 'NOTE', title: 'Update from DDS', detail: text, byRole: 'ADMIN', byName: 'DDS team' });
  notify(order.customerId, `Update on ${order.orderNumber}`, text.slice(0, 80), order);
  save(order, res, req.user!, 200, 'Update posted to the order timeline.');
}

// ---------------------------------------------------------------------------
// Admin: services catalog
// ---------------------------------------------------------------------------

export function adminListPackages(_req: AuthenticatedRequest, res: Response) {
  res.json({ success: true, data: marketStore.listPackages(true) });
}

export function adminSavePackage(req: AuthenticatedRequest, res: Response) {
  const b = req.body || {};
  const existing = req.params.id ? marketStore.getPackage(req.params.id) : null;
  if (req.params.id && !existing) {
    res.status(404).json({ success: false, message: 'Package not found.' });
    return;
  }
  const title = String(b.title ?? existing?.title ?? '').trim().slice(0, 120);
  const category = b.category ?? existing?.category;
  const price = Number(b.price ?? existing?.price ?? 0);
  const deliveryDays = Math.round(Number(b.deliveryDays ?? existing?.deliveryDays ?? 3));
  const revisions = Math.round(Number(b.revisions ?? existing?.revisions ?? 2));
  if (!title || !isServiceCategory(category) || !Number.isFinite(price) || price < 0 || !(deliveryDays >= 1) || !(revisions >= 0)) {
    res.status(400).json({ success: false, message: 'Title, service, delivery days and changes are required.' });
    return;
  }
  const now = new Date().toISOString();
  const slugBase = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'package';
  let slug = existing?.slug || slugBase;
  if (!existing) {
    let i = 2;
    while (marketStore.getPackage(slug)) slug = `${slugBase}-${i++}`;
  }
  const pkg = marketStore.savePackage({
    id: existing?.id || `pkg-${crypto.randomUUID().slice(0, 8)}`,
    slug,
    title,
    category,
    billingBasis: String(b.billingBasis ?? existing?.billingBasis ?? 'One-time').slice(0, 60),
    price: Math.round(price),
    priceType: String(b.priceType ?? existing?.priceType ?? 'Fixed price').slice(0, 60),
    notes: String(b.notes ?? existing?.notes ?? '').slice(0, 400),
    includes: Array.isArray(b.includes)
      ? b.includes.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 12)
      : existing?.includes || [],
    deliveryDays,
    revisions,
    isDDSProduct: b.isDDSProduct !== undefined ? Boolean(b.isDDSProduct) : existing?.isDDSProduct ?? true,
    isActive: b.isActive !== undefined ? Boolean(b.isActive) : existing?.isActive ?? true,
    sortOrder: Number(b.sortOrder ?? existing?.sortOrder ?? 99),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  });
  res.status(existing ? 200 : 201).json({ success: true, data: pkg });
}
