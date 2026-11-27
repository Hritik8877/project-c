import mongoose from 'mongoose';

const omitLegacySection = (_document, value) => {
  delete value.section;
  return value;
};

const studyMaterialSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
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
    chapter: { type: String, trim: true },
    materialType: {
      type: String,
      enum: ['notes', 'assignment', 'reference', 'question_paper', 'solution', 'other'],
      default: 'notes',
    },
    fileUrl: { type: String, required: [true, 'File URL is required'] },
    cloudinaryPublicId: { type: String },
    fileType: {
      type: String,
      enum: ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'gif', 'txt', 'xlsx', 'xls', 'other'],
      required: [true, 'File type is required'],
    },
    fileSize: { type: Number },
    downloadCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform: omitLegacySection },
    toObject: { virtuals: true, transform: omitLegacySection },
  }
);

studyMaterialSchema.index({ grade: 1, subject: 1 });
studyMaterialSchema.index({ teacherId: 1, createdAt: -1 });
studyMaterialSchema.index({ subject: 1, chapter: 1 });
studyMaterialSchema.index({ title: 'text', description: 'text', subject: 'text', chapter: 'text' });

export default mongoose.model('StudyMaterial', studyMaterialSchema);
