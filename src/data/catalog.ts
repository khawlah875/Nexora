import type {
  CompanyPrinciple,
  DivisionProfile,
  GlobalOffice,
  LeaderProfile,
  Product,
  ProductSpec,
} from '../types/nexora';

export const BRAND_ASSETS = {
  heroMonolith: '/src/assets/images/hero_nexora_monolith_1798208736229.jpg',
  divisionAi: '/src/assets/images/division_nexora_ai_1798208735998.jpg',
  divisionProductivity: '/src/assets/images/division_nexora_productivity_1798208738132.jpg',
  divisionCreative: '/src/assets/images/division_nexora_creative_1798208738798.jpg',
  divisionLearning: '/src/assets/images/division_nexora_learning_1798208737663.jpg',
  aboutHq: '/src/assets/images/about_nexora_hq_1798208740068.jpg',
} as const;

export const COMPANY_METRICS: ProductSpec[] = [
  { label: 'Global offices', value: '5' },
  { label: 'Enterprise organizations', value: '420+' },
  { label: 'Countries served', value: '68' },
  { label: 'Research & engineering patents', value: '114' },
];

export const PRODUCTS: Product[] = [
  {
    id: 'axon-engine',
    code: 'NX-AI-01',
    name: 'Axon Engine',
    division: 'ai',
    category: 'Inference Infrastructure',
    tagline: 'Low-latency reasoning and multimodal model routing built for sovereign enterprise clouds.',
    description:
      'Axon Engine unifies model execution, adaptive caching, and regional data residency in one deterministic runtime. Teams route workloads across foundation and specialized models based on accuracy, latency, and cost thresholds without rewriting application code.',
    audience: ['Enterprise', 'Developers'],
    deployment: ['Private Cloud', 'On-Premise', 'Hybrid'],
    startingPrice: '$2,400',
    billingNote: 'per month, dedicated cluster',
    featured: true,
    releaseYear: 2026,
    image: BRAND_ASSETS.divisionAi,
    visualVariant: 'matrix',
    capabilities: [
      'Deterministic policy-based routing across multiple model families',
      'Sub-120ms median time-to-first-token on warm European and APAC nodes',
      'Hardware-backed tenant isolation with full audit logging',
      'Open REST and gRPC contracts designed for server-side orchestration',
    ],
    specs: [
      { label: 'Median first token', value: '84 ms' },
      { label: 'Throughput ceiling', value: '12,000 req/s' },
      { label: 'Context window', value: '256k tokens' },
      { label: 'Availability SLA', value: '99.98%' },
    ],
    useCases: [
      'Regulated financial document analysis inside private networks',
      'Real-time multilingual technical support routing',
      'Engineering code review pipelines with strict zero-retention rules',
    ],
  },
  {
    id: 'meridian-agents',
    code: 'NX-AI-02',
    name: 'Meridian Agents',
    division: 'ai',
    category: 'Workflow Orchestration',
    tagline: 'Supervised multi-step agents connected directly to enterprise databases and internal APIs.',
    description:
      'Meridian Agents turns operational runbooks into auditable execution graphs. Every tool call runs with explicit permission scopes, human-in-the-loop checkpoints, and structured fallback logic so critical business processes never drift.',
    audience: ['Enterprise', 'Teams'],
    deployment: ['Cloud', 'Private Cloud', 'Hybrid'],
    startingPrice: '$1,150',
    billingNote: 'per month, up to 25 active flows',
    featured: true,
    releaseYear: 2026,
    image: BRAND_ASSETS.divisionAi,
    visualVariant: 'orbit',
    capabilities: [
      'Typed tool schemas with role-based execution permissions',
      'Interactive replay traces showing every retrieval and API decision',
      'Configurable approval gates for financial or customer-facing actions',
      'Scheduled batch execution and event-driven webhook triggers',
    ],
    specs: [
      { label: 'Native connectors', value: '90+' },
      { label: 'Replay retention', value: '365 days' },
      { label: 'Approval latency', value: 'Real-time' },
      { label: 'Compliance posture', value: 'SOC 2 Type II' },
    ],
    useCases: [
      'Automated procurement triage and vendor contract verification',
      'Incident enrichment across telemetry, ticketing, and deployment logs',
      'Executive briefing compilation from internal BI warehouses',
    ],
  },
  {
    id: 'verity-guard',
    code: 'NX-AI-03',
    name: 'Verity Guard',
    division: 'ai',
    category: 'Safety & Governance',
    tagline: 'Continuous evaluation, red-teaming, and policy enforcement for production AI systems.',
    description:
      'Verity Guard monitors model inputs and outputs across every deployment environment. It blocks sensitive data exposure, measures factual grounding against verified corpora, and compiles regulator-ready documentation automatically.',
    audience: ['Enterprise', 'Developers'],
    deployment: ['Cloud', 'Private Cloud', 'On-Premise'],
    startingPrice: '$890',
    billingNote: 'per month, up to 10M evaluations',
    featured: false,
    releaseYear: 2025,
    image: BRAND_ASSETS.divisionAi,
    visualVariant: 'lattice',
    capabilities: [
      'Automated PII, credential, and IP leakage redaction before egress',
      'Regression benchmark suites run on every prompt or model update',
      'EU AI Act and ISO 42001 evidence export templates',
      'Zero-impact inline proxy mode with sub-15ms overhead',
    ],
    specs: [
      { label: 'Inspection overhead', value: '11 ms' },
      { label: 'Policy rulesets', value: '140 built-in' },
      { label: 'Detection languages', value: '38' },
      { label: 'Audit export format', value: 'JSON / PDF' },
    ],
    useCases: [
      'Banking compliance review before customer chatbot deployment',
      'Healthcare documentation verification against source records',
      'Continuous model drift detection across regional subsidiaries',
    ],
  },
  {
    id: 'cadence-workspace',
    code: 'NX-PR-01',
    name: 'Cadence Workspace',
    division: 'productivity',
    category: 'Executive Operations',
    tagline: 'A unified command environment connecting strategic goals, decisions, and team execution.',
    description:
      'Cadence Workspace replaces fragmented status meetings and disconnected trackers with a calm, structured operating rhythm. Teams map quarterly initiatives directly to live deliverables, assign clear owners, and maintain permanent decision logs.',
    audience: ['Enterprise', 'Teams'],
    deployment: ['Cloud', 'Private Cloud'],
    startingPrice: '$18',
    billingNote: 'per member, per month',
    featured: true,
    releaseYear: 2026,
    image: BRAND_ASSETS.divisionProductivity,
    visualVariant: 'horizon',
    capabilities: [
      'Structured initiative trees linking board objectives to weekly sprints',
      'Timestamped decision records tied to owners and supporting artifacts',
      'Cross-timezone digest summaries with quiet-hours enforcement',
      'Granular workspace permissions for external advisors and partners',
    ],
    specs: [
      { label: 'Sync protocol', value: 'Real-time CRDT' },
      { label: 'SSO support', value: 'SAML / OIDC' },
      { label: 'Offline resilience', value: 'Full local cache' },
      { label: 'External guests', value: 'Unlimited' },
    ],
    useCases: [
      'Quarterly operating reviews across distributed global leadership',
      'M&A integration tracking with strict document compartmentalization',
      'Multi-region product launch coordination',
    ],
  },
  {
    id: 'vector-docs',
    code: 'NX-PR-02',
    name: 'Vector Docs',
    division: 'productivity',
    category: 'Knowledge Architecture',
    tagline: 'Structured technical specifications, meeting briefs, and living manuals designed for clarity.',
    description:
      'Vector Docs combines keyboard-first writing with versioned knowledge graphs. Engineers, lawyers, and product leads co-author living specifications with inline data tables, review workflows, and instant citation search across thousands of pages.',
    audience: ['Teams', 'Developers', 'Individual'],
    deployment: ['Cloud', 'Private Cloud', 'Hybrid'],
    startingPrice: '$12',
    billingNote: 'per member, per month',
    featured: false,
    releaseYear: 2026,
    image: BRAND_ASSETS.divisionProductivity,
    visualVariant: 'lattice',
    capabilities: [
      'Bi-directional linking across specifications, roadmaps, and code repos',
      'Git-inspired branching and formal sign-off for regulated SOPs',
      'Instant semantic and exact-match search across entire archives',
      'Clean PDF, Markdown, and publication-grade print export',
    ],
    specs: [
      { label: 'Search index latency', value: '45 ms' },
      { label: 'Version history', value: 'Unlimited' },
      { label: 'Max doc size', value: '100 MB' },
      { label: 'Import formats', value: '14 types' },
    ],
    useCases: [
      'Architecture decision records (ADRs) for engineering organizations',
      'Standard operating procedures with scheduled annual review cycles',
      'Cross-functional product requirement libraries',
    ],
  },
  {
    id: 'ledger-ops',
    code: 'NX-PR-03',
    name: 'Ledger Ops',
    division: 'productivity',
    category: 'Resource Planning',
    tagline: 'Precision capacity modeling, budget forecasting, and vendor accountability in one view.',
    description:
      'Ledger Ops brings financial discipline to operational planning. Finance and engineering directors model headcount scenarios, software spend, and project margins side by side using real-time accounting feeds.',
    audience: ['Enterprise', 'Teams'],
    deployment: ['Cloud', 'Private Cloud'],
    startingPrice: '$640',
    billingNote: 'per month, organization license',
    featured: false,
    releaseYear: 2025,
    image: BRAND_ASSETS.divisionProductivity,
    visualVariant: 'monolith',
    capabilities: [
      'Multi-currency budget consolidation across international entities',
      'Scenario sliders modeling hiring pace, cloud usage, and margin impact',
      'Automated vendor renewal alerts and seat-utilization audits',
      'Board-ready variance reports updated daily from ERP connectors',
    ],
    specs: [
      { label: 'Currencies supported', value: '160+' },
      { label: 'ERP integrations', value: '24 native' },
      { label: 'Forecast horizon', value: '5 years' },
      { label: 'Encryption', value: 'AES-256' },
    ],
    useCases: [
      'Global SaaS rationalization and procurement governance',
      'Quarterly headcount and R&D capital allocation modeling',
      'Client-level profitability tracking for consulting groups',
    ],
  },
  {
    id: 'aperture-studio',
    code: 'NX-CR-01',
    name: 'Aperture Studio',
    division: 'creative',
    category: 'Design Systems',
    tagline: 'Collaborative layout, typography, and motion system software built for flagship brands.',
    description:
      'Aperture Studio connects visual direction directly to production engineering tokens. Art directors define fluid grids, color architectures, and micro-interaction curves once—and publish synchronized kits to web, mobile, and broadcast teams.',
    audience: ['Teams', 'Individual', 'Enterprise'],
    deployment: ['Cloud', 'Hybrid'],
    startingPrice: '$29',
    billingNote: 'per creator, per month',
    featured: true,
    releaseYear: 2026,
    image: BRAND_ASSETS.divisionCreative,
    visualVariant: 'prism',
    capabilities: [
      'Live design token synchronization to CSS variables, iOS, and Android',
      'Precision variable-font and optical grid control on infinite canvases',
      'Interactive motion timeline using physics-calibrated easing curves',
      'Non-destructive component overrides across multi-brand portfolios',
    ],
    specs: [
      { label: 'Color pipeline', value: '16-bit Display P3' },
      { label: 'Canvas refresh', value: '120 Hz' },
      { label: 'Token formats', value: 'W3C DTCG' },
      { label: 'Export fidelity', value: 'SVG / React / Swift' },
    ],
    useCases: [
      'Global brand identity governance across regional marketing teams',
      'Digital product design systems with strict accessibility checks',
      'Interactive keynote and launch presentation production',
    ],
  },
  {
    id: 'monolith-render',
    code: 'NX-CR-02',
    name: 'Monolith Render',
    division: 'creative',
    category: 'Spatial Visualization',
    tagline: 'Physically accurate 3D product rendering and architectural visualization at cloud scale.',
    description:
      'Monolith Render delivers studio-grade ray tracing without local workstation bottlenecks. Industrial designers and architectural practices upload CAD or USD scenes, apply calibrated material libraries, and output 8K stills or sequences in minutes.',
    audience: ['Enterprise', 'Teams', 'Individual'],
    deployment: ['Cloud', 'Private Cloud'],
    startingPrice: '$55',
    billingNote: 'per seat + compute credits',
    featured: false,
    releaseYear: 2026,
    image: BRAND_ASSETS.divisionCreative,
    visualVariant: 'monolith',
    capabilities: [
      'Spectral light simulation with brushed metal, glass, and stone shaders',
      'Native OpenUSD, STEP, Rhino, and Blender scene ingestion',
      'Distributed frame rendering across multi-GPU regional clusters',
      'Client review links with frame-accurate exposure and angle annotations',
    ],
    specs: [
      { label: 'Max output', value: '8K HDR EXR' },
      { label: 'Shader library', value: '480 materials' },
      { label: 'Scene format', value: 'OpenUSD native' },
      { label: 'GPU acceleration', value: 'Multi-node' },
    ],
    useCases: [
      'Consumer hardware launch photography prior to tooling completion',
      'Architectural competition visualizations and daylight studies',
      'Automotive interior material and lighting validation',
    ],
  },
  {
    id: 'harmonic-audio',
    code: 'NX-CR-03',
    name: 'Harmonic Audio',
    division: 'creative',
    category: 'Acoustic Design',
    tagline: 'Spatial sound mastering, sonic branding, and broadcast post-production tooling.',
    description:
      'Harmonic Audio pairs surgical spectral editing with spatial room calibration. Film composers, podcast networks, and hardware acoustic engineers mix, restore, and deliver broadcast-compliant masters from a single distraction-free interface.',
    audience: ['Teams', 'Individual'],
    deployment: ['Cloud', 'On-Premise'],
    startingPrice: '$24',
    billingNote: 'per creator, per month',
    featured: false,
    releaseYear: 2025,
    image: BRAND_ASSETS.divisionCreative,
    visualVariant: 'orbit',
    capabilities: [
      'Adaptive dialogue isolation and acoustic room resonance suppression',
      'Object-based spatial panning compliant with Dolby Atmos and binaural delivery',
      'Automated loudness normalization for cinema, broadcast, and streaming',
      'Real-time remote listening sessions with lossless 24-bit streaming',
    ],
    specs: [
      { label: 'Sample rate', value: 'Up to 192 kHz' },
      { label: 'Bit depth', value: '32-bit float' },
      { label: 'Remote latency', value: '28 ms' },
      { label: 'Delivery presets', value: 'ITU-R BS.1770' },
    ],
    useCases: [
      'Product launch films and sonic identity development',
      'Multilingual documentary post-production and mastering',
      'Hardware chime and cockpit alert acoustic tuning',
    ],
  },
  {
    id: 'savant-labs',
    code: 'NX-LN-01',
    name: 'Savant Labs',
    division: 'learning',
    category: 'Technical Mastery',
    tagline: 'Hands-on browser sandboxes for applied engineering, data architecture, and AI systems.',
    description:
      'Savant Labs moves technical education beyond passive video courses. Engineers and university cohorts work inside isolated cloud environments featuring real repositories, performance profilers, and guided architectural reviews.',
    audience: ['Enterprise', 'Developers', 'Individual'],
    deployment: ['Cloud', 'Private Cloud'],
    startingPrice: '$39',
    billingNote: 'per learner, per month',
    featured: true,
    releaseYear: 2026,
    image: BRAND_ASSETS.divisionLearning,
    visualVariant: 'matrix',
    capabilities: [
      'Instant ephemeral Linux, GPU, and distributed cluster lab environments',
      'Scenario-based debugging challenges drawn from real production incidents',
      'Detailed skill-progression graphs across engineering competencies',
      'LMS integration via LTI 1.3 for enterprise academies and universities',
    ],
    specs: [
      { label: 'Lab boot time', value: '6 seconds' },
      { label: 'Active tracks', value: '64 curricula' },
      { label: 'Protocol support', value: 'LTI 1.3 / SCORM' },
      { label: 'Languages', value: '12 localized' },
    ],
    useCases: [
      'Enterprise upskilling for cloud-native and AI engineering teams',
      'Technical onboarding accelerators reducing ramp-up time',
      'University computer science capstone environments',
    ],
  },
  {
    id: 'atelier-curriculum',
    code: 'NX-LN-02',
    name: 'Atelier Curriculum',
    division: 'learning',
    category: 'Program Authoring',
    tagline: 'Editorial course publishing and cohort management for global academies and institutions.',
    description:
      'Atelier Curriculum gives instructional designers the craft of a modern publishing house. Build structured learning pathways combining interactive readings, video chapters, peer critiques, and scheduled live seminars.',
    audience: ['Enterprise', 'Teams'],
    deployment: ['Cloud', 'Private Cloud'],
    startingPrice: '$490',
    billingNote: 'per month, up to 500 learners',
    featured: false,
    releaseYear: 2025,
    image: BRAND_ASSETS.divisionLearning,
    visualVariant: 'horizon',
    capabilities: [
      'Modular syllabus builder with prerequisite logic and cohort pacing',
      'Clean editorial reading mode optimized for desktop and tablet study',
      'Facilitator dashboards highlighting learners who need timely feedback',
      'Branded domain publishing and verifiable completion credentials',
    ],
    specs: [
      { label: 'Cohort capacity', value: '10,000+ seats' },
      { label: 'Credential standard', value: 'Open Badges 3.0' },
      { label: 'Accessibility', value: 'WCAG 2.2 AA' },
      { label: 'Video adaptive', value: '4K HLS' },
    ],
    useCases: [
      'Executive education programs at international business schools',
      'Customer certification academies for B2B software platforms',
      'Internal leadership development tracks',
    ],
  },
  {
    id: 'compass-assessments',
    code: 'NX-LN-03',
    name: 'Compass Assessments',
    division: 'learning',
    category: 'Capability Verification',
    tagline: 'Rubric-based skill evaluations and practical certification workflows built for fairness.',
    description:
      'Compass Assessments replaces fragile multiple-choice quizzes with structured practical evaluations. Organizations define transparent grading rubrics, coordinate blind peer reviews, and issue auditable competency certificates.',
    audience: ['Enterprise', 'Teams', 'Developers'],
    deployment: ['Cloud', 'Private Cloud', 'Hybrid'],
    startingPrice: '$320',
    billingNote: 'per month, institutional tier',
    featured: false,
    releaseYear: 2026,
    image: BRAND_ASSETS.divisionLearning,
    visualVariant: 'prism',
    capabilities: [
      'Multi-criteria rubric scoring with inter-rater calibration alerts',
      'Cryptographically signed certificates verifiable by third parties',
      'Anonymized review queues eliminating evaluator bias',
      'Cohort readiness reports aligned to internal career frameworks',
    ],
    specs: [
      { label: 'Rubric dimensions', value: 'Unlimited' },
      { label: 'Verification method', value: 'Signed URL' },
      { label: 'Audit retention', value: '7 years' },
      { label: 'API export', value: 'REST / CSV' },
    ],
    useCases: [
      'Engineering promotion readiness and technical architecture reviews',
      'Professional licensing and continuing education exams',
      'Partner implementation specialist certification',
    ],
  },
];

export const DIVISIONS: DivisionProfile[] = [
  {
    id: 'ai',
    route: 'ai',
    name: 'NEXORA AI',
    shortName: 'AI',
    headline: 'Deterministic intelligence engineered for mission-critical systems.',
    subheadline:
      'Sovereign inference infrastructure, supervised multi-step agents, and continuous governance built for organizations that cannot compromise on control.',
    summary:
      'Enterprise inference, orchestration, and safety systems designed for private clouds and high-assurance environments.',
    image: BRAND_ASSETS.divisionAi,
    heroCaption: 'Neural computing architecture — Zurich & Tokyo Research Labs',
    keyMetrics: [
      { label: 'Median first token', value: '84 ms' },
      { label: 'Private cloud regions', value: '18' },
      { label: 'Daily evaluations', value: '42M+' },
      { label: 'Zero data retention', value: 'Enforced' },
    ],
    capabilities: [
      {
        index: '01.',
        title: 'Sovereign Model Execution',
        description:
          'Deploy specialized and frontier models inside regional virtual private clouds or air-gapped on-premise clusters with strict residency guarantees.',
        outcome: 'Eliminates cross-border data exposure for regulated sectors.',
      },
      {
        index: '02.',
        title: 'Policy-Driven Orchestration',
        description:
          'Route prompts automatically by complexity, latency ceiling, and cost policy while maintaining full fallback resilience across compute providers.',
        outcome: 'Reduces inference expenditure by up to 38% without quality loss.',
      },
      {
        index: '03.',
        title: 'Human-Supervised Agents',
        description:
          'Connect AI workflows directly to ERP, CRM, and internal engineering APIs behind explicit permission boundaries and approval checkpoints.',
        outcome: 'Accelerates multi-step operational queues with full traceability.',
      },
      {
        index: '04.',
        title: 'Continuous Governance',
        description:
          'Audit every input, citation, and response against automated policy rulesets, PII redaction filters, and regression evaluation suites.',
        outcome: 'Maintains regulator-ready compliance documentation continuously.',
      },
    ],
    interactiveSectionTitle: 'Architecture Lifecycle',
    interactiveSectionSubtitle:
      'Inspect how every layer of the NEXORA AI stack coordinates from raw request to verified output.',
    interactiveTabs: [
      {
        id: 'inference',
        label: 'Inference',
        title: 'Low-Latency Sovereign Runtime',
        summary:
          'Requests enter regional gateways where semantic caching and adaptive batching minimize compute overhead while preserving strict tenant isolation.',
        highlights: [
          'Dedicated GPU pools with predictable P99 latency envelopes',
          'Seamless hot-swapping between open-weight and proprietary models',
          'Prepared server-side REST and gRPC adapters for zero client key exposure',
        ],
        metrics: [
          { label: 'P50 latency', value: '84 ms' },
          { label: 'P99 ceiling', value: '240 ms' },
          { label: 'Isolation tier', value: 'Hardware' },
        ],
      },
      {
        id: 'reasoning',
        label: 'Reasoning',
        title: 'Grounded Multi-Step Execution',
        summary:
          'Complex prompts decompose into verifiable tool calls referencing private indices, structured SQL views, and domain knowledge bases.',
        highlights: [
          'Source citations attached to every synthesized assertion',
          'Deterministic JSON schema validation for downstream microservices',
          'Configurable retry budgets and fallback escalation trees',
        ],
        metrics: [
          { label: 'Schema validity', value: '99.7%' },
          { label: 'Max chain depth', value: '24 steps' },
          { label: 'Replay trace', value: 'Complete' },
        ],
      },
      {
        id: 'multimodal',
        label: 'Multimodal',
        title: 'Unified Document, Vision & Audio Pipelines',
        summary:
          'Process technical CAD drawings, scanned invoices, long-form reports, and recorded meetings inside a single harmonized representation.',
        highlights: [
          'Layout-aware table and diagram extraction across 38 languages',
          'Synchronized transcript alignment with speaker attribution',
          'High-resolution visual inspection workflows for manufacturing QA',
        ],
        metrics: [
          { label: 'Languages', value: '38' },
          { label: 'Context limit', value: '256k' },
          { label: 'Batch throughput', value: '4.2k pages/m' },
        ],
      },
      {
        id: 'governance',
        label: 'Governance',
        title: 'Inline Policy & Compliance Assurance',
        summary:
          'Every interaction passes through Verity Guard policies before reaching users, ensuring complete auditability and automatic evidence generation.',
        highlights: [
          'Automated PII, secret, and confidential term masking',
          'Drift alerts when benchmark accuracy drops below threshold',
          'Exportable compliance packages mapped to ISO 42001 and EU AI Act',
        ],
        metrics: [
          { label: 'Guard overhead', value: '11 ms' },
          { label: 'Audit archive', value: '7 years' },
          { label: 'Retention default', value: 'Zero' },
        ],
      },
    ],
  },
  {
    id: 'productivity',
    route: 'productivity',
    name: 'NEXORA Productivity',
    shortName: 'Productivity',
    headline: 'Operating clarity for distributed international teams.',
    subheadline:
      'Replace noisy chat threads and scattered spreadsheets with cohesive tools for strategic planning, living documentation, and resource discipline.',
    summary:
      'Executive operating workspaces, versioned documentation, and financial capacity modeling crafted for deep work.',
    image: BRAND_ASSETS.divisionProductivity,
    heroCaption: 'Executive workspace environment — London & San Francisco Studios',
    keyMetrics: [
      { label: 'Weekly meeting reduction', value: '31%' },
      { label: 'Search index latency', value: '45 ms' },
      { label: 'Currencies supported', value: '160+' },
      { label: 'Offline cache support', value: '100%' },
    ],
    capabilities: [
      {
        index: '01.',
        title: 'Decision-First Operating Cadence',
        description:
          'Anchor executive reviews around written briefs and timestamped decisions rather than reactive slide decks assembled the night before.',
        outcome: 'Aligns global leadership across time zones with minimal meeting fatigue.',
      },
      {
        index: '02.',
        title: 'Versioned Institutional Knowledge',
        description:
          'Maintain engineering specifications, legal SOPs, and onboarding playbooks with clear approval histories and instant archive search.',
        outcome: 'Preserves institutional memory through rapid growth and reorganizations.',
      },
      {
        index: '03.',
        title: 'Connected Financial Forecasting',
        description:
          'Link headcount plans, vendor contracts, and project deliverables directly to multi-currency accounting feeds for real-time margin clarity.',
        outcome: 'Surfaces budget variances weeks before quarter-end close.',
      },
      {
        index: '04.',
        title: 'Zero-Friction Keyboard Design',
        description:
          'Engineered with sub-50ms local-first responsiveness, calm monochrome focus modes, and structured keyboard command flows.',
        outcome: 'Protects uninterrupted focus across engineering, ops, and leadership.',
      },
    ],
    interactiveSectionTitle: 'Operating Scenarios',
    interactiveSectionSubtitle:
      'See how international teams pair Cadence Workspace, Vector Docs, and Ledger Ops across core functions.',
    interactiveTabs: [
      {
        id: 'executive',
        label: 'Executive Strategy',
        title: 'Board-Ready Alignment Without Slide Chasing',
        summary:
          'Combine live objective trees in Cadence Workspace with variance snapshots from Ledger Ops to run concise, evidence-led quarterly business reviews.',
        highlights: [
          'Automatic weekly delta digests highlighting blocked initiatives',
          'Single decision log linking context, alternatives, and final sign-off',
          'Role-scoped guest portals for board observers and external counsel',
        ],
        metrics: [
          { label: 'Prep time saved', value: '6.5 hrs/wk' },
          { label: 'Decision traceability', value: '100%' },
          { label: 'Primary tools', value: 'Cadence + Ledger' },
        ],
      },
      {
        id: 'engineering',
        label: 'Engineering Teams',
        title: 'Living Specifications Tied to Delivery',
        summary:
          'Author architecture decision records in Vector Docs and link them directly to release milestones inside Cadence Workspace.',
        highlights: [
          'Branching draft workflows with formal peer review before publishing',
          'Git and issue-tracker references kept in sync automatically',
          'Instant exact-match search across RFCs, postmortems, and runbooks',
        ],
        metrics: [
          { label: 'Onboarding ramp', value: '-28%' },
          { label: 'Spec lookup speed', value: '45 ms' },
          { label: 'Primary tools', value: 'Vector + Cadence' },
        ],
      },
      {
        id: 'operations',
        label: 'Global Operations',
        title: 'Disciplined Capacity Across Regional Entities',
        summary:
          'Consolidate vendor spend, contractor allocations, and regional budgets inside Ledger Ops with full currency normalization.',
        highlights: [
          'Automated renewal notices 90 days ahead of auto-extension windows',
          'Scenario modeling across hiring velocity and cloud infrastructure costs',
          'Exportable audit trails prepared for external finance partners',
        ],
        metrics: [
          { label: 'Entities supported', value: 'Unlimited' },
          { label: 'Renewal leakage', value: '-42%' },
          { label: 'Primary tools', value: 'Ledger + Vector' },
        ],
      },
    ],
  },
  {
    id: 'creative',
    route: 'creative',
    name: 'NEXORA Creative',
    shortName: 'Creative',
    headline: 'Precision instruments for visual, spatial, and acoustic craft.',
    subheadline:
      'Built for industrial designers, filmmakers, brand directors, and sound engineers who demand physical accuracy and calm creative control.',
    summary:
      'Design systems, spectral 3D rendering, and spatial audio mastering engineered to studio reference standards.',
    image: BRAND_ASSETS.divisionCreative,
    heroCaption: 'Optical calibration & material engineering — Tokyo & Zurich Studios',
    keyMetrics: [
      { label: 'Color pipeline', value: '16-bit P3' },
      { label: 'Maximum render', value: '8K HDR' },
      { label: 'Audio precision', value: '32-bit float' },
      { label: 'Viewport refresh', value: '120 Hz' },
    ],
    capabilities: [
      {
        index: '01.',
        title: 'Token-Synchronized Design Systems',
        description:
          'Unify typography scales, spacing geometry, color contrast rules, and easing curves from studio canvas straight into production repositories.',
        outcome: 'Closes the fidelity gap between flagship design and shipped software.',
      },
      {
        index: '02.',
        title: 'Spectral Material & Light Simulation',
        description:
          'Render brushed titanium, smoked architectural glass, and matte basalt with physically accurate dispersion across distributed GPU clusters.',
        outcome: 'Replaces costly early prototype photoshoots with studio-grade renders.',
      },
      {
        index: '03.',
        title: 'Object-Based Acoustic Mastering',
        description:
          'Design brand soundscapes, hardware chimes, and broadcast film mixes with calibrated loudness compliance and remote lossless review.',
        outcome: 'Delivers consistent acoustic quality across cinema, web, and hardware.',
      },
      {
        index: '04.',
        title: 'Non-Destructive Multi-Brand Scale',
        description:
          'Manage regional campaigns, localization variants, and sister product lines from one shared architectural source without duplicating assets.',
        outcome: 'Cuts global campaign adaptation timelines by more than half.',
      },
    ],
    interactiveSectionTitle: 'Production Disciplines',
    interactiveSectionSubtitle:
      'Explore how NEXORA Creative supports every stage from visual identity to final spatial delivery.',
    interactiveTabs: [
      {
        id: 'identity',
        label: 'Brand Systems',
        title: 'Architectural Identity at Global Scale',
        summary:
          'Build resilient visual languages in Aperture Studio with fluid grids, variable optical sizing, and automated WCAG contrast verification.',
        highlights: [
          'W3C Design Token JSON export synchronized with CI pipelines',
          'Multi-script typography metrics verified for Latin, CJK, and Arabic',
          'Live component documentation published straight from master files',
        ],
        metrics: [
          { label: 'Export formats', value: 'CSS / iOS / Android' },
          { label: 'Contrast audit', value: 'Automatic' },
          { label: 'Flagship tool', value: 'Aperture Studio' },
        ],
      },
      {
        id: 'spatial',
        label: 'Spatial Rendering',
        title: 'Photorealistic Hardware & Architecture',
        summary:
          'Transform CAD assemblies and OpenUSD environments into campaign-ready 8K stills and turntable sequences via Monolith Render.',
        highlights: [
          'Calibrated library of 480 architectural metals, fabrics, and stone finishes',
          'Deterministic lighting rigs matched to real Leica studio modifiers',
          'Browser-based stakeholder review with angle and exposure pinning',
        ],
        metrics: [
          { label: 'Output depth', value: '32-bit EXR' },
          { label: 'Material presets', value: '480' },
          { label: 'Flagship tool', value: 'Monolith Render' },
        ],
      },
      {
        id: 'acoustics',
        label: 'Acoustic Design',
        title: 'Reference Mastering & Sonic Craft',
        summary:
          'Shape dialogue clarity, product interface tones, and Dolby Atmos masters inside Harmonic Audio with zero-compromise spectral tooling.',
        highlights: [
          'Surgical noise isolation preserving natural room air and vocal warmth',
          'Lossless remote director review streams at 28ms latency',
          'One-click broadcast compliance checks for global distribution',
        ],
        metrics: [
          { label: 'Sample rate', value: '192 kHz' },
          { label: 'Stream latency', value: '28 ms' },
          { label: 'Flagship tool', value: 'Harmonic Audio' },
        ],
      },
    ],
  },
  {
    id: 'learning',
    route: 'learning',
    name: 'NEXORA Learning',
    shortName: 'Learning',
    headline: 'Structured mastery for technical and creative professionals.',
    subheadline:
      'Equip engineering cohorts, design teams, and academic institutions with interactive labs, editorial curricula, and transparent capability verification.',
    summary:
      'Hands-on cloud sandboxes, cohort publishing platforms, and verifiable rubric-based certification systems.',
    image: BRAND_ASSETS.divisionLearning,
    heroCaption: 'NEXORA Research Atrium — Singapore & Zurich Academies',
    keyMetrics: [
      { label: 'Active lab curricula', value: '64' },
      { label: 'Sandbox boot time', value: '6 sec' },
      { label: 'Credential standard', value: 'Open Badges' },
      { label: 'Accessibility', value: 'WCAG 2.2 AA' },
    ],
    capabilities: [
      {
        index: '01.',
        title: 'Ephemeral Hands-On Sandboxes',
        description:
          'Spin up isolated Linux, container, and GPU environments in seconds so learners build intuition directly on production-grade tooling.',
        outcome: 'Delivers significantly higher skill retention than passive video modules.',
      },
      {
        index: '02.',
        title: 'Editorial Course Architecture',
        description:
          'Compose rigorous curricula combining long-form interactive briefs, live seminar schedules, and structured peer critique studios.',
        outcome: 'Creates high-completion cohort programs worthy of executive academies.',
      },
      {
        index: '03.',
        title: 'Bias-Reduced Rubric Assessment',
        description:
          'Evaluate real deliverables through anonymized multi-reviewer rubrics calibrated for grading consistency across global facilitators.',
        outcome: 'Produces trusted competency signals aligned to real career progression.',
      },
      {
        index: '04.',
        title: 'Institutional Integration',
        description:
          'Connect directly to university LMS stacks and enterprise HR platforms via LTI 1.3, SSO, and cryptographically signed digital badges.',
        outcome: 'Scales cleanly from 20-person leadership studios to 10,000+ learners.',
      },
    ],
    interactiveSectionTitle: 'Curriculum Tracks',
    interactiveSectionSubtitle:
      'Browse flagship syllabus frameworks ready to deploy for teams, enterprises, and academic cohorts.',
    interactiveTabs: [
      {
        id: 'applied-ai',
        label: 'Applied AI',
        title: 'Production AI Systems & Governance',
        summary:
          'Six-week intensive track moving engineers from model evaluation principles to deploying compliant, low-latency retrieval and agent workflows.',
        highlights: [
          'Module 1: Inference economics, latency budgets, and routing policies',
          'Module 2: Grounded retrieval pipelines and automated eval harnesses',
          'Module 3: Red-teaming, PII protection, and EU AI Act readiness',
        ],
        metrics: [
          { label: 'Duration', value: '6 weeks' },
          { label: 'Hands-on labs', value: '18' },
          { label: 'Certification', value: 'Practical build' },
        ],
      },
      {
        id: 'systems',
        label: 'Systems Engineering',
        title: 'Resilient Distributed Architecture',
        summary:
          'Deep technical program examining fault tolerance, zero-downtime migrations, observability, and performance profiling under load.',
        highlights: [
          'Module 1: Replication topologies, consensus, and failover drills',
          'Module 2: Backpressure, rate limiting, and tail-latency diagnosis',
          'Module 3: Postmortem culture and incident command simulations',
        ],
        metrics: [
          { label: 'Duration', value: '8 weeks' },
          { label: 'Hands-on labs', value: '22' },
          { label: 'Certification', value: 'Architecture ADR' },
        ],
      },
      {
        id: 'creative-dir',
        label: 'Creative Direction',
        title: 'Design Systems & Visual Craft',
        summary:
          'Studio-led curriculum helping product designers and brand leads master typographic hierarchy, spatial grids, and token engineering.',
        highlights: [
          'Module 1: Optical typography, rhythm, and editorial grid architecture',
          'Module 2: Tokenized color contrast systems across light and dark media',
          'Module 3: Motion timing budgets and cross-platform handoff discipline',
        ],
        metrics: [
          { label: 'Duration', value: '5 weeks' },
          { label: 'Studio critiques', value: '10' },
          { label: 'Certification', value: 'Portfolio jury' },
        ],
      },
      {
        id: 'leadership',
        label: 'Leadership',
        title: 'Operating Calm Global Organizations',
        summary:
          'Executive seminar covering asynchronous decision architecture, capital allocation, and technical strategy communication.',
        highlights: [
          'Module 1: Writing sharp quarterly narratives and decision memos',
          'Module 2: Balancing platform durability against product velocity',
          'Module 3: Running cross-cultural engineering reviews with precision',
        ],
        metrics: [
          { label: 'Duration', value: '4 weeks' },
          { label: 'Case studies', value: '12' },
          { label: 'Certification', value: 'Capstone memo' },
        ],
      },
    ],
  },
];

export const GLOBAL_OFFICES: GlobalOffice[] = [
  {
    id: 'zurich',
    city: 'Zurich',
    country: 'Switzerland',
    region: 'Europe',
    role: 'Global Headquarters & AI Governance',
    address: 'Talstrasse 83, 8001 Zürich, Switzerland',
    email: 'zurich@nexora.example',
    phone: '+41 44 580 21 00',
    timeZone: 'Europe/Zurich',
    focusAreas: ['Executive Leadership', 'Sovereign AI Research', 'Enterprise Compliance'],
  },
  {
    id: 'london',
    city: 'London',
    country: 'United Kingdom',
    region: 'Europe',
    role: 'EMEA Commercial & Productivity Studio',
    address: '18 Finsbury Square, London EC2A 1AH, United Kingdom',
    email: 'london@nexora.example',
    phone: '+44 20 7946 0420',
    timeZone: 'Europe/London',
    focusAreas: ['Cadence Workspace', 'Financial Services Advisory', 'Partner Ecosystem'],
  },
  {
    id: 'san-francisco',
    city: 'San Francisco',
    country: 'United States',
    region: 'North America',
    role: 'Americas Engineering & Platform Operations',
    address: '548 Market Street, Suite 4200, San Francisco, CA 94104',
    email: 'americas@nexora.example',
    phone: '+1 (415) 555-0194',
    timeZone: 'America/Los_Angeles',
    focusAreas: ['Cloud Infrastructure', 'Enterprise Sales', 'Developer Platform'],
  },
  {
    id: 'tokyo',
    city: 'Tokyo',
    country: 'Japan',
    region: 'Asia-Pacific',
    role: 'Creative & Optical Rendering Lab',
    address: 'Roppongi Hills Mori Tower 34F, Minato-ku, Tokyo 106-6134',
    email: 'tokyo@nexora.example',
    phone: '+81 3 5555 0148',
    timeZone: 'Asia/Tokyo',
    focusAreas: ['Monolith Render', 'Acoustic Engineering', 'Industrial Design'],
  },
  {
    id: 'singapore',
    city: 'Singapore',
    country: 'Singapore',
    region: 'Asia-Pacific',
    role: 'APAC Hub & Learning Academy',
    address: '10 Marina Boulevard, Tower 2, Singapore 018983',
    email: 'apac@nexora.example',
    phone: '+65 6555 0182',
    timeZone: 'Asia/Singapore',
    focusAreas: ['Savant Labs', 'Regional Cloud Nodes', 'University Partnerships'],
  },
];

export const LEADERSHIP_TEAM: LeaderProfile[] = [
  {
    name: 'Henrik Lindholm',
    role: 'Chief Executive Officer',
    location: 'Zurich',
    bio: 'Leads NEXORA global strategy and product architecture following fifteen years directing distributed systems groups in Zurich and Stockholm.',
    monogram: 'HL',
  },
  {
    name: 'Mei-Ling Zhou',
    role: 'Chief Technology Officer',
    location: 'Singapore',
    bio: 'Architect of Axon Engine and the company’s sovereign cloud runtime, previously focused on low-latency inference and formal verification.',
    monogram: 'MZ',
  },
  {
    name: 'David Okafor',
    role: 'President, Productivity & Learning',
    location: 'London',
    bio: 'Oversees Cadence Workspace, Vector Docs, and Savant Labs, guiding international enterprise deployments across sixty-eight countries.',
    monogram: 'DO',
  },
  {
    name: 'Kenji Takahashi',
    role: 'VP, Creative & Industrial Design',
    location: 'Tokyo',
    bio: 'Directs hardware aesthetics, spectral rendering software, and the unified monochrome design grammar across every NEXORA product.',
    monogram: 'KT',
  },
  {
    name: 'Clara Moretti',
    role: 'Chief Governance & Research Officer',
    location: 'Zurich',
    bio: 'Leads Verity Guard compliance frameworks, international AI safety collaborations, and ISO 42001 certification programs.',
    monogram: 'CM',
  },
  {
    name: 'Nadia Benali',
    role: 'SVP, Global Customer Engineering',
    location: 'San Francisco',
    bio: 'Partners with Fortune 500 technology executives on hybrid cloud migration, technical enablement, and long-term architecture stewardship.',
    monogram: 'NB',
  },
];

export const COMPANY_PRINCIPLES: CompanyPrinciple[] = [
  {
    index: '01.',
    title: 'Restraint as Engineering Discipline',
    description:
      'Every feature, pixel, and API contract must justify its cognitive cost. We strip away ornamental clutter so professionals work with speed and certainty.',
  },
  {
    index: '02.',
    title: 'Sovereignty by Default',
    description:
      'Organizations own their models, documents, creative masters, and evaluation records. Regional residency and zero-retention defaults are foundational, never add-ons.',
  },
  {
    index: '03.',
    title: 'Precision Over Hype',
    description:
      'We publish measured latency envelopes, explicit compliance postures, and realistic operational outcomes instead of vague futuristic promises.',
  },
  {
    index: '04.',
    title: 'Built for Long Horizons',
    description:
      'Our software adheres to open data standards—W3C design tokens, OpenUSD, LTI 1.3, and documented REST schemas—so investments remain durable for decades.',
  },
];

export const HOME_PROOF_HIGHLIGHTS = [
  {
    client: 'Helvetia Freight Group',
    division: 'NEXORA AI',
    metric: '-38% inference cost',
    timeframe: 'over 9 months',
    summary:
      'Consolidated twelve disconnected document classification pipelines onto Axon Engine inside a sovereign Swiss private cloud while cutting median review time by half.',
  },
  {
    client: 'Kuroda Industrial Design',
    division: 'NEXORA Creative',
    metric: '4.2x faster approvals',
    timeframe: 'per hardware cycle',
    summary:
      'Shifted early chassis visualization and optical surface validation to Monolith Render, delivering 8K campaign masters weeks before physical factory tooling.',
  },
  {
    client: 'Nordic Maritime Systems',
    division: 'NEXORA Learning',
    metric: '2,400 engineers certified',
    timeframe: 'within 12 months',
    summary:
      'Deployed Savant Labs and Compass Assessments across eight regional engineering centers to standardize distributed reliability and applied AI practices.',
  },
];
