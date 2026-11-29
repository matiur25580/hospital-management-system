const UPLOAD_ROLES = new Set(['Admin', 'Doctor', 'Nurse']);

function canUploadLabReport(user) {
  return Boolean(user && UPLOAD_ROLES.has(user.role));
}

module.exports = { canUploadLabReport };
