import { Router } from 'express';
import {
  listIntakeSessions,
  createIntakeSession,
  getIntakeSession,
  uploadAndTranscribeAudio,
  updateTranscript,
  uploadIntakeAttachment,
  generateIntakeBrief,
  clarifyIntakeBrief,
  updateIntakeBriefManually,
  confirmIntakeAndCreateProject,
} from '../controllers/intakeController';
import { authenticate, optionalAuthenticate } from '../middleware/authMiddleware';
import { uploadIntakeAudio, uploadProjectAttachment } from '../middleware/uploadMiddleware';

const router = Router();

router.get('/', authenticate, listIntakeSessions);
router.post('/', optionalAuthenticate, createIntakeSession);
router.get('/:id', optionalAuthenticate, getIntakeSession);
router.post('/:id/audio', optionalAuthenticate, uploadIntakeAudio.single('audio'), uploadAndTranscribeAudio);
router.put('/:id/transcript', optionalAuthenticate, updateTranscript);
router.post('/:id/attachments', optionalAuthenticate, uploadProjectAttachment.single('file'), uploadIntakeAttachment);
router.post('/:id/brief', optionalAuthenticate, generateIntakeBrief);
router.post('/:id/clarify', optionalAuthenticate, clarifyIntakeBrief);
router.put('/:id/brief', authenticate, updateIntakeBriefManually);
router.post('/:id/confirm', authenticate, confirmIntakeAndCreateProject);

export default router;
