import jwt from 'jsonwebtoken';
import LiveClass from '../models/LiveClass.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import {
  createMeetEvent,
  updateMeetEvent,
  deleteMeetEvent,
  getAuthUrl,
  getTokens,
  isGoogleOAuthConfigured,
} from '../config/googleCalendar.js';
import { sendExpoPushNotifications } from '../services/notificationService.js';

const meetingProviders = {
  google_meet: { label: 'Google Meet', tokenField: 'googleTokens' },
};
const meetingPlatformLabels = {
  google_meet: 'Google Meet',
  youtube_live: 'YouTube Live',
};

const createProviderOAuthState = (userId, provider) =>
  jwt.sign(
    { userId: userId.toString(), provider, purpose: 'meeting-provider-oauth' },
    process.env.JWT_SECRET,
    { expiresIn: '10m' }
  );

const requireProviderTokens = (teacher, tokenField, providerLabel) => {
  const tokens = teacher?.[tokenField];
  if (!tokens?.access_token) {
    const error = new Error(`Reconnect your ${providerLabel} account to manage this meeting.`);
    error.statusCode = 409;
    throw error;
  }
  return tokens;
};

export const createLiveClass = async (req, res, next) => {
  try {
    const {
      title, description, grade, subject,
      startTime, endTime, additionalInstructions, joinWindow,
    } = req.body;
    const platform = req.body.platform || 'google_meet';
    const platformLabel = meetingPlatformLabels[platform];

    if (!platformLabel) {
      return res.status(400).json({ success: false, message: 'Select Google Meet or YouTube Live.' });
    }

    const teacher = await User.findById(req.user._id)
      .select('+googleTokens');
    if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found.' });

    let meeting = {};
    let meetLink;
    if (platform === 'google_meet') {
      const tokens = requireProviderTokens(teacher, 'googleTokens', meetingPlatformLabels.google_meet);
      meeting = await createMeetEvent(tokens, {
        title,
        description: description || '',
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
      });
      teacher.googleTokens = meeting.tokens || tokens;
      await teacher.save({ validateBeforeSave: false });
      meetLink = meeting.meetLink;
    } else {
      meetLink = req.body.youtubeLiveUrl?.trim();
    }

    if (!meetLink) throw new Error(`${platformLabel} did not provide a meeting link.`);

    const liveClass = await LiveClass.create({
      title,
      description,
      teacherId: req.user._id,
      grade,
      subject,
      meetLink,
      googleCalendarEventId: meeting.googleEventId || null,
      googleEventHtmlLink: meeting.htmlLink || null,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      platform,
      additionalInstructions,
      joinWindow: joinWindow || 10,
    });

    await liveClass.populate('teacherId', 'name email profileImage');

    const students = await User.find({
      role: 'student',
      grade,
      isActive: true,
    }).select('_id expoPushToken name');

    if (students.length > 0) {
      const notifications = students.map((s) => ({
        userId: s._id,
        title: '📚 New Live Class Scheduled',
        message: `${subject} class by ${teacher.name} on ${new Date(startTime).toLocaleDateString('en-IN')} at ${new Date(startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
        type: 'live_class_scheduled',
        relatedId: liveClass._id,
        relatedType: 'LiveClass',
        icon: 'video',
      }));

      await Notification.insertMany(notifications);

      const pushTokens = students.filter((s) => s.expoPushToken).map((s) => s.expoPushToken);
      if (pushTokens.length > 0) {
        sendExpoPushNotifications(pushTokens, {
          title: '📚 New Live Class Scheduled',
          body: `${subject} class scheduled by ${teacher.name}`,
          data: { type: 'live_class', classId: liveClass._id.toString() },
        }).catch(console.error);
      }
    }

    res.status(201).json({
      success: true,
      message: 'Live class scheduled successfully.',
      data: { liveClass },
    });
  } catch (error) {
    next(error);
  }
};

export const getLiveClasses = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, subject } = req.query;
    const skip = (page - 1) * limit;

    const filter = {};

    if (req.user.role === 'teacher') {
      filter.teacherId = req.user._id;
    } else {
      if (!req.user.grade) {
        return res.status(400).json({ success: false, message: 'Student grade not configured.' });
      }
      filter.grade = req.user.grade;
    }

    if (status) filter.status = status;
    if (subject) filter.subject = { $regex: subject, $options: 'i' };

    const [classes, total] = await Promise.all([
      LiveClass.find(filter)
        .populate('teacherId', 'name email profileImage')
        .sort({ startTime: 1 })
        .skip(skip)
        .limit(parseInt(limit)),
      LiveClass.countDocuments(filter),
    ]);

    const now = new Date();
    const updatedClasses = classes.map((cls) => {
      const obj = cls.toObject();
      if (obj.status !== 'cancelled') {
        if (now < cls.startTime) obj.computedStatus = 'upcoming';
        else if (now >= cls.startTime && now <= cls.endTime) obj.computedStatus = 'live';
        else obj.computedStatus = 'completed';
      }
      return obj;
    });

    res.status(200).json({
      success: true,
      data: {
        classes: updatedClasses,
        pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getLiveClassById = async (req, res, next) => {
  try {
    const liveClass = await LiveClass.findById(req.params.id).populate('teacherId', 'name email profileImage subjects');

    if (!liveClass) {
      return res.status(404).json({ success: false, message: 'Live class not found.' });
    }

    if (req.user.role === 'student') {
      if (liveClass.grade !== req.user.grade) {
        return res.status(403).json({ success: false, message: 'Access denied.' });
      }
    }

    res.status(200).json({ success: true, data: { liveClass } });
  } catch (error) {
    next(error);
  }
};

export const updateLiveClass = async (req, res, next) => {
  try {
    const liveClass = await LiveClass.findById(req.params.id);

    if (!liveClass) {
      return res.status(404).json({ success: false, message: 'Live class not found.' });
    }

    if (liveClass.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only edit your own classes.' });
    }

    const { title, description, startTime, endTime, additionalInstructions, status } = req.body;
    const teacher = await User.findById(req.user._id)
      .select('+googleTokens');
    if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found.' });
    const eventData = {
      title: title || liveClass.title,
      description: description || liveClass.description,
      startTime: startTime ? new Date(startTime).toISOString() : liveClass.startTime.toISOString(),
      endTime: endTime ? new Date(endTime).toISOString() : liveClass.endTime.toISOString(),
    };

    if (liveClass.googleCalendarEventId) {
      const tokens = requireProviderTokens(teacher, 'googleTokens', 'Google Meet');
      const result = await updateMeetEvent(tokens, liveClass.googleCalendarEventId, eventData);
      teacher.googleTokens = result.tokens;
      await teacher.save({ validateBeforeSave: false });
    }

    const updated = await LiveClass.findByIdAndUpdate(
      req.params.id,
      { title, description, startTime, endTime, additionalInstructions, status },
      { new: true, runValidators: true }
    ).populate('teacherId', 'name email profileImage');

    res.status(200).json({ success: true, message: 'Live class updated.', data: { liveClass: updated } });
  } catch (error) {
    next(error);
  }
};

export const deleteLiveClass = async (req, res, next) => {
  try {
    const liveClass = await LiveClass.findById(req.params.id);

    if (!liveClass) {
      return res.status(404).json({ success: false, message: 'Live class not found.' });
    }

    if (liveClass.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only delete your own classes.' });
    }

    const teacher = await User.findById(req.user._id)
      .select('+googleTokens');
    if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found.' });

    if (liveClass.googleCalendarEventId) {
      const tokens = requireProviderTokens(teacher, 'googleTokens', 'Google Meet');
      teacher.googleTokens = await deleteMeetEvent(tokens, liveClass.googleCalendarEventId);
      await teacher.save({ validateBeforeSave: false });
    }

    await LiveClass.findByIdAndDelete(req.params.id);

    res.status(200).json({ success: true, message: 'Live class deleted.' });
  } catch (error) {
    next(error);
  }
};

export const joinLiveClass = async (req, res, next) => {
  try {
    const liveClass = await LiveClass.findById(req.params.id);

    if (!liveClass) {
      return res.status(404).json({ success: false, message: 'Live class not found.' });
    }

    if (req.user.role === 'student') {
      if (liveClass.grade !== req.user.grade) {
        return res.status(403).json({ success: false, message: 'You are not enrolled in this class.' });
      }
    }

    const now = new Date();
    const joinWindowStart = new Date(liveClass.startTime.getTime() - liveClass.joinWindow * 60000);

    if (now < joinWindowStart) {
      return res.status(400).json({
        success: false,
        message: `Joining opens ${liveClass.joinWindow} minutes before class starts.`,
      });
    }

    if (now > liveClass.endTime) {
      return res.status(400).json({ success: false, message: 'This class has ended.' });
    }

    const alreadyJoined = liveClass.attendees.some(
      (a) => a.studentId.toString() === req.user._id.toString()
    );

    if (!alreadyJoined) {
      await LiveClass.findByIdAndUpdate(req.params.id, {
        $push: { attendees: { studentId: req.user._id, joinedAt: now } },
      });
    }

    res.status(200).json({
      success: true,
      message: 'Joining class.',
      data: { meetLink: liveClass.meetLink },
    });
  } catch (error) {
    next(error);
  }
};

export const getProviderStatus = async (req, res, next) => {
  try {
    const teacher = await User.findById(req.user._id)
      .select('+googleTokens');
    if (!teacher) return res.status(404).json({ success: false, message: 'Teacher not found.' });

    const connections = {
      google_meet: {
        configured: isGoogleOAuthConfigured(),
        connected: Boolean(teacher.googleTokens?.refresh_token),
      },
    };

    res.status(200).json({ success: true, data: { connections } });
  } catch (error) {
    next(error);
  }
};

export const getProviderAuthUrl = async (req, res, next) => {
  try {
    const provider = req.params.provider;
    if (!meetingProviders[provider]) {
      return res.status(400).json({ success: false, message: 'Unsupported meeting platform.' });
    }
    const state = createProviderOAuthState(req.user._id, provider);
    const authUrl = getAuthUrl(state);

    res.status(200).json({ success: true, data: { authUrl } });
  } catch (error) {
    next(error);
  }
};

export const providerOAuthCallback = async (req, res, next) => {
  try {
    const { provider } = req.params;
    const providerDetails = meetingProviders[provider];
    if (!providerDetails || provider !== 'google_meet') {
      return res.status(400).type('text').send('Unsupported meeting platform.');
    }
    if (req.query.error) {
      return res.status(400).type('text').send(`${providerDetails.label} connection was not completed.`);
    }
    if (!req.query.code || !req.query.state) {
      return res.status(400).type('text').send('Missing authorization code or state.');
    }

    let state;
    try {
      state = jwt.verify(String(req.query.state), process.env.JWT_SECRET);
    } catch {
      return res.status(400).type('text').send('The connection request expired or is invalid. Try connecting again.');
    }

    if (
      state.purpose !== 'meeting-provider-oauth' ||
      state.provider !== provider ||
      !state.userId
    ) {
      return res.status(400).type('text').send('The connection request is invalid. Try connecting again.');
    }

    const tokens = await getTokens(String(req.query.code));
    const teacher = await User.findById(state.userId)
      .select('+googleTokens');

    if (!teacher || teacher.role !== 'teacher' || !teacher.isActive) {
      return res.status(404).type('text').send('Teacher account not found or inactive.');
    }

    teacher[providerDetails.tokenField] = tokens;
    await teacher.save({ validateBeforeSave: false });

    res.status(200).type('html').send(
      `<!doctype html><html><head><title>Account connected</title></head><body><h2>${providerDetails.label} connected</h2><p>You can return to Surya Education and schedule your class.</p></body></html>`
    );
  } catch (error) {
    next(error);
  }
};
