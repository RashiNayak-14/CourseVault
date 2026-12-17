const multer = require("multer");
const path = require("path");
const crypto = require("crypto");
const fs = require("fs");

const uploadDir = path.join(__dirname, "..", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const allowed = new Set([".pdf", ".ppt", ".pptx", ".doc", ".docx", ".zip"]);
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  }
});

const maxFileBytes = Number(process.env.MAX_FILE_MB || 50) * 1024 * 1024;
const upload = multer({
  storage,
  limits: { fileSize: maxFileBytes, files: 20 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.has(ext)) return cb(new Error("Only PDF, PPT, PPTX, DOC, DOCX and ZIP files are allowed."));
    cb(null, true);
  }
});

module.exports = upload;
