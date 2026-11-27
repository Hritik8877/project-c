import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const googleOAuthTokensSchema = new mongoose.Schema(
  {
    access_token: String,
    refresh_token: String,
    scope: String,
    token_type: String,
    expiry_date: Number,
  },
  { _id: false }
);

const omitLegacyRollNumber = (_document, value) => {
  delete value.rollNumber;
  return value;
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    phone: {
      type: String,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Please provide a valid Indian phone number'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: ['student', 'teacher'],
      required: [true, 'Role is required'],
    },
    profileImage: { type: String, default: null },
    profileImagePublicId: { type: String, default: null },
    studentId: { type: String, sparse: true, unique: true },
    grade: { type: String, enum: ['6', '7', '8', '9', '10', '11', '12'] },
    section: { type: String, uppercase: true, trim: true },
    teacherId: { type: String, sparse: true, unique: true },
    subjects: [{ type: String, trim: true }],
    googleTokens: { type: googleOAuthTokensSchema, select: false },
    expoPushToken: { type: String, default: null },
    passwordResetToken: String,
    passwordResetExpires: Date,
    isActive: { type: Boolean, default: true },
    lastLogin: { type: Date, default: null },
    refreshToken: { type: String, default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform: omitLegacyRollNumber },
    toObject: { virtuals: true, transform: omitLegacyRollNumber },
  }
);

userSchema.index({ email: 1 });
userSchema.index({ role: 1 });
userSchema.index({ grade: 1, section: 1 });
userSchema.index({ studentId: 1 }, { sparse: true });
userSchema.index({ teacherId: 1 }, { sparse: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.createPasswordResetToken = function () {
  const resetToken = crypto.randomBytes(32).toString('hex');
  this.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
  this.passwordResetExpires = Date.now() + parseInt(process.env.RESET_TOKEN_EXPIRES || 10) * 60 * 1000;
  return resetToken;
};

userSchema.virtual('displayName').get(function () {
  return this.name;
});

export default mongoose.model('User', userSchema);
