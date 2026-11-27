# Local standards ingestion → D1 (GraphRAG repair)

All commands run from the repo root. Nothing here deploys unless you pass `--apply`.

## State

- The `*_v1_prev` tables were **dropped from D1** (`standards_chunks_v1_prev`,
  `standards_tables_v1_prev`, `code_safety_envelopes_v1_prev`) and the `?corpus=v1`
  code path was removed from `worker/src/index.js`. DB size fell from 106.36 MB to 10.69 MB.
- **No embeddings are generated or copied.** Every new row has `embedding = NULL`.
- Local workspace lives in `.d1/` (gitignored).

## Toolchain

| Script | Purpose |
|---|---|
| `scripts/d1_clone.js --force` | Clone remote D1 into `.d1/clone.db` (baseline) and `.d1/local.db` (editable). Read-only on remote. Wrangler's built-in export fails on FTS5, so this rebuilds the dump from SQL queries and excludes v1 tables. |
| `scripts/ingest_standards_local.js` | Ingest standards from `database refinement/local_workbench.db` into `.d1/local.db`. Only new standards are added; existing ones are skipped. |
| `scripts/regenerate_graph_sql_live.js` | Rewrite graph chunk IDs (`API_53_1_1`) to live integer rowids (`2809`) in `scripts/generated/insert_graphrag_live.sql`. Relocates `chunks` rows so FK constraints hold. |
| `scripts/d1_deploy_local.js` | Diff `.d1/clone.db` → `.d1/local.db`, embed the regenerated graph SQL and an FTS rebuild, and write `.d1/patch.sql`. With `--apply`, send that patch to D1. |

## Commands

```powershell
# 1. Fresh clone (only needed if .d1 is stale)
node scripts/d1_clone.js --force

# 2. Preview what would be ingested
node scripts/ingest_standards_local.js --dry-run

# 3. Ingest into the LOCAL copy only
node scripts/ingest_standards_local.js

# 4. Regenerate graph SQL against live chunk IDs
node scripts/regenerate_graph_sql_live.js

# 5. Generate and validate the patch (no remote writes)
node scripts/d1_deploy_local.js

# 6. ONLY when ready: apply to D1
node scripts/d1_deploy_local.js --apply
```

To ingest one standard only: `--standard="API 16C"`.
To undo a local ingest and start over: restore `.d1/local.db` from `.d1/clone.db`, then re-run.

## What the ingest does

- 300 chunks from two new standards (API 16C: 293, API 16C TEST: 7) are added.
- The five standards already in D1 (API 53, API RP 9B, API Spec 7K, API RP 8B,
  API RP 7G-1) are skipped — no duplicate or replacement.
- **Separation:** the workbench's `[DOCUMENT]/[SECTION]/[CLAUSE]/[EQUIPMENT]/
  [NORMATIVE LEVEL]` header block and synthetic questions move into `qa_docs`;
  `content` keeps only verbatim standard text plus the provenance footer.
- Graph nodes are deduplicated by `entity_name` against existing D1 nodes; edges
  are deduplicated by (source, target, relation). Chunk mappings are rewritten to
  the new integer IDs. All 240 mappings then join to `standards_chunks`.
- FTS is rebuilt with `INSERT INTO standards_fts(standards_fts) VALUES('rebuild')`.
  A row-by-row delete on new rowids corrupts FTS5 and must not be used.

## Validated patch result (local replay)

```
chunks: 356            graph chunks: 356
nodes: 229             edges: 133
mappings: 240          mappings joining live chunks: 240
embeddings NULL: 356   qa_docs separated: 300
FTS rows: 356
```

## Verbatim-content guard (no garbage into D1)

### Two different text contracts

| Field | Contract |
|---|---|
| `standards_chunks.content` (live retrieval) | **Verbatim standard text + provenance footer only.** No summaries, breadcrumbs or derived rules. |
| `chunks.context_prepended_text` (GraphRAG side) | **Enriched context by design**: breadcrumb + LLM summary + extracted linear rules + verbatim body + provenance footer. This is added at the source in `build_api53_agentic_corpus.js` / `generate_api53_agentic_corpus.js` and preserved in `generate_onshore_rig_sql.js`. |

`sanitize_local_content.js` therefore cleans only `standards_chunks.content`;
it never strips `chunks.context_prepended_text`.
`scripts/restore_graph_context.js` restores enriched context into the graph table
from the agentic source JSONs and the local workbench (383/422 source chunks matched).

`scripts/lib/content_sanitizer.js` is used by every SQL generator that can
write `standards_chunks.content`:

| Script | Change |
|---|---|
| `sync_v2_to_live_api53.js` | Uses sanitized `context_prepended_text`; 8 table chunks with `Extracted Linear Rules:` scaffolding are rejected; summary/synthetic data goes to `qa_docs`. |
| `generate_v2_sql.js` | Same sanitizer; rejects the 8 scaffolding chunks. |
| `generate_onshore_rig_sql.js` | Sanitizes both graph and live SQL; all 19 chunks pass. `DELETE FROM standards_chunks` is only emitted with `--allow-delete`. |
| `build_api53_agentic_corpus.js`, `generate_api53_agentic_corpus.js` | Stop prepending `context_summary` and rule scaffolding to `context_prepended_text`; those stay in their own fields. |
| `sanitize_local_content.js` | Cleans already-ingested `standards_chunks.content` in `.d1/local.db`; graph `chunks.context_prepended_text` is left enriched. Rebuilds FTS. |
| `restore_graph_context.js` | Re-populates graph-side enriched context from source JSON / workbench after an over-aggressive cleanup. |
| `worker/src/index.js` | `validateIngestChunk` rejects `metadata_header_in_content`, `synthetic_summary_in_content`, `transform_scaffolding_in_content` and short chunks. Batch embeddings now use `validChunks` (not the original array) and missing vectors are `NULL`, never `'[]'`. |

`scripts/check_ingestion_garbage.js [--live]` is the hard gate: it fails on summary
text, metadata headers or scaffolding in generated SQL and (with `--live`) in D1.
It currently reports **PASS**.

Two additional safety fixes:
- `buildPatch` uses `UPDATE` instead of `INSERT OR REPLACE` for changed rows.
  `REPLACE` deletes the row, which would cascade-delete every
  `chunk_nodes_mapping` row through the FK on `chunks.chunk_id`.
- The regenerated graph SQL deletes only legacy string chunk IDs and uses
  `INSERT OR IGNORE`, so it is safe to re-apply.

All 356 live chunks were sanitized and re-applied. The live check shows
240/240 mappings joined, FTS rows 356, and no garbage patterns.

## Caveat

`embedding` is NULL for all 356 chunks, so vector cosine search still contributes
nothing. Per instruction, no backfill was run. Retrieval relies on BM25 ranking
of the `standards_fts` candidates (the default path fetches up to 150 candidates
and uses FTS bm25 scores for ranking rather than as a hard `id IN (...)` filter).
