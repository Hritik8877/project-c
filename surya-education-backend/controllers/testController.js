import OnlineTest from '../models/OnlineTest.js';
import TestSubmission from '../models/TestSubmission.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { sendExpoPushNotifications } from '../services/notificationService.js';

const getQuestionValidationError = (question) => {
  if (!question || typeof question !== 'object') return 'Question details are required.';
  const validTypes = ['mcq', 'true_false', 'short_answer', 'long_answer'];
  if (!validTypes.includes(question.type)) return 'Select a valid question type.';
  if (typeof question.questionText !== 'string' || !question.questionText.trim()) {
    return 'Question text is required.';
  }
  if (!Number.isInteger(Number(question.marks)) || Number(question.marks) < 1) {
    return 'Question marks must be a positive whole number.';
  }

  if (question.type === 'mcq') {
    if (!Array.isArray(question.options) || question.options.length < 2) {
      return 'Add at least two options for a multiple-choice question.';
    }
    if (question.options.some((option) => !option || typeof option.text !== 'string' || !option.text.trim())) {
      return 'Every multiple-choice option must have text.';
    }
    if (question.options.filter((option) => option.isCorrect === true).length !== 1) {
      return 'Select exactly one correct multiple-choice option.';
    }
  }

  if (question.type === 'true_false' && !['true', 'false'].includes(question.correctAnswer)) {
    return 'Select the correct true/false answer.';
  }

  return null;
};

export const createTest = async (req, res, next) => {
  try {
    const {
      title, description, grade, section, subject,
      totalMarks, passingMarks, duration, startTime, endTime, instructions,
    } = req.body;

    const test = await OnlineTest.create({
      title,
      description,
      teacherId: req.user._id,
      grade,
      section: section.toUpperCase(),
      subject,
      totalMarks,
      passingMarks,
      duration,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      instructions,
      status: 'draft',
    });

    res.status(201).json({ success: true, message: 'Test created.', data: { test } });
  } catch (error) {
    next(error);
  }
};

export const addQuestion = async (req, res, next) => {
  try {
    const test = await OnlineTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });
    if (test.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (test.status !== 'draft') {
      return res.status(400).json({ success: false, message: 'Questions can only be added to a draft test.' });
    }

    const validationError = getQuestionValidationError(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }
    const { type, questionText, options, correctAnswer, marks, explanation } = req.body;
    const question = { type, questionText, options, correctAnswer, marks, explanation, order: test.questions.length };

    test.questions.push(question);
    test.totalMarks = test.questions.reduce((sum, q) => sum + q.marks, 0);
    await test.save();

    res.status(201).json({ success: true, message: 'Question added.', data: { test } });
  } catch (error) {
    next(error);
  }
};

export const updateQuestion = async (req, res, next) => {
  try {
    const test = await OnlineTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });
    if (test.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (test.status !== 'draft') {
      return res.status(400).json({ success: false, message: 'Questions can only be edited in a draft test.' });
    }

    const question = test.questions.id(req.params.questionId);
    if (!question) return res.status(404).json({ success: false, message: 'Question not found.' });

    const validationError = getQuestionValidationError({ ...question.toObject(), ...req.body });
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }
    Object.assign(question, req.body);
    test.totalMarks = test.questions.reduce((sum, q) => sum + q.marks, 0);
    await test.save();

    res.status(200).json({ success: true, message: 'Question updated.', data: { test } });
  } catch (error) {
    next(error);
  }
};

export const deleteQuestion = async (req, res, next) => {
  try {
    const test = await OnlineTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });
    if (test.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (test.status !== 'draft') {
      return res.status(400).json({ success: false, message: 'Questions can only be deleted from a draft test.' });
    }

    test.questions = test.questions.filter((q) => q._id.toString() !== req.params.questionId);
    test.totalMarks = test.questions.reduce((sum, q) => sum + q.marks, 0);
    await test.save();

    res.status(200).json({ success: true, message: 'Question deleted.', data: { test } });
  } catch (error) {
    next(error);
  }
};

export const publishTest = async (req, res, next) => {
  try {
    const test = await OnlineTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });
    if (test.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (test.status !== 'draft') {
      return res.status(400).json({ success: false, message: 'Only draft tests can be published.' });
    }
    if (test.questions.length === 0) {
      return res.status(400).json({ success: false, message: 'Add at least one question before publishing.' });
    }
    if (
      !Number.isInteger(test.passingMarks) ||
      test.passingMarks < 1 ||
      test.passingMarks > test.totalMarks
    ) {
      return res.status(400).json({ success: false, message: 'Passing marks must be between 1 and total marks.' });
    }

    test.status = 'published';
    await test.save();

    const students = await User.find({
      role: 'student',
      grade: test.grade,
      section: test.section,
      isActive: true,
    }).select('_id expoPushToken');

    if (students.length > 0) {
      const notifications = students.map((s) => ({
        userId: s._id,
        title: '📝 New Online Test Published',
        message: `${test.subject} test "${test.title}" is now available. Starts on ${new Date(test.startTime).toLocaleDateString('en-IN')}.`,
        type: 'test_published',
        relatedId: test._id,
        relatedType: 'OnlineTest',
        icon: 'clipboard',
      }));

      await Notification.insertMany(notifications);

      const pushTokens = students.filter((s) => s.expoPushToken).map((s) => s.expoPushToken);
      if (pushTokens.length > 0) {
        sendExpoPushNotifications(pushTokens, {
          title: '📝 New Test Available',
          body: `${test.subject}: ${test.title}`,
          data: { type: 'test', testId: test._id.toString() },
        }).catch(console.error);
      }
    }

    res.status(200).json({ success: true, message: 'Test published.', data: { test } });
  } catch (error) {
    next(error);
  }
};

export const getTests = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const skip = (page - 1) * limit;

    const filter = {};

    if (req.user.role === 'teacher') {
      filter.teacherId = req.user._id;
      if (status) filter.status = status;
    } else {
      filter.grade = req.user.grade;
      filter.section = req.user.section.toUpperCase();
      filter.status = { $in: ['published', 'active', 'completed'] };
    }

    let [tests, total] = await Promise.all([
      OnlineTest.find(filter)
        .select(req.user.role === 'student' ? '-questions.options.isCorrect -questions.correctAnswer' : '')
        .populate('teacherId', 'name email profileImage')
        .sort({ startTime: 1 })
        .skip(skip)
        .limit(parseInt(limit)),
      OnlineTest.countDocuments(filter),
    ]);

    if (req.user.role === 'student' && tests.length > 0) {
      const submissions = await TestSubmission.find({
        testId: { $in: tests.map((test) => test._id) },
        studentId: req.user._id,
      }).select('testId status');
      const submissionStatuses = new Map(
        submissions.map((submission) => [submission.testId.toString(), submission.status])
      );
      tests = tests.map((test) => ({
        ...test.toObject(),
        submissionStatus: submissionStatuses.get(test._id.toString()),
      }));
    }

    res.status(200).json({
      success: true,
      data: {
        tests,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getTestById = async (req, res, next) => {
  try {
    let query = OnlineTest.findById(req.params.id).populate('teacherId', 'name email profileImage');

    if (req.user.role === 'student') {
      query = query.select('-questions.options.isCorrect -questions.correctAnswer -questions.explanation');
    }

    const test = await query;
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });

    if (req.user.role === 'student') {
      if (test.grade !== req.user.grade || test.section !== req.user.section.toUpperCase()) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
      if (!['published', 'active', 'completed'].includes(test.status)) {
        return res.status(403).json({ success: false, message: 'Test is not available.' });
      }

      const submission = await TestSubmission.findOne({ testId: req.params.id, studentId: req.user._id });
      if (submission) {
        return res.status(200).json({
          success: true,
          data: { test, submission: { status: submission.status, submittedAt: submission.submittedAt } },
        });
      }
    }

    res.status(200).json({ success: true, data: { test } });
  } catch (error) {
    next(error);
  }
};

export const startTest = async (req, res, next) => {
  try {
    const test = await OnlineTest.findById(req.params.id).populate('teacherId', 'name');
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });

    if (test.grade !== req.user.grade || test.section !== req.user.section.toUpperCase()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const now = new Date();
    if (now < test.startTime) return res.status(400).json({ success: false, message: 'Test has not started yet.' });
    const existing = await TestSubmission.findOne({ testId: req.params.id, studentId: req.user._id });
    if (existing && existing.status !== 'in_progress') {
      return res.status(400).json({ success: false, message: 'You have already submitted this test.' });
    }
    if (now > test.endTime && !existing) {
      return res.status(400).json({ success: false, message: 'Test time has expired.' });
    }
    if (!['published', 'active'].includes(test.status) && !existing) {
      return res.status(400).json({ success: false, message: 'Test is not available.' });
    }

    if (!existing) {
      await TestSubmission.create({
        testId: req.params.id,
        studentId: req.user._id,
        totalMarks: test.totalMarks,
        startedAt: now,
      });
    }

    const testData = test.toObject();
    testData.questions = testData.questions.map((q) => {
      delete q.correctAnswer;
      if (q.options) q.options = q.options.map((o) => ({ _id: o._id, text: o.text }));
      delete q.explanation;
      return q;
    });

    res.status(200).json({ success: true, data: { test: testData, startedAt: existing?.startedAt || now } });
  } catch (error) {
    next(error);
  }
};

export const submitTest = async (req, res, next) => {
  try {
    const test = await OnlineTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });

    if (test.grade !== req.user.grade || test.section !== req.user.section.toUpperCase()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const submission = await TestSubmission.findOne({ testId: req.params.id, studentId: req.user._id });
    if (!submission) return res.status(400).json({ success: false, message: 'You have not started this test.' });
    if (submission.status !== 'in_progress') {
      return res.status(400).json({ success: false, message: 'Test already submitted.' });
    }

    const now = new Date();
    const timeLimit = new Date(submission.startedAt.getTime() + test.duration * 60000);
    const isAutoSubmit = now > timeLimit || now > test.endTime;

    const answers = req.body?.answers ?? [];
    if (!Array.isArray(answers)) {
      return res.status(400).json({ success: false, message: 'Answers must be provided as a list.' });
    }

    const questionsById = new Map(test.questions.map((question) => [question._id.toString(), question]));
    const answersByQuestionId = new Map();
    for (const answer of answers) {
      if (
        !answer ||
        typeof answer !== 'object' ||
        typeof answer.questionId !== 'string' ||
        answersByQuestionId.has(answer.questionId) ||
        (answer.answer !== undefined && answer.answer !== null && typeof answer.answer !== 'string') ||
        (answer.isMarkedForReview !== undefined && typeof answer.isMarkedForReview !== 'boolean')
      ) {
        return res.status(400).json({ success: false, message: 'One or more answers are invalid.' });
      }

      const question = questionsById.get(answer.questionId);
      if (!question) {
        return res.status(400).json({ success: false, message: 'An answer references an unknown question.' });
      }
      if (
        question.type === 'mcq' &&
        answer.answer !== '' &&
        answer.answer != null &&
        !question.options.some((option) => option._id.toString() === answer.answer)
      ) {
        return res.status(400).json({ success: false, message: 'Select a valid option for each multiple-choice question.' });
      }
      if (
        question.type === 'true_false' &&
        answer.answer !== '' &&
        answer.answer != null &&
        !['true', 'false'].includes(answer.answer)
      ) {
        return res.status(400).json({ success: false, message: 'Select true or false for each true/false question.' });
      }
      answersByQuestionId.set(answer.questionId, answer);
    }

    let obtainedMarks = 0;
    const evaluatedAnswers = [];

    for (const question of test.questions) {
      const studentAnswer = answersByQuestionId.get(question._id.toString());
      let qMarks = 0;
      let isEvaluated = false;

      if (question.type === 'mcq') {
        const correctOption = question.options.find((option) => option.isCorrect);
        if (studentAnswer && correctOption && studentAnswer.answer === correctOption._id.toString()) {
          qMarks = question.marks;
        }
        isEvaluated = true;
      } else if (question.type === 'true_false') {
        if (studentAnswer && studentAnswer.answer === question.correctAnswer) {
          qMarks = question.marks;
        }
        isEvaluated = true;
      }

      obtainedMarks += qMarks;
      evaluatedAnswers.push({
        questionId: question._id,
        answer: studentAnswer?.answer || null,
        isMarkedForReview: studentAnswer?.isMarkedForReview || false,
        obtainedMarks: isEvaluated ? qMarks : null,
        isEvaluated,
      });
    }

    const hasDescriptive = test.questions.some((q) => ['short_answer', 'long_answer'].includes(q.type));

    submission.answers = evaluatedAnswers;
    submission.obtainedMarks = obtainedMarks;
    submission.percentage = Math.round((obtainedMarks / test.totalMarks) * 100);
    submission.isPassed = obtainedMarks >= test.passingMarks;
    submission.status = hasDescriptive ? 'submitted' : 'evaluated';
    submission.submittedAt = now;
    submission.timeTaken = Math.round((now - submission.startedAt) / 1000);
    submission.isAutoSubmitted = isAutoSubmit;
    if (!hasDescriptive) submission.evaluatedAt = now;

    await submission.save();

    if (!hasDescriptive) {
      await Notification.create({
        userId: req.user._id,
        title: '📊 Test Result Available',
        message: `Your result for "${test.title}": ${obtainedMarks}/${test.totalMarks} (${submission.percentage}%) - ${submission.isPassed ? 'PASSED ✅' : 'FAILED ❌'}`,
        type: 'result_published',
        relatedId: test._id,
        relatedType: 'OnlineTest',
        icon: 'award',
      });
    }

    res.status(200).json({
      success: true,
      message: isAutoSubmit ? 'Test auto-submitted (time expired).' : 'Test submitted successfully.',
      data: {
        submission: {
          _id: submission._id,
          obtainedMarks: submission.obtainedMarks,
          totalMarks: submission.totalMarks,
          percentage: submission.percentage,
          isPassed: submission.isPassed,
          status: submission.status,
          submittedAt: submission.submittedAt,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getResults = async (req, res, next) => {
  try {
    const test = await OnlineTest.findById(req.params.id).select(
      'title subject grade section totalMarks passingMarks teacherId questions._id questions.questionText questions.marks'
    );
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });

    if (req.user.role === 'student') {
      const submission = await TestSubmission.findOne({ testId: req.params.id, studentId: req.user._id });
      if (!submission) return res.status(404).json({ success: false, message: 'No submission found.' });
      return res.status(200).json({ success: true, data: { test, submission } });
    }

    if (test.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const submissions = await TestSubmission.find({ testId: req.params.id })
      .populate('studentId', 'name email studentId grade section')
      .sort({ submittedAt: -1 });

    const gradedSubmissions = submissions.filter((submission) =>
      ['evaluated', 'result_published'].includes(submission.status)
    );
    const stats = {
      total: submissions.length,
      submitted: submissions.filter((s) => s.status !== 'in_progress').length,
      passed: gradedSubmissions.filter((s) => s.isPassed).length,
      failed: gradedSubmissions.filter((s) => !s.isPassed).length,
      averageScore: gradedSubmissions.length
        ? Math.round(gradedSubmissions.reduce((sum, s) => sum + s.percentage, 0) / gradedSubmissions.length)
        : 0,
    };

    res.status(200).json({ success: true, data: { test, submissions, stats } });
  } catch (error) {
    next(error);
  }
};

export const evaluateSubmission = async (req, res, next) => {
  try {
    const { submissionId, evaluations } = req.body;

    const test = await OnlineTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });
    if (test.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (!Array.isArray(evaluations) || evaluations.length === 0) {
      return res.status(400).json({ success: false, message: 'Evaluate each written answer before publishing results.' });
    }

    const submission = await TestSubmission.findOne({ _id: submissionId, testId: test._id })
      .populate('studentId', '_id name expoPushToken');
    if (!submission) return res.status(404).json({ success: false, message: 'Submission not found.' });
    if (submission.status !== 'submitted') {
      return res.status(400).json({ success: false, message: 'This submission is not awaiting evaluation.' });
    }

    for (const eval_ of evaluations) {
      const answer = submission.answers.id(eval_.answerId);
      const maxMarks = test.questions.id(answer?.questionId)?.marks;
      const marks = Number(eval_.marks);
      if (
        !answer ||
        answer.isEvaluated ||
        !Number.isFinite(maxMarks) ||
        !Number.isFinite(marks) ||
        marks < 0 ||
        marks > maxMarks
      ) {
        return res.status(400).json({ success: false, message: 'One or more written-answer marks are invalid.' });
      }

      answer.obtainedMarks = marks;
      answer.teacherFeedback = eval_.feedback || '';
      answer.isEvaluated = true;
    }

    if (submission.answers.some((answer) => !answer.isEvaluated)) {
      return res.status(400).json({ success: false, message: 'Evaluate each written answer before publishing results.' });
    }

    const totalObtained = submission.answers.reduce((sum, a) => sum + (a.obtainedMarks || 0), 0);

    submission.obtainedMarks = totalObtained;
    submission.percentage = Math.round((totalObtained / test.totalMarks) * 100);
    submission.isPassed = totalObtained >= test.passingMarks;
    submission.status = 'result_published';
    submission.evaluatedAt = new Date();
    await submission.save();

    await Notification.create({
      userId: submission.studentId._id,
      title: '📊 Test Result Published',
      message: `Your result for "${test.title}": ${totalObtained}/${test.totalMarks} (${submission.percentage}%) - ${submission.isPassed ? 'PASSED ✅' : 'FAILED ❌'}`,
      type: 'result_published',
      relatedId: test._id,
      relatedType: 'OnlineTest',
      icon: 'award',
    });

    if (submission.studentId.expoPushToken) {
      sendExpoPushNotifications([submission.studentId.expoPushToken], {
        title: '📊 Result Published',
        body: `${test.title}: ${totalObtained}/${test.totalMarks}`,
        data: { type: 'result', testId: test._id.toString() },
      }).catch(console.error);
    }

    res.status(200).json({ success: true, message: 'Submission evaluated.', data: { submission } });
  } catch (error) {
    next(error);
  }
};

export const updateTest = async (req, res, next) => {
  try {
    const test = await OnlineTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });
    if (test.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (test.status !== 'draft') {
      return res.status(400).json({ success: false, message: 'Only draft tests can be edited.' });
    }

    if (
      !req.body ||
      Object.keys(req.body).some((key) => key !== 'passingMarks') ||
      req.body.passingMarks === undefined
    ) {
      return res.status(400).json({ success: false, message: 'Only passing marks can be updated here.' });
    }

    const passingMarks = Number(req.body.passingMarks);
    if (!Number.isInteger(passingMarks) || passingMarks < 1 || passingMarks > test.totalMarks) {
      return res.status(400).json({ success: false, message: 'Passing marks must be between 1 and total marks.' });
    }

    test.passingMarks = passingMarks;
    await test.save();
    res.status(200).json({ success: true, message: 'Test updated.', data: { test } });
  } catch (error) {
    next(error);
  }
};

export const deleteTest = async (req, res, next) => {
  try {
    const test = await OnlineTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: 'Test not found.' });
    if (test.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    await Promise.all([
      OnlineTest.findByIdAndDelete(req.params.id),
      TestSubmission.deleteMany({ testId: req.params.id }),
    ]);

    res.status(200).json({ success: true, message: 'Test deleted.' });
  } catch (error) {
    next(error);
  }
};
