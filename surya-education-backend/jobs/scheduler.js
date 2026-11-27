import cron from 'node-cron';
import LiveClass from '../models/LiveClass.js';
import OnlineTest from '../models/OnlineTest.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { sendExpoPushNotifications } from '../services/notificationService.js';

const updateLiveClassStatuses = cron.schedule(
  '* * * * *',
  async () => {
    try {
      const now = new Date();
      await LiveClass.updateMany(
        { startTime: { $lte: now }, endTime: { $gte: now }, status: 'scheduled' },
        { status: 'live' }
      );
      await LiveClass.updateMany(
        { endTime: { $lt: now }, status: { $in: ['scheduled', 'live'] } },
        { status: 'completed' }
      );
    } catch (error) {
      console.error('Live class status update error:', error);
    }
  },
  { scheduled: false }
);

const sendClassReminders = cron.schedule(
  '* * * * *',
  async () => {
    try {
      const now = new Date();
      const tenMinLater = new Date(now.getTime() + 10 * 60000);
      const elevenMinLater = new Date(now.getTime() + 11 * 60000);

      const upcomingClasses = await LiveClass.find({
        startTime: { $gte: tenMinLater, $lte: elevenMinLater },
        status: 'scheduled',
      }).populate('teacherId', 'name');

      for (const cls of upcomingClasses) {
        const students = await User.find({
          role: 'student',
          grade: cls.grade,
          section: cls.section,
          isActive: true,
        }).select('_id expoPushToken');

        if (students.length > 0) {
          const notifications = students.map((s) => ({
            userId: s._id,
            title: '⏰ Class Starting Soon',
            message: `${cls.subject} class by ${cls.teacherId.name} starts in 10 minutes!`,
            type: 'live_class_starting',
            relatedId: cls._id,
            relatedType: 'LiveClass',
            icon: 'clock',
          }));

          await Notification.insertMany(notifications);

          const pushTokens = students.filter((s) => s.expoPushToken).map((s) => s.expoPushToken);
          if (pushTokens.length > 0) {
            await sendExpoPushNotifications(pushTokens, {
              title: '⏰ Class Starting in 10 Minutes',
              body: `${cls.subject}: ${cls.title}`,
              data: { type: 'live_class', classId: cls._id.toString() },
            }).catch(console.error);
          }
        }
      }
    } catch (error) {
      console.error('Class reminder job error:', error);
    }
  },
  { scheduled: false }
);

const updateTestStatuses = cron.schedule(
  '* * * * *',
  async () => {
    try {
      const now = new Date();
      await OnlineTest.updateMany(
        { startTime: { $lte: now }, endTime: { $gte: now }, status: 'published' },
        { status: 'active' }
      );
      await OnlineTest.updateMany(
        { endTime: { $lt: now }, status: { $in: ['published', 'active'] } },
        { status: 'completed' }
      );
    } catch (error) {
      console.error('Test status update error:', error);
    }
  },
  { scheduled: false }
);

export const startJobs = () => {
  updateLiveClassStatuses.start();
  sendClassReminders.start();
  updateTestStatuses.start();
  console.log('✅ Background jobs started.');
};
