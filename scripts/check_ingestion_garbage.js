'use strict'
// Hard gate: fail if generated SQL or live D1 contains non-verbatim "garbage"
// in standards_chunks.content / chunks.context_prepended_text.
//
//   node scripts/check_ingestion_garbage.js [--live]

const fs = require('fs')
const path = require('path')
const L = require('./lib/local_d1')
const s = require('./lib/content_sanitizer')

const SQL_FILES = [
  'scripts/update_live_api53.sql',
  'scripts/update_live_onshore_rig_standards.sql',
  'scripts/insert_api53_v2.sql',
  'scripts/generated/insert_graphrag_live.sql'
]

const BAD_IN_SQL = [
  [/This clause (?:establishes|defines|specifies|governs|provides|sets)/i, 'synthetic_summary'],
  [/This (?:table|normative annex|annex) (?:establishes|provides|defines)/i, 'synthetic_summary'],
  [/\[(?:DOCUMENT|SECTION|CLAUSE|EQUIPMENT|NORMATIVE LEVEL)\]:/i, 'metadata_header'],
  [/Extracted Linear Rules:|Matrix Specification:/i, 'transform_scaffolding']
]

let failures = 0

function report(where, kind, detail) {
  failures++
  console.log(`FAIL [${where}] ${kind}: ${detail}`)
}

for (const rel of SQL_FILES) {
  const file = path.join(L.ROOT, rel)
  if (!fs.existsSync(file)) continue
  const text = fs.readFileSync(file, 'utf8')
  for (const [re, kind] of BAD_IN_SQL) {
    const m = text.match(re)
    if (m) report(rel, kind, String(m[0]).slice(0, 100))
  }
}

if (process.argv.includes('--live')) {
  const checks = [
    ['synthetic_summary', `SELECT count(*) n FROM standards_chunks WHERE content LIKE 'This clause establishes%' OR content LIKE 'This clause defines%' OR content LIKE 'This clause specifies%' OR content LIKE 'This table establishes%' OR content LIKE 'This normative annex establishes%'`],
    ['breadcrumb_summary', `SELECT count(*) n FROM standards_chunks WHERE content GLOB '*] This clause *' OR content GLOB '*] This table *'`],
    ['metadata_header', `SELECT count(*) n FROM standards_chunks WHERE content LIKE '%[DOCUMENT]:%' OR content LIKE '%[SECTION]:%' OR content LIKE '%[EQUIPMENT]:%'`],
    ['empty_embedding_array', `SELECT count(*) n FROM standards_chunks WHERE embedding = '[]'`]
  ]
  for (const [kind, sql] of checks) {
    const n = L.remoteQuery(sql)[0]?.n || 0
    if (n) report('live D1', kind, `${n} row(s)`)
  }
}

if (failures) {
  console.error(`\n${failures} garbage check(s) failed.`)
  process.exitCode = 1
} else {
  console.log('PASS: no summary text, metadata headers or scaffolding in generated SQL' +
    (process.argv.includes('--live') ? ' or live D1' : '') + '.')
}
