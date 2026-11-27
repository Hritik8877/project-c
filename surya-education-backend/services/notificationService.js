import Notification from '../models/Notification.js';

export const sendExpoPushNotifications = async (pushTokens, notification) => {
  if (!pushTokens || pushTokens.length === 0) return;

  const validTokens = pushTokens.filter((token) => token && token.startsWith('ExponentPushToken'));
  if (validTokens.length === 0) return;

  const messages = validTokens.map((token) => ({
    to: token,
    sound: 'default',
    title: notification.title,
    body: notification.body,
    data: notification.data || {},
    badge: 1,
  }));

  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(process.env.EXPO_ACCESS_TOKEN
          ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }
          : {}),
      },
      body: JSON.stringify(messages),
    });

    const result = await response.json();
    console.log(`Push notifications sent to ${validTokens.length} devices.`);
    return result;
  } catch (error) {
    console.error('Push notification error:', error.message);
  }
};

export const createBulkNotifications = async (userIds, notificationData) => {
  const notifications = userIds.map((userId) => ({
    userId,
    ...notificationData,
  }));
  return Notification.insertMany(notifications);
};
