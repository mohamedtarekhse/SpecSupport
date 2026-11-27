'use strict'
// Ingest standards from the local refinement workbench into the local D1 copy.
//
//   node scripts/ingest_standards_local.js [--standard="API 16C"] [--reset] [--dry-run]
//
// Source:  database refinement/local_workbench.db  (override with --source=)
// Target:  .d1/local.db  (created by scripts/d1_clone.js)
//
// Rules:
//   - standards already present in D1 are skipped (no duplicate/replacement)
//   - embeddings are NEVER generated or copied (set to NULL)
//   - synthetic questions + context header are moved into qa_docs, leaving
//     verbatim standard text (plus provenance footer) in content
//   - chunk IDs are remapped to new integer D1 rowids; graph nodes, edges and
//     chunk_nodes_mapping are remapped to those IDs, with node dedupe by name
//
// This tool ONLY edits the local working copy. Nothing is sent to Cloudflare.

const fs = require('fs')
const path = require('path')
const { DatabaseSync } = require('node:sqlite')
const L = require('./lib/local_d1')

const DEFAULT_SOURCE = path.join(L.ROOT, 'database refinement', 'local_workbench.db')
const SOURCE_TAG = 'local_workbench'

function args() {
  const a = process.argv.slice(2)
  const get = (name, dflt) => {
    const hit = a.find(x => x.startsWith(name + '='))
    return hit ? hit.slice(name.length + 1) : dflt
  }
  return {
    source: path.resolve(L.ROOT, get('--source', path.relative(L.ROOT, DEFAULT_SOURCE))),
    standard: get('--standard', null),
    reset: a.includes('--reset'),
    dryRun: a.includes('--dry-run')
  }
}

function normName(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

// Split the workbench's enriched context into verbatim standard text and metadata.
function separateText(raw) {
  const text = String(raw || '')
  const lines = text.split(/\r?\n/)
  const header = {}
  let i = 0
  while (i < lines.length && /^\[(DOCUMENT|SECTION|CLAUSE|EQUIPMENT|NORMATIVE LEVEL)\]:/.test(lines[i])) {
    const m = lines[i].match(/^\[([^\]]+)\]:\s*(.*)$/)
    if (m) header[m[1].toLowerCase().replace(/\s+/g, '_')] = m[2]
    i++
  }
  while (i < lines.length && lines[i].trim() === '') i++
  const body = lines.slice(i).join('\n').trim()
  return { verbatim: body, header }
}

function columns(db, table) {
  return new Set(db.prepare(`PRAGMA table_info("${table}")`).all().map(c => c.name))
}

function main() {
  const opt = args()
  if (!fs.existsSync(opt.source)) throw new Error(`Source DB not found: ${opt.source}`)
  if (!fs.existsSync(L.LOCAL_DB)) throw new Error(`Local D1 copy missing: ${L.LOCAL_DB}. Run scripts/d1_clone.js first.`)

  const wb = new DatabaseSync(opt.source, { readOnly: true })
  const db = L.openDb(L.LOCAL_DB)

  if (opt.reset) {
    const bumped = db.prepare(`SELECT count(*) AS n FROM standards_chunks WHERE key_values LIKE ?`).get(`%${SOURCE_TAG}%`).n
    console.log(`Reset: ${bumped} previously ingested chunk(s) would be removed.`)
    if (!opt.dryRun && bumped > 0) {
      const ids = db.prepare(`SELECT id FROM standards_chunks WHERE key_values LIKE ?`).all(`%${SOURCE_TAG}%`).map(r => String(r.id))
      const ph = ids.map(() => '?').join(',')
      db.prepare(`DELETE FROM chunk_nodes_mapping WHERE chunk_id IN (${ph})`).run(...ids)
      db.prepare(`DELETE FROM chunks WHERE chunk_id IN (${ph})`).run(...ids)
      db.prepare(`DELETE FROM standards_chunks WHERE id IN (${ph})`).run(...ids)
      for (const t of ['edges', 'nodes']) {
        db.prepare(`DELETE FROM ${t} WHERE id LIKE ?`).run('wb_%')
      }
      console.log('Reset complete (local copy only).')
    }
  }

  const wbRows = wb.prepare(`
    SELECT s.*, c.section_header, c.equipment_type, c.normative_level,
           c.has_exceptions, c.synthetic_questions_json, c.clause_number,
           c.page_start, c.page_end, c.content_hash, c.has_table
    FROM standards_chunks s LEFT JOIN chunks c ON c.chunk_id = s.id
    ORDER BY s.standard_code, s.id
  `).all()

  const wanted = opt.standard ? wbRows.filter(r => normName(r.standard_code).includes(normName(opt.standard))) : wbRows
  const existingStds = new Set(db.prepare('SELECT DISTINCT standard_code FROM standards_chunks').all().map(r => normName(r.standard_code)))
  const pending = wanted.filter(r => !existingStds.has(normName(r.standard_code)))

  console.log(`Source chunks: ${wbRows.length}; selected: ${wanted.length}; new standards: ${pending.length}`)
  const skipped = [...new Set(wanted.filter(r => existingStds.has(normName(r.standard_code))).map(r => r.standard_code))]
  if (skipped.length) console.log('Already in D1 (skipped): ' + skipped.join(', '))

  if (opt.dryRun) {
    console.log('DRY RUN — no local changes written.')
    wb.close(); db.close(); return
  }

  let nextId = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS n FROM standards_chunks').get().n
  const chunkIdMap = new Map()
  const inserted = []

  const insChunk = db.prepare(`
    INSERT INTO standards_chunks
      (id, standard_code, standard_name, section, clause, content, embedding,
       scope, organization, is_excluded, pillar_type, edition, obligation_type,
       key_values, qa_docs, created_at)
    VALUES (?,?,?,?,?,?,NULL,?,?,0,?,?,?,?,?,CURRENT_TIMESTAMP)
  `)
  const insGraphChunk = db.prepare(`
    INSERT INTO chunks
      (chunk_id, document_id, section_header, context_prepended_text, equipment_type,
       normative_level, has_exceptions, synthetic_questions_json)
    VALUES (?,?,?,?,?,?,?,?)
  `)

  for (const r of pending) {
    const newId = nextId++
    chunkIdMap.set(String(r.id), String(newId))
    const { verbatim, header } = separateText(r.content)
    const qa = {
      source_db: SOURCE_TAG,
      source_chunk_id: r.id,
      context_header: header,
      synthetic_questions: (() => { try { return JSON.parse(r.synthetic_questions_json || '[]') } catch { return [] } })(),
      page_start: r.page_start ?? null,
      page_end: r.page_end ?? null,
      has_table: r.has_table ?? 0
    }
    let kv = {}
    try { kv = JSON.parse(r.key_values || '{}') } catch { kv = {} }
    kv.workbench_chunk_id = r.id
    kv.content_hash = r.content_hash || null

    insChunk.run(
      newId, r.standard_code, r.standard_name || r.standard_code,
      r.section || header.section || 'General', r.clause || header.clause || 'Clause',
      verbatim, r.scope || 'global', r.organization || 'INTERNATIONAL',
      r.pillar_type || 'GENERAL', r.edition || null, r.obligation_type || null,
      JSON.stringify(kv), JSON.stringify(qa)
    )
    insGraphChunk.run(
      String(newId), r.standard_code, r.section_header || r.section || '',
      verbatim, r.equipment_type || '', r.normative_level || '',
      r.has_exceptions || 0, r.synthetic_questions_json || '[]'
    )
    inserted.push(newId)
  }

  // --- graph remap: dedupe nodes by entity_name, then remap edges and mappings ---
  const existingNodes = new Map(
    db.prepare('SELECT id, entity_name FROM nodes').all().map(n => [normName(n.entity_name), n.id])
  )
  const nodeMap = new Map()
  const insNode = db.prepare(`INSERT OR IGNORE INTO nodes (id, entity_name, entity_type, standard_context) VALUES (?,?,?,?)`)
  for (const n of wb.prepare('SELECT id, entity_name, entity_type, standard_context FROM nodes').all()) {
    const key = normName(n.entity_name)
    let target = existingNodes.get(key)
    if (!target) {
      target = `wb_${n.id}`
      insNode.run(target, n.entity_name, n.entity_type, n.standard_context)
      existingNodes.set(key, target)
    }
    nodeMap.set(n.id, target)
  }

  const existingEdges = new Set(
    db.prepare("SELECT source_node_id || '|' || target_node_id || '|' || relation_type AS k FROM edges").all().map(r => r.k)
  )
  const insEdge = db.prepare(`INSERT OR IGNORE INTO edges (id, source_node_id, target_node_id, relation_type, edge_metadata_json) VALUES (?,?,?,?,?)`)
  let edgesAdded = 0
  for (const e of wb.prepare('SELECT id, source_node_id, target_node_id, relation_type, edge_metadata_json FROM edges').all()) {
    const src = nodeMap.get(e.source_node_id)
    const tgt = nodeMap.get(e.target_node_id)
    if (!src || !tgt) continue
    const k = `${src}|${tgt}|${e.relation_type}`
    if (existingEdges.has(k)) continue
    const id = db.prepare('SELECT 1 FROM edges WHERE id=?').get(`wb_${e.id}`) ? `wb_${e.id}_${edgesAdded}` : `wb_${e.id}`
    insEdge.run(id, src, tgt, e.relation_type, e.edge_metadata_json || null)
    existingEdges.add(k)
    edgesAdded++
  }

  const insMap = db.prepare(`INSERT OR IGNORE INTO chunk_nodes_mapping (chunk_id, node_id) VALUES (?,?)`)
  let mappingsAdded = 0
  for (const m of wb.prepare('SELECT chunk_id, node_id FROM chunk_nodes_mapping').all()) {
    const cid = chunkIdMap.get(String(m.chunk_id))
    const nid = nodeMap.get(m.node_id)
    if (!cid || !nid) continue
    insMap.run(cid, nid)
    mappingsAdded++
  }

  // --- FTS rebuild for newly inserted chunks ---
  for (const id of inserted) {
    db.prepare('DELETE FROM standards_fts WHERE rowid = ?').run(id)
    db.prepare(`INSERT INTO standards_fts(rowid, standard_code, standard_name, clause, content)
                SELECT id, standard_code, standard_name, clause, content FROM standards_chunks WHERE id = ?`).run(id)
  }

  const ftsCount = db.prepare('SELECT count(*) AS n FROM standards_fts').get().n
  console.log(`\nIngested ${inserted.length} chunks from ${new Set(pending.map(r => r.standard_code)).size} new standard(s).`)
  console.log(`Graph: ${nodeMap.size} nodes resolved, ${edgesAdded} edges added, ${mappingsAdded} mappings added.`)
  console.log(`Embeddings: all ${inserted.length} new rows have NULL embedding (no backfill).`)
  console.log(`Separation: verbatim text -> content; header + synthetic questions -> qa_docs.`)
  console.log(`FTS rows now: ${ftsCount}`)

  wb.close(); db.close()
}

try {
  main()
} catch (e) {
  console.error('INGEST FAILED:', e.message)
  process.exitCode = 1
}
