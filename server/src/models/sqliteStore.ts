import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { notifyDataChanged } from './changeBus';
import { config } from '../config';
import {
  AssignmentDocument,
  AudioRecordDocument,
  AuditLogDocument,
  BrandSettingsDocument,
  CapacityReservationDocument,
  DeliverableRecord,
  IDCardDocument,
  IntakeSessionDocument,
  InternalStaffDocument,
  MatchingRecordDocument,
  MatchingWeightsDocument,
  OfferLetterDocument,
  OfferLetterTemplateDocument,
  PortfolioItemRecord,
  ProjectBriefVersionDocument,
  ProtectedFileRecord,
  StaffLevel,
  TimeLogRecord,
} from '../types';

export interface SkillTaxonomyRow {
  id: string;
  canonicalName: string;
  category: string;
  synonyms: string[];
  createdAt: string;
}

const LEVEL_CODES: Record<StaffLevel, string> = {
  founder: 'FDR',
  inhouse: 'EMP',
  remote: 'REM',
  intern: 'INT',
};

class SQLiteStore {
  public readonly db: DatabaseSync;
  private inTx = false;

  constructor() {
    if (!fs.existsSync(config.dataDir)) {
      fs.mkdirSync(config.dataDir, { recursive: true });
    }
    if (!fs.existsSync(config.privateStorageDir)) {
      fs.mkdirSync(config.privateStorageDir, { recursive: true });
    }

    this.db = new DatabaseSync(config.sqlitePath);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
    `);
    this.migrateSchema();
  }

  private migrateSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS app_collections (
        collection_key TEXT PRIMARY KEY,
        data_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS brand_settings (
        id TEXT PRIMARY KEY,
        data_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS matching_weights (
        id TEXT PRIMARY KEY,
        data_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS skill_taxonomy (
        id TEXT PRIMARY KEY,
        canonical_name TEXT UNIQUE NOT NULL COLLATE NOCASE,
        category TEXT NOT NULL,
        synonyms_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS hr_sequences (
        seq_key TEXT PRIMARY KEY,
        current_value INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS internal_staff (
        id TEXT PRIMARY KEY,
        user_id TEXT UNIQUE,
        employee_id TEXT UNIQUE NOT NULL,
        serial_number INTEGER NOT NULL,
        level TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL COLLATE NOCASE,
        employment_status TEXT NOT NULL,
        weekly_available_hours REAL NOT NULL DEFAULT 40,
        current_workload_hours REAL NOT NULL DEFAULT 0,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_staff_status ON internal_staff(employment_status);
      CREATE INDEX IF NOT EXISTS idx_staff_level ON internal_staff(level);

      CREATE TABLE IF NOT EXISTS id_cards (
        id TEXT PRIMARY KEY,
        staff_id TEXT NOT NULL,
        employee_id TEXT NOT NULL,
        status TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        valid_till TEXT NOT NULL,
        data_json TEXT NOT NULL,
        issued_at TEXT NOT NULL,
        FOREIGN KEY (staff_id) REFERENCES internal_staff(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_id_cards_staff ON id_cards(staff_id);
      CREATE INDEX IF NOT EXISTS idx_id_cards_eid ON id_cards(employee_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_id_cards_active_staff ON id_cards(staff_id) WHERE status = 'ACTIVE';

      CREATE TABLE IF NOT EXISTS offer_letter_templates (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        employment_type TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS offer_letters (
        id TEXT PRIMARY KEY,
        staff_id TEXT,
        candidate_email TEXT NOT NULL,
        status TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_offer_letters_status ON offer_letters(status);
      CREATE INDEX IF NOT EXISTS idx_offer_letters_email ON offer_letters(candidate_email);

      CREATE TABLE IF NOT EXISTS intake_sessions (
        id TEXT PRIMARY KEY,
        client_id TEXT NOT NULL,
        status TEXT NOT NULL,
        created_project_id TEXT,
        retention_expires_at TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_intake_client ON intake_sessions(client_id);
      CREATE INDEX IF NOT EXISTS idx_intake_status ON intake_sessions(status);

      CREATE TABLE IF NOT EXISTS audio_records (
        id TEXT PRIMARY KEY,
        intake_session_id TEXT NOT NULL,
        client_id TEXT NOT NULL,
        file_id TEXT NOT NULL,
        status TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (intake_session_id) REFERENCES intake_sessions(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_audio_expires ON audio_records(expires_at, status);

      CREATE TABLE IF NOT EXISTS project_brief_versions (
        id TEXT PRIMARY KEY,
        intake_session_id TEXT NOT NULL,
        version INTEGER NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (intake_session_id) REFERENCES intake_sessions(id) ON DELETE CASCADE,
        UNIQUE(intake_session_id, version)
      );

      CREATE TABLE IF NOT EXISTS matching_records (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        candidate_id TEXT NOT NULL,
        channel TEXT NOT NULL,
        eligible INTEGER NOT NULL,
        total_score REAL NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_matching_project ON matching_records(project_id, total_score DESC);

      CREATE TABLE IF NOT EXISTS capacity_reservations (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        staff_id TEXT NOT NULL,
        reserved_hours REAL NOT NULL,
        status TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (staff_id) REFERENCES internal_staff(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_cap_res_project ON capacity_reservations(project_id, status);
      CREATE INDEX IF NOT EXISTS idx_cap_res_staff ON capacity_reservations(staff_id, status);

      CREATE TABLE IF NOT EXISTS assignments (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        candidate_id TEXT NOT NULL,
        candidate_user_id TEXT,
        channel TEXT NOT NULL,
        status TEXT NOT NULL,
        priority_rank INTEGER NOT NULL,
        expires_at TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_assign_project ON assignments(project_id, status);
      CREATE INDEX IF NOT EXISTS idx_assign_candidate ON assignments(candidate_id, status);

      CREATE TABLE IF NOT EXISTS portfolio_items (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        owner_type TEXT NOT NULL,
        category TEXT NOT NULL,
        verification_status TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_portfolio_owner ON portfolio_items(owner_id);

      CREATE TABLE IF NOT EXISTS deliverables (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        milestone_id TEXT,
        submitted_by TEXT NOT NULL,
        status TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_deliverables_project ON deliverables(project_id);

      CREATE TABLE IF NOT EXISTS time_logs (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        developer_id TEXT NOT NULL,
        hours REAL NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_timelogs_project ON time_logs(project_id);

      CREATE TABLE IF NOT EXISTS protected_files (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        scope TEXT NOT NULL,
        project_id TEXT,
        staff_id TEXT,
        intake_session_id TEXT,
        storage_filename TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_logs_rel (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        action TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs_rel(created_at DESC);
    `);
  }

  public runInTransaction<T>(fn: () => T): T {
    if (this.inTx) {
      return fn();
    }
    this.inTx = true;
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback failure if already aborted
      }
      throw err;
    } finally {
      this.inTx = false;
    }
  }

  // --- Legacy Collection Store (in SQLite, replaces .data/db.json) ---
  public loadCollection(key: string): any | null {
    const row = this.db.prepare('SELECT data_json FROM app_collections WHERE collection_key = ?').get(key) as
      | { data_json: string }
      | undefined;
    if (!row) return null;
    return JSON.parse(row.data_json);
  }

  public hasAnyCollections(): boolean {
    const row = this.db.prepare('SELECT COUNT(*) as cnt FROM app_collections').get() as { cnt: number };
    return row.cnt > 0;
  }

  public saveAllCollections(collections: Record<string, any>): void {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(
      `INSERT INTO app_collections (collection_key, data_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(collection_key) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`
    );
    this.runInTransaction(() => {
      for (const [k, v] of Object.entries(collections)) {
        stmt.run(k, JSON.stringify(v), now);
      }
    });
  }

  public importLegacyJsonIfPresent(legacyJsonPath: string): Record<string, any> | null {
    if (this.hasAnyCollections()) return null;
    if (!fs.existsSync(legacyJsonPath)) return null;
    try {
      const parsed = JSON.parse(fs.readFileSync(legacyJsonPath, 'utf-8'));
      return parsed;
    } catch {
      return null;
    }
  }

  // --- Brand Settings ---
  public getBrandSettings(): BrandSettingsDocument | null {
    const row = this.db.prepare('SELECT data_json FROM brand_settings WHERE id = ?').get('default') as
      | { data_json: string }
      | undefined;
    return row ? (JSON.parse(row.data_json) as BrandSettingsDocument) : null;
  }

  public saveBrandSettings(doc: BrandSettingsDocument): BrandSettingsDocument {
    this.db
      .prepare(
        `INSERT INTO brand_settings (id, data_json, updated_at)
         VALUES ('default', ?, ?)
         ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`
      )
      .run(JSON.stringify(doc), doc.updatedAt);
    notifyDataChanged();
    return doc;
  }

  // --- Matching Weights ---
  public getMatchingWeights(): MatchingWeightsDocument | null {
    const row = this.db.prepare('SELECT data_json FROM matching_weights WHERE id = ?').get('default') as
      | { data_json: string }
      | undefined;
    return row ? (JSON.parse(row.data_json) as MatchingWeightsDocument) : null;
  }

  public saveMatchingWeights(doc: MatchingWeightsDocument): MatchingWeightsDocument {
    this.db
      .prepare(
        `INSERT INTO matching_weights (id, data_json, updated_at)
         VALUES ('default', ?, ?)
         ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`
      )
      .run(JSON.stringify(doc), doc.updatedAt);
    return doc;
  }

  // --- Skill Taxonomy ---
  public listSkillTaxonomy(): SkillTaxonomyRow[] {
    const rows = this.db.prepare('SELECT * FROM skill_taxonomy ORDER BY canonical_name ASC').all() as any[];
    return rows.map((r) => ({
      id: r.id,
      canonicalName: r.canonical_name,
      category: r.category,
      synonyms: JSON.parse(r.synonyms_json),
      createdAt: r.created_at,
    }));
  }

  public upsertSkillTaxonomy(row: SkillTaxonomyRow): SkillTaxonomyRow {
    this.db
      .prepare(
        `INSERT INTO skill_taxonomy (id, canonical_name, category, synonyms_json, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(canonical_name) DO UPDATE SET category = excluded.category, synonyms_json = excluded.synonyms_json`
      )
      .run(row.id, row.canonicalName, row.category, JSON.stringify(row.synonyms), row.createdAt);
    return row;
  }

  public deleteSkillTaxonomy(id: string): boolean {
    const res = this.db.prepare('DELETE FROM skill_taxonomy WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  // --- HR Atomic Sequences & Employee ID Generation ---
  private buildSeqKey(level: StaffLevel, joiningDate: string): { seqKey: string; code: string; year: number } {
    const code = LEVEL_CODES[level];
    const d = joiningDate ? new Date(joiningDate) : new Date();
    const year = Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
    const seqKey = level === 'founder' ? 'FDR' : `${code}:${year}`;
    return { seqKey, code, year };
  }

  public formatEmployeeId(level: StaffLevel, joiningDate: string, serial: number): string {
    const { code, year } = this.buildSeqKey(level, joiningDate);
    const padded = String(serial).padStart(3, '0');
    return level === 'founder' ? `DDS/FDR/${padded}` : `DDS/${code}/${year}/${padded}`;
  }

  public previewNextEmployeeId(level: StaffLevel, joiningDate: string): { employeeId: string; serialNumber: number } {
    const { seqKey } = this.buildSeqKey(level, joiningDate);
    const row = this.db.prepare('SELECT current_value FROM hr_sequences WHERE seq_key = ?').get(seqKey) as
      | { current_value: number }
      | undefined;
    const nextSerial = (row?.current_value || 0) + 1;
    return {
      employeeId: this.formatEmployeeId(level, joiningDate, nextSerial),
      serialNumber: nextSerial,
    };
  }

  public allocateEmployeeId(level: StaffLevel, joiningDate: string): { employeeId: string; serialNumber: number } {
    return this.runInTransaction(() => {
      const { seqKey } = this.buildSeqKey(level, joiningDate);
      const now = new Date().toISOString();
      this.db
        .prepare(
          `INSERT INTO hr_sequences (seq_key, current_value, updated_at)
           VALUES (?, 0, ?)
           ON CONFLICT(seq_key) DO NOTHING`
        )
        .run(seqKey, now);

      let nextSerial = 1;
      let employeeId = '';
      // Ensure no collision even if manual IDs were imported
      while (true) {
        this.db
          .prepare('UPDATE hr_sequences SET current_value = current_value + 1, updated_at = ? WHERE seq_key = ?')
          .run(now, seqKey);
        const row = this.db.prepare('SELECT current_value FROM hr_sequences WHERE seq_key = ?').get(seqKey) as {
          current_value: number;
        };
        nextSerial = row.current_value;
        employeeId = this.formatEmployeeId(level, joiningDate, nextSerial);
        const collision = this.db
          .prepare('SELECT id FROM internal_staff WHERE employee_id = ?')
          .get(employeeId);
        if (!collision) break;
      }

      return { employeeId, serialNumber: nextSerial };
    });
  }

  // --- Internal Staff ---
  public listInternalStaff(): InternalStaffDocument[] {
    const rows = this.db.prepare('SELECT data_json FROM internal_staff ORDER BY created_at DESC').all() as {
      data_json: string;
    }[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public getInternalStaffById(id: string): InternalStaffDocument | null {
    const row = this.db.prepare('SELECT data_json FROM internal_staff WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public getInternalStaffByUserId(userId: string): InternalStaffDocument | null {
    const row = this.db.prepare('SELECT data_json FROM internal_staff WHERE user_id = ?').get(userId) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public getInternalStaffByEmployeeId(employeeId: string): InternalStaffDocument | null {
    const row = this.db.prepare('SELECT data_json FROM internal_staff WHERE employee_id = ?').get(employeeId) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public saveInternalStaff(doc: InternalStaffDocument): InternalStaffDocument {
    this.db
      .prepare(
        `INSERT INTO internal_staff (
          id, user_id, employee_id, serial_number, level, email, employment_status,
          weekly_available_hours, current_workload_hours, data_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          user_id = excluded.user_id,
          employee_id = excluded.employee_id,
          serial_number = excluded.serial_number,
          level = excluded.level,
          email = excluded.email,
          employment_status = excluded.employment_status,
          weekly_available_hours = excluded.weekly_available_hours,
          current_workload_hours = excluded.current_workload_hours,
          data_json = excluded.data_json,
          updated_at = excluded.updated_at`
      )
      .run(
        doc.id,
        doc.userId || null,
        doc.employeeId,
        doc.serialNumber,
        doc.level,
        doc.email,
        doc.employmentStatus,
        doc.weeklyAvailableHours,
        doc.currentWorkloadHours,
        JSON.stringify(doc),
        doc.createdAt,
        doc.updatedAt
      );
    return doc;
  }

  public deleteInternalStaff(id: string): boolean {
    const res = this.db.prepare('DELETE FROM internal_staff WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  // --- Atomic Capacity Reservation (Concurrent-Safe) ---
  public reserveStaffCapacityAtomic(
    projectId: string,
    staffId: string,
    reservedHours: number,
    expiresAt: string
  ): { ok: true; reservation: CapacityReservationDocument } | { ok: false; reason: string } {
    return this.runInTransaction(() => {
      const staff = this.getInternalStaffById(staffId);
      if (!staff) {
        return { ok: false, reason: 'STAFF_NOT_FOUND' };
      }
      if (staff.employmentStatus !== 'ACTIVE') {
        return { ok: false, reason: `STAFF_STATUS_${staff.employmentStatus}` };
      }

      const upd = this.db
        .prepare(
          `UPDATE internal_staff
           SET current_workload_hours = current_workload_hours + ?, updated_at = ?
           WHERE id = ? AND employment_status = 'ACTIVE' AND (weekly_available_hours - current_workload_hours) >= ?`
        )
        .run(reservedHours, new Date().toISOString(), staffId, reservedHours);

      if (Number(upd.changes) === 0) {
        return { ok: false, reason: 'INSUFFICIENT_CAPACITY' };
      }

      const updatedWorkload = Number((staff.currentWorkloadHours + reservedHours).toFixed(2));
      const updatedStaff: InternalStaffDocument = {
        ...staff,
        currentWorkloadHours: updatedWorkload,
        updatedAt: new Date().toISOString(),
      };
      this.db
        .prepare('UPDATE internal_staff SET data_json = ? WHERE id = ?')
        .run(JSON.stringify(updatedStaff), staffId);

      const now = new Date().toISOString();
      const reservation: CapacityReservationDocument = {
        id: `capres-${crypto.randomUUID().slice(0, 8)}`,
        projectId,
        staffId,
        reservedHours,
        status: 'RESERVED',
        expiresAt,
        createdAt: now,
        updatedAt: now,
      };
      this.db
        .prepare(
          `INSERT INTO capacity_reservations (id, project_id, staff_id, reserved_hours, status, expires_at, data_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          reservation.id,
          reservation.projectId,
          reservation.staffId,
          reservation.reservedHours,
          reservation.status,
          reservation.expiresAt,
          JSON.stringify(reservation),
          reservation.createdAt,
          reservation.updatedAt
        );

      return { ok: true, reservation };
    });
  }

  public confirmCapacityReservation(reservationId: string): CapacityReservationDocument | null {
    return this.runInTransaction(() => {
      const row = this.db
        .prepare('SELECT data_json FROM capacity_reservations WHERE id = ?')
        .get(reservationId) as { data_json: string } | undefined;
      if (!row) return null;
      const resv = JSON.parse(row.data_json) as CapacityReservationDocument;
      if (resv.status !== 'RESERVED') return resv;
      resv.status = 'CONFIRMED';
      resv.updatedAt = new Date().toISOString();
      this.db
        .prepare('UPDATE capacity_reservations SET status = ?, data_json = ?, updated_at = ? WHERE id = ?')
        .run(resv.status, JSON.stringify(resv), resv.updatedAt, resv.id);
      return resv;
    });
  }

  public releaseCapacityReservation(
    reservationId: string,
    targetStatus: 'RELEASED' | 'EXPIRED' = 'RELEASED'
  ): CapacityReservationDocument | null {
    return this.runInTransaction(() => {
      const row = this.db
        .prepare('SELECT data_json FROM capacity_reservations WHERE id = ?')
        .get(reservationId) as { data_json: string } | undefined;
      if (!row) return null;
      const resv = JSON.parse(row.data_json) as CapacityReservationDocument;
      if (resv.status === 'RELEASED' || resv.status === 'EXPIRED') return resv;

      const staff = this.getInternalStaffById(resv.staffId);
      if (staff) {
        const nextWorkload = Math.max(0, Number((staff.currentWorkloadHours - resv.reservedHours).toFixed(2)));
        const updatedStaff: InternalStaffDocument = {
          ...staff,
          currentWorkloadHours: nextWorkload,
          updatedAt: new Date().toISOString(),
        };
        this.db
          .prepare('UPDATE internal_staff SET current_workload_hours = ?, data_json = ?, updated_at = ? WHERE id = ?')
          .run(nextWorkload, JSON.stringify(updatedStaff), updatedStaff.updatedAt, staff.id);
      }

      resv.status = targetStatus;
      resv.updatedAt = new Date().toISOString();
      this.db
        .prepare('UPDATE capacity_reservations SET status = ?, data_json = ?, updated_at = ? WHERE id = ?')
        .run(resv.status, JSON.stringify(resv), resv.updatedAt, resv.id);
      return resv;
    });
  }

  public listCapacityReservations(projectId?: string): CapacityReservationDocument[] {
    const rows = projectId
      ? (this.db.prepare('SELECT data_json FROM capacity_reservations WHERE project_id = ?').all(projectId) as any[])
      : (this.db.prepare('SELECT data_json FROM capacity_reservations').all() as any[]);
    return rows.map((r) => JSON.parse(r.data_json));
  }

  // --- ID Cards ---
  public listIDCards(staffId?: string): IDCardDocument[] {
    const rows = staffId
      ? (this.db.prepare('SELECT data_json FROM id_cards WHERE staff_id = ? ORDER BY issued_at DESC').all(staffId) as any[])
      : (this.db.prepare('SELECT data_json FROM id_cards ORDER BY issued_at DESC').all() as any[]);
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public getIDCardById(id: string): IDCardDocument | null {
    const row = this.db.prepare('SELECT data_json FROM id_cards WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public getActiveIDCardForStaff(staffId: string): IDCardDocument | null {
    const row = this.db
      .prepare("SELECT data_json FROM id_cards WHERE staff_id = ? AND status = 'ACTIVE'")
      .get(staffId) as { data_json: string } | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public saveIDCard(card: IDCardDocument): IDCardDocument {
    this.db
      .prepare(
        `INSERT INTO id_cards (id, staff_id, employee_id, status, version, valid_till, data_json, issued_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           status = excluded.status,
           version = excluded.version,
           valid_till = excluded.valid_till,
           data_json = excluded.data_json`
      )
      .run(
        card.id,
        card.staffId,
        card.employeeId,
        card.status,
        card.version,
        card.validTill,
        JSON.stringify(card),
        card.issuedAt
      );
    return card;
  }

  // --- Offer Letter Templates ---
  public listOfferTemplates(): OfferLetterTemplateDocument[] {
    const rows = this.db
      .prepare('SELECT data_json FROM offer_letter_templates ORDER BY created_at DESC')
      .all() as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public getOfferTemplateById(id: string): OfferLetterTemplateDocument | null {
    const row = this.db.prepare('SELECT data_json FROM offer_letter_templates WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public saveOfferTemplate(tpl: OfferLetterTemplateDocument): OfferLetterTemplateDocument {
    this.db
      .prepare(
        `INSERT INTO offer_letter_templates (id, name, employment_type, is_active, data_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           employment_type = excluded.employment_type,
           is_active = excluded.is_active,
           data_json = excluded.data_json,
           updated_at = excluded.updated_at`
      )
      .run(tpl.id, tpl.name, tpl.employmentType, tpl.isActive ? 1 : 0, JSON.stringify(tpl), tpl.createdAt, tpl.updatedAt);
    return tpl;
  }

  // --- Offer Letters ---
  public listOfferLetters(status?: string): OfferLetterDocument[] {
    const rows = status
      ? (this.db
          .prepare('SELECT data_json FROM offer_letters WHERE status = ? ORDER BY created_at DESC')
          .all(status) as any[])
      : (this.db.prepare('SELECT data_json FROM offer_letters ORDER BY created_at DESC').all() as any[]);
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public getOfferLetterById(id: string): OfferLetterDocument | null {
    const row = this.db.prepare('SELECT data_json FROM offer_letters WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public saveOfferLetter(doc: OfferLetterDocument): OfferLetterDocument {
    this.db
      .prepare(
        `INSERT INTO offer_letters (id, staff_id, candidate_email, status, version, data_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           staff_id = excluded.staff_id,
           candidate_email = excluded.candidate_email,
           status = excluded.status,
           version = excluded.version,
           data_json = excluded.data_json,
           updated_at = excluded.updated_at`
      )
      .run(
        doc.id,
        doc.staffId || null,
        doc.candidateEmail,
        doc.status,
        doc.version,
        JSON.stringify(doc),
        doc.createdAt,
        doc.updatedAt
      );
    return doc;
  }

  // --- Intake Sessions, Audio Records, Brief Versions ---
  public saveIntakeSession(doc: IntakeSessionDocument): IntakeSessionDocument {
    this.db
      .prepare(
        `INSERT INTO intake_sessions (id, client_id, status, created_project_id, retention_expires_at, data_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           status = excluded.status,
           created_project_id = excluded.created_project_id,
           retention_expires_at = excluded.retention_expires_at,
           data_json = excluded.data_json,
           updated_at = excluded.updated_at`
      )
      .run(
        doc.id,
        doc.clientId,
        doc.status,
        doc.createdProjectId || null,
        doc.retentionExpiresAt,
        JSON.stringify(doc),
        doc.createdAt,
        doc.updatedAt
      );
    return doc;
  }

  public getIntakeSessionById(id: string): IntakeSessionDocument | null {
    const row = this.db.prepare('SELECT data_json FROM intake_sessions WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public listIntakeSessions(clientId?: string): IntakeSessionDocument[] {
    const rows = clientId
      ? (this.db
          .prepare('SELECT data_json FROM intake_sessions WHERE client_id = ? ORDER BY created_at DESC')
          .all(clientId) as any[])
      : (this.db.prepare('SELECT data_json FROM intake_sessions ORDER BY created_at DESC').all() as any[]);
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public saveAudioRecord(doc: AudioRecordDocument): AudioRecordDocument {
    this.db
      .prepare(
        `INSERT INTO audio_records (id, intake_session_id, client_id, file_id, status, expires_at, data_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           status = excluded.status,
           expires_at = excluded.expires_at,
           data_json = excluded.data_json`
      )
      .run(
        doc.id,
        doc.intakeSessionId,
        doc.clientId,
        doc.fileId,
        doc.status,
        doc.expiresAt,
        JSON.stringify(doc),
        doc.createdAt
      );
    return doc;
  }

  public listExpiredAudioRecords(nowIso: string): AudioRecordDocument[] {
    const rows = this.db
      .prepare("SELECT data_json FROM audio_records WHERE status != 'DELETED' AND expires_at <= ?")
      .all(nowIso) as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public saveBriefVersion(doc: ProjectBriefVersionDocument): ProjectBriefVersionDocument {
    this.db
      .prepare(
        `INSERT INTO project_brief_versions (id, intake_session_id, version, data_json, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(intake_session_id, version) DO UPDATE SET data_json = excluded.data_json`
      )
      .run(doc.id, doc.intakeSessionId, doc.version, JSON.stringify(doc), doc.createdAt);
    return doc;
  }

  public listBriefVersions(intakeSessionId: string): ProjectBriefVersionDocument[] {
    const rows = this.db
      .prepare('SELECT data_json FROM project_brief_versions WHERE intake_session_id = ? ORDER BY version DESC')
      .all(intakeSessionId) as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  // --- Matching Records & Assignments ---
  public saveMatchingRecords(projectId: string, records: MatchingRecordDocument[]): void {
    this.runInTransaction(() => {
      this.db.prepare('DELETE FROM matching_records WHERE project_id = ?').run(projectId);
      const stmt = this.db.prepare(
        `INSERT INTO matching_records (id, project_id, candidate_id, channel, eligible, total_score, data_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const r of records) {
        stmt.run(
          r.id,
          r.projectId,
          r.candidateId,
          r.channel,
          r.eligible ? 1 : 0,
          r.totalScore,
          JSON.stringify(r),
          r.createdAt
        );
      }
    });
  }

  public listMatchingRecords(projectId: string): MatchingRecordDocument[] {
    const rows = this.db
      .prepare('SELECT data_json FROM matching_records WHERE project_id = ? ORDER BY eligible DESC, total_score DESC')
      .all(projectId) as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public saveAssignment(doc: AssignmentDocument): AssignmentDocument {
    this.db
      .prepare(
        `INSERT INTO assignments (id, project_id, candidate_id, candidate_user_id, channel, status, priority_rank, expires_at, data_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           status = excluded.status,
           expires_at = excluded.expires_at,
           data_json = excluded.data_json`
      )
      .run(
        doc.id,
        doc.projectId,
        doc.candidateId,
        doc.candidateUserId || null,
        doc.channel,
        doc.status,
        doc.priorityRank,
        doc.expiresAt,
        JSON.stringify(doc),
        doc.createdAt
      );
    return doc;
  }

  public getAssignmentById(id: string): AssignmentDocument | null {
    const row = this.db.prepare('SELECT data_json FROM assignments WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public listAssignments(filters?: {
    projectId?: string;
    candidateId?: string;
    candidateUserId?: string;
    status?: string;
  }): AssignmentDocument[] {
    const clauses: string[] = [];
    const params: any[] = [];
    if (filters?.projectId) {
      clauses.push('project_id = ?');
      params.push(filters.projectId);
    }
    if (filters?.candidateId) {
      clauses.push('candidate_id = ?');
      params.push(filters.candidateId);
    }
    if (filters?.candidateUserId) {
      clauses.push('candidate_user_id = ?');
      params.push(filters.candidateUserId);
    }
    if (filters?.status) {
      clauses.push('status = ?');
      params.push(filters.status);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT data_json FROM assignments ${where} ORDER BY created_at DESC`)
      .all(...params) as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  // --- Portfolio Items ---
  public savePortfolioItem(doc: PortfolioItemRecord): PortfolioItemRecord {
    this.db
      .prepare(
        `INSERT INTO portfolio_items (id, owner_id, owner_type, category, verification_status, data_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           category = excluded.category,
           verification_status = excluded.verification_status,
           data_json = excluded.data_json`
      )
      .run(
        doc.id,
        doc.ownerId,
        doc.ownerType,
        doc.category,
        doc.verificationStatus,
        JSON.stringify(doc),
        doc.createdAt
      );
    return doc;
  }

  public getPortfolioItemById(id: string): PortfolioItemRecord | null {
    const row = this.db.prepare('SELECT data_json FROM portfolio_items WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public listPortfolioItems(ownerId?: string, verificationStatus?: string): PortfolioItemRecord[] {
    const clauses: string[] = [];
    const params: any[] = [];
    if (ownerId) {
      clauses.push('owner_id = ?');
      params.push(ownerId);
    }
    if (verificationStatus) {
      clauses.push('verification_status = ?');
      params.push(verificationStatus);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT data_json FROM portfolio_items ${where} ORDER BY created_at DESC`)
      .all(...params) as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public deletePortfolioItem(id: string): boolean {
    const res = this.db.prepare('DELETE FROM portfolio_items WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  // --- Deliverables & Time Logs ---
  public saveDeliverable(doc: DeliverableRecord): DeliverableRecord {
    this.db
      .prepare(
        `INSERT INTO deliverables (id, project_id, milestone_id, submitted_by, status, data_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           status = excluded.status,
           data_json = excluded.data_json`
      )
      .run(
        doc.id,
        doc.projectId,
        doc.milestoneId || null,
        doc.submittedBy,
        doc.status,
        JSON.stringify(doc),
        doc.createdAt
      );
    return doc;
  }

  public getDeliverableById(id: string): DeliverableRecord | null {
    const row = this.db.prepare('SELECT data_json FROM deliverables WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public listDeliverables(projectId: string): DeliverableRecord[] {
    const rows = this.db
      .prepare('SELECT data_json FROM deliverables WHERE project_id = ? ORDER BY created_at DESC')
      .all(projectId) as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public saveTimeLog(doc: TimeLogRecord): TimeLogRecord {
    this.db
      .prepare(
        `INSERT INTO time_logs (id, project_id, developer_id, hours, data_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(doc.id, doc.projectId, doc.developerId, doc.hours, JSON.stringify(doc), doc.createdAt);
    return doc;
  }

  public listTimeLogs(projectId?: string, developerId?: string): TimeLogRecord[] {
    const clauses: string[] = [];
    const params: any[] = [];
    if (projectId) {
      clauses.push('project_id = ?');
      params.push(projectId);
    }
    if (developerId) {
      clauses.push('developer_id = ?');
      params.push(developerId);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT data_json FROM time_logs ${where} ORDER BY created_at DESC`)
      .all(...params) as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  // --- Protected Files ---
  public saveProtectedFile(doc: ProtectedFileRecord): ProtectedFileRecord {
    this.db
      .prepare(
        `INSERT INTO protected_files (id, owner_id, scope, project_id, staff_id, intake_session_id, storage_filename, data_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET owner_id = excluded.owner_id, scope = excluded.scope, data_json = excluded.data_json`
      )
      .run(
        doc.id,
        doc.ownerId,
        doc.scope,
        doc.projectId || null,
        doc.staffId || null,
        doc.intakeSessionId || null,
        doc.storageFilename,
        JSON.stringify(doc),
        doc.createdAt
      );
    notifyDataChanged();
    return doc;
  }

  public getProtectedFileById(id: string): ProtectedFileRecord | null {
    const row = this.db.prepare('SELECT data_json FROM protected_files WHERE id = ?').get(id) as
      | { data_json: string }
      | undefined;
    return row ? JSON.parse(row.data_json) : null;
  }

  public listProtectedFiles(): ProtectedFileRecord[] {
    const rows = this.db.prepare('SELECT data_json FROM protected_files ORDER BY created_at ASC').all() as {
      data_json: string;
    }[];
    return rows.map((r) => JSON.parse(r.data_json));
  }

  /** Set by the file storage service so stored bytes in Supabase are removed too. */
  public onProtectedFileDeleted: ((file: ProtectedFileRecord) => void) | null = null;

  public deleteProtectedFile(id: string): boolean {
    const file = this.getProtectedFileById(id);
    if (!file) return false;
    if (this.onProtectedFileDeleted) {
      try {
        this.onProtectedFileDeleted(file);
      } catch {
        // ignore
      }
    }
    const diskPath = path.join(config.privateStorageDir, file.storageFilename);
    if (fs.existsSync(diskPath)) {
      try {
        fs.unlinkSync(diskPath);
      } catch {
        // ignore fs unlink errors
      }
    }
    this.db.prepare('DELETE FROM protected_files WHERE id = ?').run(id);
    notifyDataChanged();
    return true;
  }

  // --- Relational Audit Log ---
  public appendAuditLog(doc: AuditLogDocument): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO audit_logs_rel (id, user_id, action, data_json, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(doc.id, doc.userId || null, doc.action, JSON.stringify(doc), doc.createdAt);
  }

  public listRelationalAuditLogs(limit = 200): AuditLogDocument[] {
    const rows = this.db
      .prepare('SELECT data_json FROM audit_logs_rel ORDER BY created_at DESC LIMIT ?')
      .all(limit) as any[];
    return rows.map((r) => JSON.parse(r.data_json));
  }
}

export const sqliteStore = new SQLiteStore();
