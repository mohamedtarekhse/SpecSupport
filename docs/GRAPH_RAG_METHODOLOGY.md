# GraphRAG Bridge Methodology — SpecSupport / Inspecta

## 1. Idea and verdict

**User's idea:** a question is a set of words; each word has 3 nearby words; the neighbour sets of words intersect; those intersections build context; the result is used by a loop to produce the answer.

**Engineering verdict:** the *intersection* idea is valid — it is common-neighbour bridging over a graph (multi-hop retrieval). The literal implementation (graph every raw token to its ±3 window) is not: it produces stopword hubs, conflates word senses, and mostly re-discovers BM25. The implemented version therefore:

- uses **entities/content terms**, not raw tokens, as nodes;
- keeps the "3 words" as a **top-3 bridge-concept limit**, not as the whole graph;
- ranks by **shared-seed hit count**, not raw overlap (edge weights are not numeric in the current data);
- adds the graph as a **third retriever** fused into the existing RRF, never as a replacement for BM25/vector/rerank.

## 2. Terminology mapping

| Original wording | Implementation |
|---|---|
| question = set of words | seed terms from `detectedEntities` + significant question tokens |
| 3 words near each word | neighbour set of a seed node (edge lookup, both directions) |
| intersection of neighbour sets | common neighbours of >= 2 seeds (`HAVING hits >= 2`) |
| aggregated context | top-3 bridge concepts → their chunks → existing context pack |
| Graph SQL | SQLite/D1 CTEs (`json_each`, `json_extract`, recursive-style joins) |
| loop engineering | existing Draft → Level III Critic; Phase 3 adds a bounded gap loop |

## 3. Architecture (as implemented)

```
Question
  ├─ Phase 1 flag: standards_relationships seeds ──► rerank boost only
  └─ Phase 2 flag: entity graph ──► common neighbours ──► +<=6 chunks
                          ↓
        existing BM25 (FTS5) + BGE vector  ──►  RRF  ──►  cross-encoder
                          ↓
        contextBlock + sources[] (unchanged shape)
                          ↓
        PASS 1 Draft ──► PASS 2 Level III Critic + safety envelopes
                          ↓
        response.loop_engineering.graph_trace (additive)
```

## 4. Implementation locations

All changes are in `worker/src/index.js` plus two vars in `worker/wrangler.toml`.

| Piece | Anchor | Purpose |
|---|---|---|
| `isGraphBridgeEnabled` | helper near `getCorpusTables` | reads `GRAPH_BRIDGE_ENABLED` |
| `isDeepGraphBridgeEnabled` | helper near the above | reads `GRAPH_BRIDGE_DEEP_ENABLED` |
| `ensureGraphBridgeTables` | helper near the above | creates `chunks`, `nodes`, `edges`, `chunk_nodes_mapping`, `idx_edges_target`, `idx_chunk_nodes_node` |
| `// ── GRAPH BRIDGE` block | inside `prepareContextAndMessages`, before RRF | Phase 1: standard cross-reference rerank boost |
| `// ── DEEP GRAPH BRIDGE` block | inside `prepareContextAndMessages`, before candidate scoring | Phase 2: real common-neighbour retrieval |
| RRF line | `chunk.rrf_score = vScore + bScore + gScore` | graph signals are additive rank terms at fixed rank 3 |
| `graphBridgeTrace` | declared in `prepareContextAndMessages`, returned to `/api/ask` | observability |
| `graph_trace` | streaming metadata, streaming complete, non-streaming `loop_engineering` | exposes trace without changing `sources[]` or `request_traces` schema |

## 5. Flags and rollback

Both vars default to `"false"`, so the deployed behaviour is unchanged until enabled.

- `GRAPH_BRIDGE_ENABLED=true` → Phase 1 only (rerank boost from 9 seeded `standards_relationships` edges).
- `GRAPH_BRIDGE_DEEP_ENABLED=true` → Phase 2 (entity graph). Can be enabled alone or with Phase 1.
- Rollback: set the flag(s) back to `"false"`. Full pre-change copy: `worker/src/index.js` restore point in `%TEMP%\opencode\inspect_index_TRUE_pre_graph_bridge.bak`.

## 6. Activation order

1. Apply `scripts/create_graphrag_schema.sql` to D1 (tables must exist before loading graph data).
2. Apply `scripts/insert_graphrag_data.sql`, `insert_asme_aws_graphrag.sql`, `insert_onshore_rig_graphrag.sql`.
   - These use plain `INSERT INTO edges`; clear `edges`, `nodes`, `chunk_nodes_mapping` before re-import to avoid duplicates.
3. Enable flags in a canary, deploy.
4. Run `scripts/verify_live_gates.js` and the golden suite; compare with `.eval_history/baseline.json`.
5. Only promote if multi-hop questions improve with no regression on numeric-limit accuracy, faithfulness, p95 latency, or cost.

## 7. Trace contract

`loop_engineering.graph_trace` is omitted entirely when both flags are off. When enabled it may contain:

```json
{
  "mode": "standards_relationships",
  "seeds": ["API RP 8B"],
  "bridges": ["ISO 13534", "API Spec 8C"],
  "rerank_only": true,
  "entity_graph": {
    "enabled": true,
    "seeds": ["blowout", "choke"],
    "bridge_node_count": 1,
    "chunks_added": 2
  }
}
```

Unknown fields are ignored by the existing frontend and by eval scripts, so this is safe to add.

## 8. Verification already performed

- `node --check worker/src/index.js` → pass after every phase.
- SQLite validation of the exact CTEs: common-neighbour query returned the shared concept (`hits=2`); bridge→chunk join returned `API_53_1_1`, confirming graph chunk IDs match `standards_chunks.id`; 1-hop fallback returned valid neighbours.
- Flag simulation: `false` performs no query and no boost; enabled runs the query; unrelated questions produce no targets.
- Trace merge simulation: both flags produce a combined trace; flags off omit `graph_trace`.

**Not yet run:** live gates (needs deployed canary + `ADMIN_TOKEN`).

## 9. Known limitations / Phase 3

1. **Seed matching** requires a full standard name in the text for Phase 1; `B31.3` alone does not seed. Phase 2 uses token + entity terms, which is broader.
2. **No numeric edge weights** — current `edge_metadata_json` holds `condition_or_limit`, so rank comes from `hits`. If PMI/IDF weights are added during ingestion, read them with `json_extract(...,'$.weight')` (the SQL already falls back to it).
3. **No `stop_reason` yet** — that belongs to the bounded gap loop (Phase 3), which is intentionally not implemented:
   ```
   RETRIEVE → DRAFT → CRITIQUE
   if critique.gap_entities.length > 0 and passes < 3:
        query' = query + gap_entities
        RETRIEVE(query')  → stop if no new chunks
        CRITIQUE again
   ```
   When added, emit `stop_reason` (`ALL_SEEDS_COVERED`, `NO_NEW_CHUNKS`, `MAX_PASSES`) inside `graph_trace`.
4. **Graph data coverage** — the three SQL files cover API 53, ASME/AWS, and onshore rig only. Chunks outside those files have no graph edges; the bridge is a no-op for them.

## 10. Recommendation

Keep both flags off in production until the canary proves lift. Graphs earn their complexity on multi-hop and cross-standard questions; simple clause lookups should remain on the existing hybrid path. If Phase 2 shows no measurable improvement, keep only Phase 1 (or revert entirely) — a strong BM25+vector+reranker baseline often beats a sparse graph on factual lookup.
