import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { config } from '../config';

function ensurePrivateDir() {
  if (!fs.existsSync(config.privateStorageDir)) {
    fs.mkdirSync(config.privateStorageDir, { recursive: true });
  }
}

const privateStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensurePrivateDir();
    cb(null, config.privateStorageDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    const unique = `${Date.now()}-${crypto.randomBytes(10).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

const allowedImageMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const allowedAudioMimes = [
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'video/webm',
];

const allowedAttachmentMimes = [
  ...allowedImageMimes,
  'application/pdf',
  'text/plain',
  'text/markdown',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
];

export const uploadAvatar = multer({
  storage: privateStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (_req, file, cb) => {
    if (allowedImageMimes.includes(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_FILE_TYPE: Only JPG, PNG, and WebP images are permitted.'));
    }
  },
});

export const uploadIntakeAudio = multer({
  storage: privateStorage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB
  },
  fileFilter: (_req, file, cb) => {
    const baseMime = file.mimetype.split(';')[0].trim().toLowerCase();
    if (allowedAudioMimes.includes(baseMime)) {
      cb(null, true);
    } else {
      cb(new Error(`INVALID_AUDIO_TYPE: Unsupported audio format (${file.mimetype}).`));
    }
  },
});

export const uploadProjectAttachment = multer({
  storage: privateStorage,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB
  },
  fileFilter: (_req, file, cb) => {
    const baseMime = file.mimetype.split(';')[0].trim().toLowerCase();
    if (allowedAttachmentMimes.includes(baseMime)) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_FILE_TYPE: Only PDF, images, DOCX, TXT, and ZIP files are permitted.'));
    }
  },
});

/** Freelancer verification documents: photos (or a PDF) up to 8 MB. */
export const uploadKycDocument = multer({
  storage: privateStorage,
  limits: {
    fileSize: 8 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const baseMime = file.mimetype.split(';')[0].trim().toLowerCase();
    if ([...allowedImageMimes, 'application/pdf'].includes(baseMime)) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_FILE_TYPE: Please upload a JPG, PNG or WebP photo (or a PDF).'));
    }
  },
});

/** Order files: reference photos, documents and short videos up to 50 MB. */
export const uploadOrderFile = multer({
  storage: privateStorage,
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const baseMime = file.mimetype.split(';')[0].trim().toLowerCase();
    const allowed = [...allowedAttachmentMimes, 'video/mp4', 'video/quicktime', 'video/webm', 'image/gif', 'image/svg+xml'];
    if (allowed.includes(baseMime)) {
      cb(null, true);
    } else {
      cb(new Error('INVALID_FILE_TYPE: Please upload photos, videos (MP4), PDF, Word or ZIP files.'));
    }
  },
});
