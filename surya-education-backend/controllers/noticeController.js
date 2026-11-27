import Notice from '../models/Notice.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { deleteFromCloudinary } from '../config/cloudinary.js';
import { sendExpoPushNotifications } from '../services/notificationService.js';

export const createNotice = async (req, res, next) => {
  try {
    const {
      title, description, category, targetGrades, targetSections,
      priority, publishDate, expiryDate, isPinned,
    } = req.body;

    const notice = await Notice.create({
      title,
      description,
      category,
      teacherId: req.user._id,
      targetGrades: targetGrades || ['ALL'],
      targetSections: targetSections || ['ALL'],
      priority: priority || 'medium',
      publishDate: publishDate ? new Date(publishDate) : new Date(),
      expiryDate: expiryDate ? new Date(expiryDate) : undefined,
      isPinned: isPinned || false,
      attachmentUrl: req.file?.path || null,
      attachmentPublicId: req.file?.filename || null,
      attachmentName: req.file?.originalname || null,
    });

    await notice.populate('teacherId', 'name email profileImage');

    const filter = { role: 'student', isActive: true };
    const targetGradesArr = Array.isArray(targetGrades) ? targetGrades : [targetGrades];
    const targetSectionsArr = Array.isArray(targetSections) ? targetSections : [targetSections];

    if (!targetGradesArr.includes('ALL')) {
      filter.grade = { $in: targetGradesArr };
    }
    if (!targetSectionsArr.includes('ALL')) {
      filter.section = { $in: targetSectionsArr.map((s) => s.toUpperCase()) };
    }

    const students = await User.find(filter).select('_id expoPushToken');

    if (students.length > 0) {
      const priorityEmoji = { urgent: '🚨', high: '⚠️', medium: '📢', low: '📌' };
      const notifications = students.map((s) => ({
        userId: s._id,
        title: `${priorityEmoji[priority] || '📢'} ${title}`,
        message: description.substring(0, 150),
        type: 'notice_published',
        relatedId: notice._id,
        relatedType: 'Notice',
        icon: 'megaphone',
      }));

      await Notification.insertMany(notifications);

      const pushTokens = students.filter((s) => s.expoPushToken).map((s) => s.expoPushToken);
      if (pushTokens.length > 0) {
        sendExpoPushNotifications(pushTokens, {
          title: `${priorityEmoji[priority] || '📢'} ${title}`,
          body: description.substring(0, 100),
          data: { type: 'notice', noticeId: notice._id.toString() },
        }).catch(console.error);
      }
    }

    res.status(201).json({ success: true, message: 'Notice published.', data: { notice } });
  } catch (error) {
    next(error);
  }
};

export const getNotices = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, category, priority } = req.query;
    const skip = (page - 1) * limit;

    const now = new Date();
    const filter = {
      isActive: true,
      publishDate: { $lte: now },
      $or: [{ expiryDate: { $gte: now } }, { expiryDate: null }, { expiryDate: { $exists: false } }],
    };

    if (req.user.role === 'teacher') {
      filter.teacherId = req.user._id;
    } else {
      filter.$and = [
        { $or: [{ targetGrades: 'ALL' }, { targetGrades: { $in: [req.user.grade] } }] },
        { $or: [{ targetSections: 'ALL' }, { targetSections: { $in: [req.user.section?.toUpperCase()] } }] },
      ];
    }

    if (category) filter.category = category;
    if (priority) filter.priority = priority;

    const [notices, total] = await Promise.all([
      Notice.find(filter)
        .populate('teacherId', 'name email profileImage')
        .sort({ isPinned: -1, priority: -1, publishDate: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Notice.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        notices,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getNoticeById = async (req, res, next) => {
  try {
    const notice = await Notice.findById(req.params.id).populate('teacherId', 'name email profileImage');
    if (!notice || !notice.isActive) return res.status(404).json({ success: false, message: 'Notice not found.' });

    if (req.user.role === 'student') {
      const alreadyRead = notice.readBy.some((r) => r.userId.toString() === req.user._id.toString());
      if (!alreadyRead) {
        await Notice.findByIdAndUpdate(req.params.id, { $push: { readBy: { userId: req.user._id } } });
      }
    }

    res.status(200).json({ success: true, data: { notice } });
  } catch (error) {
    next(error);
  }
};

export const updateNotice = async (req, res, next) => {
  try {
    const notice = await Notice.findById(req.params.id);
    if (!notice) return res.status(404).json({ success: false, message: 'Notice not found.' });
    if (notice.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const updated = await Notice.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
      .populate('teacherId', 'name email profileImage');

    res.status(200).json({ success: true, message: 'Notice updated.', data: { notice: updated } });
  } catch (error) {
    next(error);
  }
};

export const deleteNotice = async (req, res, next) => {
  try {
    const notice = await Notice.findById(req.params.id);
    if (!notice) return res.status(404).json({ success: false, message: 'Notice not found.' });
    if (notice.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (notice.attachmentPublicId) {
      await deleteFromCloudinary(notice.attachmentPublicId, 'raw').catch(console.error);
    }

    await Notice.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Notice deleted.' });
  } catch (error) {
    next(error);
  }
};
