'use strict'
// Generate a SQL patch from .d1/clone.db -> .d1/local.db, and optionally apply it.
//
//   node scripts/d1_deploy_local.js              # generate .d1/patch.sql only
//   node scripts/d1_deploy_local.js --apply      # review, then apply to remote D1
//
// D1 has no binary database upload, so changes are expressed as INSERT/REPLACE
// and DELETE statements. FTS rows for changed chunks are rebuilt in the patch.
// Embeddings are never touched by this tool.

const fs = require('fs')
const path = require('path')
const L = require('./lib/local_d1')

function main() {
  const apply = process.argv.includes('--apply')
  if (!fs.existsSync(L.CLONE_DB) || !fs.existsSync(L.LOCAL_DB)) {
    throw new Error(`Missing ${L.CLONE_DB} or ${L.LOCAL_DB}. Run scripts/d1_clone.js first.`)
  }

  const base = L.openDb(L.CLONE_DB)
  const local = L.openDb(L.LOCAL_DB)
  const { sql: rawSql, diffs, statements } = L.buildPatch(base, local)

  // Include the regenerated graph SQL so the 236 pre-existing mappings are
  // rewritten from string chunk IDs to live integer IDs in the same patch.
  const graphSqlFile = path.join(L.ROOT, 'scripts', 'generated', 'insert_graphrag_live.sql')
  let sql = rawSql
  let graphRows = 0
  if (fs.existsSync(graphSqlFile)) {
    const graphStatements = fs.readFileSync(graphSqlFile, 'utf8').split(/\r?\n/)
      .filter(l => l.trim() && !l.startsWith('--') && !/^(BEGIN|COMMIT)/i.test(l.trim()))
      .join('\n')
    graphRows = (graphStatements.match(/INSERT(?: OR IGNORE)? INTO chunk_nodes_mapping/g) || []).length
    const marker = '-- No BEGIN/COMMIT: D1 rejects explicit SQL transactions.\n'
    sql = rawSql.replace(marker, marker + graphStatements + '\n')
  }

  // Rebuild FTS entries for any standards_chunks row added or updated.
  const chunkDiff = diffs.find(d => d.table === 'standards_chunks') || { inserts: [], updates: [] }
  const touched = [...chunkDiff.inserts, ...chunkDiff.updates]
  if (touched.length) {
    const ftsLines = [
      '',
      '-- Rebuild the external-content FTS index from standards_chunks.',
      '-- A row-by-row DELETE on new rowids corrupts FTS5; the rebuild command is safe.',
      `INSERT INTO standards_fts(standards_fts) VALUES('rebuild');`
    ]
    // Append FTS rebuild after all chunk inserts.
    fs.writeFileSync(L.PATCH_SQL, sql + '\n' + ftsLines.join('\n') + '\n')
  } else {
    fs.writeFileSync(L.PATCH_SQL, sql)
  }

  console.log('Patch summary (clone -> local):')
  for (const d of diffs) {
    if (d.skipped) continue
    const ins = d.inserts.length, upd = d.updates.length, del = d.deletes.length
    if (ins || upd || del) {
      console.log(`  ${d.table}: +${ins} ~${upd} -${del}`)
    }
  }
  console.log(`  Regenerated graph mappings: ${graphRows}`)
  console.log(`  FTS rebuild: ${touched.length} chunk(s)`)
  console.log(`  SQL statements: ${statements + graphRows + (touched.length ? 1 : 0)}`)
  console.log(`\nPatch written to ${L.PATCH_SQL}`)

  base.close(); local.close()

  if (!apply) {
    console.log('\nDRY RUN — nothing sent to Cloudflare. Review the patch, then re-run with --apply.')
    return
  }

  console.log('\nApplying patch to remote D1 inspection-db...')
  L.remoteExecFile(L.PATCH_SQL)
  console.log('Patch applied.')

  const summary = L.remoteQuery(
    `SELECT (SELECT count(*) FROM standards_chunks) AS chunks, ` +
    `(SELECT count(*) FROM chunks) AS graph_chunks, ` +
    `(SELECT count(*) FROM chunk_nodes_mapping) AS mappings, ` +
    `(SELECT count(*) FROM nodes) AS nodes, ` +
    `(SELECT count(*) FROM edges) AS edges`
  )
  console.log('Remote after apply:', JSON.stringify(summary[0] || {}))
}

try {
  main()
} catch (e) {
  console.error('DEPLOY FAILED:', e.message)
  process.exitCode = 1
}
