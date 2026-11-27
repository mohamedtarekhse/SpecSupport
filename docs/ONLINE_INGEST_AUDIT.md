# Online ingestion audit — Cloudflare Worker (`worker/src/index.js`)

Scope: every admin endpoint that can write `standards_chunks`:
`/api/admin/ingest`, `/api/admin/ingest-batch`, `/api/admin/chunks`,
`PUT /api/admin/chunks/:id`, `/api/admin/ingest-url`,
`/api/admin/review-queue/:id/approve`, plus `/api/admin/backfill-embeddings`.

All writes are protected by the global `app.use('/api/admin/*')` auth middleware,
so the redundant late `isStudioAuthorized` checks are harmless.

## Findings and fixes

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | **Critical** | `standards_fts` is an external-content FTS5 table with **no triggers**. None of the ingest endpoints inserted FTS rows, so newly ingested chunks were invisible to `bm25()` ranking in retrieval. | `indexChunkInFts()` added to every insert/edit/approve path, including batched FTS statements for `ingest-batch`. |
| 2 | **High** | Embeddings were accepted at any length; `cosineSimilarity()` truncates to the shorter vector, so mixing 768-d and 384-d vectors silently corrupted ranking. `[]` was also stored as a "vector". | `vectorToJson()` accepts only 384-d finite vectors; everything else becomes `NULL`. `'[]'` normalized to `NULL` on review approval. |
| 3 | **High** | No deduplication despite the "Deduplication" comment. Re-ingesting a file duplicated chunks and inflated catalog counts. | `findDuplicateChunk()` for single adds; one-query signature set for batches (also catches duplicates inside the same batch). |
| 4 | **High** | `ingest-batch` reported `count: chunks.length` and incremented `documents_catalog.chunk_count` by `chunks.length` even when chunks were quarantined. | Response and catalog now use the number of rows actually inserted; `quarantined` and `duplicates` counts are returned. |
| 5 | **High** | `/api/admin/ingest-url` called `classifyChunkWorker(val.content, stdCode)` but the function takes one object argument. `content` was `undefined`, so **every URL chunk was classified `TOC_NOISE` / `is_excluded = 1`**. | Pass `{ standard_code, section, clause, content }`. |
| 6 | **Medium** | Batch embeddings were indexed against the original `chunks` array while inserts used the filtered `validChunks`; quarantined chunks shifted vector alignment. | Vectors are now generated from `validChunks` and pushed positionally, with `null` for missing/failed slices. |
| 7 | **Medium** | `backfill-embeddings` targeted `standards_chunks_v2` whenever `CORPUS_VERSION=live-v2` — a stale staging table retrieval never reads. | Always targets `standards_chunks`. |
| 8 | **Medium** | Fake locators `Clause ${idx + 1}` were inserted by `ingest-batch` and `ingest-url`. | Use `General` (validator already requires a real clause or a valid section). |
| 9 | **Medium** | NFKC-normalized content from `validateIngestChunk()` was validated but the **original** string was stored. | Store `validation.content` consistently for insert, embedding and FTS. |
| 10 | **Medium** | No size limit on batch requests or single chunk content. | Max 200 chunks/batch, max 12,000 chars/chunk, max 120 chars/standard_code. |
| 11 | **Low** | `PUT /api/admin/chunks/:id` updated text without refreshing FTS. | Re-index after update. |

## Not changed

- The global admin auth middleware and quarantine flow were already correct.
- No live ingestion was executed, no embeddings were generated, and no D1 data
  was modified during this audit.
- Deletion endpoints still leave FTS rows behind (stale index entries); this is
  outside the ingestion path but is the next cleanup candidate.

## Verification

`node --check worker/src/index.js` passes. No `'[]'` embedding writes remain;
all five `standards_chunks` insert paths now index FTS.
