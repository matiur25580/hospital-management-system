const User = require('../models/User');

describe('least-privilege user role defaults', () => {
  test('new accounts default to Patient when no role is supplied', () => {
    const user = new User({
      name: 'Default Role Patient',
      email: 'default-role@example.test',
      password: 'LongEnoughPassword123!',
    });
    expect(user.role).toBe('Patient');
  });

  test('the role schema accepts only explicitly enumerated hospital roles', () => {
    const rolePath = User.schema.path('role');
    expect(rolePath.enumValues).toEqual(['Admin', 'Doctor', 'Nurse', 'Receptionist', 'Patient']);
  });
});
