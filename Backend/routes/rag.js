const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const pool = require('../config/db');
const authenticateToken = require('../middleware/authMiddleware');
const {
  ensureRagSchema,
  ingestPdfDocument,
  ingestTextDocument,
} = require('../utils/ragService');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB per PDF
  fileFilter: (req, file, cb) => {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      file.originalname?.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      return cb(new Error('Only PDF files are supported.'));
    }
    cb(null, true);
  },
});

const uploadHandler = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'files', maxCount: 15 },
]);

// GET /api/rag/documents — list built-in system PDFs + the student's uploaded PDFs
router.get('/documents', authenticateToken, async (req, res) => {
  try {
    await ensureRagSchema();
    const result = await pool.query(
      `SELECT id, file_name, page_count, chunk_count, is_system, created_at
       FROM documents
       WHERE user_id = $1 OR is_system = TRUE
       ORDER BY is_system DESC, created_at DESC`,
      [req.user.id]
    );
    res.json({ documents: result.rows });
  } catch (error) {
    console.error('Error listing PDF documents:', error);
    res.status(500).json({ error: 'Failed to load uploaded PDFs' });
  }
});

// POST /api/rag/upload — upload up to 15 PDFs at once (max 50 MB each)
router.post('/upload', authenticateToken, (req, res) => {
  uploadHandler(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Invalid file upload' });
    }

    const uploadedFiles = [
      ...(req.files?.files || []),
      ...(req.files?.file || []),
    ];

    if (uploadedFiles.length === 0) {
      return res.status(400).json({ error: 'Please select at least one PDF file to upload.' });
    }

    const ingested = [];
    const errors = [];

    for (const file of uploadedFiles) {
      try {
        const doc = await ingestPdfDocument({
          userId: Number(req.user.id),
          fileName: file.originalname,
          buffer: file.buffer,
        });
        ingested.push(doc);
      } catch (err) {
        errors.push({ fileName: file.originalname, error: err.message });
      }
    }

    if (ingested.length === 0) {
      return res.status(400).json({
        error: errors[0]?.error || 'Failed to process uploaded PDF(s)',
        errors,
      });
    }

    res.status(201).json({
      message: `Indexed ${ingested.length} PDF(s) successfully`,
      document: ingested[0],
      documents: ingested,
      errors,
    });
  });
});

// POST /api/rag/index-project — refresh README summary document if needed
router.post('/index-project', authenticateToken, async (req, res) => {
  try {
    const readmePath = path.join(__dirname, '..', '..', 'README.md');
    const readmeText = fs.existsSync(readmePath)
      ? fs.readFileSync(readmePath, 'utf8')
      : '';

    const doc = await ingestTextDocument({
      userId: Number(req.user.id),
      fileName: 'Personal-AI-Tutor-README.md',
      sections: [readmeText].filter(Boolean),
    });

    res.status(201).json({
      message: 'Project documentation indexed into RAG',
      document: doc,
    });
  } catch (error) {
    console.error('Error indexing project docs:', error);
    res.status(500).json({ error: error.message || 'Failed to index project documentation' });
  }
});

// DELETE /api/rag/documents/:id — delete only user-uploaded PDFs (built-in PDFs are protected)
router.delete('/documents/:id', authenticateToken, async (req, res) => {
  try {
    await ensureRagSchema();
    const docId = Number(req.params.id);
    const del = await pool.query(
      'DELETE FROM documents WHERE id = $1 AND user_id = $2 AND is_system = FALSE RETURNING id',
      [docId, req.user.id]
    );
    if (del.rows.length === 0) {
      return res.status(403).json({ error: 'Built-in knowledge PDFs cannot be deleted' });
    }
    res.json({ deleted: true });
  } catch (error) {
    console.error('Error deleting PDF document:', error);
    res.status(500).json({ error: 'Failed to delete PDF' });
  }
});

module.exports = router;
