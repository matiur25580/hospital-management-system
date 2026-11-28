process.env.JWT_SECRET = 'authorization-test-secret-with-at-least-32-characters';

jest.mock('../models/User', () => ({
  findById: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../models/Appointment', () => ({ countDocuments: jest.fn() }));
jest.mock('../models/LabReport', () => ({ countDocuments: jest.fn() }));
jest.mock('../models/Prescription', () => ({ countDocuments: jest.fn() }));
jest.mock('../models/StaffProfile', () => ({
  findOne: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  find: jest.fn(),
  findByIdAndUpdate: jest.fn(),
}));
jest.mock('../models/Salary', () => ({
  findOneAndUpdate: jest.fn(),
  find: jest.fn(),
  findByIdAndUpdate: jest.fn(),
}));
jest.mock('../models/Department', () => ({ find: jest.fn() }));

const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const adminRoutes = require('../routes/admin');
const staffRoutes = require('../routes/staff');

const app = express();
app.use(express.json());
app.use('/api/admin', adminRoutes);
app.use('/api/staff', staffRoutes);

function bearerFor(userId, tokenRole) {
  return jwt.sign({ id: userId, role: tokenRole }, process.env.JWT_SECRET, { expiresIn: '5m' });
}

function authenticatedUser(user) {
  User.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue(user),
  });
}

describe('hospital staff and admin authorization boundaries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('a Patient cannot create staff, seed/sync staff, or read admin-only data', async () => {
    const patient = { _id: 'patient-123', name: 'Demo Patient', email: 'patient@example.test', role: 'Patient' };
    authenticatedUser(patient);
    // Deliberately forge Admin in the token; protect must trust the persisted account role.
    const token = bearerFor(patient._id, 'Admin');

    for (const [method, endpoint] of [
      ['get', '/api/admin/stats'],
      ['get', '/api/admin/users'],
      ['post', '/api/admin/users'],
      ['post', '/api/staff/seed-management'],
      ['post', '/api/staff/sync-users'],
    ]) {
      const response = await request(app)[method](endpoint)
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Escalated User',
          email: 'escalated@example.test',
          password: 'StrongInitialPassword123!',
          role: 'Doctor',
        });
      expect(response.status).toBe(403);
    }
    expect(User.create).not.toHaveBeenCalled();
    expect(User.findOne).not.toHaveBeenCalled();
  });

  test('a persisted Admin can provision staff but cannot create another Admin through the staff flow', async () => {
    const admin = { _id: 'admin-123', name: 'Hospital Admin', email: 'admin@example.test', role: 'Admin' };
    authenticatedUser(admin);
    const token = bearerFor(admin._id, 'Patient');
    User.findOne.mockResolvedValue(null);
    User.create.mockImplementation(async (payload) => ({
      _id: 'staff-123',
      name: payload.name,
      email: payload.email,
      role: payload.role,
      uniqueId: payload.uniqueId,
    }));

    const denied = await request(app).post('/api/admin/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Another Admin',
        email: 'another-admin@example.test',
        password: 'StrongInitialPassword123!',
        role: 'Admin',
      });
    expect(denied.status).toBe(400);

    const created = await request(app).post('/api/admin/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Doctor Example',
        email: 'doctor@example.test',
        password: 'StrongInitialPassword123!',
        role: 'Doctor',
      });
    expect(created.status).toBe(201);
    expect(created.body.user.role).toBe('Doctor');
    expect(created.body.user).not.toHaveProperty('password');
    expect(User.create).toHaveBeenCalledWith(expect.objectContaining({ role: 'Doctor' }));
  });
});
