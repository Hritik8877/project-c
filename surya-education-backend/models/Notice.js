import mongoose from 'mongoose';

const omitLegacyTargetSections = (_document, value) => {
  delete value.targetSections;
  return value;
};

const noticeSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Notice title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: ['general', 'examination', 'holiday', 'assignment', 'events', 'important'],
      default: 'general',
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Teacher ID is required'],
      index: true,
    },
    targetGrades: {
      type: [String],
      enum: ['6', '7', '8', '9', '10', '11', '12', 'ALL'],
      default: ['ALL'],
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    attachmentUrl: { type: String, default: null },
    attachmentPublicId: { type: String, default: null },
    attachmentName: { type: String, default: null },
    publishDate: { type: Date, default: Date.now },
    expiryDate: { type: Date },
    isPinned: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    readBy: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        readAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform: omitLegacyTargetSections },
    toObject: { virtuals: true, transform: omitLegacyTargetSections },
  }
);

noticeSchema.index({ targetGrades: 1, publishDate: -1 });
noticeSchema.index({ teacherId: 1, createdAt: -1 });
noticeSchema.index({ isPinned: 1, priority: 1, publishDate: -1 });
noticeSchema.index({ title: 'text', description: 'text' });

export default mongoose.model('Notice', noticeSchema);
