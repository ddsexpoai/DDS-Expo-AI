import crypto from 'crypto';
import { db } from '../../models/db';
import { marketStore } from '../../models/marketStore';
import { sqliteStore } from '../../models/sqliteStore';
import { notifyUserRealtime, getSocketIO } from '../socketService';
import {
  OrderActorRole,
  OrderDocument,
  OrderEvent,
  OrderStatus,
  ServiceCategoryKey,
} from '../../types/market';

/** How long an assigned freelancer has to accept before the order moves to the next freelancer. */
export const ACCEPT_WINDOW_MINUTES = Number(process.env.ORDER_ACCEPT_WINDOW_MINUTES || 120);
/** After delivery, the order completes automatically if the customer does not respond. */
export const AUTO_COMPLETE_HOURS = Number(process.env.ORDER_AUTO_COMPLETE_HOURS || 72);

export const ACTIVE_FREELANCER_STATUSES: OrderStatus[] = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'REVISION_REQUESTED', 'DELIVERED'];

const STATUS_TEXT: Record<OrderStatus, string> = {
  PLACED: 'Order placed',
  ASSIGNED: 'Freelancer found',
  ACCEPTED: 'Freelancer accepted',
  IN_PROGRESS: 'Work started',
  DELIVERED: 'Delivered',
  REVISION_REQUESTED: 'Changes requested',
  COMPLETED: 'Received',
  CANCELLED: 'Cancelled',
};

export function statusText(status: OrderStatus): string {
  return STATUS_TEXT[status];
}

export function addDays(fromIso: string, days: number): string {
  return new Date(new Date(fromIso).getTime() + days * 86400000).toISOString();
}

export function pushEvent(
  order: OrderDocument,
  event: Omit<OrderEvent, 'id' | 'at'> & { at?: string }
): OrderEvent {
  const ev: OrderEvent = { id: `ev-${crypto.randomUUID().slice(0, 8)}`, at: event.at || new Date().toISOString(), ...event };
  order.events.push(ev);
  return ev;
}

export function setStatus(
  order: OrderDocument,
  status: OrderStatus,
  byRole: OrderActorRole,
  byName?: string,
  detail?: string
) {
  order.status = status;
  pushEvent(order, { type: 'STATUS', status, title: STATUS_TEXT[status], detail, byRole, byName });
}

/** Notify a user in-app and over the socket. */
export function notify(userId: string | undefined, title: string, message: string, order: OrderDocument, link?: string) {
  if (!userId || userId === 'guest') return;
  try {
    const notif = db.createNotification({
      userId,
      type: 'ORDER_UPDATE',
      title,
      message,
      entityType: 'order',
      entityId: order.id,
      link: link || `/orders/${order.id}`,
    });
    notifyUserRealtime(userId, notif);
  } catch {
    // notifications are best-effort
  }
}

/** Push the fresh order to everyone watching it (customer, freelancer, admins) so trackers update live. */
export function broadcastOrder(order: OrderDocument) {
  const io = getSocketIO();
  if (!io) return;
  const payload = { orderId: order.id, status: order.status, updatedAt: order.updatedAt };
  io.to(`user:${order.customerId}`).emit('order:updated', payload);
  if (order.freelancerId) io.to(`user:${order.freelancerId}`).emit('order:updated', payload);
  io.to('room:admin').emit('order:updated', payload);
}

export function notifyAdmins(title: string, message: string, order: OrderDocument) {
  for (const admin of db.listUsers('ADMIN')) {
    notify(admin.id, title, message, order, `/admin/dashboard?tab=orders&order=${order.id}`);
  }
}

export interface FreelancerScore {
  userId: string;
  name: string;
  activeOrders: number;
  completedOrders: number;
  averageRating: number | null;
  onTimeRate: number | null;
  score: number;
}

/** Stats for a freelancer, computed only from real orders. */
export function freelancerOrderStats(userId: string) {
  const orders = marketStore.listOrders({ freelancerId: userId });
  const completed = orders.filter((o) => o.status === 'COMPLETED');
  const rated = completed.filter((o) => o.rating);
  const timed = completed.filter((o) => typeof o.deliveredOnTime === 'boolean');
  return {
    activeOrders: orders.filter((o) => ACTIVE_FREELANCER_STATUSES.includes(o.status)).length,
    completedOrders: completed.length,
    reviewCount: rated.length,
    averageRating: rated.length
      ? Math.round((rated.reduce((s, o) => s + (o.rating?.stars || 0), 0) / rated.length) * 10) / 10
      : null,
    onTimeRate: timed.length ? Math.round((timed.filter((o) => o.deliveredOnTime).length / timed.length) * 100) : null,
  };
}

/** Verified freelancers who offer this category, best first. */
export function rankFreelancersForOrder(order: OrderDocument): FreelancerScore[] {
  const approved = marketStore.listKyc(['APPROVED']);
  const results: FreelancerScore[] = [];
  for (const kyc of approved) {
    const user = db.findUserById(kyc.userId);
    if (!user || user.role !== 'FREELANCER' || user.isSuspended || user.isActive === false) continue;
    const availability = db.findFreelancerProfileByUserId(user.id)?.availability || user.availability;
    // 'Busy' means the freelancer paused new orders from their home screen.
    if (availability === 'Not Available' || availability === 'Busy') continue;
    if (order.declinedFreelancerIds.includes(user.id)) continue;
    const offers = kyc.serviceCategories.includes(order.category as ServiceCategoryKey) || order.category === 'OTHER';
    if (!offers) continue;
    const stats = freelancerOrderStats(user.id);
    // Fewer active orders first (faster delivery), then quality signals from real orders.
    const loadScore = Math.max(0, 40 - stats.activeOrders * 12);
    const ratingScore = stats.averageRating !== null ? (stats.averageRating / 5) * 30 : 18;
    const onTimeScore = stats.onTimeRate !== null ? (stats.onTimeRate / 100) * 20 : 12;
    const experienceScore = Math.min(10, (kyc.experienceYears || 0) * 2);
    results.push({
      userId: user.id,
      name: `${user.firstName} ${user.lastName}`.trim(),
      activeOrders: stats.activeOrders,
      completedOrders: stats.completedOrders,
      averageRating: stats.averageRating,
      onTimeRate: stats.onTimeRate,
      score: Math.round(loadScore + ratingScore + onTimeScore + experienceScore),
    });
  }
  return results.sort((a, b) => b.score - a.score || a.activeOrders - b.activeOrders);
}

export function assignFreelancer(
  order: OrderDocument,
  freelancer: { userId: string; name: string },
  byRole: OrderActorRole,
  byName?: string
) {
  const now = new Date().toISOString();
  order.freelancerId = freelancer.userId;
  order.freelancerName = freelancer.name;
  order.assignedAt = now;
  order.acceptBy = new Date(Date.now() + ACCEPT_WINDOW_MINUTES * 60000).toISOString();
  order.needsAdminAttention = false;
  setStatus(
    order,
    'ASSIGNED',
    byRole,
    byName,
    byRole === 'ADMIN'
      ? `${freelancer.name} was chosen by the DDS team.`
      : `${freelancer.name} is a DDS-verified freelancer for this service.`
  );
  notify(
    freelancer.userId,
    'New order request',
    `${order.title} — please accept within ${Math.round(ACCEPT_WINDOW_MINUTES / 60)} hours.`,
    order,
    `/freelancer/orders/${order.id}`
  );
  notify(order.customerId, 'Freelancer found', `${freelancer.name} has been matched to your order ${order.orderNumber}.`, order);
}

/** Automatic onboarding: give the order to the best verified freelancer, or flag it for the DDS team. */
export function autoAssign(order: OrderDocument): OrderDocument {
  // Work starts only after the DDS team has spoken with the customer and confirmed the order.
  if (order.teamContact && order.teamContact.status !== 'CONFIRMED') return order;
  const ranked = rankFreelancersForOrder(order);
  if (ranked.length === 0) {
    order.freelancerId = undefined;
    order.freelancerName = undefined;
    order.acceptBy = undefined;
    order.status = 'PLACED';
    if (!order.needsAdminAttention) {
      order.needsAdminAttention = true;
      pushEvent(order, {
        type: 'NOTE',
        title: 'DDS team is finding a freelancer',
        detail: 'No verified freelancer was free right away, so the DDS team will assign one personally.',
        byRole: 'SYSTEM',
      });
      notifyAdmins('Order needs a freelancer', `${order.orderNumber} (${order.title}) has no available verified freelancer.`, order);
    }
    return order;
  }
  assignFreelancer(order, ranked[0], 'SYSTEM');
  return order;
}

/**
 * Time-based rules, applied whenever an order is read and by a background sweep:
 * - an assigned freelancer who does not accept in time is skipped and the order is re-matched;
 * - a delivered order the customer does not respond to completes automatically.
 * Returns true if the order changed.
 */
export function applyTimers(order: OrderDocument, nowMs = Date.now()): boolean {
  let changed = false;
  if (order.status === 'ASSIGNED' && order.acceptBy && new Date(order.acceptBy).getTime() < nowMs) {
    const missed = order.freelancerId;
    const missedName = order.freelancerName;
    if (missed) order.declinedFreelancerIds.push(missed);
    pushEvent(order, {
      type: 'ASSIGNMENT',
      title: 'Finding another freelancer',
      detail: `${missedName || 'The freelancer'} did not respond in time, so the order moved to the next verified freelancer.`,
      byRole: 'SYSTEM',
    });
    notify(missed, 'Order request expired', `You did not accept ${order.orderNumber} in time.`, order, `/freelancer/orders`);
    autoAssign(order);
    changed = true;
  }
  if (
    order.status === 'DELIVERED' &&
    order.deliveredAt &&
    new Date(order.deliveredAt).getTime() + AUTO_COMPLETE_HOURS * 3600000 < nowMs
  ) {
    order.acknowledgedAt = new Date(nowMs).toISOString();
    order.autoCompleted = true;
    setStatus(
      order,
      'COMPLETED',
      'SYSTEM',
      undefined,
      `Marked as received automatically because there was no reply for ${AUTO_COMPLETE_HOURS} hours after delivery.`
    );
    notify(order.customerId, 'Order completed', `${order.orderNumber} was marked as received.`, order);
    notify(order.freelancerId, 'Order completed', `${order.orderNumber} was completed.`, order, `/freelancer/orders/${order.id}`);
    changed = true;
  }
  return changed;
}

export function refreshOrder(order: OrderDocument): OrderDocument {
  if (applyTimers(order)) {
    marketStore.saveOrder(order);
    broadcastOrder(order);
  }
  return order;
}

/** Voice notes recorded by visitors who never placed an order are deleted after a day. */
function purgeUnusedGuestVoiceNotes() {
  const cutoff = Date.now() - 24 * 3600000;
  let removed = 0;
  for (const f of sqliteStore.listProtectedFiles()) {
    if (f.scope === 'VOICE_NOTE' && f.ownerId === 'guest' && !f.orderId && new Date(f.createdAt).getTime() < cutoff) {
      sqliteStore.deleteProtectedFile(f.id);
      removed++;
    }
  }
  if (removed) console.log(`[voice] deleted ${removed} unused guest voice note(s) older than 24 hours`);
}

let sweepTimer: NodeJS.Timeout | null = null;
let lastVoicePurge = 0;
export function startOrderSweep() {
  if (sweepTimer) return;
  sweepTimer = setInterval(() => {
    try {
      if (Date.now() - lastVoicePurge > 3600000) {
        lastVoicePurge = Date.now();
        purgeUnusedGuestVoiceNotes();
      }
      for (const order of marketStore.listOrders({ status: ['ASSIGNED', 'DELIVERED', 'PLACED'] })) {
        if (order.status === 'PLACED' && order.needsAdminAttention) {
          // Retry automatic matching in case a freelancer was verified since.
          const before = order.freelancerId;
          autoAssign(order);
          if (order.freelancerId && order.freelancerId !== before) {
            marketStore.saveOrder(order);
            broadcastOrder(order);
          }
          continue;
        }
        refreshOrder(order);
      }
    } catch (err) {
      console.error('[orders] sweep failed', err);
    }
  }, 60000);
  sweepTimer.unref?.();
}
