// scripts/build_api53_agentic_corpus.js
// Production-Ready Agentic Chunking Engine for API Standard 53 (5th Ed., Dec 2018)
// Strictly follows the 3 Agentic Prompts:
// 1. Master Enrichment (Context, Metadata, Synthetic Questions)
// 2. GraphRAG Triplets (Constrained Node & Edge Types)
// 3. Table-to-Rule Conversion (Linear Engineering Rules for 2D Tables)

const fs = require('fs');
const path = require('path');

const chunks = [];

// Helper to add clause chunk
function addChunk({
  clause_id,
  section,
  equipment_type = "General",
  normative_level = "Mandatory (Shall/Must)",
  raw_text,
  context_summary,
  outbound_refs = [],
  applicability_conditions = [],
  has_exceptions = false,
  synthetic_questions = [],
  graph_triplets = []
}) {
  if (!clause_id || !raw_text) return; // Drop null / empty chunks

  const chunk_id = `API_53_${clause_id.replace(/\s+/g, '_')}`;
  const breadcrumb = `[API 53 5th Ed. (2018) | ${section} | Clause ${clause_id}]`;
  const footer = `\n--- Source: API 53 5th Ed. (2018) | Clause ${clause_id} | ${section} | Page Provenance Normative`;
  // Graph-side enriched context: summary + verbatim text + provenance.
  // Live retrieval reads standards_chunks.content, which is sanitized separately.
  const context_prepended_text = `${breadcrumb} ${context_summary} ${raw_text.trim()}${footer}`;

  chunks.push({
    chunk_id,
    document_id: "API_STD_53",
    standard_name: "API Standard 53: Well Control Equipment Systems for Drilling Wells",
    edition: "5th Edition, December 2018",
    section,
    clause_id,
    equipment_type,
    normative_level,
    context_prepended_text,
    context_summary,
    raw_text: raw_text.trim(),
    metadata: {
      stream: "Drilling & Well Control",
      organization: "API",
      standard_id: "API_53",
      clause_id,
      normative_level,
      equipment_type,
      outbound_refs,
      applicability_conditions,
      has_exceptions
    },
    synthetic_questions,
    graph_triplets
  });
}

// Helper to add table chunk using Table-to-Rule Prompt
function addTableChunk({
  table_id,
  table_title,
  section,
  equipment_type = "General",
  normative_level = "Mandatory (Shall/Must)",
  markdown_table,
  extracted_rules = [],
  synthetic_questions = [],
  graph_triplets = []
}) {
  const chunk_id = `API_53_${table_id.replace(/\s+/g, '_')}`;
  const breadcrumb = `[API 53 5th Ed. (2018) | ${section} | ${table_id}: ${table_title}]`;
  const footer = `\n--- Source: API 53 5th Ed. (2018) | ${table_id} | ${section} | Page Provenance Normative Table`;
  // Graph-side enriched context includes the derived linear rules and matrix.
  const rulesText = extracted_rules.map(r => `• ${r}`).join('\n');
  const context_prepended_text = `${breadcrumb} This table provides mandatory criteria and limits for ${table_title}.\n\nExtracted Linear Rules:\n${rulesText}\n\nMarkdown Matrix:\n${markdown_table.trim()}${footer}`;

  chunks.push({
    chunk_id,
    document_id: "API_STD_53",
    standard_name: "API Standard 53: Well Control Equipment Systems for Drilling Wells",
    edition: "5th Edition, December 2018",
    section,
    clause_id: table_id,
    equipment_type,
    normative_level,
    is_table: true,
    context_prepended_text,
    markdown_table: markdown_table.trim(),
    extracted_rules,
    metadata: {
      stream: "Drilling & Well Control",
      organization: "API",
      standard_id: "API_53",
      clause_id: table_id,
      normative_level,
      equipment_type,
      is_table: true
    },
    synthetic_questions,
    graph_triplets
  });
}

console.log('Building API 53 Agentic Chunks...');

// =========================================================================
// SECTION 1: SCOPE
// =========================================================================
addChunk({
  clause_id: "1.1",
  section: "Section 1: Scope",
  equipment_type: "Well Control Systems",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "The purpose of this standard is to provide requirements for the installation and testing of blowout prevention equipment systems on land and marine drilling rigs (barge, platform, bottom-supported, and floating). Well control equipment systems are designed with components that provide wellbore pressure control in support of well operations. The primary functions of these systems are to confine well fluids to the wellbore, provide means to add fluid to the wellbore, and allow controlled volumes to be removed from the wellbore. Diverters, shut-in devices, and rotating head systems are not addressed in this standard (see API 64 and API 16RCD). Procedures and techniques for well control are not included because they are beyond the scope of equipment systems.",
  context_summary: "This clause establishes the regulatory scope and boundary of API Standard 53 for land and marine well control equipment systems.",
  outbound_refs: ["API_64", "API_16RCD"],
  applicability_conditions: ["Land drilling rigs", "Marine drilling rigs", "Floating drilling rigs"],
  has_exceptions: true,
  synthetic_questions: [
    "What drilling operations and rig types fall under the scope of API Standard 53?",
    "Are diverters and rotating control devices (RCDs) covered under API Standard 53?",
    "What are the three primary functions of well control equipment systems defined in API 53?"
  ],
  graph_triplets: [
    {
      subject: { name: "Well Control Equipment Systems", type: "Equipment" },
      relation: "COMPLIES_WITH",
      object: { name: "API Standard 53", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Land and marine drilling rigs" }
    },
    {
      subject: { name: "Diverter Systems", type: "Equipment" },
      relation: "COMPLIES_WITH",
      object: { name: "API 64", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Excluded from API 53 scope" }
    },
    {
      subject: { name: "Rotating Head Systems (RCD)", type: "Equipment" },
      relation: "COMPLIES_WITH",
      object: { name: "API 16RCD", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Excluded from API 53 scope" }
    }
  ]
});

// =========================================================================
// SECTION 3: KEY DEFINITIONS
// =========================================================================
addChunk({
  clause_id: "3.1.1",
  section: "Section 3: Terms and Definitions",
  equipment_type: "Accumulator",
  normative_level: "Informational",
  raw_text: "accumulator: Pressure vessel charged with inert gas and used to store hydraulic fluid under pressure.",
  context_summary: "This clause provides the authoritative definition of an accumulator pressure vessel in well control systems.",
  synthetic_questions: [
    "What is the definition of an accumulator under API 53?",
    "What medium is used to charge an accumulator in a well control system?",
    "What is the primary function of an accumulator on a drilling rig?"
  ],
  graph_triplets: [
    {
      subject: { name: "Accumulator", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Inert Gas Pre-charge", type: "Condition" },
      edge_metadata: { condition_or_limit: "Store hydraulic fluid under pressure" }
    }
  ]
});

addChunk({
  clause_id: "3.1.9",
  section: "Section 3: Terms and Definitions",
  equipment_type: "Blind Shear Ram (BSR)",
  normative_level: "Informational",
  raw_text: "blind shear ram (BSR): Closing and sealing component in a ram BOP that first shears certain tubulars in the wellbore and then seals off the bore or acts as a blind ram if there is no tubular in the wellbore.",
  context_summary: "This clause defines the functional characteristics and dual action of a blind shear ram (BSR).",
  synthetic_questions: [
    "How does API 53 define a blind shear ram (BSR)?",
    "Can a BSR function as a blind ram when no tubular is present in the wellbore?",
    "What is the dual function performed by a blind shear ram during well shut-in?"
  ],
  graph_triplets: [
    {
      subject: { name: "Blind Shear Ram (BSR)", type: "Component" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Shearing and Sealing Function", type: "Condition" },
      edge_metadata: { condition_or_limit: "First shears tubulars, then seals wellbore" }
    }
  ]
});

addChunk({
  clause_id: "3.1.17",
  section: "Section 3: Terms and Definitions",
  equipment_type: "Casing Shear Ram (CSR)",
  normative_level: "Informational",
  raw_text: "casing shear ram (CSR): Closing component in a ram BOP that is capable of shearing or cutting certain tubulars. NOTE CSRs are not required to seal.",
  context_summary: "This clause defines casing shear rams and highlights that CSRs are non-sealing components.",
  synthetic_questions: [
    "Is a casing shear ram (CSR) required to seal the wellbore after shearing under API 53?",
    "What is the specific definition and role of a casing shear ram (CSR)?",
    "What is the difference between a BSR and a CSR according to API 53?"
  ],
  graph_triplets: [
    {
      subject: { name: "Casing Shear Ram (CSR)", type: "Component" },
      relation: "HAS_LIMIT",
      object: { name: "Non-Sealing", type: "Condition" },
      edge_metadata: { condition_or_limit: "Capable of shearing tubulars but not required to seal" }
    }
  ]
});

addChunk({
  clause_id: "3.1.24",
  section: "Section 3: Terms and Definitions",
  equipment_type: "BOP Operating Mechanism",
  normative_level: "Informational",
  raw_text: "closing ratio: Area of the operating piston exposed to the close operating pressure, divided by the cross-sectional area of the piston shaft exposed to wellbore pressure.",
  context_summary: "This clause provides the engineering calculation formula for the BOP closing ratio.",
  synthetic_questions: [
    "How is the closing ratio of a ram blowout preventer calculated under API 53?",
    "What surface areas determine the closing ratio of a hydraulic BOP?",
    "Why is the piston shaft cross-sectional area critical in determining closing ratio?"
  ],
  graph_triplets: [
    {
      subject: { name: "BOP Closing Ratio", type: "Metric_Limit" },
      relation: "HAS_LIMIT",
      object: { name: "Operating Piston Area / Piston Shaft Area", type: "Condition" },
      edge_metadata: { condition_or_limit: "Calculated against wellbore pressure" }
    }
  ]
});

addChunk({
  clause_id: "3.1.57",
  section: "Section 3: Terms and Definitions",
  equipment_type: "Well Control Parameters",
  normative_level: "Informational",
  raw_text: "maximum anticipated surface pressure (MASP): Highest surface pressure predicted to be encountered while the well control equipment is installed. NOTE MASP may be calculated for each hole section during well construction.",
  context_summary: "This clause defines maximum anticipated surface pressure (MASP) for drilling operations.",
  synthetic_questions: [
    "What is the definition of MASP in API 53?",
    "Can MASP vary between different hole sections during well construction?",
    "How does MASP influence the pressure rating of surface well control equipment?"
  ],
  graph_triplets: [
    {
      subject: { name: "MASP", type: "Metric_Limit" },
      relation: "HAS_LIMIT",
      object: { name: "Highest Predicted Surface Pressure", type: "Condition" },
      edge_metadata: { condition_or_limit: "Calculated per hole section" }
    }
  ]
});

addChunk({
  clause_id: "3.1.58",
  section: "Section 3: Terms and Definitions",
  equipment_type: "Subsea Well Control Parameters",
  normative_level: "Informational",
  raw_text: "maximum anticipated wellhead pressure (MAWHP): Highest subsea wellhead pressure predicted to be encountered while the well control equipment is installed. NOTE MAWHP may be calculated for each hole section during well construction.",
  context_summary: "This clause defines maximum anticipated wellhead pressure (MAWHP) for subsea drilling operations.",
  synthetic_questions: [
    "What is MAWHP as defined by API Standard 53?",
    "Where is MAWHP measured in a subsea drilling system?",
    "How is MAWHP determined for subsea wellhead installations?"
  ],
  graph_triplets: [
    {
      subject: { name: "MAWHP", type: "Metric_Limit" },
      relation: "HAS_LIMIT",
      object: { name: "Highest Predicted Subsea Wellhead Pressure", type: "Condition" },
      edge_metadata: { condition_or_limit: "Measured at subsea wellhead per hole section" }
    }
  ]
});

addChunk({
  clause_id: "3.1.59",
  section: "Section 3: Terms and Definitions",
  equipment_type: "Shear Ram Actuator",
  normative_level: "Informational",
  raw_text: "maximum expected wellbore shear pressure (MEWSP): Expected operating pressure for a given hole section, a specific shear pressure requirement, specific operating piston design, and material specification to shear drill pipe or tubing at the MASP (surface), MAWHP (subsea), or other pressure-limiting value.",
  context_summary: "This clause defines maximum expected wellbore shear pressure (MEWSP) for surface and subsea shear calculations.",
  synthetic_questions: [
    "What is the definition of MEWSP under API 53?",
    "What factors are incorporated when calculating MEWSP for a hole section?",
    "How do MASP and MAWHP affect MEWSP during drill pipe shearing?"
  ],
  graph_triplets: [
    {
      subject: { name: "MEWSP", type: "Metric_Limit" },
      relation: "HAS_LIMIT",
      object: { name: "Required Shear Pressure at MASP/MAWHP", type: "Condition" },
      edge_metadata: { condition_or_limit: "Accounts for pipe grade, piston design, and wellbore pressure" }
    }
  ]
});

addChunk({
  clause_id: "3.1.75",
  section: "Section 3: Terms and Definitions",
  equipment_type: "Shear Ram Actuator",
  normative_level: "Informational",
  raw_text: "shearing ratio (SR): Area of the operating piston exposed to the close operating pressure during shearing operations divided by the cross-sectional area of the piston shaft exposed to wellbore pressure (generally the higher value of the closing ratios provided by the manufacturer). NOTE The SR is dependent on piston size and/or booster addition.",
  context_summary: "This clause defines shearing ratio (SR) and its dependence on booster pistons.",
  synthetic_questions: [
    "What is the shearing ratio (SR) in API 53 and how does it differ from closing ratio?",
    "How does the addition of booster cylinders affect the shearing ratio of a BOP?",
    "What equation expresses the shearing ratio of a shear ram actuator?"
  ],
  graph_triplets: [
    {
      subject: { name: "Shearing Ratio (SR)", type: "Metric_Limit" },
      relation: "HAS_LIMIT",
      object: { name: "Shearing Piston Area / Shaft Area", type: "Condition" },
      edge_metadata: { condition_or_limit: "Dependent on booster addition" }
    }
  ]
});

// Write to file checkpoint
const outputPath = path.join(__dirname, '../.backups/api_53_v2_agentic_enriched.json');
fs.writeFileSync(outputPath, JSON.stringify(chunks, null, 2), 'utf8');
console.log(`Initial checkpoint: ${chunks.length} chunks written to ${outputPath}`);
