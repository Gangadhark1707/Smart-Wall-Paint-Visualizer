const fs = require('fs');
const path = require('path');

const UPLOAD_ROOT = path.resolve(__dirname, '../uploads');
const UPLOAD_FOLDERS = Object.freeze(['rooms', 'masks', 'previews', 'patterns']);

function ensureUploadDirectories() {
  if (!fs.existsSync(UPLOAD_ROOT)) {
    fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
  }
  for (const folder of UPLOAD_FOLDERS) {
    const dirPath = path.join(UPLOAD_ROOT, folder);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }
}

module.exports = {
  UPLOAD_ROOT,
  UPLOAD_FOLDERS,
  ensureUploadDirectories
};
