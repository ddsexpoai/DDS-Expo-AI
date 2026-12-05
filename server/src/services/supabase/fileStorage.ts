import fs from 'fs';
import path from 'path';
import { config } from '../../config';
import { sqliteStore } from '../../models/sqliteStore';
import { ProtectedFileRecord } from '../../types';
import { describeSupabaseError, supabaseAdmin, supabaseEnabled } from './supabase';

/**
 * Where uploaded files live.
 *  - With Supabase configured: a private Supabase Storage bucket (default "dds-private"), in folders such as
 *    kyc/<user>/, orders/<user>/, voice-notes/<user>/, avatars/<user>/.
 *  - Without Supabase: the server's private folder (.data/private_storage).
 * Files are never public: the server checks who is asking before it streams a file.
 */

const FOLDER: Record<ProtectedFileRecord['scope'], string> = {
  INTAKE_AUDIO: 'voice-notes',
  VOICE_NOTE: 'voice-notes',
  INTAKE_ATTACHMENT: 'orders',
  ORDER_FILE: 'orders',
  DELIVERABLE: 'deliveries',
  KYC_DOCUMENT: 'kyc',
  AVATAR: 'avatars',
  HR_PHOTO: 'hr',
  HR_DOCUMENT: 'hr',
};

let bucketReady: Promise<void> | null = null;

function localPathFor(rec: ProtectedFileRecord): string {
  const base = path.resolve(config.privateStorageDir);
  return path.resolve(base, path.basename(rec.storageFilename));
}

function objectPath(rec: ProtectedFileRecord): string {
  const owner = String(rec.ownerId || 'unknown').replace(/[^A-Za-z0-9_-]/g, '_');
  return `${FOLDER[rec.scope] || 'files'}/${owner}/${path.basename(rec.storageFilename)}`;
}

export const fileStorage = {
  backendName(): 'supabase' | 'local' {
    return supabaseEnabled() ? 'supabase' : 'local';
  },

  /** Make sure the private bucket exists (created automatically on first use). */
  ensureBucket(): Promise<void> {
    if (!supabaseEnabled()) return Promise.resolve();
    if (!bucketReady) {
      bucketReady = (async () => {
        const storage = supabaseAdmin().storage;
        const { data, error } = await storage.getBucket(config.supabase.bucket);
        if (data && !error) {
          if ((data as { public?: boolean }).public) {
            console.warn(`[supabase] bucket "${config.supabase.bucket}" is PUBLIC — make it private in the Supabase dashboard.`);
          }
          return;
        }
        const created = await storage.createBucket(config.supabase.bucket, {
          public: false,
          fileSizeLimit: 50 * 1024 * 1024,
        });
        if (created.error && !/already exists/i.test(created.error.message)) throw created.error;
        console.log(`[supabase] created private storage bucket "${config.supabase.bucket}"`);
      })().catch((err) => {
        bucketReady = null;
        throw err;
      });
    }
    return bucketReady;
  },

  /**
   * Save an uploaded file's details, then move the file itself to Supabase Storage (when configured).
   * If Supabase cannot be reached the file stays on this server and is copied later automatically.
   */
  async store(rec: ProtectedFileRecord): Promise<ProtectedFileRecord> {
    rec.storageBackend = rec.storageBackend || 'local';
    sqliteStore.saveProtectedFile(rec);
    if (!supabaseEnabled()) return rec;
    try {
      await this.copyToSupabase(rec);
    } catch (err) {
      console.warn(`[supabase] file ${rec.id} kept on this server for now: ${describeSupabaseError(err)}`);
    }
    return sqliteStore.getProtectedFileById(rec.id) || rec;
  },

  async copyToSupabase(rec: ProtectedFileRecord): Promise<void> {
    const local = localPathFor(rec);
    if (!fs.existsSync(local)) throw new Error(`local file missing for ${rec.id}`);
    await this.ensureBucket();
    const body = fs.readFileSync(local);
    const key = objectPath(rec);
    const { error } = await supabaseAdmin()
      .storage.from(config.supabase.bucket)
      .upload(key, body, { contentType: rec.mimeType || 'application/octet-stream', upsert: true });
    if (error) throw error;
    const updated: ProtectedFileRecord = { ...rec, storageBackend: 'supabase', storagePath: key };
    sqliteStore.saveProtectedFile(updated);
    try {
      fs.unlinkSync(local);
    } catch {
      // ignore
    }
  },

  /** Read a file's bytes from wherever it is stored. */
  async read(rec: ProtectedFileRecord): Promise<Buffer | null> {
    if (rec.storageBackend === 'supabase' && rec.storagePath) {
      if (!supabaseEnabled()) {
        console.warn(`[files] ${rec.id} is in Supabase but SUPABASE_URL / SUPABASE_SECRET_KEY are not set.`);
        return null;
      }
      const { data, error } = await supabaseAdmin().storage.from(config.supabase.bucket).download(rec.storagePath);
      if (error || !data) {
        console.warn(`[supabase] download failed for ${rec.id}: ${describeSupabaseError(error)}`);
        return null;
      }
      return Buffer.from(await data.arrayBuffer());
    }
    const local = localPathFor(rec);
    if (!local.startsWith(path.resolve(config.privateStorageDir)) || !fs.existsSync(local)) return null;
    return fs.readFileSync(local);
  },

  /** Delete the stored bytes (the metadata row is removed by the caller). */
  async removeBytes(rec: ProtectedFileRecord): Promise<void> {
    if (rec.storageBackend === 'supabase' && rec.storagePath && supabaseEnabled()) {
      const { error } = await supabaseAdmin().storage.from(config.supabase.bucket).remove([rec.storagePath]);
      if (error) console.warn(`[supabase] could not delete ${rec.storagePath}: ${describeSupabaseError(error)}`);
    }
  },

  /** Copy every file that is still on this server into Supabase Storage (runs at start-up). */
  async migrateLocalFiles(): Promise<{ moved: number; failed: number; missing: number }> {
    const result = { moved: 0, failed: 0, missing: 0 };
    if (!supabaseEnabled()) return result;
    for (const rec of sqliteStore.listProtectedFiles()) {
      if (rec.storageBackend === 'supabase') continue;
      if (!fs.existsSync(localPathFor(rec))) {
        result.missing++;
        continue;
      }
      try {
        await this.copyToSupabase(rec);
        result.moved++;
      } catch (err) {
        result.failed++;
        console.warn(`[supabase] file ${rec.id} not copied: ${describeSupabaseError(err)}`);
      }
    }
    if (result.moved || result.failed) {
      console.log(`[supabase] files copied to Supabase Storage: ${result.moved}${result.failed ? `, failed: ${result.failed}` : ''}`);
    }
    return result;
  },
};

// Deleting a file record also deletes the stored bytes in Supabase.
sqliteStore.onProtectedFileDeleted = (rec) => {
  fileStorage.removeBytes(rec).catch(() => undefined);
};
