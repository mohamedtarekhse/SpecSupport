// scripts/generate_v2_sql.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sanitizer = require('./lib/content_sanitizer');

const chunks = JSON.parse(fs.readFileSync(path.join(__dirname, '../.backups/api_53_v2_agentic_enriched.json'), 'utf8'));
const rejected = [];

let sql = '-- Sanitized by scripts/lib/content_sanitizer.js (no summary text in content)\n';
sql += 'DELETE FROM standards_chunks_v2 WHERE standard_code = \'API 53\';\n';
sql += 'DELETE FROM knowledge_graph_edges WHERE standard_id = \'API 53\';\n';

for (const c of chunks) {
  // The enriched context contains the LLM summary; keep only verbatim text.
  const { verbatim } = sanitizer.separate(c.context_prepended_text || c.raw_text);
  const found = sanitizer.problems(verbatim);
  if (found.length) {
    rejected.push({ chunk_id: c.chunk_id, reason: found.join(', ') });
    continue;
  }
  const id = c.chunk_id;
  const stdCode = c.metadata?.standard_id || 'API 53';
  const stdName = (c.standard_name || 'API Standard 53').split("'").join("''");
  const edition = (c.edition || '5th Edition, December 2018').split("'").join("''");
  const section = (c.section || '').split("'").join("''");
  const clause = (c.clause_id || '').split("'").join("''");
  const equipment = (c.equipment_type || 'General').split("'").join("''");
  const normLevel = (c.normative_level || 'Mandatory').split("'").join("''");
  const content = verbatim.split("'").join("''");
  const rawText = (c.raw_text || '').split("'").join("''");
  const synthQuestions = JSON.stringify(c.synthetic_questions || []).split("'").join("''");
  const triplets = JSON.stringify(c.graph_triplets || []).split("'").join("''");
  const extractedRules = JSON.stringify(c.extracted_rules || []).split("'").join("''");
  const outboundRefs = JSON.stringify(c.metadata?.outbound_refs || []).split("'").join("''");

  sql += `INSERT OR REPLACE INTO standards_chunks_v2 (
    id, standard_code, standard_name, edition, section, clause,
    equipment_type, normative_level, content, raw_text,
    synthetic_questions, graph_triplets, extracted_rules, outbound_refs
  ) VALUES (
    '${id}', '${stdCode}', '${stdName}', '${edition}', '${section}', '${clause}',
    '${equipment}', '${normLevel}', '${content}', '${rawText}',
    '${synthQuestions}', '${triplets}', '${extractedRules}', '${outboundRefs}'
  );\n`;

  if (c.graph_triplets && c.graph_triplets.length > 0) {
    for (const t of c.graph_triplets) {
      const edgeId = crypto.randomUUID();
      const sName = (t.subject?.name || '').split("'").join("''");
      const sType = (t.subject?.type || '').split("'").join("''");
      const rel = (t.relation || '').split("'").join("''");
      const oName = (t.object?.name || '').split("'").join("''");
      const oType = (t.object?.type || '').split("'").join("''");
      const meta = JSON.stringify(t.edge_metadata || t.metadata || {}).split("'").join("''");

      sql += `INSERT INTO knowledge_graph_edges (
        id, chunk_id, standard_id, subject_name, subject_type, relation, object_name, object_type, metadata
      ) VALUES (
        '${edgeId}', '${id}', '${stdCode}', '${sName}', '${sType}', '${rel}', '${oName}', '${oType}', '${meta}'
      );\n`;
    }
  }
}

const targetFile = path.join(__dirname, 'insert_api53_v2.sql');
fs.writeFileSync(targetFile, sql, 'utf8');
console.log(`Generated SQL for ${chunks.length - rejected.length} sanitized chunk(s) -> ${targetFile}`);
if (rejected.length) {
  console.log(`Rejected ${rejected.length} chunk(s) failing the verbatim-content contract:`);
  for (const r of rejected) console.log(`  ${r.chunk_id}: ${r.reason}`);
}
