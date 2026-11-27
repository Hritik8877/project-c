import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema({
  questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  answer: mongoose.Schema.Types.Mixed,
  isMarkedForReview: { type: Boolean, default: false },
  obtainedMarks: { type: Number, default: null },
  teacherFeedback: { type: String, default: null },
  isEvaluated: { type: Boolean, default: false },
});

const testSubmissionSchema = new mongoose.Schema(
  {
    testId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OnlineTest',
      required: [true, 'Test ID is required'],
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student ID is required'],
      index: true,
    },
    answers: [answerSchema],
    obtainedMarks: { type: Number, default: 0 },
    totalMarks: { type: Number, required: true },
    percentage: { type: Number, default: 0 },
    isPassed: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'evaluated', 'result_published'],
      default: 'in_progress',
    },
    startedAt: { type: Date, default: Date.now },
    submittedAt: { type: Date, default: null },
    evaluatedAt: { type: Date, default: null },
    timeTaken: { type: Number, default: null },
    isAutoSubmitted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

testSubmissionSchema.index({ testId: 1, studentId: 1 }, { unique: true });

export default mongoose.model('TestSubmission', testSubmissionSchema);
