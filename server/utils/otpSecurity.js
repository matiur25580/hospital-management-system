const crypto = require('crypto');
const Otp = require('../models/Otp');

const MAX_OTP_ATTEMPTS = 5;
const OTP_TTL_MS = 3 * 60 * 1000;

function otpHash(email, purpose, otp) {
  const secret = process.env.OTP_HASH_SECRET || process.env.JWT_SECRET;
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new Error('OTP_HASH_SECRET (or a 32-character JWT_SECRET fallback) is required.');
  }
  return crypto.createHmac('sha256', secret)
    .update(`${purpose}:${email}:${otp}`)
    .digest('hex');
}

function hashesMatch(expected, actual) {
  if (typeof expected !== 'string' || typeof actual !== 'string') return false;
  const left = Buffer.from(expected, 'hex');
  const right = Buffer.from(actual, 'hex');
  return left.length === right.length && left.length === 32 && crypto.timingSafeEqual(left, right);
}

// Each verification attempt is incremented atomically before checking the candidate.
// A successful candidate must then atomically acquire the one-time claim.
async function claimOtp(email, purpose, candidate) {
  const record = await Otp.findOne({ email, purpose }).select('+otpHash').sort({ createdAt: -1 });
  if (!record) return null;
  if (!record.createdAt || Date.now() - new Date(record.createdAt).getTime() > OTP_TTL_MS) {
    await Otp.deleteMany({ _id: record._id });
    return null;
  }

  const attempted = await Otp.findOneAndUpdate(
    { _id: record._id, attempts: { $lt: MAX_OTP_ATTEMPTS }, claimToken: { $exists: false } },
    { $inc: { attempts: 1 } },
    { new: true }
  ).select('+otpHash');
  if (!attempted || !hashesMatch(attempted.otpHash, otpHash(email, purpose, candidate))) return null;

  const token = crypto.randomUUID();
  const claimed = await Otp.findOneAndUpdate(
    {
      _id: attempted._id,
      otpHash: attempted.otpHash,
      attempts: attempted.attempts,
      claimToken: { $exists: false },
    },
    { $set: { claimToken: token } },
    { new: true }
  );
  return claimed ? { id: claimed._id, token } : null;
}

async function consumeOtpClaim(claim) {
  if (!claim) return;
  await Otp.deleteOne({ _id: claim.id, claimToken: claim.token });
}

async function releaseOtpClaim(claim) {
  if (!claim) return;
  await Otp.updateOne({ _id: claim.id, claimToken: claim.token }, { $unset: { claimToken: 1 } });
}

module.exports = { otpHash, claimOtp, consumeOtpClaim, releaseOtpClaim, MAX_OTP_ATTEMPTS };
