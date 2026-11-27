'use strict'
// Shared helpers for the local D1 clone / ingest / deploy toolchain.
// Uses Node's built-in sqlite (node:sqlite) — no extra npm dependencies.

const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const { DatabaseSync } = require('node:sqlite')

const ROOT = path.resolve(__dirname, '..', '..')
const WORKER_DIR = path.join(ROOT, 'worker')
const WRANGLER_JS = path.join(WORKER_DIR, 'node_modules', 'wrangler', 'bin', 'wrangler.js')
const DB_NAME = 'inspection-db'

const STATE_DIR = path.join(ROOT, '.d1')
const CLONE_SQL = path.join(STATE_DIR, 'clone.sql')
const CLONE_DB = path.join(STATE_DIR, 'clone.db')
const LOCAL_DB = path.join(STATE_DIR, 'local.db')
const MANIFEST = path.join(STATE_DIR, 'manifest.json')
const PATCH_SQL = path.join(STATE_DIR, 'patch.sql')

const TRACKED_TABLES = [
  'standards_chunks',
  'standards_tables',
  'code_safety_envelopes',
  'standards_relationships',
  'system_config',
  'chunks',
  'nodes',
  'edges',
  'chunk_nodes_mapping'
]

function ensureStateDir() {
  fs.mkdirSync(STATE_DIR, { recursive: true })
}

function wrangler(args, opts = {}) {
  if (!fs.existsSync(WRANGLER_JS)) {
    throw new Error(`wrangler not installed at ${WRANGLER_JS}. Run: npm install --prefix worker`)
  }
  const r = spawnSync(process.execPath, [WRANGLER_JS, ...args], {
    cwd: opts.cwd || WORKER_DIR,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024
  })
  if (r.error) throw r.error
  if (r.status !== 0) {
    throw new Error(`wrangler ${args.join(' ')} failed (exit ${r.status}):\n${r.stderr || r.stdout}`)
  }
  return r.stdout || ''
}

function parseJsonBlocks(stdout) {
  const start = stdout.indexOf('[')
  if (start === -1) return []
  try {
    const blocks = JSON.parse(stdout.slice(start))
    if (!Array.isArray(blocks)) return []
    return blocks.flatMap(b => (b && b.results) ? b.results : [])
  } catch (e) {
    throw new Error(`Could not parse wrangler JSON output: ${e.message}\n${stdout.slice(0, 400)}`)
  }
}

function remoteQuery(sql) {
  return parseJsonBlocks(wrangler([
    'd1', 'execute', DB_NAME, '--remote', '--json', '--command', sql
  ]))
}

function remoteExecFile(file) {
  if (!fs.existsSync(file)) throw new Error(`SQL file not found: ${file}`)
  return wrangler(['d1', 'execute', DB_NAME, '--remote', '--file', file])
}

function remoteExport(output) {
  return wrangler(['d1', 'export', DB_NAME, '--remote', '--output', output])
}

function openDb(file) {
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = DELETE')
  return db
}

function sqlLit(v) {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL'
  if (typeof v === 'bigint') return String(v)
  if (Buffer.isBuffer(v)) return `X'${v.toString('hex')}'`
  if (v instanceof Uint8Array) return `X'${Buffer.from(v).toString('hex')}'`
  return `'${String(v).replace(/'/g, "''")}'`
}

function quoteIdent(name) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new Error(`Unsafe SQL identifier: ${name}`)
  }
  return `"${name}"`
}

function columns(db, table) {
  return db.prepare(`PRAGMA table_info(${quoteIdent(table)})`).all()
}

function primaryKey(table, cols) {
  const pk = cols.filter(c => c.pk > 0).sort((a, b) => a.pk - b.pk).map(c => c.name)
  if (pk.length) return pk
  // Tables without a declared PK are diffed by their full row content.
  return cols.map(c => c.name)
}

function isVirtualOrShadow(db, table) {
  const row = db.prepare(
    `SELECT sql FROM sqlite_master WHERE (type='table' OR type='view') AND name=?`
  ).get(table)
  if (!row || !row.sql) return true
  return /\bVIRTUAL TABLE\b/i.test(row.sql)
}

function readRows(db, table) {
  if (isVirtualOrShadow(db, table)) return []
  const cols = columns(db, table)
  if (!cols.length) return []
  const names = cols.map(c => c.name)
  const raw = db.prepare(`SELECT ${names.map(quoteIdent).join(', ')} FROM ${quoteIdent(table)}`).all()
  const pk = primaryKey(table, cols)
  return raw.map(r => {
    const row = {}
    for (const n of names) row[n] = r[n] === undefined ? null : r[n]
    return { key: JSON.stringify(pk.map(n => row[n])), row }
  })
}

function diffTables(baseDb, localDb, tables = TRACKED_TABLES) {
  const result = []
  for (const table of tables) {
    const baseCols = columns(baseDb, table)
    if (!baseCols.length) {
      result.push({ table, skipped: 'missing in clone', inserts: 0, updates: 0, deletes: 0 })
      continue
    }
    if (isVirtualOrShadow(baseDb, table)) {
      result.push({ table, skipped: 'virtual table', inserts: 0, updates: 0, deletes: 0 })
      continue
    }
    const base = new Map(readRows(baseDb, table).map(r => [r.key, r.row]))
    const local = new Map(readRows(localDb, table).map(r => [r.key, r.row]))
    const inserts = []
    const updates = []
    const deletes = []

    for (const [key, row] of local) {
      if (!base.has(key)) {
        inserts.push(row)
      } else if (JSON.stringify(row) !== JSON.stringify(base.get(key))) {
        updates.push(row)
      }
    }
    for (const [key] of base) {
      if (!local.has(key)) deletes.push(key)
    }
    result.push({ table, inserts, updates, deletes, columns: baseCols.map(c => c.name) })
  }
  return result
}

function buildPatch(baseDb, localDb, tables = TRACKED_TABLES) {
  const diffs = diffTables(baseDb, localDb, tables)
  const lines = [
    '-- Generated by scripts/d1_deploy_local.js — review before applying.',
    '-- D1 applies SQL statements; there is no binary database upload.',
    '-- No BEGIN/COMMIT: D1 rejects explicit SQL transactions.'
  ]
  let statements = 0

  for (const d of diffs) {
    if (d.skipped) continue
    const cols = d.columns.map(quoteIdent).join(', ')
    const upsert = (row) =>
      `INSERT OR REPLACE INTO ${quoteIdent(d.table)} (${cols}) VALUES (${d.columns.map(c => sqlLit(row[c])).join(', ')});`

    const pkCols = columns(baseDb, d.table).filter(c => c.pk > 0).sort((a, b) => a.pk - b.pk).map(c => c.name)

    for (const row of d.inserts) { lines.push(upsert(row)); statements++ }
    // UPDATE rather than REPLACE for changed rows: REPLACE deletes the row, and
    // chunks.chunk_id is referenced by chunk_nodes_mapping ON DELETE CASCADE,
    // so a REPLACE would silently wipe every graph mapping.
    if (pkCols.length && pkCols.length < d.columns.length) {
      const setCols = d.columns.filter(c => !pkCols.includes(c))
      for (const row of d.updates) {
        const set = setCols.map(c => `${quoteIdent(c)} = ${sqlLit(row[c])}`).join(', ')
        const where = pkCols.map(c => `${quoteIdent(c)} = ${sqlLit(row[c])}`).join(' AND ')
        lines.push(`UPDATE ${quoteIdent(d.table)} SET ${set} WHERE ${where};`)
        statements++
      }
    } else {
      for (const row of d.updates) { lines.push(upsert(row)); statements++ }
    }

    if (pkCols.length) {
      for (const key of d.deletes) {
        const vals = JSON.parse(key)
        const where = pkCols.map((c, i) => `${quoteIdent(c)} = ${sqlLit(vals[i])}`).join(' AND ')
        lines.push(`DELETE FROM ${quoteIdent(d.table)} WHERE ${where};`)
        statements++
      }
    } else if (d.deletes.length) {
      lines.push(`-- WARNING: ${d.deletes.length} row(s) removed from ${d.table} but it has no primary key; skipped.`)
    }
  }

  return { sql: lines.join('\n') + '\n', diffs, statements }
}

function tableCounts(db) {
  const names = db.prepare(
    `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`
  ).all().map(r => r.name)
  const out = {}
  for (const n of names) {
    try {
      out[n] = db.prepare(`SELECT count(*) AS n FROM ${quoteIdent(n)}`).get().n
    } catch (e) {
      out[n] = -1
    }
  }
  return out
}

function writeManifest(extra = {}) {
  ensureStateDir()
  const clone = openDb(CLONE_DB)
  const local = openDb(LOCAL_DB)
  const manifest = {
    cloned_at: new Date().toISOString(),
    database: DB_NAME,
    clone_counts: tableCounts(clone),
    local_counts: tableCounts(local),
    ...extra
  }
  clone.close()
  local.close()
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n')
  return manifest
}

module.exports = {
  ROOT, WORKER_DIR, DB_NAME, STATE_DIR, CLONE_SQL, CLONE_DB, LOCAL_DB,
  MANIFEST, PATCH_SQL, TRACKED_TABLES,
  ensureStateDir, wrangler, parseJsonBlocks, remoteQuery, remoteExecFile,
  remoteExport, openDb, sqlLit, quoteIdent, columns, readRows,
  diffTables, buildPatch, tableCounts, writeManifest
}
