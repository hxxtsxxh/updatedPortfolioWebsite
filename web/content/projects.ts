import type { Project } from "./types";

/**
 * Featured projects. Facts come from the current public portfolio, the public
 * résumé, and each project's public repository README or Devpost page (see
 * `sources`). Anything not supported by those sources is left out.
 *
 */
export const projects: Project[] = [
  {
    slug: "repo-ai",
    title: "repo-ai",
    summary:
      "A local-first CLI that shows what a code change touches, runs the tests that can catch a break in a sandbox, and reports only what it observed.",
    context: "Open source, version 0.12 on PyPI",
    year: "2026",
    stack: ["Python", "SQLite FTS5 repository index", "pytest and node --test runners", "macOS Seatbelt and Linux bubblewrap sandboxes", "GitHub Actions"],
    links: [
      { label: "Code on GitHub", href: "https://github.com/hxxtsxxh/repo-ai", kind: "code" },
      { label: "Project site", href: "https://hxxtsxxh.github.io/repo-ai/", kind: "document" },
      { label: "PyPI package", href: "https://pypi.org/project/repo-ai-cli/", kind: "package" },
    ],
    demo: "repo-ai",
    role: "Solo project: design, implementation, sandboxing, documentation and release engineering.",
    captures: [],
    recording: {
      kind: "cast",
      src: "/media/evidence/repo-ai-verify.cast",
      title: "repo-ai 0.12.9 on a small sample project",
      caption:
        "A real session, recorded 25 Nov 2026 with repo-ai 0.12.9 from PyPI on a small sample project: one function changed, impact and verify pick 2 of 3 test files, then the suggested targeted run. (Running the tests through `verify --run` needs repo-ai's own OS sandbox, which couldn't start inside the recording environment; the README output below shows that step.)",
    },
    architecture: {
      caption: "What happens when you run verify: from the diff to a report that is never stronger than its evidence.",
      nodes: [
        { id: "cli", label: "verify (CLI)", at: [0, 0], source: "src/repo_ai/cli.py" },
        { id: "map", label: "Change mapper", at: [1, 0], source: "verify/changes.py" },
        { id: "sel", label: "Test selector", at: [2, 0], source: "verify/select.py" },
        { id: "strat", label: "Run strategy", at: [2, 1], source: "verify/strategy.py" },
        { id: "copy", label: "Disposable copy", at: [1, 1], source: "verify/isolate.py" },
        { id: "box", label: "OS sandbox", at: [0, 1], source: "sandbox.py" },
        { id: "base", label: "Base compare", at: [0, 2], source: "docs/VERIFY.md" },
        { id: "ev", label: "Evidence store", at: [1, 2], source: "verify/evidence.py" },
        { id: "rep", label: "Report", at: [2, 2], source: "verify/report.py" },
      ],
      edges: [["cli", "map"], ["map", "sel"], ["sel", "strat"], ["strat", "copy"], ["copy", "box"], ["box", "base"], ["base", "ev"], ["ev", "rep"]],
      source: "github.com/hxxtsxxh/repo-ai: src/repo_ai/verify/*.py module docstrings, verify/engine.py imports, docs/ARCHITECTURE.md",
    },
    broke: [
      {
        text: "In a live trial, two of three agent sessions were blocked by repo-ai itself: it copied a build-generated version file into the candidate and then reported it as a file the agent had created, and one 150 KB tool result overflowed a 64 KB capture and killed the run. Both were fixed with regression tests.",
        source: "benchmarks/journey-live-v1/RESULTS.md; PR #125",
        href: "https://github.com/hxxtsxxh/repo-ai/pull/125",
      },
      {
        text: "`verify --run` could report a selected test file as passed when the full suite's own configuration never ran it. Such files now run on their own, and an edit no test runs is never reported as verified.",
        source: "CHANGELOG 0.12.6 and 0.12.7",
        href: "https://github.com/hxxtsxxh/repo-ai/blob/main/CHANGELOG.md",
      },
      {
        text: "A hung test used to cost its process's whole time limit, and a timed-out Node file could be reported as passing. A per-test watchdog fixed both (one case went from 36.8 s to 7.1 s).",
        source: "CHANGELOG 0.8.0rc1; verify/watchdog.py",
        href: "https://github.com/hxxtsxxh/repo-ai/blob/main/CHANGELOG.md",
      },
    ],
    next: [
      {
        text: "Show that it helps agents: the README says plainly that it is “not yet demonstrated” that repo-ai makes a coding agent succeed more often than the same agent alone.",
        source: "README",
        href: "https://github.com/hxxtsxxh/repo-ai#readme",
      },
      { text: "A confirmatory trial with independently written tasks and oracles.", source: "docs/engineering/QUEUE.md" },
      { text: "Make the Linux network-egress proxy the default after live-verifying it with a real provider CLI.", source: "docs/engineering/QUEUE.md" },
    ],
    evidence: {
      caption: "Real output from the README: verify --run after editing one function in a small project.",
      lines: [
        "verifying 1 selected test file(s) in the seatbelt sandbox, in a disposable copy of the working tree…",
        "  command: pytest  [inferred from the test files]",
        "  pass    test_calc.py (0.3s)",
        "selected 1 of 1 test files; confidence MEDIUM: some of the change rests on static evidence only (imports or file names), not on runtime evidence",
        "",
        "PASSED: every selected test passed (the full suite was not run)",
        "  1 passed",
        "  source tree unchanged",
        "This covers only the tests that ran; it is not proof the change is correct.",
      ],
    },
    problem: [
      "Coding agents produce changes faster than anyone can review them, and a green checkmark often means less than it seems. Which tests ran? Did they cover the change? Was that failure already there?",
      "I built repo-ai to answer those questions with evidence, whether or not an agent wrote the change. It is the same instinct as my evaluation work at IBM: check the result against reality, not against the model’s own account of it.",
    ],
    constraints: [
      "Local only, with no telemetry. Network use happens only on explicit commands.",
      "It must never claim more than it saw. A pass means the selected tests passed, not that the task is correct.",
      "The working tree is never touched while verifying. Runs happen in a disposable copy.",
    ],
    decisions: [
      {
        heading: "Context without a model",
        body: [
          "Task-aware file shortlists, change impact, test links and “why” explanations come from a local index. No agent, model, daemon or network is needed for that part.",
        ],
      },
      {
        heading: "Separate new failures from old ones",
        body: [
          "verify --run compares against the base commit, so failures that already existed are reported as pre-existing rather than blamed on the change. Stale evidence is flagged instead of reused.",
        ],
      },
      {
        heading: "Agents under isolation, if you want them",
        body: [
          "Optional missions drive a coding agent (Claude Code or Codex) in an isolated git worktree with frozen acceptance tests, a fail-closed spend cap, and explicit apply and undo. Tournaments abstain instead of crowning an arbitrary winner.",
        ],
      },
    ],
    status: [
      "Public beta, MIT licensed, installable from PyPI as repo-ai-cli: about 60,000 lines of Python with 3,500+ tests in CI. I publish what has and hasn’t been measured, including that a benefit for coding agents is not yet demonstrated.",
    ],
    sources: ["github.com/hxxtsxxh/repo-ai README (fetched 25 November 2026)", "Résumé, November 2026"],
  },
  {
    slug: "lumos-ai",
    title: "Lumos AI",
    summary:
      "Safety intelligence for walking: built at Hacklytics, now a route-safety engine being scaled across 13 U.S. cities, with a public preview that compares walking routes in Atlanta.",
    context: "Hacklytics 2026",
    year: "2026",
    recognition: "2nd place overall, Hacklytics 2026",
    stack: ["Python", "FastAPI", "LightGBM", "XGBoost", "React", "TypeScript", "Cloud Run", "Firebase", "Mapbox GL"],
    links: [
      { label: "Open the preview (recorded sample data)", href: "https://lumos-safety.netlify.app", kind: "live" },
      { label: "Code on GitHub", href: "https://github.com/hxxtsxxh/lumos.ai", kind: "code" },
    ],
    demo: "lumos",
    role: "Team project at Hacklytics. I was the main contributor to the public repository, across the React client and the FastAPI and model pipeline.",
    recording: {
      kind: "video",
      mp4: "/media/evidence/lumos-routes.mp4",
      webm: "/media/evidence/lumos-routes.webm",
      poster: "/media/evidence/lumos-routes-poster.jpg",
      width: 1280,
      height: 800,
      alt: "Screen recording of the Lumos production app: typing Georgia Tech and Ponce City Market, comparing routes, and the result showing the standard route at 29 out of 100 and the Lumos Recommended Route at 53, 8 minutes longer with 35% fewer predicted incidents.",
      caption:
        "The production app, recorded 26 Nov 2026 at 2 AM Atlanta time: Georgia Tech to Ponce City Market. The recommended route is 8 minutes longer and passes streets with 35% fewer predicted incidents at that hour. The scores are model estimates, as the app says.",
    },
    architecture: {
      caption: "How a walking route is scored: every segment gets its own score, and the overall score can't hide a dangerous one.",
      nodes: [
        { id: "app", label: "React app", at: [0, 0], source: "src/lib/api.ts" },
        { id: "api", label: "FastAPI route", at: [1, 0], source: "backend/routes.py" },
        { id: "dir", label: "Route segments", at: [2, 0], source: "routes.py: fetch_route_directions" },
        { id: "fetch", label: "Parallel data fetch", at: [3, 0], source: "routes.py: asyncio.gather" },
        { id: "xgb", label: "XGBoost + formula", at: [3, 1], source: "scoring.py: 60/40 blend" },
        { id: "gem", label: "Gemini refine", at: [2, 1], source: "scoring.py: gemini_refine_score" },
        { id: "min", label: "Minimum-aware score", at: [1, 1], source: "routes.py: min-aware" },
        { id: "map", label: "Map and scores", at: [0, 1], source: "src/components" },
      ],
      edges: [["app", "api"], ["api", "dir"], ["dir", "fetch"], ["fetch", "xgb"], ["xgb", "gem"], ["gem", "min"], ["min", "map"]],
      source: "github.com/hxxtsxxh/lumos.ai: backend/routes.py, backend/scoring.py, src/lib/api.ts",
    },
    broke: [
      {
        text: "The first emergency flow was a full-screen modal with a form and a countdown. The rework notes put it bluntly: it “blocks the map” and “adds friction in a high-stress moment”, so it became a small floating call bar.",
        source: "EMERGENCY_SYSTEM_REWORK.md (commit b7a2a53); src/components/ActiveCallBar.tsx",
        href: "https://github.com/hxxtsxxh/lumos.ai",
      },
    ],
    captures: [
      {
        src: "/media/captures/lumos-landing",
        alt: "The Lumos preview landing page: the headline “Know Before You Go” over a dark globe, with buttons to open recorded sample walks or explore a place, and a note that it is not an emergency service.",
        width: 1440,
        height: 900,
        caption: "The public preview as of November 2026, running on recorded sample data.",
      },
      {
        src: "/media/captures/lumos-how-it-works",
        alt: "Lumos “how it works” section: three steps (say where and when, compare two routes, read why) beside an illustrated map comparing a standard route and a recommended route.",
        width: 1440,
        height: 700,
        caption: "How the preview explains a route comparison. Its map is labelled there as an illustration with example numbers.",
      },
    ],
    problem: [
      "Crime maps usually show old dots on a screen. They don’t answer the question a person actually has when they are about to walk somewhere: is it safe here, right now, for me?",
      "At Hacklytics our team turned that question into a personalized safety score for any U.S. address, then went further: scoring a route, and helping in the moment something goes wrong.",
    ],
    constraints: [
      "Built in a hackathon window, so every data source had to be public and fast to integrate.",
      "Scores have to respond to context, such as time of day and how someone is travelling, not just location.",
      "An emergency feature has to work when the person can’t speak out loud.",
    ],
    decisions: [
      {
        heading: "A trained model, not a lookup",
        body: [
          "At Hacklytics the score came from a 25-feature XGBoost model trained on more than 80 GB of FBI crime data from 12,000+ agencies, with Gemini used for context-aware reasoning on top.",
        ],
      },
      {
        heading: "One model per city, gated before it ships",
        body: [
          "The engine now models incidents street segment by street segment, with a LightGBM Poisson model for each city (113K+ segments in Atlanta alone). A city’s model ships only after it passes held-out skill, fairness and latency gates.",
        ],
      },
      {
        heading: "A grid index instead of whole-city scans",
        body: [
          "Planning a route used to scan the whole city. A 200 m grid index cut New York’s p95 latency 27×, from 4.9 s to 0.18 s, and returns byte-identical results on 1,360 recorded plans.",
        ],
      },
      {
        heading: "Fan out, then combine",
        body: [
          "The backend requests 11+ APIs in parallel and folds their answers into one score, so adding context doesn’t add waiting time one call at a time.",
        ],
      },
      {
        heading: "Routes judged in segments",
        body: [
          "Route safety is analysed segment by segment, so one bad stretch is visible instead of being averaged away. Real-time GPS tracking follows a walk as it happens.",
        ],
      },
      {
        heading: "A silent emergency operator",
        body: [
          "The Hacklytics version included an AI operator that could place a 911 call through VAPI and relay the situation with text-to-speech, so a person could get help without speaking. The current public preview leaves this out and says plainly that it is not an emergency service and does not place calls.",
        ],
      },
    ],
    status: [
      "Placed 2nd overall at Hacklytics 2026, Georgia Tech’s data science hackathon. The code is public under AGPL-3.0.",
      "Since then I’ve been scaling the route-safety engine across U.S. cities, 13 so far.",
      "The public site is now an experimental preview (version 5.0.0 at the time of writing) that compares a standard walking route with a recommended one in Atlanta, explains its reasons and states its uncertainty. It runs on recorded sample data and is not an emergency service.",
    ],
    sources: [
      "heettshahh.com project list (snapshot 420314e)",
      "Public résumé, September 2026",
      "github.com/hxxtsxxh/lumos.ai README and repository description",
      "lumos-safety.netlify.app public preview, viewed 25 November 2026",
      "Résumé, November 2026",
    ],
  },
  {
    slug: "syllabi",
    title: "Syllabi.dev",
    summary:
      "Turns syllabi in PDFs, images or text into one dashboard of courses, assignments and deadlines that syncs with your calendar.",
    context: "Paid product, 20+ users",

    stack: ["React", "TypeScript", "Firebase", "Gemini API", "Stripe", "Tailwind"],
    links: [{ label: "Open syllabi.dev", href: "https://syllabi.dev", kind: "live" }],
    demo: "syllabi",
    role: "Product, design and full-stack build, including payments.",
    captures: [
      {
        src: "/media/captures/syllabi-landing",
        alt: "Syllabi.dev landing page with the headline “Comprehend Your Syllabus in Seconds” and preview cards for courses and an upcoming homework deadline.",
        width: 1440,
        height: 900,
        caption: "The public landing page.",
      },
      {
        src: "/media/captures/syllabi-features",
        alt: "Syllabi.dev features: easy upload of PDF, DOCX or image syllabi, AI-powered parsing, calendar sync, and all courses in one dashboard.",
        width: 1440,
        height: 900,
        caption: "Feature overview from the public landing page.",
      },
    ],
    problem: [
      "Every course hides its deadlines in a different document format. Students end up copying dates into calendars by hand.",
    ],
    constraints: [
      "Inputs arrive as PDFs, photos and pasted text, each structured differently.",
      "The result has to live where students already look: Google Calendar, Outlook or Apple Calendar.",
    ],
    decisions: [
      {
        heading: "Extraction with Gemini",
        body: ["Multimodal Gemini extraction with schema-constrained structured outputs turns PDF and image syllabi into courses, assignments and deadlines in one structured format."],
      },
      {
        heading: "Subscriptions, not exports",
        body: [
          "Calendar subscription sync (iCal) keeps Google, Outlook and Apple calendars current instead of producing a one-off file.",
        ],
      },
      {
        heading: "A paid tier",
        body: [
          "Serverless Pro features, paid through Stripe, generate study plans and lesson plans, break assignments down and surface insights across courses.",
        ],
      },
    ],
    status: ["Live at syllabi.dev, with 20+ users."],
    sources: ["heettshahh.com project list (snapshot 420314e)", "Public résumé, September 2026", "Résumé, November 2026"],
  },
  {
    slug: "syncspec",
    title: "SyncSpec",
    summary:
      "A collaborative JSON schema editor where several people edit at once without conflicts, with TypeScript generated live as they type.",
    context: "Real-time collaboration",

    stack: ["React", "TypeScript", "Y.js", "Monaco Editor", "WebSocket", "Node.js"],
    links: [{ label: "Open SyncSpec (sign-in required)", href: "https://syncspec.netlify.app", kind: "live" }],
    role: "Design and full-stack build of the editor, sync layer and code generation.",
    demo: "syncspec",
    captures: [
      {
        src: "/media/captures/syncspec-signin",
        alt: "SyncSpec sign-in page describing real-time collaboration, live TypeScript generation and conflict-free editing powered by CRDTs.",
        width: 1440,
        height: 900,
        caption: "The sign-in page: the editor itself needs an account.",
      },
    ],
    problem: [
      "API schemas are shared contracts, but editing one together usually means taking turns or resolving merge conflicts afterwards.",
      "SyncSpec lets a team design a JSON schema in the same document at the same time and see the TypeScript it produces immediately.",
    ],
    constraints: [
      "Simultaneous edits must never conflict or silently drop someone’s change.",
      "Generated types have to stay in step with the schema on every keystroke.",
    ],
    decisions: [
      {
        heading: "CRDTs instead of locking",
        body: [
          "Y.js CRDTs synchronized over WebSockets let every collaborator edit freely while all copies converge to the same schema.",
        ],
      },
      {
        heading: "A real code editor",
        body: [
          "Monaco Editor provides a familiar editing surface, with presence tracking so collaborators can see who is working where.",
        ],
      },
      {
        heading: "Types as a live output",
        body: ["TypeScript is generated from the schema as it changes, so the contract and the code never drift apart."],
      },
    ],
    status: ["Deployed at syncspec.netlify.app. Using the editor requires signing in."],
    sources: ["heettshahh.com project list (snapshot 420314e)", "Public résumé, September 2026"],
  },
  {
    slug: "medx",
    title: "MedX",
    summary:
      "Scan a medication label, cross-check it against OpenFDA, and get a plain-language risk assessment of drug interactions.",
    context: "Hacklytics 2025",
    year: "2025",
    recognition: "2nd place, healthcare track, Hacklytics 2025",
    stack: ["React Native", "Expo", "OpenFDA", "Gemini", "Firebase"],
    links: [
      { label: "Devpost write-up", href: "https://devpost.com/software/medx-d7tle6", kind: "devpost" },
      { label: "Code on GitHub", href: "https://github.com/hxxtsxxh/MedX", kind: "code" },
    ],
    demo: "medx",
    role: "One of four builders on a Hacklytics team; the code is public on my GitHub.",
    captures: [
      {
        src: "/media/captures/medx-scanner",
        alt: "MedX logging a medication by scanning its package barcode with the phone camera, then setting the dosage.",
        width: 1440,
        height: 960,
        caption: "Logging a medication by scanning its barcode. From the team's Devpost gallery.",
      },
      {
        src: "/media/captures/medx-interactions",
        alt: "MedX's drug interaction screen: an interaction between two logged medications with a description, the dosage impact and a recommendation.",
        width: 1440,
        height: 960,
        caption: "The interaction check between logged medications. From the team's Devpost gallery.",
      },
    ],
    architecture: {
      caption: "From a barcode to a plain-language interaction check.",
      nodes: [
        { id: "app", label: "Expo app", at: [0, 0], source: "App.tsx" },
        { id: "scan", label: "Barcode scan", at: [1, 0], source: "(tabs)/scan.tsx" },
        { id: "ndc", label: "NDC parse", at: [2, 0], source: "scan.tsx: extractNDC" },
        { id: "fda", label: "OpenFDA lookup", at: [3, 0], source: "api/medications.ts" },
        { id: "db", label: "Firestore meds", at: [3, 1], source: "context/MedicationContext.tsx" },
        { id: "gem", label: "Gemini check", at: [2, 1], source: "api/drugInteractions.ts" },
        { id: "ui", label: "Interactions tab", at: [1, 1], source: "(tabs)/interactions.tsx" },
      ],
      edges: [["app", "scan"], ["scan", "ndc"], ["ndc", "fda"], ["fda", "db"], ["db", "gem"], ["gem", "ui"]],
      source: "github.com/hxxtsxxh/MedX: app/(app)/(tabs)/scan.tsx, app/(app)/api/*.ts, app/context/MedicationContext.tsx",
    },
    broke: [
      {
        text: "Users were signed out every time the app restarted; auth now persists through AsyncStorage.",
        source: "commit 271ed81",
        href: "https://github.com/hxxtsxxh/MedX/commit/271ed81",
      },
      {
        text: "The medication list listened to whoever was signed in when it first loaded, so it could show a stale user's data. It now resubscribes on every sign-in change.",
        source: "commit 8d82a61",
        href: "https://github.com/hxxtsxxh/MedX/commit/8d82a61",
      },
    ],
    problem: [
      "People taking several medications rarely know which combinations are risky, and labels are hard to read.",
    ],
    constraints: [
      "Built in a hackathon weekend as a mobile app.",
      "Health information must come from an authoritative source rather than the model alone.",
    ],
    decisions: [
      {
        heading: "Scan instead of type",
        body: ["The camera reads the barcode on the medication package and looks the drug up by its NDC code, so nobody has to type drug names."],
      },
      {
        heading: "OpenFDA for facts, Gemini for explanation",
        body: [
          "OpenFDA supplies side effects and interaction data. Gemini explains the risk in plain language and powers an assistant for follow-up questions.",
        ],
      },
      {
        heading: "Reports people can share",
        body: ["User logs are summarized into personalized PDF reports that can be brought to a doctor."],
      },
    ],
    status: ["Placed 2nd in the healthcare track at Hacklytics 2025. Code is public under the MIT license."],
    sources: [
      "heettshahh.com project list (snapshot 420314e)",
      "Public résumé, September 2026",
      "github.com/hxxtsxxh/MedX README and repository description",
      "devpost.com/software/medx-d7tle6",
    ],
  },
];

export function getProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}
