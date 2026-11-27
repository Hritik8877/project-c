import { body, validationResult } from 'express-validator';

export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};

export const registerStudentRules = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ min: 2, max: 100 }),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('phone').optional().matches(/^[6-9]\d{9}$/).withMessage('Valid Indian phone number required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('confirmPassword').custom((val, { req }) => {
    if (val !== req.body.password) throw new Error('Passwords do not match');
    return true;
  }),
  body('grade').isIn(['6', '7', '8', '9', '10', '11', '12']).withMessage('Valid grade required'),
  body('section').trim().notEmpty().withMessage('Section is required'),
];

export const registerTeacherRules = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ min: 2, max: 100 }),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('phone').optional().matches(/^[6-9]\d{9}$/).withMessage('Valid Indian phone number required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('confirmPassword').custom((val, { req }) => {
    if (val !== req.body.password) throw new Error('Passwords do not match');
    return true;
  }),
  body('subjects').isArray({ min: 1 }).withMessage('At least one subject is required'),
];

export const loginRules = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password is required'),
];

export const forgotPasswordRules = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
];

export const resetPasswordRules = [
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('confirmPassword').custom((val, { req }) => {
    if (val !== req.body.password) throw new Error('Passwords do not match');
    return true;
  }),
];

export const liveClassRules = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('grade').isIn(['6', '7', '8', '9', '10', '11', '12']).withMessage('Valid grade required'),
  body('subject').trim().notEmpty().withMessage('Subject is required'),
  body('platform')
    .optional()
    .isIn(['google_meet', 'youtube_live'])
    .withMessage('Select Google Meet or YouTube Live.'),
  body('youtubeLiveUrl')
    .if((value, { req }) => req.body.platform === 'youtube_live')
    .trim()
    .notEmpty()
    .withMessage('YouTube Live link is required.')
    .bail()
    .custom((value) => {
      let url;
      try {
        url = new URL(value);
      } catch {
        throw new Error('Enter a valid HTTPS YouTube link.');
      }

      const allowedHosts = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'];
      const host = url.hostname.toLowerCase();
      const videoId = host === 'youtu.be'
        ? url.pathname.slice(1).replace(/\/$/, '')
        : url.pathname === '/watch'
          ? url.searchParams.get('v')
          : url.pathname.match(/^\/live\/([^/]+)\/?$/)?.[1];
      if (
        url.protocol !== 'https:' ||
        !allowedHosts.includes(host) ||
        url.username ||
        url.password ||
        (url.port && url.port !== '443') ||
        !videoId ||
        !/^[\w-]+$/.test(videoId)
      ) {
        throw new Error('Enter a valid HTTPS YouTube link.');
      }
      return true;
    }),
  body('startTime').isISO8601().withMessage('Valid start time required'),
  body('endTime').isISO8601().withMessage('Valid end time required').custom((val, { req }) => {
    if (new Date(val) <= new Date(req.body.startTime)) {
      throw new Error('End time must be after start time');
    }
    return true;
  }),
];

export const onlineTestRules = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('grade').isIn(['6', '7', '8', '9', '10', '11', '12']).withMessage('Valid grade required'),
  body('section').trim().notEmpty().withMessage('Section is required'),
  body('subject').trim().notEmpty().withMessage('Subject is required'),
  body('totalMarks').isInt({ min: 1 }).withMessage('Total marks must be a positive integer'),
  body('passingMarks')
    .isInt({ min: 1 })
    .withMessage('Passing marks must be a positive integer')
    .bail()
    .custom((value, { req }) => Number(value) <= Number(req.body.totalMarks))
    .withMessage('Passing marks cannot exceed total marks.'),
  body('duration').isInt({ min: 1 }).withMessage('Duration must be a positive integer (minutes)'),
  body('startTime').isISO8601().withMessage('Valid start time required'),
  body('endTime')
    .isISO8601()
    .withMessage('Valid end time required')
    .bail()
    .custom((value, { req }) => new Date(value) > new Date(req.body.startTime))
    .withMessage('End time must be after start time.'),
];

export const noticeRules = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('category')
    .isIn(['general', 'examination', 'holiday', 'assignment', 'events', 'important'])
    .withMessage('Valid category required'),
  body('priority').isIn(['low', 'medium', 'high', 'urgent']).withMessage('Valid priority required'),
];
