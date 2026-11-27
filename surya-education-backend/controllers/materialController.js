import StudyMaterial from '../models/StudyMaterial.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { deleteFromCloudinary } from '../config/cloudinary.js';
import { sendExpoPushNotifications } from '../services/notificationService.js';

export const uploadMaterial = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'File is required.' });
    }

    const { title, description, subject, grade, section, chapter, materialType } = req.body;
    const ext = req.file.originalname.split('.').pop().toLowerCase();

    const material = await StudyMaterial.create({
      title,
      description,
      teacherId: req.user._id,
      grade,
      section: section ? section.toUpperCase() : 'ALL',
      subject,
      chapter,
      materialType: materialType || 'notes',
      fileUrl: req.file.path,
      cloudinaryPublicId: req.file.filename,
      fileType: ext,
      fileSize: req.file.size,
    });

    await material.populate('teacherId', 'name email profileImage');

    const studentFilter = {
      role: 'student',
      grade,
      isActive: true,
      ...(section && section !== 'ALL' ? { section: section.toUpperCase() } : {}),
    };

    const students = await User.find(studentFilter).select('_id expoPushToken');

    if (students.length > 0) {
      const notifications = students.map((s) => ({
        userId: s._id,
        title: '📖 New Study Material',
        message: `${subject} material "${title}" has been uploaded by your teacher.`,
        type: 'study_material_uploaded',
        relatedId: material._id,
        relatedType: 'StudyMaterial',
        icon: 'book',
      }));

      await Notification.insertMany(notifications);

      const pushTokens = students.filter((s) => s.expoPushToken).map((s) => s.expoPushToken);
      if (pushTokens.length > 0) {
        sendExpoPushNotifications(pushTokens, {
          title: '📖 New Study Material',
          body: `${subject}: ${title}`,
          data: { type: 'material', materialId: material._id.toString() },
        }).catch(console.error);
      }
    }

    res.status(201).json({
      success: true,
      message: 'Study material uploaded successfully.',
      data: { material },
    });
  } catch (error) {
    next(error);
  }
};

export const getMaterials = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, subject, chapter, grade, section, search } = req.query;
    const skip = (page - 1) * limit;

    const filter = { isActive: true };

    if (req.user.role === 'teacher') {
      filter.teacherId = req.user._id;
      if (grade) filter.grade = grade;
    } else {
      filter.grade = req.user.grade;
      filter.$or = [{ section: req.user.section.toUpperCase() }, { section: 'ALL' }];
    }

    if (subject) filter.subject = { $regex: subject, $options: 'i' };
    if (chapter) filter.chapter = { $regex: chapter, $options: 'i' };
    if (section && req.user.role === 'teacher') filter.section = section.toUpperCase();

    if (search) {
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { title: { $regex: search, $options: 'i' } },
          { subject: { $regex: search, $options: 'i' } },
          { chapter: { $regex: search, $options: 'i' } },
        ],
      });
    }

    const [materials, total] = await Promise.all([
      StudyMaterial.find(filter)
        .populate('teacherId', 'name email profileImage')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      StudyMaterial.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        materials,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMaterialById = async (req, res, next) => {
  try {
    const material = await StudyMaterial.findById(req.params.id).populate('teacherId', 'name email profileImage');

    if (!material || !material.isActive) {
      return res.status(404).json({ success: false, message: 'Material not found.' });
    }

    if (req.user.role === 'student') {
      if (material.grade !== req.user.grade) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
      if (material.section !== 'ALL' && material.section !== req.user.section.toUpperCase()) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    }

    await StudyMaterial.findByIdAndUpdate(req.params.id, { $inc: { downloadCount: 1 } });

    res.status(200).json({ success: true, data: { material } });
  } catch (error) {
    next(error);
  }
};

export const updateMaterial = async (req, res, next) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);

    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found.' });
    }

    if (material.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only edit your own materials.' });
    }

    const updated = await StudyMaterial.findByIdAndUpdate(
      req.params.id,
      { ...req.body, section: req.body.section ? req.body.section.toUpperCase() : material.section },
      { new: true, runValidators: true }
    ).populate('teacherId', 'name email profileImage');

    res.status(200).json({ success: true, message: 'Material updated.', data: { material: updated } });
  } catch (error) {
    next(error);
  }
};

export const deleteMaterial = async (req, res, next) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);

    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found.' });
    }

    if (material.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only delete your own materials.' });
    }

    if (material.cloudinaryPublicId) {
      const resourceType = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(material.fileType)
        ? 'image'
        : 'raw';
      await deleteFromCloudinary(material.cloudinaryPublicId, resourceType).catch(console.error);
    }

    await StudyMaterial.findByIdAndDelete(req.params.id);

    res.status(200).json({ success: true, message: 'Material deleted.' });
  } catch (error) {
    next(error);
  }
};
