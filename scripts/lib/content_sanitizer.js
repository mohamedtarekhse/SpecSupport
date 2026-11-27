'use strict'
// Shared verbatim-content guard for all chunking / ingestion SQL generators.
//
// Rule: standards_chunks.content holds ONLY verbatim standard text plus the
// provenance footer. LLM summaries, breadcrumbs, synthetic questions and
// table-conversion scaffolding belong in qa_docs / key_values.

const SUMMARY_OPENERS = [
  'this clause establishes', 'this clause defines', 'this clause specifies',
  'this clause governs', 'this clause provides', 'this clause sets',
  'this table establishes', 'this table provides', 'this table defines',
  'this normative annex establishes', 'this annex establishes'
]

function normalize(text) {
  return String(text || '').normalize('NFKC').replace(/\r\n/g, '\n')
}

function splitFooter(text) {
  const m = text.match(/\n?(---\s*Source:[^\n]*)\s*$/i)
  if (!m) return { body: text.trimEnd(), footer: '' }
  return { body: text.slice(0, m.index).trimEnd(), footer: m[1] }
}

function stripMetadataHeader(body) {
  let lines = body.split('\n')
  // Workbench headers can appear at the START or the END of extracted text.
  lines = lines.filter(l => !/^\[(?:DOCUMENT|SECTION|CLAUSE|EQUIPMENT|NORMATIVE LEVEL)\]:/i.test(l))
  // Overlap markers are chunking artefacts, not standard text.
  lines = lines.map(l => l.replace(/^\[OVERLAP\]\s*/i, ''))

  let i = 0
  // Single-line breadcrumb: "[API 53 5th Ed. (2018) | Section 1 | Clause 1.1] This clause ..."
  while (i < lines.length && !lines[i].trim()) i++
  if (lines[i]) {
    lines[i] = lines[i].replace(/^\[[^\]]{10,}\]\s*/, '')
    if (!lines[i].trim()) i++
  }
  return lines.slice(i).join('\n').trim()
}

function stripTransformScaffolding(body) {
  const ruleMark = /^Extracted Linear Rules:\s*$/im
  if (!ruleMark.test(body)) return body
  const matrix = body.search(/^(?:Markdown Matrix|Matrix Specification):\s*$/im)
  if (matrix !== -1) return body.slice(matrix).replace(/^(?:Markdown Matrix|Matrix Specification):\s*/im, '').trim()
  // No verbatim matrix available: drop the derived-rules block entirely.
  return body.split(ruleMark)[0].trim()
}

function stripSummarySentences(body) {
  let out = body
  // Remove at most 3 leading AI-summary sentences.
  for (let n = 0; n < 3; n++) {
    const first = out.split(/(?<=\.)\s+/)[0] || ''
    const lower = first.toLowerCase().trim()
    if (!SUMMARY_OPENERS.some(o => lower.startsWith(o))) break
    out = out.slice(first.length).trim()
  }
  return out
}

function separate(raw) {
  const normalized = normalize(raw)
  const { body, footer } = splitFooter(normalized)
  const withoutHeader = stripMetadataHeader(body)
  const withoutScaffolding = stripTransformScaffolding(withoutHeader)
  const withoutSummary = stripSummarySentences(withoutScaffolding)
  const verbatim = (footer ? `${withoutSummary}\n${footer}` : withoutSummary).trim()
  return { verbatim, footer }
}

function problems(content) {
  const text = normalize(content)
  const found = []
  if (text.includes('\uFFFD') || (/\?{2,}/.test(text) && /[a-zA-Z]/.test(text))) found.push('encoding_corruption')
  if (/^\[(?:DOCUMENT|SECTION|CLAUSE|EQUIPMENT|NORMATIVE LEVEL)\]:/im.test(text)) found.push('metadata_header_in_content')
  if (/^\[[^\]]{10,}\]\s*This (?:clause|table|annex|section)\b/im.test(text)) found.push('breadcrumb_summary_in_content')
  if (SUMMARY_OPENERS.some(o => new RegExp('^' + o, 'i').test(text.trim()))) found.push('synthetic_summary_in_content')
  if (/^(?:Extracted Linear Rules|Matrix Specification|Markdown Matrix):/im.test(text)) found.push('transform_scaffolding_in_content')
  if (text.length < 120) found.push('too_short')
  return found
}

function assertClean(content, label = 'chunk') {
  const found = problems(content)
  if (found.length) throw new Error(`GARBAGE CONTENT in ${label}: ${found.join(', ')}`)
  return content
}

function sqlLit(v) {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'number') return String(v)
  return `'${String(v).replace(/'/g, "''")}'`
}

module.exports = { normalize, separate, problems, assertClean, sqlLit, SUMMARY_OPENERS }
