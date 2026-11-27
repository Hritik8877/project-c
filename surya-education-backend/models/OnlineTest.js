import mongoose from 'mongoose';

const omitLegacySection = (_document, value) => {
  delete value.section;
  return value;
};

const questionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['mcq', 'true_false', 'short_answer', 'long_answer'],
    required: true,
  },
  questionText: {
    type: String,
    required: [true, 'Question text is required'],
    trim: true,
  },
  options: [
    {
      text: { type: String, trim: true },
      isCorrect: { type: Boolean, default: false },
    },
  ],
  correctAnswer: { type: String },
  marks: {
    type: Number,
    required: [true, 'Marks are required'],
    min: [1, 'Marks must be at least 1'],
  },
  explanation: { type: String, trim: true },
  order: { type: Number, default: 0 },
});

const onlineTestSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Test title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: { type: String, trim: true },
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
    subject: { type: String, required: [true, 'Subject is required'], trim: true },
    totalMarks: { type: Number, required: [true, 'Total marks are required'], min: 1 },
    passingMarks: { type: Number, required: [true, 'Passing marks are required'] },
    duration: { type: Number, required: [true, 'Duration is required'], min: 1 },
    startTime: { type: Date, required: [true, 'Start time is required'] },
    endTime: { type: Date, required: [true, 'End time is required'] },
    instructions: { type: String, trim: true },
    questions: [questionSchema],
    status: {
      type: String,
      enum: ['draft', 'published', 'active', 'completed'],
      default: 'draft',
    },
    allowReview: { type: Boolean, default: true },
    shuffleQuestions: { type: Boolean, default: false },
    showResultImmediately: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform: omitLegacySection },
    toObject: { virtuals: true, transform: omitLegacySection },
  }
);

onlineTestSchema.index({ grade: 1, startTime: 1 });
onlineTestSchema.index({ teacherId: 1, status: 1 });

onlineTestSchema.virtual('computedStatus').get(function () {
  const now = new Date();
  if (this.status === 'draft') return 'draft';
  if (now < this.startTime) return 'upcoming';
  if (now >= this.startTime && now <= this.endTime) return 'active';
  return 'completed';
});

export default mongoose.model('OnlineTest', onlineTestSchema);
