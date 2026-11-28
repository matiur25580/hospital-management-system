const r = require('express').Router();
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Otp = require('../models/Otp');
const { ensurePatientProfile } = require('../utils/patientProfile');
const { sendOtpEmail } = require('../utils/mailer');
const { otpHash, claimOtp, consumeOtpClaim, releaseOtpClaim } = require('../utils/otpSecurity');

const signToken = (u) => jwt.sign(
  { id: u._id, role: u.role, email: u.email },
  process.env.JWT_SECRET,
  { expiresIn: '8h' }
);

// LOGIN
r.post('/login', async (req, res, next) => {
  try {
    const { email, password, role } = req.body || {};
    const identifier = String(email || '').trim();
    const invalidCredentials = () => res.status(401).json({ message: 'Invalid email or password' });
    if (!identifier || typeof password !== 'string' || !password) return invalidCredentials();
    const user = await User.findOne({
      $or: [{ email: identifier.toLowerCase() }, { uniqueId: identifier.toUpperCase() }]
    });
    if (!user || !(await user.compare(password)) || (role && user.role !== role)) return invalidCredentials();
    res.json({
      message: 'Login successful',
      token: signToken(user),
      user: { id: user._id, name: user.name || user.fullName, email: user.email, role: user.role, uniqueId: user.uniqueId }
    });
  } catch (e) { next(e); }
});

// SEND OTP: persist only a keyed hash; the raw code is sent only through email.
r.post('/send-otp', async (req, res, next) => {
  try {
    const { email, purpose } = req.body || {};
    if (typeof email !== 'string' || !email.trim() || !['register', 'reset'].includes(purpose))
      return res.status(400).json({ message: 'Email and valid purpose required' });
    const normalizedEmail = email.trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    const genericMessage = 'If this email is eligible, an OTP will be sent.';
    if ((purpose === 'register' && exists) || (purpose === 'reset' && !exists))
      return res.json({ message: genericMessage });

    await Otp.deleteMany({ email: normalizedEmail, purpose });
    const otp = String(crypto.randomInt(100000, 1000000));
    await Otp.create({
      email: normalizedEmail,
      purpose,
      otpHash: otpHash(normalizedEmail, purpose, otp),
      attempts: 0
    });
    await sendOtpEmail(normalizedEmail, otp, purpose);
    return res.json({ message: genericMessage });
  } catch (e) { return next(e); }
});

// VERIFY + REGISTER: role is never accepted from public input.
r.post('/verify-register', async (req, res, next) => {
  let otpClaim;
  try {
    const { name, mobile, email, dob, password, otp, role: requestedRole } = req.body || {};
    if (requestedRole && requestedRole !== 'Patient') {
      return res.status(403).json({ message: 'Public registration is limited to Patient accounts. Staff accounts must be provisioned by an administrator.' });
    }
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 120
      || typeof mobile !== 'string' || !mobile.trim() || mobile.trim().length > 30
      || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      || typeof dob !== 'string' || !/^\d{8}$/.test(dob)
      || typeof otp !== 'string' || !/^\d{6}$/.test(otp)
      || typeof password !== 'string'
      || Buffer.byteLength(password, 'utf8') < 12
      || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ message: 'Enter valid registration details and a password between 12 and 72 UTF-8 bytes.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail }))
      return res.status(400).json({ message: 'Unable to verify registration details.' });

    otpClaim = await claimOtp(normalizedEmail, 'register', otp);
    if (!otpClaim) return res.status(400).json({ message: 'Unable to verify registration details. OTP may be invalid, expired, or locked.' });

    const role = 'Patient';
    const parts = name.trim().split(/\s+/);
    const fi = ((parts[0] && parts[0][0]) || 'X').toUpperCase();
    const li = (parts.length > 1 && parts[parts.length - 1][0] ? parts[parts.length - 1][0] : 'X').toUpperCase();
    const base = (role[0] + fi + li + dob).toUpperCase();
    let uniqueId = base, i = 1;
    while (await User.findOne({ uniqueId })) uniqueId = base + (i++);

    const user = await User.create({
      name: name.trim(), mobile: mobile.trim(), email: normalizedEmail,
      dob, password, role, uniqueId
    });
    try {
      await ensurePatientProfile(user, mobile);
    } catch (profileError) {
      await User.deleteOne({ _id: user._id });
      throw profileError;
    }

    const completedClaim = otpClaim;
    otpClaim = undefined;
    try { await consumeOtpClaim(completedClaim); }
    catch (cleanupError) { console.error('Registration OTP cleanup failed:', cleanupError.message); }
    return res.status(201).json({
      message: 'Registration successful',
      uniqueId,
      user: { id: user._id, name: user.name || user.fullName, email: user.email, role: user.role }
    });
  } catch (e) {
    if (otpClaim) {
      try { await releaseOtpClaim(otpClaim); }
      catch (releaseError) { console.error('Registration OTP claim release failed:', releaseError.message); }
    }
    return next(e);
  }
});

// RESET PASSWORD: a valid OTP can be claimed and consumed only once.
r.post('/reset-password', async (req, res, next) => {
  let otpClaim;
  try {
    const { email, otp, newPassword } = req.body || {};
    if (typeof email !== 'string' || !email.trim() || typeof otp !== 'string' || !/^\d{6}$/.test(otp)
      || typeof newPassword !== 'string' || Buffer.byteLength(newPassword, 'utf8') < 12
      || Buffer.byteLength(newPassword, 'utf8') > 72) {
      return res.status(400).json({ message: 'Enter a valid email, OTP and a password between 12 and 72 UTF-8 bytes.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) return res.status(400).json({ message: 'Unable to verify password reset details.' });
    if (await user.compare(newPassword))
      return res.status(400).json({ message: 'This is your current password. Please enter a different password.' });

    otpClaim = await claimOtp(normalizedEmail, 'reset', otp);
    if (!otpClaim) return res.status(400).json({ message: 'Unable to verify password reset details. OTP may be invalid, expired, or locked.' });

    user.password = newPassword;
    await user.save();
    const completedClaim = otpClaim;
    otpClaim = undefined;
    try { await consumeOtpClaim(completedClaim); }
    catch (cleanupError) { console.error('Password reset OTP cleanup failed:', cleanupError.message); }
    return res.json({ message: 'Password changed successfully' });
  } catch (e) {
    if (otpClaim) {
      try { await releaseOtpClaim(otpClaim); }
      catch (releaseError) { console.error('Password reset OTP claim release failed:', releaseError.message); }
    }
    return next(e);
  }
});

module.exports = r;
