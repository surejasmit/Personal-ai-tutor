const { PDFParse } = require('pdf-parse');
const pool = require('../config/db');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const EMBED_MODEL = 'models/gemini-embedding-001';
const EMBED_DIM = 768;
const MAX_CHUNKS_PER_DOC = 2000;

let schemaReadyPromise = null;

/**
 * Ensures pgvector extension and RAG tables (including shared `is_system` PDFs) exist.
 */
async function ensureRagSchema() {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await pool.query(`
        CREATE EXTENSION IF NOT EXISTS vector;

        CREATE TABLE IF NOT EXISTS documents (
          id SERIAL PRIMARY KEY,
          user_id INT REFERENCES users(id) ON DELETE CASCADE,
          file_name VARCHAR(255) NOT NULL,
          page_count INT NOT NULL DEFAULT 1,
          chunk_count INT NOT NULL DEFAULT 0,
          is_system BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        ALTER TABLE documents ALTER COLUMN user_id DROP NOT NULL;
        ALTER TABLE documents ADD COLUMN IF NOT EXISTS is_system BOOLEAN NOT NULL DEFAULT FALSE;

        CREATE TABLE IF NOT EXISTS document_chunks (
          id SERIAL PRIMARY KEY,
          document_id INT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
          user_id INT REFERENCES users(id) ON DELETE CASCADE,
          page_number INT NOT NULL DEFAULT 1,
          chunk_index INT NOT NULL DEFAULT 0,
          content TEXT NOT NULL,
          embedding vector(${EMBED_DIM}) NOT NULL
        );

        ALTER TABLE document_chunks ALTER COLUMN user_id DROP NOT NULL;

        CREATE INDEX IF NOT EXISTS idx_document_chunks_doc_user
          ON document_chunks (document_id, user_id);
      `);

      try {
        await pool.query(`
          CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding_hnsw
          ON document_chunks USING hnsw (embedding vector_cosine_ops);
        `);
      } catch (idxErr) {
        console.warn('Could not create HNSW index (non-fatal):', idxErr.message);
      }
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}

ensureRagSchema().catch((err) => {
  console.error('RAG schema initialization error (non-fatal):', err.message);
});

async function extractPdfPages(buffer) {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const pages = (result.pages || [])
      .map((p) => ({
        pageNumber: p.num || 1,
        text: (p.text || '').replace(/\s+/g, ' ').trim(),
      }))
      .filter((p) => p.text.length > 0);

    return {
      totalPages: result.total || pages.length || 0,
      pages,
    };
  } finally {
    await parser.destroy();
  }
}

function chunkPages(pages, { chunkSize = 900, overlap = 150 } = {}) {
  const chunks = [];
  let globalIndex = 0;

  for (const page of pages) {
    const text = page.text;
    if (!text) continue;

    if (text.length <= chunkSize) {
      chunks.push({
        pageNumber: page.pageNumber,
        chunkIndex: globalIndex++,
        content: text,
      });
      continue;
    }

    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + chunkSize, text.length);

      if (end < text.length) {
        const lastSpace = text.lastIndexOf(' ', end);
        if (lastSpace > start + Math.floor(chunkSize * 0.6)) {
          end = lastSpace;
        }
      }

      const slice = text.slice(start, end).trim();
      if (slice.length > 0) {
        chunks.push({
          pageNumber: page.pageNumber,
          chunkIndex: globalIndex++,
          content: slice,
        });
      }

      if (end >= text.length) break;
      start = Math.max(end - overlap, start + 1);
    }
  }

  return chunks;
}

function toPgVector(values) {
  return `[${values.join(',')}]`;
}

async function embedDocuments(texts) {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const batchSize = 50;
  const vectors = [];
  const url = `https://generativelanguage.googleapis.com/v1beta/${EMBED_MODEL}:batchEmbedContents?key=${encodeURIComponent(
    GEMINI_API_KEY
  )}`;

  for (let i = 0; i < texts.length; i += batchSize) {
    const slice = texts.slice(i, i + batchSize);
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: slice.map((text) => ({
          model: EMBED_MODEL,
          content: { parts: [{ text }] },
          taskType: 'RETRIEVAL_DOCUMENT',
          outputDimensionality: EMBED_DIM,
        })),
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error?.message || `Embedding API error: ${response.status}`);
    }

    const batchVectors = (data.embeddings || []).map((item) => item.values);
    if (batchVectors.length !== slice.length) {
      throw new Error('Mismatch between chunk count and returned embedding count');
    }
    vectors.push(...batchVectors);
  }

  return vectors;
}

async function embedQuery(queryText) {
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/${EMBED_MODEL}:embedContent?key=${encodeURIComponent(
    GEMINI_API_KEY
  )}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: EMBED_MODEL,
      content: { parts: [{ text: queryText }] },
      taskType: 'RETRIEVAL_QUERY',
      outputDimensionality: EMBED_DIM,
    }),
  });

  const data = await response.json();
  if (!response.ok || !data?.embedding?.values) {
    throw new Error(data?.error?.message || `Query embedding failed: ${response.status}`);
  }

  return data.embedding.values;
}

async function savePagesAsDocument({
  userId = null,
  fileName,
  totalPages,
  pages,
  isSystem = false,
  replaceExisting = false,
}) {
  await ensureRagSchema();

  const chunks = chunkPages(pages);
  if (chunks.length === 0) {
    const err = new Error('Could not extract text chunks from this document.');
    err.statusCode = 400;
    throw err;
  }

  const cappedChunks = chunks.slice(0, MAX_CHUNKS_PER_DOC);
  const embeddings = await embedDocuments(cappedChunks.map((c) => c.content));

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (replaceExisting) {
      if (isSystem) {
        await client.query(
          'DELETE FROM documents WHERE is_system = TRUE AND file_name = $1',
          [fileName]
        );
      } else {
        await client.query(
          'DELETE FROM documents WHERE user_id = $1 AND file_name = $2',
          [userId, fileName]
        );
      }
    }

    const docRes = await client.query(
      `INSERT INTO documents (user_id, file_name, page_count, chunk_count, is_system)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, file_name, page_count, chunk_count, is_system, created_at`,
      [isSystem ? null : userId, fileName, totalPages || pages.length, cappedChunks.length, isSystem]
    );
    const doc = docRes.rows[0];

    for (let i = 0; i < cappedChunks.length; i++) {
      const chunk = cappedChunks[i];
      await client.query(
        `INSERT INTO document_chunks (document_id, user_id, page_number, chunk_index, content, embedding)
         VALUES ($1, $2, $3, $4, $5, $6::vector)`,
        [
          doc.id,
          isSystem ? null : userId,
          chunk.pageNumber,
          chunk.chunkIndex,
          chunk.content,
          toPgVector(embeddings[i]),
        ]
      );
    }

    await client.query('COMMIT');
    return doc;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function ingestPdfDocument({
  userId = null,
  fileName,
  buffer,
  isSystem = false,
  replaceExisting = false,
}) {
  const { totalPages, pages } = await extractPdfPages(buffer);
  if (pages.length === 0) {
    const err = new Error(
      `No readable text found in "${fileName}". Scanned image-only PDFs are not supported yet.`
    );
    err.statusCode = 400;
    throw err;
  }

  return savePagesAsDocument({
    userId,
    fileName,
    totalPages,
    pages,
    isSystem,
    replaceExisting,
  });
}

async function ingestTextDocument({
  userId = null,
  fileName,
  sections,
  isSystem = false,
  replaceExisting = true,
}) {
  const pages = sections
    .map((text, idx) => ({
      pageNumber: idx + 1,
      text: String(text || '').replace(/\s+/g, ' ').trim(),
    }))
    .filter((p) => p.text.length > 0);

  return savePagesAsDocument({
    userId,
    fileName,
    totalPages: pages.length,
    pages,
    isSystem,
    replaceExisting,
  });
}

/**
 * Retrieves top-K relevant chunks across either one specific documentId
 * or ALL documents visible to the user (user's uploads + built-in `is_system` PDFs).
 */
async function retrieveRelevantChunks({
  userId,
  documentId = 'all',
  query,
  topK = 6,
  minSimilarity = 0.34,
}) {
  await ensureRagSchema();

  const queryVec = await embedQuery(query);
  const vecLiteral = toPgVector(queryVec);

  const searchAll = documentId === 'all' || documentId === null || documentId === undefined;
  const sql = searchAll
    ? `SELECT
         dc.id,
         dc.document_id AS "documentId",
         d.file_name AS "fileName",
         dc.page_number AS "pageNumber",
         dc.chunk_index AS "chunkIndex",
         dc.content,
         1 - (dc.embedding <=> $1::vector) AS similarity
       FROM document_chunks dc
       JOIN documents d ON d.id = dc.document_id
       WHERE dc.user_id = $2 OR d.is_system = TRUE
       ORDER BY dc.embedding <=> $1::vector ASC
       LIMIT $3`
    : `SELECT
         dc.id,
         dc.document_id AS "documentId",
         d.file_name AS "fileName",
         dc.page_number AS "pageNumber",
         dc.chunk_index AS "chunkIndex",
         dc.content,
         1 - (dc.embedding <=> $1::vector) AS similarity
       FROM document_chunks dc
       JOIN documents d ON d.id = dc.document_id
       WHERE dc.document_id = $2 AND (dc.user_id = $3 OR d.is_system = TRUE)
       ORDER BY dc.embedding <=> $1::vector ASC
       LIMIT $4`;

  const params = searchAll
    ? [vecLiteral, userId, topK]
    : [vecLiteral, Number(documentId), userId, topK];

  const res = await pool.query(sql, params);

  return res.rows
    .map((r) => ({ ...r, similarity: Number(r.similarity) }))
    .filter((item) => item.similarity >= minSimilarity);
}

module.exports = {
  ensureRagSchema,
  ingestPdfDocument,
  ingestTextDocument,
  retrieveRelevantChunks,
};
