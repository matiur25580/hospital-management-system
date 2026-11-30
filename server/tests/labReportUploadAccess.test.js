const { canUploadLabReport } = require('../utils/labReportUploadAccess');
const { removeUploadedFile } = require('../utils/labReportUploadCleanup');
const fs = require('fs');
const os = require('os');
const path = require('path');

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

test('uploaded files are removed when report persistence cannot complete', async () => {
  const directory = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'lab-report-upload-'));
  const filePath = path.join(directory, 'orphan.pdf');
  await fs.promises.writeFile(filePath, 'test upload');

  await removeUploadedFile({ path: filePath });

  await expect(fs.promises.access(filePath)).rejects.toMatchObject({ code: 'ENOENT' });
  await fs.promises.rm(directory, { recursive: true, force: true });
});

test('upload cleanup safely handles missing files and absent upload metadata', async () => {
  await expect(removeUploadedFile(null)).resolves.toBeUndefined();
  await expect(removeUploadedFile({ path: path.join(os.tmpdir(), 'missing-lab-report-upload') })).resolves.toBeUndefined();
});
