const express = require('express');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { ensurePatientProfile } = require('../utils/patientProfile');
const { claimOtp, consumeOtpClaim, releaseOtpClaim } = require('../utils/otpSecurity');
const r = express.Router();

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('JWT_SECRET env variable is required');

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: '8h' });

// Legacy registration endpoint remains Patient-only and uses the same one-time hashed OTP flow.
r.post('/register',
  body('name').trim().notEmpty().isLength({ max: 120 }).withMessage('Name is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 12 }).custom((value) => Buffer.byteLength(value, 'utf8') <= 72),
  body('otp').matches(/^\d{6}$/),
  body('role').optional().equals('Patient'),
  async (req, res, next) => {
    let otpClaim;
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const { name, email, password, otp } = req.body;
      if (await User.findOne({ email }))
        return res.status(400).json({ message: 'Unable to verify registration details.' });

      otpClaim = await claimOtp(email, 'register', otp);
      if (!otpClaim)
        return res.status(400).json({ message: 'Unable to verify registration details. OTP may be invalid, expired, or locked.' });

      const user = await User.create({ name, email, password, role: 'Patient' });
      try {
        await ensurePatientProfile(user, req.body.mobile || req.body.phone || 'Not provided');
      } catch (profileError) {
        await User.deleteOne({ _id: user._id });
        throw profileError;
      }

      const completedClaim = otpClaim;
      otpClaim = undefined;
      try { await consumeOtpClaim(completedClaim); }
      catch (cleanupError) { console.error('Legacy registration OTP cleanup failed:', cleanupError.message); }
      return res.status(201).json({
        token: signToken(user),
        user: { id: user._id, name: user.name || user.fullName, email: user.email, role: user.role },
      });
    } catch (e) {
      if (otpClaim) {
        try { await releaseOtpClaim(otpClaim); }
        catch (releaseError) { console.error('Legacy registration OTP claim release failed:', releaseError.message); }
      }
      return next(e);
    }
  }
);

// POST /api/auth/login
r.post('/login',
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const { email, password } = req.body;
      const user = await User.findOne({ email });
      if (!user || !(await user.compare(password)))
        return res.status(401).json({ message: 'Invalid email or password' });
      return res.json({
        token: signToken(user),
        user: { id: user._id, name: user.name || user.fullName, email: user.email, role: user.role },
      });
    } catch (e) { return next(e); }
  }
);

module.exports = r;
