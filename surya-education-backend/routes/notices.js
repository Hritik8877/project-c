import express from 'express';
import {
  createNotice, getNotices, getNoticeById, updateNotice, deleteNotice,
} from '../controllers/noticeController.js';
import { protect, authorize } from '../middleware/auth.js';
import { noticeRules, validate } from '../middleware/validators.js';
import { uploadNoticeAttachment } from '../config/cloudinary.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(getNotices)
  .post(authorize('teacher'), uploadNoticeAttachment, noticeRules, validate, createNotice);

router.route('/:id')
  .get(getNoticeById)
  .put(authorize('teacher'), updateNotice)
  .delete(authorize('teacher'), deleteNotice);

export default router;
