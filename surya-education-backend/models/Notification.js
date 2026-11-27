import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    title: { type: String, required: [true, 'Title is required'], trim: true },
    message: { type: String, required: [true, 'Message is required'], trim: true },
    type: {
      type: String,
      enum: [
        'live_class_scheduled',
        'live_class_starting',
        'live_class_cancelled',
        'study_material_uploaded',
        'test_published',
        'test_reminder',
        'result_published',
        'notice_published',
        'account',
        'general',
      ],
      default: 'general',
    },
    relatedId: { type: mongoose.Schema.Types.ObjectId, default: null },
    relatedType: {
      type: String,
      enum: ['LiveClass', 'StudyMaterial', 'OnlineTest', 'Notice', 'User', null],
      default: null,
    },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    icon: { type: String, default: 'bell' },
    actionUrl: { type: String, default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1 });

export default mongoose.model('Notification', notificationSchema);
