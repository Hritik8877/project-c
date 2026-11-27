import { google } from 'googleapis';

export const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

export const isGoogleOAuthConfigured = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI);

export const getAuthUrl = (state) => {
  if (!isGoogleOAuthConfigured()) {
    const error = new Error('Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI in the backend environment.');
    error.statusCode = 503;
    throw error;
  }

  const scopes = [
    'https://www.googleapis.com/auth/calendar',
    'https://www.googleapis.com/auth/calendar.events',
    'openid',
    'profile',
    'email',
  ];

  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    prompt: 'consent',
    state,
  });
};

export const getTokens = async (code) => {
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
};

export const setCredentials = (tokens) => {
  oauth2Client.setCredentials(tokens);
};

export const createMeetEvent = async (tokens, eventData) => {
  const authClient = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  authClient.setCredentials(tokens);

  const cal = google.calendar({ version: 'v3', auth: authClient });

  const event = {
    summary: eventData.title,
    description: eventData.description,
    start: {
      dateTime: eventData.startTime,
      timeZone: 'Asia/Kolkata',
    },
    end: {
      dateTime: eventData.endTime,
      timeZone: 'Asia/Kolkata',
    },
    conferenceData: {
      createRequest: {
        requestId: `surya-edu-${Date.now()}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    },
    attendees: eventData.attendeeEmails
      ? eventData.attendeeEmails.map((email) => ({ email }))
      : [],
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'email', minutes: 60 },
        { method: 'popup', minutes: 10 },
      ],
    },
  };

  const response = await cal.events.insert({
    calendarId: 'primary',
    resource: event,
    conferenceDataVersion: 1,
    sendUpdates: 'all',
  });

  const createdEvent = response.data;
  const meetLink =
    createdEvent.conferenceData?.entryPoints?.find((ep) => ep.entryPointType === 'video')?.uri ||
    createdEvent.hangoutLink;

  if (!meetLink) {
    throw new Error('Google Calendar did not return a Google Meet link.');
  }

  return {
    googleEventId: createdEvent.id,
    meetLink,
    htmlLink: createdEvent.htmlLink,
    tokens: authClient.credentials,
  };
};

export const updateMeetEvent = async (tokens, eventId, eventData) => {
  const authClient = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  authClient.setCredentials(tokens);

  const cal = google.calendar({ version: 'v3', auth: authClient });

  const event = {
    summary: eventData.title,
    description: eventData.description,
    start: {
      dateTime: eventData.startTime,
      timeZone: 'Asia/Kolkata',
    },
    end: {
      dateTime: eventData.endTime,
      timeZone: 'Asia/Kolkata',
    },
  };

  const response = await cal.events.update({
    calendarId: 'primary',
    eventId,
    resource: event,
    sendUpdates: 'all',
  });

  return { ...response.data, tokens: authClient.credentials };
};

export const deleteMeetEvent = async (tokens, eventId) => {
  const authClient = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  authClient.setCredentials(tokens);

  const cal = google.calendar({ version: 'v3', auth: authClient });

  await cal.events.delete({
    calendarId: 'primary',
    eventId,
    sendUpdates: 'all',
  });
  return authClient.credentials;
};
