import type { MinorProject, Role, SkillGroup } from "./types";

/**
 * Identity and contact details. Sources: the current public site
 * (heettshahh.com, snapshot at commit 420314e) and the public résumé PDF.
 * The phone number on the résumé is deliberately not repeated on the page.
 */
export const identity = {
  name: "Heet Shah",
  role: "Software Developer at IBM",
  location: "San Jose, CA",
  positioning: "I build agentic AI for IBM Z.",
  /** Optional: set to a short line (e.g. "Open to new-grad roles from June 2027") to show it under the headline. */
  availability: "" as string,
  intro:
    "Georgia Tech computer science graduate. At IBM I work on agents that reason across incident, change and configuration data. Outside work I build tools that check their own answers.",
  email: "heet1356@gmail.com",
  resume: "/resume.pdf",
  github: { label: "GitHub", handle: "hxxtsxxh", href: "https://github.com/hxxtsxxh" },
  linkedin: {
    label: "LinkedIn",
    handle: "heettshahh",
    href: "https://linkedin.com/in/heettshahh",
  },
  site: "https://heettshahh.com",
  citizenship: "U.S. citizen",
} as const;

export const education = {
  school: "Georgia Institute of Technology",
  degree: "B.S. Computer Science",
  concentration: "Cybersecurity and Intelligence",
  location: "Atlanta, GA",
  dates: "August 2023 – May 2026",
};

/**
 * About copy, written in first person from verified facts only.
 * Review flag: the voice is an editorial interpretation (see docs/ASSUMPTIONS.md).
 */
export const about = [
  "I studied computer science at Georgia Tech with a concentration in cybersecurity and intelligence, and now work as a software developer at IBM in San Jose.",
  "Most of what I build sits where a model meets a real system: incident queues, crime records, drug labels, a repository's test suite. The part I care about most is the check at the end. Did the agent actually change the ticket? Does the quote really appear on the page? Did the selected tests run?",
  "Hackathons are where a lot of my side projects start. Lumos and MedX both placed at Georgia Tech's Hacklytics, and EcoShip came out of the 2025 UPS Hackathon. Earlier, research on deepfake countermeasures during an internship fed into a TEDx talk to more than 70 people.",
];

export const roles: Role[] = [
  {
    company: "IBM",
    title: "Software Developer",
    location: "San Jose, CA",
    start: "August 2026",
    end: "Present",
    startISO: "2026-08",
    endISO: null,
    lead: "Agentic AI for IBM Z operations: tools, routing, and the evaluation harness that decides whether a release is ready.",
    highlights: [
      {
        label: "Production agentic AI for ITSM",
        text: "Shipped the ServiceNow skill for IBM’s agentic AI platform for Z operations: 13 Python tools and 25 routing workflows across the incident, change-request and CMDB lifecycle (creation, assignment, resolution, risk and impact transitions, CI dependency mapping). It lifted the acceptance pass rate 13 points, from 81% to 94%.",
      },
      {
        label: "Zero-egress vector search",
        text: "Built semantic search for duplicate-incident detection on sentence-transformers and a ChromaDB vector database, tested on 1,000+ incidents. Inference runs locally with zero external API calls, which meets IBM network compliance.",
      },
      {
        label: "Anti-hallucination release gate",
        text: "Architected the evaluation harness for the LLM agent: a 700-line ground-truth grader with 13 assertion types that checks agent output against live ServiceNow state rather than keywords, plus 4 harness extensions for credential injection and state snapshots. It gates a 75-case regression benchmark on every release.",
      },
      {
        label: "Mainframe-to-CMDB agent orchestration",
        text: "Unified IBM Concert for Z mainframe telemetry, the ServiceNow CMDB and Zen Agent root-cause analysis, so a single natural-language query correlates operational anomalies with change requests, detects unauthorized changes and computes dependency blast radius across 6,000+ configuration items.",
      },
    ],
  },
  {
    company: "UPS",
    title: "Software Engineering Intern",
    location: "Atlanta, GA",
    start: "June 2025",
    end: "August 2025",
    startISO: "2025-06",
    endISO: "2025-08",
    lead: "System-health analytics for UPS’s RFID package scanning, and dashboards that catch misloaded packages.",
    highlights: [
      {
        label: "RFID package-scanning health platform",
        text: "Engineered an end-to-end system-health analytics platform on GCP (BigQuery, Cloud Storage, .NET Core) with autonomous SQL parsing for UPS’s RFID-based Smart Package Smart Facility initiative, improving operational visibility and failure detection by 60% across global package-scanning systems.",
      },
      {
        label: "Misload anomaly detection",
        text: "Built one system with 3 Looker Studio dashboards that the operations team uses to flag misloads (packages loaded on the wrong truck), plus a Gemini-powered LLM pipeline that writes a 7-day trend analysis for immediate corrective action.",
      },
    ],
  },
  {
    company: "iVue",
    title: "Software Engineering Intern",
    location: "Atlanta, GA",
    start: "December 2023",
    end: "June 2024",
    startISO: "2023-12",
    endISO: "2024-06",
    lead: "Infrastructure and a command-and-control web app for a worldwide drone fleet.",
    highlights: [
      {
        label: "IoT drone fleet infrastructure",
        text: "Advanced the IoT drone-network infrastructure for worldwide device monitoring and control (real-time telemetry, remote device management), improving global operational efficiency by 75%.",
      },
      {
        label: "Drone command-and-control platform",
        text: "Designed a centralized full-stack command-and-control web app (Vue.js frontend, Python backend) that streamlines remote monitoring and operations.",
      },
    ],
  },
  {
    company: "Solutionz Security, Inc.",
    title: "Cybersecurity Intern",
    location: "Atlanta, GA",
    start: "January 2023",
    end: "May 2023",
    startISO: "2023-01",
    endISO: "2023-05",
    lead: "Research on deepfakes and countermeasures to audio and visual impersonation.",
    highlights: [
      {
        text: "Researched deepfake technology and countermeasures against auditory and visual impersonation, and helped design algorithms to counter digital security attacks.",
      },
      {
        text: "Used the research in a TEDx talk to 70+ attendees on internet safety, including a demonstration of a personal face-detection ML project.",
      },
    ],
  },
];

export const skills: SkillGroup[] = [
  { label: "Languages", items: ["Python", "TypeScript", "JavaScript", "Java", "SQL", "C", "Bash"] },
  { label: "AI and ML", items: ["LLM agent orchestration", "MCP", "RAG", "LLM evaluation", "LangChain", "Embeddings", "Vector search"] },
  { label: "ML libraries", items: ["PyTorch", "TensorFlow", "Hugging Face Transformers", "scikit-learn", "LightGBM", "XGBoost", "pandas", "NumPy"] },
  { label: "Frameworks", items: ["React", "Next.js", "React Native", "Three.js", "SwiftUI", "Node.js", "FastAPI", ".NET Core"] },
  { label: "Data and cloud", items: ["Google Cloud (BigQuery, Cloud Run)", "AWS", "Firebase", "SQLite", "ChromaDB", "Docker", "Kubernetes", "Linux"] },
  { label: "Tools and practices", items: ["Git", "GitHub Actions", "CI/CD", "Azure DevOps", "pytest", "YAML", "Agile"] },
];

/** Smaller or older work, listed without a full case study. */
export const moreWork: MinorProject[] = [
  {
    title: "EcoShip",
    summary:
      "A carbon-aware shipping calculator: a FastAPI emissions engine and a React Native app that compare UPS services across 15+ U.S. shipping corridors.",
    context: "2025 UPS Hackathon",
    stack: ["Python", "FastAPI", "React Native", "Expo", "Gemini API"],
    links: [{ label: "Code on GitHub", href: "https://github.com/hxxtsxxh/EcoShip", kind: "code" }],
  },
  {
    title: "Trace AI",
    summary:
      "A choreography attribution tool: TensorFlow pose estimation compares joint movement across dance videos, with inference started only for videos in view.",
    context: "Hackathon project",
    stack: ["React", "TensorFlow", "MongoDB", "Firebase"],
    links: [{ label: "Devpost write-up", href: "https://devpost.com/software/trace-ai", kind: "devpost" }],
  },
  {
    title: "Tide",
    summary:
      "A research tool that admits an extracted fact only when its quote matches the source word for word, keeps sources, facts and answers in a dependency graph so a source change rechecks just what it touches, and shows whether a verdict holds when you change which evidence you trust.",
    context: "Built for SearchHack, 2026",
    stack: ["TypeScript", "Next.js", "React", "Zod", "Claude API", "Tavily", "Vercel"],
    links: [
      { label: "Live demo", href: "https://tide-search.vercel.app", kind: "live" },
      { label: "Code on GitHub", href: "https://github.com/hxxtsxxh/tide", kind: "code" },
    ],
  },
  {
    title: "CodeWall",
    summary:
      "A Manifest V3 Chrome extension that puts distracting sites behind a coding challenge in Python, JavaScript, C++ or Java, run in a sandbox through the Piston API with Gemini-backed hints. 40+ installs.",
    context: "Chrome extension",
    stack: ["JavaScript", "Firebase", "Piston", "Ace Editor", "Gemini API"],
    links: [
      {
        label: "Chrome Web Store",
        href: "https://chromewebstore.google.com/detail/codewall/omimfnpfchjojpbkdjfojbjgjhaigmbo",
        kind: "store",
      },
      { label: "Code on GitHub", href: "https://github.com/hxxtsxxh/CodeWall", kind: "code" },
    ],
  },
];
