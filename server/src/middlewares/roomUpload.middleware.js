
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const { UPLOAD_ROOT } = require('../config/storage');
const ApiError = require('../utils/ApiError');

const ROOM_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'rooms');
const ROOM_TEMP_DIR = path.join(ROOM_UPLOAD_DIR, '.tmp');

fs.mkdirSync(ROOM_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(ROOM_TEMP_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, ROOM_TEMP_DIR);
  },
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${extension}`);
  }
});

function fileFilter(req, file, cb) {
  const allowedTypes = ['image/jpeg', 'image/png'];

  if (!allowedTypes.includes(file.mimetype)) {
    return cb(
      new ApiError(400, 'INVALID_IMAGE_TYPE', 'Only JPG and PNG images are allowed')
    );
  }

  cb(null, true);
}

const roomUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1
  }
});

module.exports = roomUpload;
