# Deploy runbook — GraphRAG bridge (not yet executed)

Nothing in this runbook has been run. All commands are for Windows PowerShell, from the repo root
unless a step says otherwise.

## 0. Preconditions

```powershell
# Authenticate (skip if CLOUDFLARE_API_TOKEN is already set)
npx --prefix worker wrangler login

# Install worker dependencies if node_modules is missing
npm install --prefix worker
```

Confirm you are targeting the right account/database:

```powershell
npx --prefix worker wrangler whoami
```

## 1. Deploy the code with flags OFF (behaviourally inert)

```powershell
cd worker
npx wrangler deploy
cd ..
```

`wrangler.toml` currently has both `GRAPH_BRIDGE_ENABLED = "false"` and
`GRAPH_BRIDGE_DEEP_ENABLED = "false"`, so this deploy changes no runtime behaviour.
Verify that `graph_trace` is absent from a live response:

```powershell
$body = @{
  question = "What is the P-Number and Group Number for SA-516 Grade 70 under ASME Section IX?"
  language = "en"
  session_id = "deploy_smoke"
  standard_filter = "ALL"
  mode = "rag"
  selected_standards = @("ALL")
  history = @()
} | ConvertTo-Json

$r = Invoke-RestMethod -Uri "https://inspection-api.mohamedtarekhse.workers.dev/api/ask" `
  -Method Post -Body $body -ContentType "application/json"
$r.loop_engineering | ConvertTo-Json -Depth 4
```

Expected: no `graph_trace` key.

## 2. Load the graph data into D1 (remote)

The graph SQL files insert into `chunks`, `nodes`, `edges`, `chunk_nodes_mapping`.
`create_graphrag_schema.sql` creates all four. Run from `worker/` so wrangler finds its config:

```powershell
cd worker

npx wrangler d1 execute inspection-db --remote --file=../scripts/create_graphrag_schema.sql

# IMPORTANT: the insert files use plain INSERT INTO edges. If you have imported before,
# clear the graph tables first (this does NOT touch standards_chunks):
npx wrangler d1 execute inspection-db --remote `
  --command "DELETE FROM edges; DELETE FROM chunk_nodes_mapping; DELETE FROM nodes; DELETE FROM chunks;"

npx wrangler d1 execute inspection-db --remote --file=../scripts/insert_graphrag_data.sql
npx wrangler d1 execute inspection-db --remote --file=../scripts/insert_asme_aws_graphrag.sql
npx wrangler d1 execute inspection-db --remote --file=../scripts/insert_onshore_rig_graphrag.sql

cd ..
```

Verify the data landed:

```powershell
cd worker
npx wrangler d1 execute inspection-db --remote --json `
  --command "SELECT (SELECT count(*) FROM nodes) AS nodes, (SELECT count(*) FROM edges) AS edges, (SELECT count(*) FROM chunk_nodes_mapping) AS mappings;"
cd ..
```

## 3. Canary toggle — recommended: separate canary Worker

Create `worker/wrangler.canary.toml` by copying `wrangler.toml`, then change only:

```toml
name = "inspection-api-canary"
GRAPH_BRIDGE_ENABLED = "true"
GRAPH_BRIDGE_DEEP_ENABLED = "true"
```

Keep the same `d1_databases` binding and `[ai]` binding. Deploy it:

```powershell
cd worker
npx wrangler deploy --config wrangler.canary.toml
cd ..
```

The canary gets its own `workers.dev` URL, e.g. `https://inspection-api-canary.<account>.workers.dev`.
Set it for the next steps:

```powershell
$env:CANARY_URL = "https://inspection-api-canary.<account>.workers.dev"
```

### Alternative (production toggle, no separate worker)

Secrets override vars immediately without redeploy:

```powershell
cd worker
"true" | npx wrangler secret put GRAPH_BRIDGE_ENABLED
# second phase, if desired:
"true" | npx wrangler secret put GRAPH_BRIDGE_DEEP_ENABLED
cd ..
```

To roll back:

```powershell
cd worker
npx wrangler secret delete GRAPH_BRIDGE_ENABLED
npx wrangler secret delete GRAPH_BRIDGE_DEEP_ENABLED
cd ..
```

## 4. Verify against the canary

`scripts/verify_live_gates.js` hardcodes the production URL, so make a canary copy first
(it must stay in `scripts/` because it resolves paths from `__dirname`):

```powershell
$src = Get-Content scripts/verify_live_gates.js -Raw
$src -replace 'https://inspection-api\.mohamedtarekhse\.workers\.dev', $env:CANARY_URL |
  Set-Content -Path scripts/verify_canary_gates.js -Encoding UTF8

$env:ADMIN_TOKEN = "<your ADMIN_SECRET value>"
node scripts/verify_canary_gates.js
```

Known snag: that script also runs `npx.cmd wrangler d1 execute ...` with cwd at the repo root,
where no `wrangler.toml` exists. If the provenance-footer step aborts, run the D1 count from
step 2 manually and use the smoke test below as the gate signal.

### Graph-specific smoke test

```powershell
$questions = @(
  "What are the hoisting inspection requirements per API RP 8B?",
  "What is the radiographic density range for ASME B31.3 welding?",
  "What is the P-Number and Group Number for SA-516 Grade 70 under ASME Section IX?"
)
foreach ($q in $questions) {
  $body = @{
    question = $q; language = "en"; session_id = "canary_graph"; standard_filter = "ALL"
    mode = "rag"; selected_standards = @("ALL"); history = @()
  } | ConvertTo-Json
  $r = Invoke-RestMethod -Uri "$env:CANARY_URL/api/ask" -Method Post `
    -Body $body -ContentType "application/json"
  Write-Host "Q: $q"
  $r.loop_engineering.graph_trace | ConvertTo-Json -Depth 6
}
```

Expected:
- Phase 1 only (`GRAPH_BRIDGE_ENABLED=true`): `graph_trace.mode = "standards_relationships"`,
  `rerank_only = true`.
- Phase 2 enabled: `graph_trace.entity_graph` present with `chunks_added >= 1` for the
  first two questions.
- Third question (unrelated to seeded relationship edges): no graph targets; Phase 2 may
  still find entity-graph bridges only if those ASME/AWS graph rows were imported.

## 5. Gate before promoting

Compare canary against the frozen baseline:

```powershell
Get-Content .eval_history/latest_run.json | ConvertFrom-Json | ConvertTo-Json -Depth 4
```

Promote only if there is no regression in: numeric-limit exact match, grounding/faithfulness,
out-of-corpus refusal count, and p95 latency. If any regression appears, disable the flag(s)
with the rollback commands in step 3 and keep the inert production deploy from step 1.
