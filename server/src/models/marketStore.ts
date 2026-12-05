import crypto from 'crypto';
import { sqliteStore } from './sqliteStore';
import { notifyDataChanged } from './changeBus';
import { FreelancerKycDocument, OrderDocument, ServicePackage } from '../types/market';
import { defaultPackages } from '../services/market/catalog';

/**
 * SQLite-backed storage for the marketplace: service packages, orders and freelancer KYC.
 * Each row keeps the full document as JSON plus a few indexed columns for filtering.
 */
class MarketStore {
  private get db() {
    return sqliteStore.db;
  }

  constructor() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS service_packages (
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        category TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL DEFAULT 0,
        data_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS market_orders (
        id TEXT PRIMARY KEY,
        order_number TEXT UNIQUE NOT NULL,
        customer_id TEXT NOT NULL,
        freelancer_id TEXT,
        status TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_orders_customer ON market_orders(customer_id);
      CREATE INDEX IF NOT EXISTS idx_orders_freelancer ON market_orders(freelancer_id);
      CREATE INDEX IF NOT EXISTS idx_orders_status ON market_orders(status);

      CREATE TABLE IF NOT EXISTS freelancer_kyc (
        user_id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        data_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_kyc_status ON freelancer_kyc(status);
    `);
    this.seedPackagesIfEmpty();
  }

  private seedPackagesIfEmpty() {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM service_packages').get() as { n: number };
    if (row.n > 0) return;
    const now = new Date().toISOString();
    for (const p of defaultPackages()) {
      this.savePackage({ ...p, id: `pkg-${crypto.randomUUID().slice(0, 8)}`, createdAt: now, updatedAt: now });
    }
  }

  // ---------------- Packages ----------------
  public listPackages(includeInactive = false): ServicePackage[] {
    const rows = this.db
      .prepare(
        `SELECT data_json FROM service_packages ${includeInactive ? '' : 'WHERE is_active = 1'} ORDER BY sort_order ASC, slug ASC`
      )
      .all() as { data_json: string }[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public getPackage(idOrSlug: string): ServicePackage | null {
    const row = this.db
      .prepare('SELECT data_json FROM service_packages WHERE id = ? OR slug = ?')
      .get(idOrSlug, idOrSlug) as { data_json: string } | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public savePackage(pkg: ServicePackage): ServicePackage {
    this.db
      .prepare(
        `INSERT INTO service_packages (id, slug, category, is_active, sort_order, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, category = excluded.category, is_active = excluded.is_active,
           sort_order = excluded.sort_order, data_json = excluded.data_json, updated_at = excluded.updated_at`
      )
      .run(pkg.id, pkg.slug, pkg.category, pkg.isActive ? 1 : 0, pkg.sortOrder, JSON.stringify(pkg), pkg.updatedAt);
    notifyDataChanged();
    return pkg;
  }

  // ---------------- Orders ----------------
  public nextOrderNumber(): string {
    const d = new Date();
    const yymm = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
    const prefix = `DDS-${yymm}-`;
    const row = this.db
      .prepare("SELECT order_number FROM market_orders WHERE order_number LIKE ? ORDER BY order_number DESC LIMIT 1")
      .get(`${prefix}%`) as { order_number: string } | undefined;
    const last = row ? Number(row.order_number.slice(prefix.length)) : 0;
    return `${prefix}${String(last + 1).padStart(4, '0')}`;
  }

  public saveOrder(order: OrderDocument, opts: { keepUpdatedAt?: boolean } = {}): OrderDocument {
    if (!opts.keepUpdatedAt || !order.updatedAt) order.updatedAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO market_orders (id, order_number, customer_id, freelancer_id, status, data_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET freelancer_id = excluded.freelancer_id, status = excluded.status,
           data_json = excluded.data_json, updated_at = excluded.updated_at`
      )
      .run(
        order.id,
        order.orderNumber,
        order.customerId,
        order.freelancerId || null,
        order.status,
        JSON.stringify(order),
        order.createdAt,
        order.updatedAt
      );
    notifyDataChanged();
    return order;
  }

  public getOrder(idOrNumber: string): OrderDocument | null {
    const row = this.db
      .prepare('SELECT data_json FROM market_orders WHERE id = ? OR order_number = ?')
      .get(idOrNumber, idOrNumber) as { data_json: string } | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public listOrders(filter: { customerId?: string; freelancerId?: string; status?: string[] } = {}): OrderDocument[] {
    const where: string[] = [];
    const params: (string | null)[] = [];
    if (filter.customerId) {
      where.push('customer_id = ?');
      params.push(filter.customerId);
    }
    if (filter.freelancerId) {
      where.push('freelancer_id = ?');
      params.push(filter.freelancerId);
    }
    if (filter.status?.length) {
      where.push(`status IN (${filter.status.map(() => '?').join(',')})`);
      params.push(...filter.status);
    }
    const rows = this.db
      .prepare(
        `SELECT data_json FROM market_orders ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC`
      )
      .all(...params) as { data_json: string }[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  /** Orders a freelancer has declined or was skipped for are kept in the order document. */
  public listOrdersTouchedByFreelancer(freelancerId: string): OrderDocument[] {
    return this.listOrders().filter(
      (o) => o.freelancerId === freelancerId || o.declinedFreelancerIds.includes(freelancerId)
    );
  }

  // ---------------- KYC ----------------
  public getKyc(userId: string): FreelancerKycDocument | null {
    const row = this.db.prepare('SELECT data_json FROM freelancer_kyc WHERE user_id = ?').get(userId) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public saveKyc(doc: FreelancerKycDocument, opts: { keepUpdatedAt?: boolean } = {}): FreelancerKycDocument {
    if (!opts.keepUpdatedAt || !doc.updatedAt) doc.updatedAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO freelancer_kyc (user_id, status, data_json, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET status = excluded.status, data_json = excluded.data_json, updated_at = excluded.updated_at`
      )
      .run(doc.userId, doc.status, JSON.stringify(doc), doc.updatedAt);
    notifyDataChanged();
    return doc;
  }

  public listKyc(status?: string[]): FreelancerKycDocument[] {
    const rows = (
      status?.length
        ? this.db
            .prepare(
              `SELECT data_json FROM freelancer_kyc WHERE status IN (${status.map(() => '?').join(',')}) ORDER BY updated_at DESC`
            )
            .all(...status)
        : this.db.prepare('SELECT data_json FROM freelancer_kyc ORDER BY updated_at DESC').all()
    ) as { data_json: string }[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  /** Removes every order, verification and (optionally) package. Used by the reset tool. */
  public wipe(opts: { packages?: boolean } = {}) {
    this.db.exec('DELETE FROM market_orders; DELETE FROM freelancer_kyc;');
    if (opts.packages) {
      this.db.exec('DELETE FROM service_packages;');
      this.seedPackagesIfEmpty();
    }
    notifyDataChanged();
  }
}

export const marketStore = new MarketStore();
