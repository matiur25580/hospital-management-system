const { canUploadLabReport } = require('../utils/labReportUploadAccess');

test('only clinical staff roles can upload lab reports', () => {
  for (const role of ['Admin', 'Doctor', 'Nurse']) {
    expect(canUploadLabReport({ role })).toBe(true);
  }
});

test('patients and unrelated roles cannot upload lab reports', () => {
  for (const role of ['Patient', 'Receptionist', 'Billing', 'Unknown']) {
    expect(canUploadLabReport({ role })).toBe(false);
  }
  expect(canUploadLabReport(null)).toBe(false);
});
