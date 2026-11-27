import express from 'express';
import {
  registerStudent, registerTeacher, login, refreshToken,
  logout, getMe, forgotPassword, resetPassword,
  updatePushToken, changePassword,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import {
  registerStudentRules, registerTeacherRules, loginRules,
  forgotPasswordRules, resetPasswordRules, validate,
} from '../middleware/validators.js';

const router = express.Router();

router.post('/register/student', registerStudentRules, validate, registerStudent);
router.post('/register/teacher', registerTeacherRules, validate, registerTeacher);
router.post('/login', loginRules, validate, login);
router.post('/refresh', refreshToken);
router.post('/forgot-password', forgotPasswordRules, validate, forgotPassword);
router.post('/reset-password/:token', resetPasswordRules, validate, resetPassword);

router.use(protect);
router.get('/me', getMe);
router.post('/logout', logout);
router.patch('/update-push-token', updatePushToken);
router.patch('/change-password', changePassword);

export default router;
