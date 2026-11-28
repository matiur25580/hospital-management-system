const r = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const LabReport = require('../models/LabReport');
const Prescription = require('../models/Prescription');

const crypto = require('crypto');
const STAFF_ROLES = ['Doctor', 'Nurse', 'Receptionist'];

// POST /api/admin/users - only an existing Admin may provision a staff login.
// Admin accounts remain one-time bootstrapped from deployment-controlled secrets.
r.post('/users', protect, authorize('Admin'), async (req, res) => {
  try {
    const { name, email, password, role } = req.body || {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120
      || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalizedEmail)
      || !STAFF_ROLES.includes(role)
      || typeof password !== 'string'
      || Buffer.byteLength(password, 'utf8') < 16
      || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({
        message: 'Provide a valid name, email, staff role (Doctor, Nurse or Receptionist), and a 16-72 byte initial password.'
      });
    }
    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const uniqueId = 'STF' + crypto.randomBytes(6).toString('hex').toUpperCase();
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role,
      uniqueId,
    });
    return res.status(201).json({
      user: { id: user._id, name: user.name, email: user.email, role: user.role, uniqueId: user.uniqueId }
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email or staff ID already exists.' });
    return res.status(500).json({ message: 'Unable to provision staff account.' });
  }
});


// GET /api/admin/stats
r.get('/stats', protect, authorize('Admin'), async (req, res) => {
  try {
    const roles = ['Admin', 'Doctor', 'Nurse', 'Receptionist', 'Patient'];
    const counts = {};
    for (const role of roles) counts[role] = await User.countDocuments({ role });
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const todaysAppointments = await Appointment.countDocuments({ date: { $gte: start } });
    const pendingLabs = await LabReport.countDocuments({ status: 'pending' });
    const totalPrescriptions = await Prescription.countDocuments();
    res.json({ counts, todaysAppointments, pendingLabs, totalPrescriptions });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

// GET /api/admin/users?role=Doctor
r.get('/users', protect, authorize('Admin'), async (req, res) => {
  try {
    const q = {};
    if (req.query.role) q.role = req.query.role;
    const users = await User.find(q).select('fullName email uniqueId role').sort({ _id: -1 }).limit(100);
    res.json(users);
  } catch (e) { res.status(500).json({ message: e.message }); }
});


// GET /api/admin/me (current logged-in user)
r.get('/me', protect, async (req, res) => {
  try {
    const uid = req.user.id || req.user._id || req.user.userId;
    const u = await User.findById(uid).select('fullName email uniqueId role');
    res.json(u);
  } catch (e) { res.status(500).json({ message: e.message }); }
});

module.exports = r;
