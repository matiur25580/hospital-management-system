const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  otpHash: { type: String, required: true, select: false },
  purpose: { type: String, enum: ['register', 'reset'], required: true },
  attempts: { type: Number, default: 0, min: 0, max: 5 },
  // Atomic one-time claim prevents concurrent verification or replay during account writes.
  claimToken: { type: String, select: false },
  createdAt: { type: Date, default: Date.now, expires: 180 }
}, { versionKey: false });

otpSchema.index({ email: 1, purpose: 1, createdAt: -1 });
module.exports = mongoose.model('Otp', otpSchema);
