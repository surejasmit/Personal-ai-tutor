const express = require('express');
const multer = require('multer');
const pool = require('../config/db');
const authenticateToken = require('../middleware/authMiddleware');
const { ensureRagSchema, ingestPdfDocument } = require('../utils/ragService');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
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

// GET /api/rag/documents — list all PDFs uploaded by the signed-in student
router.get('/documents', authenticateToken, async (req, res) => {
  try {
    await ensureRagSchema();
    const result = await pool.query(
      `SELECT id, file_name, page_count, chunk_count, created_at
       FROM documents
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ documents: result.rows });
  } catch (error) {
    console.error('Error listing PDF documents:', error);
    res.status(500).json({ error: 'Failed to load uploaded PDFs' });
  }
});

// POST /api/rag/upload — upload, parse, chunk, and embed a PDF into pgvector
router.post('/upload', authenticateToken, (req, res) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Invalid file upload' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Please select a PDF file to upload.' });
    }

    try {
      const doc = await ingestPdfDocument({
        userId: Number(req.user.id),
        fileName: req.file.originalname,
        buffer: req.file.buffer,
      });

      res.status(201).json({
        message: 'PDF indexed successfully',
        document: doc,
      });
    } catch (error) {
      console.error('PDF ingestion error:', error);
      res.status(error.statusCode || 500).json({
        error: error.message || 'Failed to process PDF',
      });
    }
  });
});

// DELETE /api/rag/documents/:id — delete a PDF and its chunks
router.delete('/documents/:id', authenticateToken, async (req, res) => {
  try {
    await ensureRagSchema();
    const docId = Number(req.params.id);
    await pool.query('DELETE FROM documents WHERE id = $1 AND user_id = $2', [
      docId,
      req.user.id,
    ]);
    res.json({ deleted: true });
  } catch (error) {
    console.error('Error deleting PDF document:', error);
    res.status(500).json({ error: 'Failed to delete PDF' });
  }
});

module.exports = router;
