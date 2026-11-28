jest.mock('../models/Otp', () => ({
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  deleteMany: jest.fn(),
}));

const Otp = require('../models/Otp');
const {
  otpHash,
  claimOtp,
  MAX_OTP_ATTEMPTS,
} = require('../utils/otpSecurity');

const email = 'patient@example.test';
const purpose = 'register';
const code = '123456';

function findOneResult(record) {
  return {
    select: jest.fn().mockReturnValue({
      sort: jest.fn().mockResolvedValue(record),
    }),
  };
}

function updateResult(record) {
  return {
    select: jest.fn().mockResolvedValue(record),
  };
}

describe('hashed OTP verification and attempt limits', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'unit-test-secret-with-at-least-32-characters';
    Otp.findOne.mockReset();
    Otp.findOneAndUpdate.mockReset();
    Otp.deleteMany.mockReset();
  });

  test('uses a keyed digest rather than storing or returning the raw OTP', () => {
    const digest = otpHash(email, purpose, code);
    expect(digest).toMatch(/^[a-f0-9]{64}$/);
    expect(digest).not.toContain(code);
    expect(otpHash(email, purpose, code)).toBe(digest);
    expect(otpHash(email, purpose, '654321')).not.toBe(digest);
    expect(otpHash('other@example.test', purpose, code)).not.toBe(digest);
  });

  test('increments an incorrect attempt atomically and does not claim the OTP', async () => {
    const record = {
      _id: 'otp-1',
      email,
      purpose,
      otpHash: otpHash(email, purpose, code),
      attempts: 0,
      createdAt: new Date(),
    };
    Otp.findOne.mockReturnValue(findOneResult(record));
    Otp.findOneAndUpdate.mockReturnValue(updateResult({ ...record, attempts: 1 }));

    await expect(claimOtp(email, purpose, '000000')).resolves.toBeNull();

    expect(Otp.findOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(Otp.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'otp-1', attempts: { $lt: MAX_OTP_ATTEMPTS }, claimToken: { $exists: false } },
      { $inc: { attempts: 1 } },
      { new: true }
    );
  });

  test('atomically claims a valid OTP after counting the verification attempt', async () => {
    const record = {
      _id: 'otp-2',
      email,
      purpose,
      otpHash: otpHash(email, purpose, code),
      attempts: 0,
      createdAt: new Date(),
    };
    Otp.findOne.mockReturnValue(findOneResult(record));
    Otp.findOneAndUpdate
      .mockReturnValueOnce(updateResult({ ...record, attempts: 1 }))
      .mockResolvedValueOnce({ _id: 'otp-2' });

    const claim = await claimOtp(email, purpose, code);

    expect(claim).toEqual({ id: 'otp-2', token: expect.any(String) });
    expect(Otp.findOneAndUpdate).toHaveBeenNthCalledWith(
      2,
      {
        _id: 'otp-2',
        otpHash: record.otpHash,
        attempts: 1,
        claimToken: { $exists: false },
      },
      { $set: { claimToken: expect.any(String) } },
      { new: true }
    );
  });

  test('does not allow verification after the configured maximum attempts', async () => {
    const record = {
      _id: 'otp-3',
      email,
      purpose,
      otpHash: otpHash(email, purpose, code),
      attempts: MAX_OTP_ATTEMPTS,
      createdAt: new Date(),
    };
    Otp.findOne.mockReturnValue(findOneResult(record));
    Otp.findOneAndUpdate.mockReturnValue(updateResult(null));

    await expect(claimOtp(email, purpose, code)).resolves.toBeNull();
    expect(Otp.findOneAndUpdate).toHaveBeenCalledTimes(1);
  });

  test('expires OTPs even before the MongoDB TTL monitor removes them', async () => {
    const record = {
      _id: 'otp-4',
      email,
      purpose,
      otpHash: otpHash(email, purpose, code),
      attempts: 0,
      createdAt: new Date(Date.now() - 181_000),
    };
    Otp.findOne.mockReturnValue(findOneResult(record));
    Otp.deleteMany.mockResolvedValue({ deletedCount: 1 });

    await expect(claimOtp(email, purpose, code)).resolves.toBeNull();
    expect(Otp.deleteMany).toHaveBeenCalledWith({ _id: 'otp-4' });
    expect(Otp.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
