import express from 'express';
import {
  createLiveClass, getLiveClasses, getLiveClassById,
  updateLiveClass, deleteLiveClass, joinLiveClass,
  getProviderAuthUrl, getProviderStatus, providerOAuthCallback,
} from '../controllers/liveClassController.js';
import { protect, authorize } from '../middleware/auth.js';
import { liveClassRules, validate } from '../middleware/validators.js';

const router = express.Router();

router.get('/integrations/:provider/callback', providerOAuthCallback);

router.use(protect);

router.get('/integrations/status', authorize('teacher'), getProviderStatus);
router.get('/integrations/:provider/auth-url', authorize('teacher'), getProviderAuthUrl);

router.route('/')
  .get(getLiveClasses)
  .post(authorize('teacher'), liveClassRules, validate, createLiveClass);

router.route('/:id')
  .get(getLiveClassById)
  .put(authorize('teacher'), updateLiveClass)
  .delete(authorize('teacher'), deleteLiveClass);

router.post('/:id/join', authorize('student'), joinLiveClass);

export default router;
