import express from 'express';
import {
  getStudents, getStudentById, getStudentPerformance,
  updateProfile, updateProfileImage,
  getTeacherDashboardStats, getStudentDashboardStats,
} from '../controllers/userController.js';
import { protect, authorize } from '../middleware/auth.js';
import { uploadProfileImage } from '../config/cloudinary.js';

const router = express.Router();

router.use(protect);

router.patch('/profile', updateProfile);
router.patch('/profile/image', uploadProfileImage, updateProfileImage);

router.get('/teacher/stats', authorize('teacher'), getTeacherDashboardStats);
router.get('/student/stats', authorize('student'), getStudentDashboardStats);

router.get('/students', authorize('teacher'), getStudents);
router.get('/students/:id', authorize('teacher'), getStudentById);
router.get('/students/:id/performance', authorize('teacher'), getStudentPerformance);

export default router;
