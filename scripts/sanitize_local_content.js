'use strict'
// Sanitize existing chunk text in the LOCAL D1 copy (.d1/local.db).
//
//   node scripts/sanitize_local_content.js [--dry-run]
//
// Rewrites standards_chunks.content and chunks.context_prepended_text to
// verbatim text only, moving extracted summaries/breadcrumbs into qa_docs.
// Never creates embeddings. Apply to D1 via scripts/d1_deploy_local.js --apply.

const fs = require('fs')
const path = require('path')
const { DatabaseSync } = require('node:sqlite')
const L = require('./lib/local_d1')
const s = require('./lib/content_sanitizer')

function mergeQa(existing, meta) {
  let qa = {}
  if (existing) { try { qa = JSON.parse(existing) } catch { qa = {} } }
  if (meta && !qa.original_context) qa.original_context = meta
  return JSON.stringify(qa)
}

function main() {
  const dry = process.argv.includes('--dry-run')
  if (!fs.existsSync(L.LOCAL_DB)) throw new Error(`Missing ${L.LOCAL_DB}; run scripts/d1_clone.js first.`)
  const db = L.openDb(L.LOCAL_DB)

  const rows = db.prepare('SELECT id, content, qa_docs FROM standards_chunks').all()
  let fixedChunks = 0
  const stillBad = []
  const updChunk = db.prepare('UPDATE standards_chunks SET content = ?, qa_docs = ? WHERE id = ?')
  for (const r of rows) {
    const { verbatim } = s.separate(r.content)
    const found = s.problems(verbatim)
    if (found.length) {
      stillBad.push({ id: r.id, reason: found.join(', ') })
      continue
    }
    if (verbatim === r.content) continue
    fixedChunks++
    if (!dry) {
      updChunk.run(verbatim, mergeQa(r.qa_docs, { removed_summary_or_header: true }), r.id)
    }
  }

  const gRows = db.prepare('SELECT chunk_id, context_prepended_text FROM chunks').all()
  let fixedGraph = 0
  const updGraph = db.prepare('UPDATE chunks SET context_prepended_text = ? WHERE chunk_id = ?')
  for (const r of gRows) {
    const { verbatim } = s.separate(r.context_prepended_text)
    if (s.problems(verbatim).length || verbatim === r.context_prepended_text) continue
    fixedGraph++
    if (!dry) updGraph.run(verbatim, r.chunk_id)
  }

  // Rebuild FTS after text changes.
  if (!dry && (fixedChunks || fixedGraph)) {
    db.exec("INSERT INTO standards_fts(standards_fts) VALUES('rebuild');")
  }

  console.log(`${dry ? 'DRY RUN: ' : ''}standards_chunks cleaned: ${fixedChunks}`)
  console.log(`${dry ? 'DRY RUN: ' : ''}graph chunks cleaned: ${fixedGraph}`)
  if (stillBad.length) {
    console.log(`Still failing contract: ${stillBad.length}`)
    for (const r of stillBad.slice(0, 10)) console.log(`  ${r.id}: ${r.reason}`)
    fs.mkdirSync(L.STATE_DIR, { recursive: true })
    fs.writeFileSync(path.join(L.STATE_DIR, 'content_quarantine.json'), JSON.stringify(stillBad, null, 2) + '\n')
  }
  db.close()
}

try { main() } catch (e) { console.error('SANITIZE FAILED:', e.message); process.exitCode = 1 }
