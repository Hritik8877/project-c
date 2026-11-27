import User from '../models/User.js';
import TestSubmission from '../models/TestSubmission.js';
import LiveClass from '../models/LiveClass.js';
import StudyMaterial from '../models/StudyMaterial.js';
import OnlineTest from '../models/OnlineTest.js';
import Notice from '../models/Notice.js';
import { deleteFromCloudinary } from '../config/cloudinary.js';

export const getStudents = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, grade, section, search } = req.query;
    const skip = (page - 1) * limit;

    const filter = { role: 'student', isActive: true };
    if (grade) filter.grade = grade;
    if (section) filter.section = section.toUpperCase();

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
      ];
    }

    const [students, total] = await Promise.all([
      User.find(filter)
        .select('-password -refreshToken -googleTokens -expoPushToken')
        .sort({ grade: 1, section: 1 })
        .skip(skip)
        .limit(parseInt(limit)),
      User.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        students,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getStudentById = async (req, res, next) => {
  try {
    const student = await User.findOne({ _id: req.params.id, role: 'student' })
      .select('-password -refreshToken -googleTokens -expoPushToken');

    if (!student) return res.status(404).json({ success: false, message: 'Student not found.' });

    res.status(200).json({ success: true, data: { student } });
  } catch (error) {
    next(error);
  }
};

export const getStudentPerformance = async (req, res, next) => {
  try {
    const student = await User.findOne({ _id: req.params.id, role: 'student' })
      .select('name email studentId grade section');

    if (!student) return res.status(404).json({ success: false, message: 'Student not found.' });

    const submissions = await TestSubmission.find({
      studentId: req.params.id,
      status: { $in: ['submitted', 'evaluated', 'result_published'] },
    })
      .populate('testId', 'title subject grade section totalMarks')
      .sort({ submittedAt: -1 });

    const stats = {
      totalTests: submissions.length,
      passed: submissions.filter((s) => s.isPassed).length,
      failed: submissions.filter((s) => !s.isPassed).length,
      averagePercentage: submissions.length
        ? Math.round(submissions.reduce((sum, s) => sum + s.percentage, 0) / submissions.length)
        : 0,
    };

    res.status(200).json({ success: true, data: { student, submissions, stats } });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    const updateData = {};

    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;

    if (req.user.role === 'teacher' && req.body.subjects) {
      updateData.subjects = req.body.subjects;
    }

    const user = await User.findByIdAndUpdate(req.user._id, updateData, {
      new: true,
      runValidators: true,
    }).select('-password -refreshToken -googleTokens');

    res.status(200).json({ success: true, message: 'Profile updated.', data: { user } });
  } catch (error) {
    next(error);
  }
};

export const updateProfileImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Image file is required.' });
    }

    const user = await User.findById(req.user._id);

    if (user.profileImagePublicId) {
      await deleteFromCloudinary(user.profileImagePublicId, 'image').catch(console.error);
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      {
        profileImage: req.file.path,
        profileImagePublicId: req.file.filename,
      },
      { new: true }
    ).select('-password -refreshToken -googleTokens');

    res.status(200).json({ success: true, message: 'Profile image updated.', data: { user: updated } });
  } catch (error) {
    next(error);
  }
};

export const getTeacherDashboardStats = async (req, res, next) => {
  try {
    const now = new Date();

    const [
      totalStudents,
      totalClasses,
      upcomingClasses,
      totalMaterials,
      upcomingTests,
      recentMaterials,
      recentClasses,
    ] = await Promise.all([
      User.countDocuments({ role: 'student', isActive: true }),
      LiveClass.countDocuments({ teacherId: req.user._id }),
      LiveClass.countDocuments({ teacherId: req.user._id, startTime: { $gte: now } }),
      StudyMaterial.countDocuments({ teacherId: req.user._id, isActive: true }),
      OnlineTest.countDocuments({ teacherId: req.user._id, startTime: { $gte: now }, status: { $in: ['published'] } }),
      StudyMaterial.find({ teacherId: req.user._id }).sort({ createdAt: -1 }).limit(5).populate('teacherId', 'name'),
      LiveClass.find({ teacherId: req.user._id, startTime: { $gte: now } })
        .sort({ startTime: 1 }).limit(3).populate('teacherId', 'name'),
    ]);

    res.status(200).json({
      success: true,
      data: {
        stats: { totalStudents, totalClasses, upcomingClasses, totalMaterials, upcomingTests },
        recentMaterials,
        upcomingClassesList: recentClasses,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getStudentDashboardStats = async (req, res, next) => {
  try {
    const now = new Date();
    const grade = req.user.grade;
    const section = req.user.section?.toUpperCase();

    const [upcomingClasses, recentMaterials, upcomingTests, recentNotices, submissions] = await Promise.all([
      LiveClass.find({ grade, section, startTime: { $gte: now } })
        .sort({ startTime: 1 }).limit(3).populate('teacherId', 'name profileImage'),
      StudyMaterial.find({ grade, $or: [{ section }, { section: 'ALL' }], isActive: true })
        .sort({ createdAt: -1 }).limit(5).populate('teacherId', 'name'),
      OnlineTest.find({ grade, section, status: { $in: ['published', 'active'] } })
        .select('-questions.correctAnswer -questions.options.isCorrect')
        .sort({ startTime: 1 }).limit(3).populate('teacherId', 'name'),
      Notice.find({
        isActive: true,
        publishDate: { $lte: now },
        $or: [{ targetGrades: 'ALL' }, { targetGrades: grade }],
        $and: [{ $or: [{ targetSections: 'ALL' }, { targetSections: section }] }],
      }).sort({ isPinned: -1, publishDate: -1 }).limit(5).populate('teacherId', 'name'),
      TestSubmission.find({ studentId: req.user._id, status: { $ne: 'in_progress' } })
        .populate('testId', 'title subject').sort({ submittedAt: -1 }).limit(3),
    ]);

    res.status(200).json({
      success: true,
      data: { upcomingClasses, recentMaterials, upcomingTests, recentNotices, recentSubmissions: submissions },
    });
  } catch (error) {
    next(error);
  }
};
