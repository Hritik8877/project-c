import express from 'express';
import {
  uploadMaterial, getMaterials, getMaterialById, updateMaterial, deleteMaterial,
} from '../controllers/materialController.js';
import { protect, authorize } from '../middleware/auth.js';
import { uploadStudyMaterial } from '../config/cloudinary.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(getMaterials)
  .post(authorize('teacher'), uploadStudyMaterial, uploadMaterial);

router.route('/:id')
  .get(getMaterialById)
  .put(authorize('teacher'), updateMaterial)
  .delete(authorize('teacher'), deleteMaterial);

export default router;
