const fs = require('fs');

async function removeUploadedFile(file) {
  if (!file?.path) return;
  try {
    await fs.promises.unlink(file.path);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      // Cleanup is best-effort; do not hide the original request/database error.
      console.error('Failed to remove an orphaned lab report upload:', error.message);
    }
  }
}

module.exports = { removeUploadedFile };
