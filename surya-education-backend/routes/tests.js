import express from 'express';
import {
  createTest, getTests, getTestById, updateTest, deleteTest,
  addQuestion, updateQuestion, deleteQuestion,
  publishTest, startTest, submitTest, getResults, evaluateSubmission,
} from '../controllers/testController.js';
import { protect, authorize } from '../middleware/auth.js';
import { onlineTestRules, validate } from '../middleware/validators.js';

const router = express.Router();

router.use(protect);

router.route('/')
  .get(getTests)
  .post(authorize('teacher'), onlineTestRules, validate, createTest);

router.route('/:id')
  .get(getTestById)
  .put(authorize('teacher'), updateTest)
  .delete(authorize('teacher'), deleteTest);

router.patch('/:id/publish', authorize('teacher'), publishTest);
router.post('/:id/start', authorize('student'), startTest);
router.post('/:id/submit', authorize('student'), submitTest);
router.get('/:id/results', getResults);
router.post('/:id/evaluate', authorize('teacher'), evaluateSubmission);

router.post('/:id/questions', authorize('teacher'), addQuestion);
router.put('/:id/questions/:questionId', authorize('teacher'), updateQuestion);
router.delete('/:id/questions/:questionId', authorize('teacher'), deleteQuestion);

export default router;
