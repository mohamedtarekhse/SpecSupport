'use strict'
// Restore enriched context (summary + rules) into the GRAPH-side chunks table.
//
//   node scripts/restore_graph_context.js [--dry-run]
//
// standards_chunks.content stays verbatim; only chunks.context_prepended_text
// is restored from the agentic source JSONs / local workbench.

const fs = require('fs')
const path = require('path')
const { DatabaseSync } = require('node:sqlite')
const L = require('./lib/local_d1')
const reg = require('./regenerate_graph_sql_live')

function loadSources() {
  const out = []
  const base = L.ROOT
  const files = [
    '.backups/api_53_v2_agentic_enriched.json',
    '.backups/asme_aws_agentic_enriched.json',
    '.backups/onshore_rig_agentic_enriched.json'
  ]
  for (const rel of files) {
    const file = path.join(base, rel)
    if (!fs.existsSync(file)) continue
    const j = JSON.parse(fs.readFileSync(file, 'utf8'))
    const arr = Array.isArray(j) ? j : (j.chunks || [])
    for (const c of arr) {
      if (c.chunk_id && c.context_prepended_text) out.push(c)
    }
  }
  // Local refinement workbench (API 16C and friends)
  const wbPath = path.join(base, 'database refinement', 'local_workbench.db')
  if (fs.existsSync(wbPath)) {
    const wb = new DatabaseSync(wbPath, { readOnly: true })
    for (const r of wb.prepare('SELECT chunk_id, context_prepended_text FROM chunks').all()) {
      if (r.chunk_id && r.context_prepended_text) out.push(r)
    }
    wb.close()
  }
  return out
}

function main() {
  const dry = process.argv.includes('--dry-run')
  if (!fs.existsSync(L.LOCAL_DB)) throw new Error(`Missing ${L.LOCAL_DB}; run scripts/d1_clone.js first.`)
  const db = L.openDb(L.LOCAL_DB)

  const live = db.prepare('SELECT id, standard_code, clause, key_values FROM standards_chunks').all()
  const index = reg.buildLiveIndex(live)

  const byWorkbenchId = new Map()
  for (const r of live) {
    if (!r.key_values) continue
    try {
      const kv = JSON.parse(r.key_values)
      if (kv.workbench_chunk_id) byWorkbenchId.set(String(kv.workbench_chunk_id), String(r.id))
    } catch {}
  }

  const sources = loadSources()
  const upd = db.prepare('UPDATE chunks SET context_prepended_text = ? WHERE chunk_id = ? AND context_prepended_text <> ?')
  let restored = 0
  const unmatched = []
  for (const c of sources) {
    const id = byWorkbenchId.get(String(c.chunk_id)) ||
               (reg.resolveChunkId(c.chunk_id, index)?.id != null
                 ? String(reg.resolveChunkId(c.chunk_id, index).id) : null)
    if (!id) { unmatched.push(c.chunk_id); continue }
    const exists = db.prepare('SELECT 1 FROM chunks WHERE chunk_id = ?').get(id)
    if (!exists) { unmatched.push(c.chunk_id); continue }
    if (!dry) upd.run(c.context_prepended_text, id, c.context_prepended_text)
    restored++
  }

  console.log(`${dry ? 'DRY RUN: ' : ''}graph contexts restored: ${restored} / ${sources.length}`)
  if (unmatched.length) console.log(`Unmatched source chunk IDs: ${unmatched.length}`)
  db.close()
}

try { main() } catch (e) { console.error('RESTORE FAILED:', e.message); process.exitCode = 1 }
