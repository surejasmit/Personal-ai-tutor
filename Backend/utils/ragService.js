const { PDFParse } = require('pdf-parse');
const pool = require('../config/db');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const EMBED_MODEL = 'models/gemini-embedding-001';
const EMBED_DIM = 768;

let schemaReadyPromise = null;

/**
 * Ensures pgvector extension and RAG tables exist once per server lifecycle.
 */
async function ensureRagSchema() {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await pool.query(`
        CREATE EXTENSION IF NOT EXISTS vector;

        CREATE TABLE IF NOT EXISTS documents (
          id SERIAL PRIMARY KEY,
          user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          file_name VARCHAR(255) NOT NULL,
          page_count INT NOT NULL DEFAULT 1,
          chunk_count INT NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS document_chunks (
          id SERIAL PRIMARY KEY,
          document_id INT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
          user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          page_number INT NOT NULL DEFAULT 1,
          chunk_index INT NOT NULL DEFAULT 0,
          content TEXT NOT NULL,
          embedding vector(${EMBED_DIM}) NOT NULL
        );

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

/**
 * Extracts text page-by-page from a PDF Buffer using pdf-parse v2.
 */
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

/**
 * Splits page text into overlapping chunks while preserving page numbers.
 */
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

      // Prefer breaking on a clean space boundary near the target end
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

/**
 * Formats a numeric vector array into pgvector literal string "[0.1,0.2,...]".
 */
function toPgVector(values) {
  return `[${values.join(',')}]`;
}

/**
 * Generates embeddings in batches via Gemini batchEmbedContents API.
 */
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

/**
 * Generates a single query embedding via Gemini embedContent API.
 */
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

/**
 * Parses, chunks, embeds, and stores a PDF document in PostgreSQL.
 */
async function ingestPdfDocument({ userId, fileName, buffer }) {
  await ensureRagSchema();

  const { totalPages, pages } = await extractPdfPages(buffer);
  if (pages.length === 0) {
    const err = new Error(
      'No readable text found in this PDF. Scanned image-only PDFs are not supported yet.'
    );
    err.statusCode = 400;
    throw err;
  }

  const chunks = chunkPages(pages);
  if (chunks.length === 0) {
    const err = new Error('Could not extract text chunks from this PDF.');
    err.statusCode = 400;
    throw err;
  }

  // Guard huge textbooks from exhausting single-request limits
  const cappedChunks = chunks.slice(0, 250);
  const embeddings = await embedDocuments(cappedChunks.map((c) => c.content));

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const docRes = await client.query(
      `INSERT INTO documents (user_id, file_name, page_count, chunk_count)
       VALUES ($1, $2, $3, $4)
       RETURNING id, file_name, page_count, chunk_count, created_at`,
      [userId, fileName, totalPages || pages.length, cappedChunks.length]
    );
    const doc = docRes.rows[0];

    for (let i = 0; i < cappedChunks.length; i++) {
      const chunk = cappedChunks[i];
      await client.query(
        `INSERT INTO document_chunks (document_id, user_id, page_number, chunk_index, content, embedding)
         VALUES ($1, $2, $3, $4, $5, $6::vector)`,
        [
          doc.id,
          userId,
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

/**
 * Retrieves the top-K most relevant PDF chunks for a user query using cosine similarity.
 */
async function retrieveRelevantChunks({
  userId,
  documentId,
  query,
  topK = 5,
  minSimilarity = 0.36,
}) {
  await ensureRagSchema();

  const queryVec = await embedQuery(query);
  const vecLiteral = toPgVector(queryVec);

  const res = await pool.query(
    `SELECT
       id,
       page_number AS "pageNumber",
       chunk_index AS "chunkIndex",
       content,
       1 - (embedding <=> $1::vector) AS similarity
     FROM document_chunks
     WHERE document_id = $2 AND user_id = $3
     ORDER BY embedding <=> $1::vector ASC
     LIMIT $4`,
    [vecLiteral, documentId, userId, topK]
  );

  const allMatches = res.rows.map((r) => ({
    ...r,
    similarity: Number(r.similarity),
  }));

  return allMatches.filter((item) => item.similarity >= minSimilarity);
}

module.exports = {
  ensureRagSchema,
  ingestPdfDocument,
  retrieveRelevantChunks,
};
