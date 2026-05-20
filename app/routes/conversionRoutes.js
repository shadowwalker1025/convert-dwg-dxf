const express = require("express");
const multer = require("multer");
const path = require("path");
const { convertDwgBufferToDxf } = require("../services/dwgConverterService");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024
  }
});

router.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

router.post("/api/convert/dwg-to-dxf", upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded. Use multipart/form-data field name 'file'." });
  }

  const ext = path.extname(req.file.originalname || "").toLowerCase();
  if (ext !== ".dwg") {
    return res.status(400).json({ error: "Only .dwg files are supported." });
  }

  try {
    const result = await convertDwgBufferToDxf(req.file.buffer, req.file.originalname || "drawing.dwg");

    res.setHeader("Content-Type", "application/dxf");
    res.setHeader("Content-Disposition", `attachment; filename=\"${result.fileName}\"`);
    if (result.savedPath) {
      res.setHeader("X-Output-Dxf-Path", result.savedPath);
    }
    return res.status(200).send(result.data);
  } catch (error) {
    if (error && error.statusCode && error.payload) {
      return res.status(error.statusCode).json(error.payload);
    }

    return res.status(500).json({
      error: "Request failed.",
      details: error && error.message ? error.message : "Unknown server error."
    });
  }
});

module.exports = router;
