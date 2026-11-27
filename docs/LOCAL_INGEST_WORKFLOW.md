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

## Caveat

`embedding` is NULL for all 356 chunks, so vector cosine search still contributes
nothing. Per instruction, no backfill was run. Retrieval relies on BM25 ranking
of the `standards_fts` candidates (the default path fetches up to 150 candidates
and uses FTS bm25 scores for ranking rather than as a hard `id IN (...)` filter).
