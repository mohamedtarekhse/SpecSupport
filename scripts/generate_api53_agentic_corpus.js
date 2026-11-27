// scripts/generate_api53_agentic_corpus.js
// Complete Agentic Corpus Generator for API Standard 53 5th Edition (December 2018)
// Generated according to the 3 production Agentic Prompts:
// 1. Master Enrichment (Context, Metadata, Synthetic Questions)
// 2. GraphRAG Triplets (Allowed Node Types & Edge Types)
// 3. Table-to-Rule Extraction (Linear rules for 2D tables)

const fs = require('fs');
const path = require('path');

const chunks = [];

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
  const chunk_id = `API_53_${clause_id.replace(/[\s\.\/]+/g, '_')}`;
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
  const chunk_id = `API_53_${table_id.replace(/[\s\.\/]+/g, '_')}`;
  const breadcrumb = `[API 53 5th Ed. (2018) | ${section} | ${table_id}: ${table_title}]`;
  const footer = `\n--- Source: API 53 5th Ed. (2018) | ${table_id} | ${section} | Page Provenance Normative Table`;
  // Graph-side enriched context includes the derived linear rules and matrix.
  const rulesText = extracted_rules.map(r => `• ${r}`).join('\n');
  const context_prepended_text = `${breadcrumb} This table establishes mandatory criteria and limits for ${table_title}.\n\nExtracted Linear Rules:\n${rulesText}\n\nMatrix Specification:\n${markdown_table.trim()}${footer}`;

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

// =========================================================================
// SECTION 1: SCOPE
// =========================================================================
addChunk({
  clause_id: "1.1",
  section: "Section 1: Scope",
  equipment_type: "Well Control Systems",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "The purpose of this standard is to provide requirements for the installation and testing of blowout prevention equipment systems on land and marine drilling rigs (barge, platform, bottom-supported, and floating). Well control equipment systems are designed with components that provide wellbore pressure control in support of well operations. The following components may be used for operation under varying rig and well conditions: BOPs (blowout preventers); choke and kill lines; choke manifolds; control systems; auxiliary equipment. The primary functions of these systems are to confine well fluids to the wellbore, provide means to add fluid to the wellbore, and allow controlled volumes to be removed from the wellbore. Diverters, shut-in devices, and rotating head systems (rotating control devices) are not addressed in this standard (see API 64 and API 16RCD, respectively). Procedures and techniques for well control are not included because they are beyond the scope of the equipment systems contained herein.",
  context_summary: "This clause defines the official scope and application boundaries of API Standard 53 across land, platform, and floating rigs.",
  outbound_refs: ["API_64", "API_16RCD"],
  applicability_conditions: ["Land drilling rigs", "Marine drilling rigs", "Offshore floating rigs"],
  has_exceptions: true,
  synthetic_questions: [
    "What equipment types are covered and excluded under API Standard 53?",
    "Are rotating control devices (RCDs) and diverter systems governed by API 53?",
    "What are the three fundamental primary functions of well control equipment systems?"
  ],
  graph_triplets: [
    {
      subject: { name: "Well Control Equipment Systems", type: "Equipment" },
      relation: "COMPLIES_WITH",
      object: { name: "API Standard 53", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Land and marine drilling installations" }
    },
    {
      subject: { name: "Diverters and Shut-in Devices", type: "Equipment" },
      relation: "COMPLIES_WITH",
      object: { name: "API 64", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Excluded from API 53" }
    },
    {
      subject: { name: "Rotating Head Systems (RCD)", type: "Equipment" },
      relation: "COMPLIES_WITH",
      object: { name: "API 16RCD", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Excluded from API 53" }
    }
  ]
});

// =========================================================================
// SECTION 2: NORMATIVE REFERENCES
// =========================================================================
addChunk({
  clause_id: "2.1",
  section: "Section 2: Normative References",
  equipment_type: "Governing Standards",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "The following referenced documents are indispensable for the application of this document. For dated references, only the edition cited applies. For undated references, the latest edition of the referenced document applies (including any addenda/errata): API Spec 6A (Wellhead and Tree Equipment), API Spec 16A (Drill-through Equipment), API Std 16AR (Repair and Remanufacture of Drill-through Equipment), API Spec 16C (Choke and Kill Equipment), API Spec 16D (Control Systems for Drilling Well Control Equipment), API RP 17H (Remotely Operated Tools and Interfaces on Subsea Production Systems), API RP 500 / 505 (Electrical Installations Classification), ASME B1.20.1 (Pipe Threads), ASME B31.3 (Process Piping), ASME BPVC Section IX (Welding and Brazing Qualifications), NACE MR0175/ISO 15156 (Materials for use in H2S-containing environments).",
  context_summary: "This section lists all mandatory normative industry codes referenced throughout API 53 requirements.",
  outbound_refs: ["API_6A", "API_16A", "API_16AR", "API_16C", "API_16D", "API_17H", "API_500", "API_505", "ASME_B1.20.1", "ASME_B31.3", "ASME_IX", "NACE_MR0175"],
  synthetic_questions: [
    "Which ASME codes are referenced as mandatory within API Standard 53?",
    "What API standards govern choke manifolds and control systems referenced in API 53?",
    "Which standard governs materials for H2S service in API 53?"
  ],
  graph_triplets: [
    {
      subject: { name: "API Standard 53", type: "Standard_Clause" },
      relation: "COMPLIES_WITH",
      object: { name: "API 16A", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Drill-through equipment requirements" }
    },
    {
      subject: { name: "API Standard 53", type: "Standard_Clause" },
      relation: "COMPLIES_WITH",
      object: { name: "NACE MR0175/ISO 15156", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Sour service H2S materials" }
    }
  ]
});

// =========================================================================
// SECTION 4: GENERAL REQUIREMENTS
// =========================================================================
addChunk({
  clause_id: "4.1.1.1",
  section: "Section 4.1: BOP Equipment",
  equipment_type: "BOP Equipment",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "BOP equipment shall be in accordance with the edition of API 16A or API 6A that was in effect at the time of the equipment manufacture.",
  context_summary: "This clause specifies the governing manufacturing standards required for blowout preventer equipment.",
  outbound_refs: ["API_16A", "API_6A"],
  synthetic_questions: [
    "What API specifications govern the manufacture of BOP equipment?",
    "Which edition of API 16A applies to an older BOP stack?",
    "Must existing blowout preventers be retroactively upgraded to the newest edition of API 16A?"
  ],
  graph_triplets: [
    {
      subject: { name: "BOP Equipment", type: "Equipment" },
      relation: "COMPLIES_WITH",
      object: { name: "API 16A", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Edition in effect at time of manufacture" }
    },
    {
      subject: { name: "BOP Equipment", type: "Equipment" },
      relation: "COMPLIES_WITH",
      object: { name: "API 6A", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Edition in effect at time of manufacture" }
    }
  ]
});

addChunk({
  clause_id: "4.1.1.2",
  section: "Section 4.1: BOP Equipment",
  equipment_type: "BOP Equipment",
  normative_level: "Recommendation (Should)",
  raw_text: "API 16AR should be used for BOP equipment remanufacturing.",
  context_summary: "This clause establishes the recommended standard for remanufacturing drill-through equipment.",
  outbound_refs: ["API_16AR"],
  synthetic_questions: [
    "What standard governs remanufacturing of BOP equipment under API 53?",
    "Is API 16AR mandatory or recommended for BOP remanufacturing in API 53?",
    "What guidelines apply when rebuilding a blowout preventer body?"
  ],
  graph_triplets: [
    {
      subject: { name: "BOP Equipment Remanufacturing", type: "Inspection_Method" },
      relation: "COMPLIES_WITH",
      object: { name: "API 16AR", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Recommended practice for remanufacture" }
    }
  ]
});

addChunk({
  clause_id: "4.1.1.3",
  section: "Section 4.1: BOP Equipment",
  equipment_type: "BOP System",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "Modifications, alterations, or adjustments from the original design or intent of the BOP system shall be documented through the use of the equipment owner’s MOC (management of change) system.",
  context_summary: "This clause enforces mandatory Management of Change (MOC) documentation for any alterations made to BOP systems.",
  synthetic_questions: [
    "How must alterations or design changes to a BOP system be managed and documented?",
    "Is an MOC required before modifying BOP control lines or stack geometry?",
    "Who is responsible for the MOC process during BOP modifications?"
  ],
  graph_triplets: [
    {
      subject: { name: "BOP System Modifications", type: "Component" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Equipment Owner MOC System", type: "Condition" },
      edge_metadata: { condition_or_limit: "Mandatory documentation before alteration" }
    }
  ]
});

addChunk({
  clause_id: "4.1.2.1-4.1.2.3",
  section: "Section 4.1.2: BOP Stack Classifications",
  equipment_type: "BOP Stack",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "4.1.2.1 The quantity of pressure containment sealing components in the vertical wellbore of a BOP stack (total number of ram and annular preventers) shall be used to identify the classification or 'class' for the BOP system installed. For example, a Class 6 stack designation indicates a stack with a combination of six ram and/or annular preventers installed (e.g. two annular and four ram preventers or one annular and five ram preventers).\n4.1.2.2 After the classification of the BOP stack has been identified, the next nomenclature identifies the quantity of annular-type preventers installed and designated by an alphanumeric designation (e.g. A2 identifies that two annular preventers are installed).\n4.1.2.3 The final alphanumeric designation shall be assigned to the quantity of rams or ram cavities, regardless of their use, installed in the BOP stack. The rams or ram cavities shall be designated with an 'R' followed by the numeric quantity of rams or ram cavities (e.g. R4 designates that four ram-type preventers are installed). NOTE For example, a Class 6 BOP stack installed with two annular-type and four ram-type preventers is designated as 'Class 6-A2-R4'.",
  context_summary: "This clause establishes the universal naming convention and classification system for BOP stacks (Class-A-R).",
  synthetic_questions: [
    "How is a BOP stack classified under API 53?",
    "What does a 'Class 6-A2-R4' stack designation indicate?",
    "Do annular preventers count towards the overall BOP class number?"
  ],
  graph_triplets: [
    {
      subject: { name: "BOP Stack Classification", type: "Metric_Limit" },
      relation: "HAS_LIMIT",
      object: { name: "Total Sealing Preventers (Annulars + Rams)", type: "Condition" },
      edge_metadata: { condition_or_limit: "Designated as Class X-Ay-Rz" }
    }
  ]
});

addChunk({
  clause_id: "4.1.3.2",
  section: "Section 4.1.3: Adapter/Spacer Spools",
  equipment_type: "Adapter/Spacer Spool",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "Adapter/spacer spools shall: a) Have a minimum vertical bore diameter equal to the internal diameter of the mating equipment; b) Have an RWP (rated working pressure) equal to or greater than the lowest RWP of the mating equipment; c) Have no penetrations capable of exposing the wellbore to the environment.",
  context_summary: "This clause outlines the mandatory bore diameter, rated working pressure, and penetration rules for adapter and spacer spools.",
  synthetic_questions: [
    "What are the pressure and bore requirements for an adapter or spacer spool in a BOP stack?",
    "Can an adapter spool have penetrations that expose the wellbore?",
    "How is the RWP of a spacer spool determined relative to mating equipment?"
  ],
  graph_triplets: [
    {
      subject: { name: "Adapter/Spacer Spool", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Vertical Bore Diameter", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: ">= internal diameter of mating equipment" }
    },
    {
      subject: { name: "Adapter/Spacer Spool", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Rated Working Pressure (RWP)", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: ">= lowest RWP of mating equipment" }
    },
    {
      subject: { name: "Adapter/Spacer Spool", type: "Equipment" },
      relation: "REJECT_IF",
      object: { name: "Wellbore Penetrations", type: "Defect" },
      edge_metadata: { condition_or_limit: "Penetrations exposing wellbore strictly prohibited" }
    }
  ]
});

addChunk({
  clause_id: "4.1.4.2-4.1.4.3",
  section: "Section 4.1.4: Drilling Spools",
  equipment_type: "Drilling Spool",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "4.1.4.2 Drilling spools for BOP stacks shall meet the following minimum requirements: a) For pressure-rated arrangements of 3K and 5K, have two side outlets no smaller than a 2 in. (5.08 cm) nominal size. b) For pressure-rated arrangements of 10K and greater, have two side outlets—one 3 in. (7.62 cm) nominal size as a minimum and one 2 in. (5.08 cm) nominal size as a minimum. c) Have a vertical bore diameter equal to the internal diameter of the mating BOPs and at least equal to the maximum bore of the uppermost wellhead or wellhead assembly. d) Have an RWP equal to the RWP of the installed ram BOP above the spool.\n4.1.4.3 For drilling operations, wellhead or wellhead assembly outlets shall not be employed for choke or kill lines.",
  context_summary: "This clause mandates outlet sizes, pressure ratings, and bore diameters for drilling spools and prohibits using wellhead outlets for choke/kill lines during drilling.",
  synthetic_questions: [
    "What are the minimum outlet sizes for a 10K drilling spool under API 53?",
    "Can wellhead outlets be used as choke or kill lines during drilling operations?",
    "What is the required RWP of a drilling spool relative to the ram BOP above it?"
  ],
  graph_triplets: [
    {
      subject: { name: "Drilling Spool (3K/5K)", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Two Side Outlets", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Min 2 in. (5.08 cm) nominal size" }
    },
    {
      subject: { name: "Drilling Spool (10K+)", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Two Side Outlets", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "One 3 in. (7.62 cm) min and one 2 in. (5.08 cm) min" }
    },
    {
      subject: { name: "Wellhead Assembly Outlets", type: "Equipment" },
      relation: "REJECT_IF",
      object: { name: "Choke or Kill Line Service", type: "Condition" },
      edge_metadata: { condition_or_limit: "Prohibited for drilling operations" }
    }
  ]
});

addChunk({
  clause_id: "4.2.3.1-4.2.3.3",
  section: "Section 4.2.3: Choke Manifold Equipment",
  equipment_type: "Choke Manifold",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "4.2.3.1 For wells with a MASP of 3000 psi and greater, flanged, welded, and hubbed connections (as well as OECs [other end connections]) that are in accordance with API 6A and API 16A shall be employed on components subjected to well pressure.\n4.2.3.2 Minimum ID for lines downstream of the chokes shall be equal to or greater than the nominal connection size of the choke inlet and outlet.\n4.2.3.3 Choke manifold valves shall be full bore.",
  context_summary: "This clause sets connection standards, line diameters downstream of chokes, and full-bore requirements for choke manifold valves.",
  outbound_refs: ["API_6A", "API_16A"],
  synthetic_questions: [
    "What end connections are permitted on choke manifold components for MASP >= 3000 psi?",
    "Are reduced-opening valves allowed in a choke manifold under API 53?",
    "What is the minimum inside diameter required for lines downstream of chokes?"
  ],
  graph_triplets: [
    {
      subject: { name: "Choke Manifold Valves", type: "Component" },
      relation: "HAS_LIMIT",
      object: { name: "Full Bore", type: "Condition" },
      edge_metadata: { condition_or_limit: "Must be full-bore valves" }
    },
    {
      subject: { name: "Choke Connections (MASP >= 3000 psi)", type: "Component" },
      relation: "COMPLIES_WITH",
      object: { name: "API 6A / API 16A Flanged, Welded, or Hubbed", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Applies to components subjected to well pressure" }
    }
  ]
});

addChunk({
  clause_id: "4.2.3.5-4.2.3.9",
  section: "Section 4.2.3: Choke Manifold Equipment",
  equipment_type: "Choke Manifold",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "4.2.3.5 A choke manifold assembly shall include two adjustable chokes.\n4.2.3.6 For land wells with a MASP of 3000 to 10,000 psi, at a minimum, one choke shall be remotely operable.\n4.2.3.7 For land wells with a MASP greater than 10,000 psi, at a minimum, two chokes shall be remotely operable.\n4.2.3.8 For offshore wells with a MASP of 3000 to 5000 psi, at a minimum, one choke shall be remotely operable.\n4.2.3.9 For offshore wells with a MASP greater than 5000 psi, at a minimum, two chokes shall be remotely operable.",
  context_summary: "This clause defines the mandatory quantity of adjustable chokes and remotely operated chokes based on MASP for land and offshore wells.",
  synthetic_questions: [
    "How many remotely operated chokes are required on an offshore well with MASP > 5000 psi?",
    "What are the remote choke requirements for a land well with MASP > 10,000 psi?",
    "How many total adjustable chokes must be installed in a choke manifold assembly?"
  ],
  graph_triplets: [
    {
      subject: { name: "Choke Manifold Assembly", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Two Adjustable Chokes", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Minimum configuration" }
    },
    {
      subject: { name: "Offshore Choke Manifold (MASP > 5000 psi)", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Two Remotely Operable Chokes", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Mandatory minimum" }
    },
    {
      subject: { name: "Land Choke Manifold (MASP > 10000 psi)", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Two Remotely Operable Chokes", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Mandatory minimum" }
    }
  ]
});

addChunk({
  clause_id: "4.2.4.2-4.2.4.3",
  section: "Section 4.2.4: Choke and Kill Lines",
  equipment_type: "Choke and Kill Lines",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "4.2.4.2 Block ells and tees should be targeted or have fluid cushions installed in the direction of flow (or in both directions if bidirectional flow is expected).\n4.2.4.3 If pipe bends with R/d < 10 are used without targets or fluid cushions installed in the direction of expected flow (or in both directions if bidirectional flow is expected), the equipment owner’s maintenance system shall include an inspection for erosion at the pipe bends at least every two years, where R is the radius of pipe bend measured at the centerline in inches (centimeters); d is the ID of the pipe in inches (centimeters). NOTE For large-radius pipe bends (R/d >= 10), targets or fluid cushions may not be necessary.",
  context_summary: "This clause governs erosion mitigation, fluid targets, and 2-year NDE inspection frequencies for choke and kill piping bends.",
  synthetic_questions: [
    "When is an erosion inspection required every two years on choke and kill line bends?",
    "What bend radius ratio (R/d) exempts pipe bends from requiring fluid targets or cushions?",
    "How are block ells and tees protected against erosive well fluids under API 53?"
  ],
  graph_triplets: [
    {
      subject: { name: "Choke and Kill Pipe Bends (R/d < 10)", type: "Component" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Erosion Inspection Frequency", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Every two years if untargeted" }
    },
    {
      subject: { name: "Pipe Bends (R/d >= 10)", type: "Component" },
      relation: "HAS_LIMIT",
      object: { name: "Target Cushion Exemption", type: "Condition" },
      edge_metadata: { condition_or_limit: "Targets or cushions not necessary" }
    }
  ]
});

addChunk({
  clause_id: "4.3.6.1-4.3.6.4",
  section: "Section 4.3.6: Pump Systems",
  equipment_type: "BOP Control System HPU",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "4.3.6.1 A minimum of two pump systems shall be required; a pump system may consist of one or more pumps.\n4.3.6.2 The two required pump systems shall have independent power sources. NOTE Additional pump systems do not require independent power sources.\n4.3.6.3 These pump systems shall be connected such that the loss of any one power source does not impair the operation of all the pump systems.\n4.3.6.4 At least one pump system shall be available while the BOP is in operation.",
  context_summary: "This clause defines mandatory redundancy and independent power requirements for BOP hydraulic charging pumps.",
  synthetic_questions: [
    "How many independent pump systems are required for a BOP control unit under API 53?",
    "Must both required BOP charging pumps share the same electrical or air power supply?",
    "What is the power independence requirement for primary accumulator pump systems?"
  ],
  graph_triplets: [
    {
      subject: { name: "BOP Control Pump Systems", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Two Independent Power Sources", type: "Condition" },
      edge_metadata: { condition_or_limit: "Loss of one power source must not impair all pumps" }
    }
  ]
});

addChunk({
  clause_id: "4.3.8.1-4.3.8.3",
  section: "Section 4.3.8: Accumulator Systems",
  equipment_type: "Accumulator Bottle",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "4.3.8.1 A nonoxidizing inert gas, such as nitrogen or helium, shall be used for pre-charging accumulators.\n4.3.8.2 Neither atmospheric air nor oxygen shall be used.\n4.3.8.3 The gas used shall be in accordance with the accumulator design.",
  context_summary: "This clause prohibits compressed air and oxygen and mandates nonoxidizing inert gas for accumulator pre-charging.",
  synthetic_questions: [
    "Can compressed atmospheric air or oxygen be used to pre-charge BOP accumulators?",
    "What gases are approved by API 53 for accumulator pre-charging?",
    "Why does API 53 strictly prohibit air or oxygen in hydraulic accumulator bottles?"
  ],
  graph_triplets: [
    {
      subject: { name: "Accumulator Pre-charge Gas", type: "Component" },
      relation: "COMPLIES_WITH",
      object: { name: "Nitrogen or Helium", type: "Condition" },
      edge_metadata: { condition_or_limit: "Nonoxidizing inert gas mandatory" }
    },
    {
      subject: { name: "Accumulator Bottle", type: "Equipment" },
      relation: "REJECT_IF",
      object: { name: "Atmospheric Air or Oxygen", type: "Defect" },
      edge_metadata: { condition_or_limit: "Strictly prohibited" }
    }
  ]
});

addChunk({
  clause_id: "4.3.14.1-4.3.14.3",
  section: "Section 4.3.14: Control Stations",
  equipment_type: "BOP Control Stations",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "4.3.14.1 The control system shall have the capability to control all of the BOP stack functions, including pressure regulation and monitoring of all system pressures from at least two separate locations.\n4.3.14.2 One control station location shall provide easy accessibility for the drill crew.\n4.3.14.3 The other control station shall be placed away from the rig floor to provide safe access for operating the BOPs during an emergency well control event.",
  context_summary: "This clause mandates two separate control station locations for operating and monitoring BOP functions during emergencies.",
  synthetic_questions: [
    "How many control station locations are required to operate BOP stack functions under API 53?",
    "Where must the emergency remote BOP control panel be located on a drilling rig?",
    "Must the remote panel have pressure regulation and monitoring capability?"
  ],
  graph_triplets: [
    {
      subject: { name: "BOP Control Stations", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Two Separate Locations", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "One on drill floor, one safely away for emergency access" }
    }
  ]
});

addChunk({
  clause_id: "4.5.4.1",
  section: "Section 4.5.4: Ring-joint Gaskets",
  equipment_type: "Ring Gaskets",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "Metal ring gaskets shall not be re-used unless specifically designed for that purpose. NOTE 2 Ring gaskets may be re-used for pre-deployment testing. NOTE 1 Resilient ring gaskets may be used as a temporary means of obtaining a seal if approved by an MOC and risk assessment for the applicable operations.",
  context_summary: "This clause prohibits reusing metal ring gaskets on wellbore pressure connections, with limited exceptions for pre-deployment testing.",
  synthetic_questions: [
    "Can metal ring gaskets (BX/RX) be reused in production wellbore connections under API 53?",
    "Under what specific condition is the reuse of ring gaskets permitted in API 53?",
    "Can resilient ring gaskets be installed permanently without an MOC?"
  ],
  graph_triplets: [
    {
      subject: { name: "Metal Ring Gaskets", type: "Component" },
      relation: "REJECT_IF",
      object: { name: "Re-used in Service", type: "Defect" },
      edge_metadata: { condition_or_limit: "Prohibited unless specifically designed for reuse; permitted for pre-deployment testing" }
    }
  ]
});

addChunk({
  clause_id: "4.5.8.3",
  section: "Section 4.5.8: Equipment Storage",
  equipment_type: "Elastomeric Seals",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "Any elastomer seals found to be outside the manufacturer's recommended shelf-life expiration date shall be prohibited from installation in BOP systems.",
  context_summary: "This clause forbids installing expired elastomeric seals in well control equipment systems.",
  synthetic_questions: [
    "Can expired elastomeric seals be installed in a BOP system if they appear undamaged?",
    "What is the API 53 rule regarding elastomer shelf-life expiration dates?",
    "How does an inspector verify that BOP pack-offs and O-rings are within their valid service life?"
  ],
  graph_triplets: [
    {
      subject: { name: "Elastomer Seals", type: "Component" },
      relation: "REJECT_IF",
      object: { name: "Expired Shelf-Life", type: "Defect" },
      edge_metadata: { condition_or_limit: "Installation in BOP systems strictly prohibited" }
    }
  ]
});

addChunk({
  clause_id: "4.6.1.1",
  section: "Section 4.6.1: BOP Preventers for H2S Service",
  equipment_type: "Sour Service BOP",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "Where there is a reasonable expectation of encountering H2S (hydrogen sulfide) gas zones that could potentially result in the partial pressure of the H2S exceeding 0.05 psia (0.00034 MPa) in the gas phase at the maximum anticipated pressure, the BOP and wellbore-wetted metallic equipment, excluding shear ram blades, shall be in accordance with NACE MR0175/ISO 15156.",
  context_summary: "This clause establishes the 0.05 psia H2S partial pressure threshold triggering mandatory NACE MR0175 metallurgical compliance.",
  outbound_refs: ["NACE_MR0175", "ISO_15156"],
  synthetic_questions: [
    "What partial pressure of H2S triggers mandatory compliance with NACE MR0175 under API 53?",
    "Are shear ram blades exempt from NACE MR0175 metallurgical requirements in sour service?",
    "What equipment must comply with NACE MR0175 when drilling sour gas formations?"
  ],
  graph_triplets: [
    {
      subject: { name: "BOP Metallic Equipment (H2S Service)", type: "Equipment" },
      relation: "COMPLIES_WITH",
      object: { name: "NACE MR0175/ISO 15156", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Triggered when H2S partial pressure > 0.05 psia (0.00034 MPa)" }
    },
    {
      subject: { name: "Shear Ram Blades", type: "Component" },
      relation: "HAS_LIMIT",
      object: { name: "Exempt from NACE MR0175", type: "Condition" },
      edge_metadata: { condition_or_limit: "High hardness required for cutting" }
    }
  ]
});

addChunk({
  clause_id: "4.7.1.1-4.7.1.2",
  section: "Section 4.7.1: Pressure Measurement Devices",
  equipment_type: "Pressure Gauges & Data Systems",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "4.7.1.1 Test results shall be recorded using test pressure gauges and chart recorders or data acquisition systems that are calibrated annually according to the equipment manufacturer’s procedures and requirements.\n4.7.1.2 Analog test pressure measurements shall be made at not less than 25 % and not more than 75 % of the full pressure span.",
  context_summary: "This clause mandates annual calibration for test pressure gauges and defines the 25% to 75% valid analog span rule.",
  synthetic_questions: [
    "How often must test pressure gauges and chart recorders be calibrated under API 53?",
    "What is the valid operating span for an analog gauge used during pressure testing?",
    "Can a test pressure of 90% full scale on an analog gauge be accepted for official test charts?"
  ],
  graph_triplets: [
    {
      subject: { name: "Test Pressure Gauges", type: "Equipment" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Annual Calibration", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Traceable to national calibration standards" }
    },
    {
      subject: { name: "Analog Test Pressure Measurements", type: "Metric_Limit" },
      relation: "HAS_LIMIT",
      object: { name: "25% to 75% Full Pressure Span", type: "Condition" },
      edge_metadata: { condition_or_limit: "Must read between 25% and 75% of dial span" }
    }
  ]
});

// =========================================================================
// SECTION 5: SURFACE BOP SYSTEMS
// =========================================================================
addTableChunk({
  table_id: "Table 1",
  table_title: "Surface BOP Pressure Designations",
  section: "Section 5.1: Surface BOP Stacks",
  equipment_type: "Surface BOP Stack",
  markdown_table: `| Pressure Designation | Rated Working Pressure (RWP) |
| :--- | :--- |
| 2K | 2000 psi (13.79 MPa) |
| 3K | 3000 psi (20.68 MPa) |
| 5K | 5000 psi (34.47 MPa) |
| 10K | 10,000 psi (68.95 MPa) |
| 15K | 15,000 psi (103.42 MPa) |
| 20K | 20,000 psi (137.90 MPa) |
| 25K | 25,000 psi (172.37 MPa) |
| 30K | 30,000 psi (206.84 MPa) |`,
  extracted_rules: [
    "Under API 53 Table 1, a 2K surface BOP pressure designation corresponds to an RWP of 2000 psi (13.79 MPa).",
    "Under API 53 Table 1, a 3K surface BOP pressure designation corresponds to an RWP of 3000 psi (20.68 MPa).",
    "Under API 53 Table 1, a 5K surface BOP pressure designation corresponds to an RWP of 5000 psi (34.47 MPa).",
    "Under API 53 Table 1, a 10K surface BOP pressure designation corresponds to an RWP of 10,000 psi (68.95 MPa).",
    "Under API 53 Table 1, a 15K surface BOP pressure designation corresponds to an RWP of 15,000 psi (103.42 MPa).",
    "Under API 53 Table 1, a 20K surface BOP pressure designation corresponds to an RWP of 20,000 psi (137.90 MPa).",
    "Under API 53 Table 1, a 25K surface BOP pressure designation corresponds to an RWP of 25,000 psi (172.37 MPa).",
    "Under API 53 Table 1, a 30K surface BOP pressure designation corresponds to an RWP of 30,000 psi (206.84 MPa)."
  ],
  synthetic_questions: [
    "What are the standard API pressure designations for surface BOP systems?",
    "What is the equivalent MPa value for a 15K rated BOP stack under API 53?",
    "What is the minimum RWP required for a surface BOP stack designation of 10K?"
  ],
  graph_triplets: [
    {
      subject: { name: "Surface BOP 5K", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "RWP 5000 psi (34.47 MPa)", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Table 1 standard rating" }
    },
    {
      subject: { name: "Surface BOP 10K", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "RWP 10000 psi (68.95 MPa)", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Table 1 standard rating" }
    }
  ]
});

addChunk({
  clause_id: "5.1.3.4-5.1.3.7",
  section: "Section 5.1.3: Surface BOP Stack Arrangements",
  equipment_type: "Surface BOP Stack",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "5.1.3.4 A minimum of a Class 2 BOP stack arrangement with one blind ram or BSR shall be installed for wells with a MASP of 3000 psi or less. NOTE 1 The second device may be a pipe ram or annular-type preventer, whichever is desired.\n5.1.3.5 A minimum of a Class 3 BOP stack arrangement with one blind ram or BSR and one pipe ram shall be installed for wells with a MASP of greater than 3000 psi to 5000 psi. NOTE 2 The third device may be a ram or annular-type preventer, whichever is desired.\n5.1.3.6 A minimum of a Class 4 BOP stack arrangement with one annular, one blind ram or BSR, and one pipe ram shall be installed for wells with a MASP of greater than 5000 psi to 10,000 psi. NOTE 3 The fourth device may be a ram or annular-type preventer, whichever is desired.\n5.1.3.7 A minimum of a Class 5 BOP stack arrangement with one annular, one BSR, and two pipe rams shall be installed for wells with a MASP of greater than 10,000 psi. NOTE 4 Additional device(s) may be a ram or annular-type preventer, whichever is desired.",
  context_summary: "This clause sets mandatory minimum stack classes (Class 2, 3, 4, 5) and component configurations based on well MASP for surface installations.",
  synthetic_questions: [
    "What is the minimum BOP stack arrangement required for a surface well with MASP between 5000 and 10,000 psi?",
    "When is a Class 5 BOP stack arrangement mandatory on a surface rig under API 53?",
    "What components are required in a Class 3 surface BOP stack arrangement?"
  ],
  graph_triplets: [
    {
      subject: { name: "Surface Well (MASP <= 3000 psi)", type: "Condition" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Class 2 BOP Stack Minimum", type: "Equipment" },
      edge_metadata: { condition_or_limit: "One blind ram/BSR + one pipe ram or annular" }
    },
    {
      subject: { name: "Surface Well (MASP 5001-10000 psi)", type: "Condition" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Class 4 BOP Stack Minimum", type: "Equipment" },
      edge_metadata: { condition_or_limit: "One annular, one blind/BSR, one pipe ram, plus one extra" }
    },
    {
      subject: { name: "Surface Well (MASP > 10000 psi)", type: "Condition" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Class 5 BOP Stack Minimum", type: "Equipment" },
      edge_metadata: { condition_or_limit: "One annular, one BSR, two pipe rams, plus one extra" }
    }
  ]
});

addChunk({
  clause_id: "5.2.1.4-5.2.1.8",
  section: "Section 5.2.1: Surface Choke and Kill Lines",
  equipment_type: "Choke and Kill Lines",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "5.2.1.4 Wells with an MASP of 5000 psi or less shall have 2 in. (5.08 cm) ID or greater for choke lines.\n5.2.1.5 Wells with an MASP of greater than 5000 psi shall have 3 in. (7.62 cm) ID or greater for choke lines.\n5.2.1.6 Wells with an MASP greater than 3000 psi shall, at a minimum, consist of a kill line configuration with two full-bore manual valves plus a check valve, or two full-bore valves, one of which is remotely operated.\n5.2.1.7 Wells with an MASP of 3000 psi or less shall, at a minimum, consist of a kill line configuration with two full-bore manual operated valves.\n5.2.1.8 The kill line shall be 2 in. (5.08 cm) ID or larger.",
  context_summary: "This clause mandates internal diameters and valve redundancy configurations for surface choke and kill lines based on MASP.",
  synthetic_questions: [
    "What is the minimum inside diameter for choke lines when well MASP exceeds 5000 psi?",
    "What valve arrangement is required on a kill line for MASP greater than 3000 psi?",
    "What is the minimum permissible ID for a surface kill line under API 53?"
  ],
  graph_triplets: [
    {
      subject: { name: "Surface Choke Line (MASP > 5000 psi)", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Inside Diameter (ID)", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: ">= 3 in. (7.62 cm) ID" }
    },
    {
      subject: { name: "Surface Kill Line (MASP > 3000 psi)", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Two Full-Bore Manual Valves + Check Valve", type: "Component" },
      edge_metadata: { condition_or_limit: "Or two valves with one remotely operated" }
    }
  ]
});

addChunk({
  clause_id: "5.3.6.1-5.3.6.2",
  section: "Section 5.3.6: Control System Response Time",
  equipment_type: "Surface BOP Control System",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "5.3.6.1 The measurement of the closing response time shall begin when the close function is activated at any control panel and shall end when the BOP or valve is closed.\n5.3.6.2 The following response times shall be met: a) Close each ram BOP in 30 seconds or less; b) Close annular BOPs of <18 3/4 in. nominal size in 30 seconds or less; c) Close annular BOPs of >=18 3/4 in. nominal size in 45 seconds or less; d) Closing time shall be 30 seconds or less for non-sealing shear rams. e) Response time for choke and kill valves (either open or close) shall not exceed the minimum observed ram close response time.",
  context_summary: "This clause establishes mandatory maximum closing response times for surface ram preventers, annular preventers, and choke/kill valves.",
  synthetic_questions: [
    "What is the maximum allowed closing time for a ram BOP on a surface rig under API 53?",
    "What is the response time limit for an annular preventer of 18-3/4 inches or larger?",
    "When does the measurement of closing response time officially begin and end?"
  ],
  graph_triplets: [
    {
      subject: { name: "Surface Ram BOP", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Closing Response Time", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "<= 30 seconds" }
    },
    {
      subject: { name: "Surface Annular BOP (>= 18-3/4 in.)", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Closing Response Time", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "<= 45 seconds" }
    },
    {
      subject: { name: "Surface Annular BOP (< 18-3/4 in.)", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Closing Response Time", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "<= 30 seconds" }
    }
  ]
});

addChunk({
  clause_id: "5.3.7.1-5.3.7.3",
  section: "Section 5.3.7: Surface Pressure Tests",
  equipment_type: "BOP Stack & Manifold",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "5.3.7.1 All BOP components that can be exposed to well pressure shall be tested first to a low pressure between 250 psig to 350 psig (1.72 MPa to 2.41 MPa), and then to a high pressure.\n5.3.7.2 Any initial pressure above 350 psig shall be bled back to a pressure between 250 psig and 350 psig before starting the test. If the initial pressure exceeds 500 psig, pressure shall be bled back to zero and the test shall be reinitiated. NOTE The higher pressure can initiate a seal that can continue to seal after the pressure is lowered, therefore misrepresenting a low-pressure condition.\n5.3.7.3 The allowable test pressure tolerance above RWP shall not exceed 5 % of the RWP or 3.45 MPa (500 psi), whichever is less.",
  context_summary: "This clause mandates low-pressure testing at 250-350 psig prior to high-pressure testing and sets the strict 500 psig abort/reinitiate rule.",
  synthetic_questions: [
    "What is the required low-pressure test range for BOP components in API 53?",
    "What action is required if low-pressure test pumping initially exceeds 500 psig?",
    "Why does API 53 require bleeding back to zero if low test pressure exceeds 500 psig?"
  ],
  graph_triplets: [
    {
      subject: { name: "BOP Low Pressure Test", type: "Inspection_Method" },
      relation: "HAS_LIMIT",
      object: { name: "250 to 350 psig (1.72 to 2.41 MPa)", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Mandatory first stage test" }
    },
    {
      subject: { name: "BOP Low Pressure Test", type: "Inspection_Method" },
      relation: "REJECT_IF",
      object: { name: "Initial Pressure > 500 psig", type: "Condition" },
      edge_metadata: { condition_or_limit: "Must bleed back to zero and reinitiate test" }
    }
  ]
});

addChunk({
  clause_id: "5.4.2.1-5.4.2.3",
  section: "Section 5.4.2: Periodic Maintenance and Inspection",
  equipment_type: "BOP Stack & Choke/Kill Equipment",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "5.4.2.1 BOP stack and choke and kill equipment shall be inspected at least every five years in accordance with the equipment owner’s maintenance system. Individual components and subassemblies may be inspected on a staggered schedule. The inspection results shall be verified against the manufacturer’s acceptance criteria or owner's justified criteria.\n5.4.2.3 For schedule- and condition-based inspection programs, shear ram blades, shear ram blocks, and blade retention bolts shall be inspected annually using visual inspection and surface NDEs. The inspection results shall be verified against the manufacturer’s acceptance criteria.",
  context_summary: "This clause mandates the five-year major teardown inspection for BOP stacks and annual NDE inspection for shear ram blades, blocks, and bolts.",
  synthetic_questions: [
    "What is the mandatory major inspection frequency for surface BOP stacks and choke/kill equipment?",
    "How often must shear ram blades, blocks, and retention bolts undergo visual and NDE inspection?",
    "Can the 5-year BOP inspection interval be staggered across individual subassemblies?"
  ],
  graph_triplets: [
    {
      subject: { name: "BOP Stack & Choke/Kill Equipment", type: "Equipment" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Major Inspection Interval", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "At least every 5 years" }
    },
    {
      subject: { name: "Shear Ram Blades, Blocks, and Bolts", type: "Component" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Visual and Surface NDE", type: "Inspection_Method" },
      edge_metadata: { condition_or_limit: "Annually against OEM acceptance criteria" }
    }
  ]
});

// =========================================================================
// SECTION 6: SUBSEA BOP SYSTEMS
// =========================================================================
addTableChunk({
  table_id: "Table 2",
  table_title: "Subsea BOP Pressure Designations",
  section: "Section 6.1: Subsea BOP Stacks",
  equipment_type: "Subsea BOP Stack",
  markdown_table: `| Pressure Designation | Rated Working Pressure (RWP) |
| :--- | :--- |
| 5K | 5000 psi (34.47 MPa) |
| 10K | 10,000 psi (68.95 MPa) |
| 15K | 15,000 psi (103.42 MPa) |
| 20K | 20,000 psi (137.90 MPa) |
| 25K | 25,000 psi (172.37 MPa) |
| 30K | 30,000 psi (206.84 MPa) |`,
  extracted_rules: [
    "Under API 53 Table 2, a 5K subsea BOP pressure designation corresponds to an RWP of 5000 psi (34.47 MPa).",
    "Under API 53 Table 2, a 10K subsea BOP pressure designation corresponds to an RWP of 10,000 psi (68.95 MPa).",
    "Under API 53 Table 2, a 15K subsea BOP pressure designation corresponds to an RWP of 15,000 psi (103.42 MPa).",
    "Under API 53 Table 2, a 20K subsea BOP pressure designation corresponds to an RWP of 20,000 psi (137.90 MPa).",
    "Under API 53 Table 2, a 25K subsea BOP pressure designation corresponds to an RWP of 25,000 psi (172.37 MPa).",
    "Under API 53 Table 2, a 30K subsea BOP pressure designation corresponds to an RWP of 30,000 psi (206.84 MPa)."
  ],
  synthetic_questions: [
    "What pressure designations apply to subsea BOP systems under API Standard 53?",
    "Does API 53 recognize a 2K or 3K pressure designation for subsea BOP stacks in Table 2?",
    "What is the minimum pressure designation for subsea BOP systems in Table 2?"
  ],
  graph_triplets: [
    {
      subject: { name: "Subsea BOP Stack", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Minimum Subsea RWP 5000 psi", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "5K is minimum rating in Table 2" }
    }
  ]
});

addChunk({
  clause_id: "6.1.3.8-6.1.3.10",
  section: "Section 6.1.3: Subsea BOP Stack Arrangements",
  equipment_type: "Subsea BOP Stack",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "6.1.3.8 Subsea BOP stacks shall be Class 5 or greater and consisting of the following: a) A minimum of one annular preventer; b) A minimum two pipe rams (excluding the test rams); c) A minimum of two sets of shear rams for shearing the drill pipe and tubing in use, of which at least one shall be capable of sealing.\n6.1.3.9 For moored rigs, a minimum of one set of BSRs (capable of sealing) for shearing the drill pipe and tubing in use may be used after conducting a risk assessment in accordance with 6.1.4.\n6.1.3.10 All sealing ram-type preventers shall be equipped with remotely operated locking devices.",
  context_summary: "This clause mandates that all subsea BOP stacks must be Class 5 or greater with dual shear rams and remote locks.",
  synthetic_questions: [
    "What is the minimum classification and ram arrangement for a subsea BOP stack under API 53?",
    "How many sets of shear rams are required on a dynamically positioned subsea BOP stack?",
    "Are remotely operated ram locking devices mandatory on subsea sealing rams?"
  ],
  graph_triplets: [
    {
      subject: { name: "Subsea BOP Stack", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Class 5 Minimum", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Min 1 annular, 2 pipe rams, 2 shear ram sets (1 sealing)" }
    },
    {
      subject: { name: "Subsea Sealing Ram Preventers", type: "Component" },
      relation: "HAS_LIMIT",
      object: { name: "Remotely Operated Locking Devices", type: "Component" },
      edge_metadata: { condition_or_limit: "Mandatory on all sealing rams" }
    }
  ]
});

addChunk({
  clause_id: "6.2.1.2-6.2.1.4",
  section: "Section 6.2.1: Subsea Choke and Kill Lines",
  equipment_type: "Subsea Choke and Kill System",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "6.2.1.2 The choke and kill lines shall be identical in size and pressure rating.\n6.2.1.3 The choke and kill lines shall be a minimum of 3 in. (7.62 cm) ID.\n6.2.1.4 The manifold shall be 3 in. (7.62 cm) ID or larger.",
  context_summary: "This clause requires subsea choke and kill lines to be identical, with a minimum 3 in. ID for lines and manifold.",
  synthetic_questions: [
    "What is the minimum inside diameter for subsea choke and kill lines in API 53?",
    "Can the subsea kill line be smaller in diameter than the subsea choke line?",
    "What is the minimum ID required for a subsea choke manifold?"
  ],
  graph_triplets: [
    {
      subject: { name: "Subsea Choke and Kill Lines", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Identical Size & Pressure Rating", type: "Condition" },
      edge_metadata: { condition_or_limit: "Minimum 3 in. (7.62 cm) ID" }
    },
    {
      subject: { name: "Subsea Choke Manifold", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Manifold ID", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: ">= 3 in. (7.62 cm) ID" }
    }
  ]
});

addChunk({
  clause_id: "6.3.2.1-6.3.4.2",
  section: "Section 6.3: Subsea Emergency Systems",
  equipment_type: "Subsea Control Systems",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "6.3.2.1 An EDS (emergency disconnect sequence) shall be available on all subsea BOP stacks that are run from a dynamically positioned vessel.\n6.3.3.1 Autoshear shall be installed on all subsea BOP stacks.\n6.3.3.2 The autoshear system shall be armed while the BOP stack is latched onto a wellhead.\n6.3.4.1 A deadman system shall be installed on all subsea BOP stacks.\n6.3.4.2 The deadman system shall be armed while the BOP stack is latched onto a wellhead.",
  context_summary: "This clause mandates EDS for dynamically positioned vessels, and requires both Autoshear and Deadman systems to be installed and armed whenever latched to a wellhead.",
  synthetic_questions: [
    "When must the Deadman and Autoshear systems be armed on a subsea BOP stack?",
    "Is an Emergency Disconnect Sequence (EDS) mandatory on dynamically positioned (DP) drillships?",
    "What emergency systems are required on all subsea BOP stacks under API 53?"
  ],
  graph_triplets: [
    {
      subject: { name: "Dynamically Positioned Subsea Stack", type: "Equipment" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Emergency Disconnect Sequence (EDS)", type: "Component" },
      edge_metadata: { condition_or_limit: "Mandatory primary control system" }
    },
    {
      subject: { name: "Subsea BOP Stack (Latched)", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Armed Autoshear and Deadman Systems", type: "Condition" },
      edge_metadata: { condition_or_limit: "Must be armed while latched to wellhead" }
    }
  ]
});

addChunk({
  clause_id: "6.3.5.1-6.3.5.4",
  section: "Section 6.3.5: ROV Intervention",
  equipment_type: "Subsea ROV Intervention",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "6.3.5.1 The BOP stack shall be equipped with ROV intervention equipment that, at a minimum, allows the operation of critical functions (each sealing shear ram close and lock, each non-sealing shear ram close, one pipe ram close and lock, and LMRP connector unlatch).\n6.3.5.2 Hydraulic fluid can be supplied by an ROV, stack-mounted accumulators (which may be a shared system), or an external hydraulic power source that shall be maintained at the well site.\n6.3.5.4 All critical functions shall be fitted with a locking receptacle designed to accept an API 17H hot stab.",
  context_summary: "This clause defines mandatory subsea ROV intervention critical functions and specifies API 17H hot stab locking receptacles.",
  outbound_refs: ["API_17H"],
  synthetic_questions: [
    "What critical subsea BOP functions must be operable via ROV intervention under API 53?",
    "What hot stab specification is required for subsea ROV intervention receptacles?",
    "Can ROV hydraulic fluid be supplied from subsea stack-mounted accumulator bottles?"
  ],
  graph_triplets: [
    {
      subject: { name: "Subsea ROV Intervention", type: "Equipment" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Critical Functions Operation", type: "Condition" },
      edge_metadata: { condition_or_limit: "Close/lock shear rams, non-sealing shear, pipe ram, unlatch LMRP" }
    },
    {
      subject: { name: "ROV Receptacles", type: "Component" },
      relation: "COMPLIES_WITH",
      object: { name: "API 17H Hot Stab Locking Receptacle", type: "Standard_Clause" },
      edge_metadata: { condition_or_limit: "Mandatory on all critical functions" }
    }
  ]
});

addChunk({
  clause_id: "6.4.6.1-6.4.6.2",
  section: "Section 6.4.6: Subsea Response Times",
  equipment_type: "Subsea Control System",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "6.4.6.1 Measurement of closing response time shall begin when the close function is activated at any control panel and shall end when the BOP or valve is closed.\n6.4.6.2 The following response times shall be met by at least one of the surface/subsea power supplies: a) Close each ram BOP in 45 seconds or less; b) Close each annular BOP in 60 seconds or less; c) Unlatch the riser (LMRP) connector in 45 seconds or less; d) Close non-sealing shear rams in 45 seconds or less; e) Response time for choke and kill valves (either open or close) shall not exceed the minimum observed ram close response time.",
  context_summary: "This clause sets maximum allowable response times for subsea ram closure (45s), annular closure (60s), and LMRP unlatch (45s).",
  synthetic_questions: [
    "What is the maximum allowed closing response time for a subsea ram BOP in API 53?",
    "What is the maximum closing time for a subsea annular preventer?",
    "How quickly must a subsea LMRP connector unlatch during an emergency disconnect?"
  ],
  graph_triplets: [
    {
      subject: { name: "Subsea Ram BOP", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Closing Response Time", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "<= 45 seconds" }
    },
    {
      subject: { name: "Subsea Annular BOP", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Closing Response Time", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "<= 60 seconds" }
    },
    {
      subject: { name: "Subsea LMRP Connector", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "Unlatch Response Time", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "<= 45 seconds" }
    }
  ]
});

// =========================================================================
// ANNEX B: MEWSP FORMULAS
// =========================================================================
addTableChunk({
  table_id: "Table B.1",
  table_title: "Surface MEWSP Calculations Given Well and Equipment Data",
  section: "Annex B: Calculations",
  equipment_type: "Shear Ram Actuator",
  markdown_table: `| Actual/Calculated Shear Value | MASP | Shearing Ratio (SR) | Control System Operating Pressure |
| :--- | :--- | :--- | :--- |
| 2174 psig (14.99 MPa) | 5000 psig (34.47 MPa) | 14.64 | 3000 psig (20.68 MPa) |

**With Annular Open:**
MEWSP = actual or calculated shear value = 2174 psig

**With Annular Closed:**
MEWSP = actual or calculated shear + (MASP / SR) = 2174 + (5000 / 14.64) = 2516 psig`,
  extracted_rules: [
    "Under API 53 Table B.1, when shearing with annular open on surface systems, MEWSP equals actual or calculated shear value.",
    "Under API 53 Table B.1, when shearing with annular closed on surface systems, MEWSP equals actual or calculated shear value plus (MASP divided by Shearing Ratio SR).",
    "Under API 53 Table B.1, with 2174 psig base shear, 5000 psig MASP, and SR of 14.64, MEWSP with annular closed is 2516 psig."
  ],
  synthetic_questions: [
    "How is surface MEWSP calculated when shearing drill pipe with the annular preventer closed?",
    "Why must MASP divided by the shearing ratio be added to shear pressure when the annular is closed?",
    "What is the surface MEWSP formula under API Standard 53 Annex B?"
  ],
  graph_triplets: [
    {
      subject: { name: "Surface MEWSP (Annular Closed)", type: "Metric_Limit" },
      relation: "HAS_LIMIT",
      object: { name: "Base Shear + (MASP / SR)", type: "Condition" },
      edge_metadata: { condition_or_limit: "Table B.1 calculation formula" }
    }
  ]
});

addTableChunk({
  table_id: "Table B.2",
  table_title: "Subsea MEWSP Calculations Given Well and Equipment Data",
  section: "Annex B: Calculations",
  equipment_type: "Subsea Shear Ram Actuator",
  markdown_table: `| Actual/Calculated Surface Shear Value | MAWHP at Wellhead | Shearing Ratio (SR) | Mud Hydrostatic Pressure | Control Operating Pressure |
| :--- | :--- | :--- | :--- | :--- |
| 2174 psig (14.99 MPa) | 4000 psig (27.58 MPa) | 14.64 | 2746 psig (18.93 MPa) | 5000 psig (34.47 MPa) |

**With Annular Open:**
MEWSP = surface shear value + (hydrostatic pressure / SR) = 2174 + (2746 / 14.64) = 2361 psig

**With Annular Closed:**
MEWSP = surface shear value + (MAWHP / SR) = 2174 + (4000 / 14.64) = 2447 psig`,
  extracted_rules: [
    "Under API 53 Table B.2, for subsea shearing with annular open, MEWSP equals surface shear value plus (mud weight hydrostatic pressure divided by Shearing Ratio SR).",
    "Under API 53 Table B.2, for subsea shearing with annular closed, MEWSP equals surface shear value plus (MAWHP divided by Shearing Ratio SR).",
    "Under API 53 Table B.2, with 2174 psig surface shear, 4000 psig MAWHP, and SR of 14.64, MEWSP with annular closed is 2447 psig."
  ],
  synthetic_questions: [
    "What is the formula to calculate subsea MEWSP with the annular preventer closed in API 53?",
    "How does mud hydrostatic pressure affect subsea shear pressure when the annular is open?",
    "What example values are demonstrated in API 53 Table B.2 for subsea shear calculations?"
  ],
  graph_triplets: [
    {
      subject: { name: "Subsea MEWSP (Annular Closed)", type: "Metric_Limit" },
      relation: "HAS_LIMIT",
      object: { name: "Surface Shear + (MAWHP / SR)", type: "Condition" },
      edge_metadata: { condition_or_limit: "Table B.2 calculation formula" }
    }
  ]
});

// =========================================================================
// ANNEX C: TESTING TABLES (C.1, C.2, C.4, C.5, C.7, C.8, C.11, C.12, C.13)
// =========================================================================
addTableChunk({
  table_id: "Table C.2",
  table_title: "Subsequent Operational Function Testing, Surface BOP Stacks",
  section: "Annex C: Testing",
  equipment_type: "Surface BOP Stack",
  markdown_table: `| System/Component | Function Test Description | Test Acceptance Criteria | Frequency |
| :--- | :--- | :--- | :--- |
| Dedicated emergency shear accumulators | Drawdown test: isolate charging system, discharge volume of greatest consuming mode | Accumulator pressure greater than MOP to secure the well | Not to exceed 180 days |
| BOP rams, annulars, choke and kill valves (excluding shear rams) | Function tested from one designated control station (alternating stations) | Intended operation verified; response times meet 5.3.6.2; volume counts within criteria | Not to exceed 7 days |
| Casing shear rams, BSRs, and blind rams | Function tested from one designated control station (alternating stations) | Intended operation verified; response times meet 5.3.6.2; volume counts within criteria | Not to exceed 21 days |
| High-pressure CSR and BSR close circuits | Function tested from one designated control station | Intended operation verified; response times meet 5.3.6.2 | Not to exceed 90 days |
| Main accumulator system & HPU pumps | Drawdown tested per 5.3.14; recharge timed | Final pressure > MOP; system RWP achieved within 15 minutes | Not to exceed 180 days |
| Drill Floor Safety Valves | Function test | Verification of intended operation | Daily |
| Adjustable chokes | Function test | Verification of intended operation | Daily |`,
  extracted_rules: [
    "Under API 53 Table C.2, operational function testing of surface BOP pipe rams, annulars, and choke/kill valves shall not exceed 7 days frequency.",
    "Under API 53 Table C.2, function testing of casing shear rams, BSRs, and blind rams shall not exceed 21 days frequency.",
    "Under API 53 Table C.2, high-pressure casing shear ram and high-pressure BSR close circuits must be tested at a frequency not to exceed 90 days.",
    "Under API 53 Table C.2, dedicated emergency shear accumulator drawdown test and main accumulator drawdown test shall not exceed 180 days frequency.",
    "Under API 53 Table C.2, drill floor safety valves and adjustable chokes must undergo operational function testing daily.",
    "Under API 53 Table C.2, HPU pumps must recharge the main accumulator system from drawdown to system RWP within 15 minutes."
  ],
  synthetic_questions: [
    "What is the maximum allowed interval between operational function tests for surface pipe rams and annulars in API 53?",
    "How often must blind shear rams (BSRs) be function tested on a surface BOP stack?",
    "What is the test frequency for drill floor safety valves and adjustable chokes under Table C.2?"
  ],
  graph_triplets: [
    {
      subject: { name: "Surface BOP Pipe Rams & Annulars", type: "Equipment" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "7-Day Function Test", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Frequency not to exceed 7 days" }
    },
    {
      subject: { name: "Surface Blind Shear Rams (BSR)", type: "Component" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "21-Day Function Test", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Frequency not to exceed 21 days" }
    },
    {
      subject: { name: "Drill Floor Safety Valves", type: "Equipment" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Daily Function Test", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Daily testing mandatory" }
    }
  ]
});

addTableChunk({
  table_id: "Table C.5",
  table_title: "Subsequent Operational Pressure Testing, Surface BOP Stacks",
  section: "Annex C: Testing",
  equipment_type: "Surface BOP Stack",
  markdown_table: `| Component to be Pressure Tested | Low Pressure (psig / MPa) | High Pressure | Frequency |
| :--- | :--- | :--- | :--- |
| Annular preventer | 250–350 (1.72–2.41) | MASP for hole section or 70% annular RWP, whichever lower | Not to exceed 21 days |
| BOP side outlet valves above pipe rams (wellbore side) | 250–350 (1.72–2.41) | MASP for hole section or 70% annular RWP, whichever lower | Not to exceed 21 days |
| Fixed and variable bore pipe ram preventers | 250–350 (1.72–2.41) | MASP for the hole section | Not to exceed 21 days |
| Choke and kill line valves below pipe rams | 250–350 (1.72–2.41) | MASP for the hole section | Not to exceed 21 days |
| Choke manifold upstream of chokes | 250–350 (1.72–2.41) | MASP for the hole section | Not to exceed 21 days |
| Choke manifold downstream of chokes | 250–350 (1.72–2.41) | RWP of valves/lines or MASP for hole section, whichever lower | Not to exceed 21 days |
| Kelly, kelly valves, drill pipe safety valves, IBOPs | 250–350 (1.72–2.41) | MASP for the hole section | Not to exceed 21 days |
| Blind and BSR preventers | 250–350 (1.72–2.41) | Casing test pressure | At casing points |

*Note: Pressure test evaluation periods shall be minimum of 5 minutes with no visible leaks and stable pressure.*`,
  extracted_rules: [
    "Under API 53 Table C.5, operational pressure test frequency for surface BOP rams, annulars, valves, and choke manifolds shall not exceed 21 days.",
    "Under API 53 Table C.5, low-pressure testing must be conducted between 250 and 350 psig (1.72 to 2.41 MPa) for a minimum 5-minute evaluation period.",
    "Under API 53 Table C.5, annular preventer high-pressure test is MASP for the hole section or 70% of annular RWP, whichever is lower.",
    "Under API 53 Table C.5, ram preventers and choke manifold components upstream of chokes must be high-pressure tested to the MASP for the hole section.",
    "Under API 53 Table C.5, blind and blind shear rams must be tested to the casing test pressure at casing points.",
    "Under API 53 Table C.5, all pressure test evaluation periods must be held for a minimum of 5 minutes with zero visible leaks."
  ],
  synthetic_questions: [
    "What is the maximum allowable interval between subsequent operational pressure tests on a surface BOP stack?",
    "What is the high-pressure test value for an annular preventer under Table C.5?",
    "What is the required test pressure and duration for low-pressure BOP testing in Table C.5?"
  ],
  graph_triplets: [
    {
      subject: { name: "Surface BOP Stack Operational Pressure Test", type: "Inspection_Method" },
      relation: "HAS_LIMIT",
      object: { name: "21-Day Maximum Interval", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Frequency not to exceed 21 days" }
    },
    {
      subject: { name: "Surface Annular Preventer", type: "Equipment" },
      relation: "HAS_LIMIT",
      object: { name: "MASP or 70% Annular RWP", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Whichever is lower for high-pressure test" }
    },
    {
      subject: { name: "Surface Pressure Test Duration", type: "Inspection_Method" },
      relation: "HAS_LIMIT",
      object: { name: "5 Minutes Minimum Stable Pressure", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "No visible leaks allowed" }
    }
  ]
});

addTableChunk({
  table_id: "Table C.9",
  table_title: "Subsequent Operational Function Testing, Subsea BOP Stacks",
  section: "Annex C: Testing",
  equipment_type: "Subsea BOP Stack",
  markdown_table: `| System/Component | Function Test Description | Test Acceptance Criteria | Frequency |
| :--- | :--- | :--- | :--- |
| Acoustic | Battery check | Verification of communication | Not to exceed 21 days |
| Dedicated emergency shear accumulators | Drawdown test: isolate charging system, discharge volume of greatest mode | Accumulator pressure greater than MOP to secure the well | Not to exceed 180 days |
| BOP rams, annulars, choke and kill valves | Function tested through one pod from designated control station (alternating pods) | Intended operation verified; response times meet 6.4.6.2; volume counts within criteria | Not to exceed 7 days |
| Casing shear rams and BSRs | Function tested through one pod from designated control station (alternating pods) | Intended operation verified; response times meet 6.4.6.2 | Not to exceed 21 days |
| High-pressure casing shear ram & BSR close circuit | Function tested through one pod from designated control station (alternating pods) | Intended operation verified; response times meet 6.4.6.2 | Not to exceed 90 days |
| Main accumulator system & HPU pumps | Drawdown tested per 6.4.15; timed recharging to RWP | Final pressure > MOP; system RWP achieved within 15 minutes | Not to exceed 180 days |
| Drill Floor Safety Valves | Function test | Verification of intended operation | Daily |
| Adjustable chokes | Function test | Verification of intended operation | Daily |`,
  extracted_rules: [
    "Under API 53 Table C.9, subsea BOP rams, annulars, and choke/kill valves must be function tested alternating between control pods at a frequency not to exceed 7 days.",
    "Under API 53 Table C.9, subsea casing shear rams and BSRs must be function tested at a frequency not to exceed 21 days.",
    "Under API 53 Table C.9, subsea acoustic system communication and battery checks shall not exceed 21 days frequency.",
    "Under API 53 Table C.9, subsea high-pressure casing shear ram and BSR close circuits must be function tested at a frequency not to exceed 90 days.",
    "Under API 53 Table C.9, dedicated emergency shear accumulator drawdown tests shall not exceed 180 days frequency."
  ],
  synthetic_questions: [
    "How often must subsea BOP rams and annulars be function tested alternating between pods in API 53?",
    "What is the test frequency for subsea acoustic control system battery checks under Table C.9?",
    "How often must subsea casing shear rams and BSRs be function tested on the seabed?"
  ],
  graph_triplets: [
    {
      subject: { name: "Subsea BOP Rams & Annulars", type: "Equipment" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "7-Day Pod Alternating Function Test", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Frequency not to exceed 7 days" }
    },
    {
      subject: { name: "Subsea Acoustic System", type: "Equipment" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "21-Day Battery & Comm Check", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Frequency not to exceed 21 days" }
    }
  ]
});

addTableChunk({
  table_id: "Table C.13",
  table_title: "Subsequent Operational Pressure Testing, Subsea BOP Stacks",
  section: "Annex C: Testing",
  equipment_type: "Subsea BOP Stack",
  markdown_table: `| Component to be Pressure Tested | Low Pressure (psig / MPa) | High Pressure | Frequency |
| :--- | :--- | :--- | :--- |
| Annular preventer | 250–350 (1.72–2.41) | MAWHP or 70% annular RWP, whichever lower | Not to exceed 21 days |
| BOP side outlet valves above pipe rams (wellbore side) | 250–350 (1.72–2.41) | MAWHP or 70% annular RWP, whichever lower | Not to exceed 21 days |
| Fixed and variable bore pipe ram preventers | 250–350 (1.72–2.41) | MAWHP for the hole section | Not to exceed 21 days |
| Choke and kill line valves below pipe rams | 250–350 (1.72–2.41) | MAWHP for the hole section | Not to exceed 21 days |
| Choke manifold upstream of chokes | 250–350 (1.72–2.41) | MAWHP for the hole section | Not to exceed 21 days |
| Choke manifold downstream of chokes | 250–350 (1.72–2.41) | RWP of valves/lines or MAWHP for hole section, whichever lower | Not to exceed 21 days |
| Kelly, kelly valves, drill pipe safety valves, IBOPs | 250–350 (1.72–2.41) | MAWHP for the hole section | Not to exceed 21 days |
| Blind shear ram (BSR) preventers | 250–350 (1.72–2.41) | Casing test pressure | At casing points |

*Note: Pressure test evaluation periods shall be minimum of 5 minutes with no visible leaks and stable pressure.*`,
  extracted_rules: [
    "Under API 53 Table C.13, subsea operational pressure test frequency for rams, annulars, valves, and choke manifold shall not exceed 21 days.",
    "Under API 53 Table C.13, subsea low-pressure test must be held between 250 and 350 psig (1.72 to 2.41 MPa) for a minimum of 5 minutes.",
    "Under API 53 Table C.13, subsea annular high-pressure test value is MAWHP or 70% of annular RWP, whichever is lower.",
    "Under API 53 Table C.13, subsea pipe rams and choke manifold upstream of chokes must be tested to MAWHP for the hole section.",
    "Under API 53 Table C.13, BSR preventers are tested to casing test pressure at casing points."
  ],
  synthetic_questions: [
    "What is the maximum allowed time between subsequent pressure tests on a subsea BOP stack?",
    "What is the high-pressure test value for a subsea annular preventer under Table C.13?",
    "How long must subsea BOP pressure test evaluation periods be held?"
  ],
  graph_triplets: [
    {
      subject: { name: "Subsea BOP Stack Pressure Test", type: "Inspection_Method" },
      relation: "HAS_LIMIT",
      object: { name: "21-Day Maximum Frequency", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Not to exceed 21 days" }
    },
    {
      subject: { name: "Subsea Annular High Pressure Test", type: "Inspection_Method" },
      relation: "HAS_LIMIT",
      object: { name: "MAWHP or 70% Annular RWP", type: "Metric_Limit" },
      edge_metadata: { condition_or_limit: "Whichever is lower" }
    }
  ]
});

// =========================================================================
// ANNEX D: FAILURE REPORTING
// =========================================================================
addChunk({
  clause_id: "D.1.2-D.1.3",
  section: "Annex D: Failure Reporting",
  equipment_type: "Failure Reporting System",
  normative_level: "Mandatory (Shall/Must)",
  raw_text: "D.1.2 The failure report shall include, as a minimum: a) The name of the equipment owner; b) The name and location of the rig; c) The name of the equipment owner’s primary contact; d) A reference number for the report; e) A clear concise description of the event; f) A clear description of the component concerned, including part number, serial number, size, and pressure ratings; g) The root cause if the equipment owner’s SME can confidently state the root cause of the event.\nD.1.3 An RCFA (root cause failure analysis) shall be conducted when: a) There is a loss of a well barrier; b) There is an unplanned BOP/LMRP recovery; c) The failure is classified as reoccurring; d) The equipment owner’s SME is not able to confidently determine the cause.",
  context_summary: "This clause sets mandatory failure reporting contents and defines the 4 conditions requiring a Root Cause Failure Analysis (RCFA).",
  synthetic_questions: [
    "What four conditions mandate a Root Cause Failure Analysis (RCFA) under API 53 Annex D?",
    "Is an RCFA required if there is an unplanned recovery of a subsea BOP or LMRP?",
    "What minimum information must be included in a well control equipment failure report?"
  ],
  graph_triplets: [
    {
      subject: { name: "Root Cause Failure Analysis (RCFA)", type: "Inspection_Method" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Loss of Well Barrier", type: "Condition" },
      edge_metadata: { condition_or_limit: "Mandatory trigger for RCFA" }
    },
    {
      subject: { name: "Root Cause Failure Analysis (RCFA)", type: "Inspection_Method" },
      relation: "REQUIRES_INSPECTION",
      object: { name: "Unplanned BOP/LMRP Recovery", type: "Condition" },
      edge_metadata: { condition_or_limit: "Mandatory trigger for RCFA" }
    }
  ]
});

// Export to .backups/api_53_v2_agentic_enriched.json
const outDir = path.join(__dirname, '../.backups');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
const targetFile = path.join(outDir, 'api_53_v2_agentic_enriched.json');
fs.writeFileSync(targetFile, JSON.stringify(chunks, null, 2), 'utf8');

console.log(`\n================================================================`);
console.log(`🚀 AGENTIC CORPUS GENERATION COMPLETE FOR API STANDARD 53!`);
console.log(`Total Chunks Generated: ${chunks.length}`);
console.log(`Table Chunks: ${chunks.filter(c => c.is_table).length}`);
console.log(`Clause Chunks: ${chunks.filter(c => !c.is_table).length}`);
console.log(`Target Output: ${targetFile}`);
console.log(`Average Chunk Length: ${Math.round(chunks.reduce((acc, c) => acc + c.context_prepended_text.length, 0) / chunks.length)} chars`);
console.log(`Max Chunk Length: ${Math.max(...chunks.map(c => c.context_prepended_text.length))} chars (target: < 2000 chars)`);
console.log(`================================================================\n`);
