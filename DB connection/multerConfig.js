const multer = require("multer");

// SVG is left out on purpose: it can contain scripts
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) return cb(null, true);
    const error = new Error("Only JPG, PNG, GIF or WebP images are allowed");
    error.status = 400;
    cb(error);
  },
});

module.exports = upload;
