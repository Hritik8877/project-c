import mongoose from 'mongoose';

const omitLegacySection = (_document, value) => {
  delete value.section;
  return value;
};

const liveClassSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Class title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Teacher ID is required'],
      index: true,
    },
    grade: {
      type: String,
      required: [true, 'Grade is required'],
      enum: ['6', '7', '8', '9', '10', '11', '12'],
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
    },
    meetLink: { type: String, default: null },
    googleCalendarEventId: { type: String, default: null },
    googleEventHtmlLink: { type: String, default: null },
    startTime: { type: Date, required: [true, 'Start time is required'] },
    endTime: { type: Date, required: [true, 'End time is required'] },
    platform: {
      type: String,
      enum: ['google_meet', 'youtube_live'],
      default: 'google_meet',
    },
    additionalInstructions: { type: String, trim: true },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'completed', 'cancelled'],
      default: 'scheduled',
    },
    joinWindow: { type: Number, default: 10 },
    attendees: [
      {
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        joinedAt: Date,
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform: omitLegacySection },
    toObject: { virtuals: true, transform: omitLegacySection },
  }
);

liveClassSchema.index({ grade: 1, startTime: 1 });
liveClassSchema.index({ teacherId: 1, startTime: -1 });
liveClassSchema.index({ status: 1, startTime: 1 });

liveClassSchema.virtual('durationMinutes').get(function () {
  if (this.startTime && this.endTime) {
    return Math.round((this.endTime - this.startTime) / 60000);
  }
  return null;
});

liveClassSchema.virtual('computedStatus').get(function () {
  const now = new Date();
  if (this.status === 'cancelled') return 'cancelled';
  if (now < this.startTime) return 'upcoming';
  if (now >= this.startTime && now <= this.endTime) return 'live';
  return 'completed';
});

export default mongoose.model('LiveClass', liveClassSchema);
