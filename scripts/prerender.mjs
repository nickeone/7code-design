// Pre-renders per-route static HTML files so Google + social bots see correct
// title/meta/JSON-LD on first byte (without waiting for JS to mutate the head).
//
// Output: <route>.html files at the path that matches each route, e.g.
//   /service/ai-product-engineering.html  → served at /service/ai-product-engineering
//   /case-study/wholesum.html             → served at /case-study/wholesum
//
// vercel.json sets `cleanUrls: true`, so ".html" is stripped on serve. Vercel's
// static handler matches these files BEFORE the catchall rewrite to index.html.
//
// Pre-rendered HTML omits the path→hash bootstrap so the URL stays clean
// (`/service/X` instead of `/#/service/X`). React's useHashRoute already falls
// back to pathname, so the page renders correctly.
//
// Run from repo root:  node scripts/prerender.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SITE = "https://www.7code.tech";
const DEFAULT_OG = SITE + "/project/uploads/7code-share.jpg";

// ──────────────────────────────────────────────────────────────────────────
// Page metadata (extracted from JSX data sources)
// ──────────────────────────────────────────────────────────────────────────

// SEO titles: one per route, used for <title>, og:title and twitter:title (approved by Nicu 2026-10-20).
// Routes not listed fall back to the template default.
const SEO_TITLES = {
  "/about": "About 7code — AI Engineering Team in Cluj-Napoca",
  "/process": "How We Build AI-Native Products | 7code",
  "/contact": "Contact 7code — Start an AI Engineering Project",
  "/careers": "Careers at 7code — Apply as a Software Engineer",
  "/case-studies": "AI & Software Case Studies | 7code",
  "/service/ai-product-engineering": "AI Product Engineering — Senior Nearshore Team | 7code",
  "/service/system-integrations": "System Integration Services for AI Workloads | 7code",
  "/service/ai-automation": "AI Process Automation Services | 7code",
  "/service/cloud-agentic-infra": "Cloud & Agentic Infrastructure for AI Products | 7code",
  "/service/ai-outstaffing": "Staff Augmentation Services — Senior AI & Software Engineers | 7code",
  "/service/llm-agent-development": "LLM Integration & RAG Development Services | 7code",
  "/solutions": "Business Problems We Solve: Integration, Automation, AI Agents | 7code",
  "/solutions/connect-business-systems": "Connect ERP, CRM & Business Systems Without Replacing Them | 7code",
  "/solutions/automate-business-processes": "Business Process Automation Services for SMEs | 7code",
  "/solutions/ai-agents-for-business-operations": "AI Agents for Business Operations: Development Services | 7code",
  "/case-study/revote": "ReVote: Remote Voting for the European Parliament | 7code",
  "/case-study/cloud-of-legacy": "Cloud of Legacy: Secure Digital Inheritance | 7code",
  "/case-study/melsonic": "Melsonic: AI Guitar Learning with Live Feedback | 7code",
  "/case-study/lendit": "Lendit: Peer-to-Peer Rental Marketplace | 7code",
  "/expertise/healthcare": "AI Software Development for Healthcare | 7code",
  "/expertise/finance": "AI Software Development for Finance | 7code",
  "/expertise/energy": "AI Software Development for Energy & Utilities | 7code",
  "/expertise/defence": "AI Software Development for Defence & Security | 7code",
  "/expertise/hr": "AI Software Development for HR | 7code",
  "/expertise/operations": "AI Software Development for Operations | 7code",
  "/blog/top-nearshore-ai-development-agencies-europe": "How to Choose a Nearshore AI Development Agency (2026) | 7code",
  "/blog/ai-discovery-mission-de-risk-ai-products": "The AI Discovery Mission: de-risk AI in four weeks | 7code",
  "/blog/ai-engineering-pricing-fixed-vs-time-materials": "Fixed price vs. T&M for AI engineering: LLM budgets | 7code",
  "/blog/senior-engineers-ai-leverage": "Why senior engineers with AI beat junior copilots | 7code",
  "/blog/lessons-from-london-tech-week-ai": "Lessons from London Tech Week: an AI-first lens | 7code",
  "/blog/logistics-tech-tailored-solutions": "AI-native logistics: beating the coordination tax | 7code",
  "/blog/aws-beanstalk-to-ecs-migration": "AWS Beanstalk to ECS Fargate: AI-engineering recipe | 7code",
  "/blog/cms-wordpress-vs-custom-development": "WordPress vs. custom development: how to choose | 7code",
  "/blog/osai-revolutionising-ai-interactions": "Osai: revolutionising AI interactions with 7code | 7code",
  "/blog/low-code-no-code-vs-custom-development": "Low-code vs. custom development: how to choose | 7code",
  "/blog/migrating-users-auth0-python": "Migrating users between Auth0 tenants in Python | 7code",
};

// Last substantive content update per post (from git history: May 2026 rewrite/migration,
// 20 Oct 2026 disclosure). Only set when content really changed — never bump for freshness.
// Keep in sync with POST_UPDATED in project/blog.jsx.
const BLOG_UPDATED = {
  "low-code-no-code-vs-custom-development": "2026-05-06",
  "cms-wordpress-vs-custom-development": "2026-05-06",
  "osai-revolutionising-ai-interactions": "2026-05-06",
  "aws-beanstalk-to-ecs-migration": "2026-05-06",
  "migrating-users-auth0-python": "2026-05-06",
  "logistics-tech-tailored-solutions": "2026-05-06",
  "lessons-from-london-tech-week-ai": "2026-05-06",
  "ai-engineering-outstaffing": "2026-05-05",
  "switch-ai-engineering-partner": "2026-05-04",
  "running-ai-engineering-pods-across-continents": "2026-05-05",
  "ai-project-handover": "2026-05-04",
  "senior-engineers-ai-leverage": "2026-05-06",
  "adrenaline-ai-debugger-case-study": "2026-05-05",
  "ai-native-automation-crm-erp-iot": "2026-05-05",
  "ai-agents-manufacturing-operations": "2026-05-05",
  "ai-engineering-pricing-fixed-vs-time-materials": "2026-05-06",
  "ship-ai-mvp-six-weeks": "2026-05-06",
  "ai-discovery-mission-de-risk-ai-products": "2026-05-06",
  "top-nearshore-ai-development-agencies-europe": "2026-12-04",
  "how-to-hire-nearshore-ai-engineers": "2026-10-20"
};

const MAIN_PAGES = [
  {
    path: "/about",
    title: "About 7code — AI-First Software Engineering Partner",
    description: "7code is an AI-first software engineering partner based in Cluj-Napoca, Romania. We design, build, and operate AI-native products end-to-end since 2017.",
  },
  {
    path: "/process",
    title: "Our Process — How We Build AI-Native Products | 7code",
    description: "How 7code engagements run: four-week discovery, two-week sprints with AI eval checkpoints, production hardening and a clean handover.",
  },
  {
    path: "/contact",
    title: "Contact 7code — Start an AI Engineering Project",
    description: "Get in touch with 7code, AI-native software engineering agency in Cluj-Napoca, Romania. Tell us about your project — we'll respond within one business day.",
  },
  {
    path: "/careers",
    title: "Careers at 7code — Apply as a Software Engineer",
    description: "Apply to work with 7code, AI-native software engineering company in Cluj-Napoca, Romania. Send your experience and CV in a few minutes.",
  },
  {
    path: "/case-studies",
    title: "Case Studies — AI-Native Products We've Shipped | 7code",
    description: "Selected work from 7code: AI products, integrations, and platforms shipped for clients in healthcare, finance, government, energy, media, and SaaS.",
  },
  {
    path: "/expertise",
    title: "Industry Expertise — Healthcare, Finance, Energy, Defence | 7code",
    description: "7code's industry expertise across healthcare (HIPAA + HL7/FHIR), finance (ERP + treasury), energy (IoT + SCADA), defence and security, HR, and operations.",
  },
  {
    path: "/blog",
    title: "Blog — AI Engineering, Product, and Practice | 7code",
    description: "Field notes from 7code's AI engineering practice: LLM features, agentic workflows, AI MVPs and production AI, from the team building them in Cluj-Napoca.",
  },
  {
    path: "/ai-mvp-development",
    title: "MVP Development Company — AI MVPs in 6 Weeks | 7code",
    description: "MVP development company for AI products: we design, build and launch your MVP in six weeks, with an evaluation harness and production cloud. From €50,000.",
  },
  {
    path: "/ai-development-agency-uk",
    title: "AI Development Agency for UK Companies | 7code Romania",
    description: "AI development agency for UK companies, from Cluj-Napoca, Romania: senior engineers, 7–8 hours of UK overlap, LLM products. Projects from €50,000.",
  },
  {
    path: "/compare/agency-vs-freelancer",
    title: "Freelancer vs Agency for AI Projects: Which Is Better? | 7code",
    description: "Freelancer or agency for your AI project? A 10-point comparison of speed, cost, accountability and risk, plus when each one is the better choice.",
  },
  {
    path: "/solutions",
    title: "Solutions — Business Problems We Solve | 7code",
    description: "Start from the problem, not the technology: connect ERP, CRM and finance systems, automate manual business processes, and put AI agents to work in operations.",
  },
  {
    path: "/services",
    title: "Services — AI Engineering, Integrations & Automation | 7code",
    description: "7code's services: AI product engineering, system integrations, process automation, cloud and agentic infrastructure, staff augmentation and LLM development.",
  },
];

const SERVICES = [
  {"slug":"ai-product-engineering","title":"AI-Native Product Engineering","description":"AI-native product engineering by 7code: LLM-powered web and mobile products, agents, RAG and evals, built end-to-end with the cloud to run them in production.","ogImage":"/project/uploads/daily8-hero.png"},
  {"slug":"system-integrations","title":"System Integrations","description":"System integrations by 7code: we connect ERPs, CRMs, SaaS tools, data warehouses and legacy systems into one reliable data layer, ready for AI.","ogImage":"/project/uploads/numerize-hero.jpg"},
  {"slug":"ai-automation","title":"AI & Process Automation","description":"AI and process automation by 7code: RAG copilots, agentic workflows and LLM integrations grounded in your data, evaluated and shipped to production.","ogImage":"/project/uploads/wholesum-hero.png"},
  {"slug":"cloud-agentic-infra","title":"Cloud & Agentic Infrastructure","description":"Cloud and agentic infrastructure by 7code: AWS, GCP and Azure foundations for AI products, agent pipelines, vector stores, eval CI and cost optimisation.","ogImage":"/project/uploads/g42-fleet-hero.jpg"},
  {"slug":"ai-outstaffing","title":"Staff Augmentation Services","description":"Staff augmentation services from Romania: senior AI and software engineers in your team from €45/h, monthly rolling. First profiles in 72 hours.","ogImage":"/project/uploads/7code-share.jpg"},
  {"slug":"product-strategy","title":"Product Strategy & Design","description":"Product strategy and design by 7code. Discovery to design system for AI-native products, UX for streaming, confidence, and fallback paths. Figma to code.","ogImage":"/project/uploads/melsonic-hero.jpg"},
  {"slug":"llm-agent-development","title":"LLM & Agent Development","description":"LLM integration and RAG development: OpenAI and Anthropic integrations, retrieval pipelines, agent workflows and evaluation harnesses for production AI.","ogImage":"/project/uploads/daily8-hero.png"},
];

// Problem-focused pages (project/solutions.jsx). `service` is the matching technical service page.
const SOLUTIONS = [
  {"slug":"connect-business-systems","title":"Connect Your Business Systems","service":"system-integrations","description":"Connect your ERP, CRM and finance systems so data moves automatically, without replacing the software you use. Custom system integration by 7code.","ogImage":"/project/uploads/numerize-hero.jpg"},
  {"slug":"automate-business-processes","title":"Business Process Automation Services","service":"ai-automation","description":"Business process automation services for SMEs: invoices, approvals, procurement and documents, with integrations and AI where it helps. Pilots from €10,000.","ogImage":"/project/uploads/wholesum-hero.png","offer":{"name":"Process automation pilot","description":"One business process automated end to end, with a working, measured result in 4–6 weeks.","minPrice":10000}},
  {"slug":"ai-agents-for-business-operations","title":"AI Agents for Business Operations","service":"llm-agent-development","description":"AI agent development services for business operations: agents that read requests, pull data from your ERP and CRM, decide the next step and act.","ogImage":"/project/uploads/7code-share.jpg"},
];

const EXPERTISE = [
  {"slug":"healthcare","title":"Healthcare","description":"HealthTech engineering by 7code: HIPAA and GDPR-compliant clinical platforms, HL7/FHIR interoperability, telehealth and AI clinical support.","ogImage":"/project/uploads/hera-hero.jpg"},
  {"slug":"finance","title":"Finance","description":"FinTech software engineering by 7code: treasury dashboards, ERP integration (SAP, Oracle, NetSuite), accounting automation, reporting and payments.","ogImage":"/project/uploads/numerize-hero.jpg"},
  {"slug":"energy","title":"Energy & Utilities","description":"Energy and IoT software engineering by 7code: SCADA, Modbus and MQTT ingestion, predictive maintenance, real-time operations cockpits and grid optimisation.","ogImage":"/project/uploads/g42-fleet-hero.jpg"},
  {"slug":"defence","title":"Defence & Security","description":"Defence, security and GovTech engineering by 7code: mission-critical platforms, information assurance and secure remote voting for the European Parliament.","ogImage":"/project/uploads/revote-hero.jpg"},
  {"slug":"hr","title":"HR","description":"HR Tech engineering by 7code: ATS and HRIS integration (Workday, SuccessFactors, BambooHR), onboarding workflows, payroll automation and workforce analytics.","ogImage":"/project/uploads/wholesum-hero.png"},
  {"slug":"operations","title":"Operations","description":"Operations software by 7code: workflow automation, real-time dashboards, OCR document pipelines and systems integration for teams past spreadsheets.","ogImage":"/project/uploads/drum-bun-hero.jpg"},
];

const CASES = [
  {"slug":"wholesum","title":"WholeSum: Self-serve AI analytics for unstructured text","description":"Self-serve AI analytics for unstructured text, built end-to-end by 7code for WholeSum (UK) on Next.js, Nest.js and AWS. 16 weeks from design to launch.","ogImage":"/project/uploads/wholesum-hero.png"},
  {"slug":"daily8","title":"Daily8: AI-powered news aggregator for the MENA region","description":"AI news aggregator for the MENA region, built by 7code for Daily8: React Native and web apps, AI moderation and daily wrap-ups on AWS Lambda and OpenAI.","ogImage":"/project/uploads/daily8-hero.png"},
  {"slug":"revote","title":"ReVote: Remote electronic voting for the European Parliament","description":"Remote electronic voting for the European Parliament, built by 7code with Eurel International: secure multi-device voting, five modules, eight months.","ogImage":"/project/uploads/revote-hero.jpg"},
  {"slug":"g42-fleet","title":"G42 Fleet: Real-time fleet tracking for EXPO 2020 Dubai","description":"Real-time IoT fleet tracking for EXPO 2020 Dubai, built by 7code with G42: custom TCP ingestion, geofence rules, live map and trip playback. 18-month build.","ogImage":"/project/uploads/g42-fleet-hero.jpg"},
  {"slug":"cloud-of-legacy","title":"Cloud of Legacy: Digital-heritage with secure inheritance access","description":"Digital-heritage cloud platform for Cloud of Legacy (Germany), built by 7code in 8 months on Next.js, React and Keycloak with 2FA. Users name two heirs.","ogImage":"/project/uploads/cloud-of-legacy-hero.jpg"},
  {"slug":"lidl-road-safety","title":"Lidl Road Safety: Children's gamification web app","description":"Road-safety game for children, built by 7code for Lidl Romania and the Romanian Police on React, Nest.js and Heroku in 6 months: episodes, levels and points.","ogImage":"/project/uploads/lidl-road-safety-hero.jpg"},
  {"slug":"hera","title":"Hera: AI patient-support app for fertility clinics","description":"AI patient-support app for fertility clinics, built by 7code for Hera Health Tech: React Native, AWS Lambda and RAG over clinical content. Shipped in 3 months.","ogImage":"/project/uploads/hera-hero.jpg"},
  {"slug":"melsonic","title":"Melsonic: AI-powered guitar-learning with real-time feedback","description":"AI guitar-learning web app for Melsonic (UK), built by 7code: real-time Web Audio capture, canvas rendering and AI scoring on Next.js, Nest.js and AWS.","ogImage":"/project/uploads/melsonic-hero.jpg"},
  {"slug":"drum-bun","title":"Drum Bun: Mobile car-services app for Romanian drivers","description":"Romanian InsurTech app Drum Bun, built by 7code for Explorom with React Native, Node.js and OCR: buy RCA, ITP and road vignette in one tap.","ogImage":"/project/uploads/drum-bun-hero.jpg"},
  {"slug":"numerize","title":"Numerize: EDM platform with OCR and digital signatures","description":"Document management and e-signature platform for Numerize (France), built by 7code: OCR invoice pipeline, YouSign signatures, Stripe billing, 6,000+ accounts.","ogImage":"/project/uploads/numerize-hero.jpg"},
  {"slug":"lendit","title":"Lendit: Peer-to-peer rental marketplace for local communities","description":"Peer-to-peer rental marketplace for UK communities, built by 7code for Lendit: web, iOS and Android apps, Stripe payments and KYC. Ongoing partnership.","ogImage":"/project/uploads/lendit-hero.jpg"},
];

const RESOURCES = [
  { slug: "ai-automation-for-smes", title: "AI Automation for SMEs: Use Cases, Cost & ROI (2026)", description: "5 proven use cases, a worked ROI example (708 hours saved in 6 months) and what a pilot costs: from €10,000, live in 4–6 weeks. Built for SMEs.", datePublished: "2026-05-12", dateModified: "2026-12-22" },
  { slug: "ai-customer-experience-for-smes", title: "AI for Customer Experience in SMEs: Support, Sales Follow-up and Productivity (2026)", description: "Where AI helps a small company's customers: support triage, fast sales follow-up and onboarding. What the research shows, what to keep human, how to start.", datePublished: "2026-10-20", author: "Nicu Mardari" },
  { slug: "ai-automation-roi-for-smes", title: "AI Automation ROI for SMEs: Benefits, Costs and Payback (2026)", description: "What AI automation saves a small business, how to calculate the ROI, what it costs and when it doesn't pay back. Worked example and pilots from €10,000.", datePublished: "2026-10-20", author: "Nicu Mardari" },
  { slug: "ai-native-product-engineering", title: "AI-Native Product Engineering: How to Build AI Products That Actually Work", description: "A complete guide to AI-native product engineering — architecture, methodology, team composition, and avoiding common failure modes.", datePublished: "2026-05-12" },
  { slug: "nearshore-software-romania", title: "Nearshore Developers in Romania: 2026 Rates & Guide", description: "Hiring nearshore developers in Romania? Senior rates (about $45/h median), Romania vs Poland vs Portugal, time zones, and 5 criteria to pick a partner.", datePublished: "2026-05-12", dateModified: "2026-12-22" },
  { slug: "staff-augmentation-vs-dedicated-team", title: "Staff Augmentation vs Dedicated Team: Which Is Right for You?", description: "A clear comparison of staff augmentation and dedicated team models — decision table, cost structure, control, and 7code's recommendation.", datePublished: "2026-05-12", dateModified: "2026-10-20" },
  { slug: "nearshore-romania-vs-offshore-asia", title: "Nearshore Romania vs Offshore Asia: A Practical Guide for European Businesses", description: "A data-driven comparison of nearshore Romania and offshore India for European tech buyers — time zones, cost, quality, GDPR, and total cost of ownership.", datePublished: "2026-05-12", dateModified: "2026-12-04" },
  { slug: "build-ai-in-house-vs-partner", title: "Build AI In-House vs With a Partner: The 2026 Decision Framework", description: "Build your AI capability in-house or partner with an AI agency? Five questions, a cost comparison and when each model wins.", datePublished: "2026-05-12", dateModified: "2026-11-10" },
];

// Blog posts that appear in sitemap.xml
const BLOG_POSTS = [
  {"slug":"senior-developer-cost-romania-vs-poland","title":"Senior Developer Cost in Romania vs Poland (2026)","description":"What a senior nearshore developer costs per hour in Romania and in Poland in 2026, why published numbers disagree, and how to choose between the two.","datePublished":"2026-11-11"},
  {"slug":"reduce-admin-work-medical-clinic","title":"How to Reduce Admin Work in a Medical Clinic","description":"Most clinic admin comes from the same few tasks. Here is how to tell whether ready-made clinic software is enough, or whether custom automation is worth it.","datePublished":"2026-10-20"},
  {"slug":"hire-or-automate-which-costs-less","title":"Hire or Automate: Which Costs Less?","description":"Automation usually costs less than hiring when the work repeats and follows clear rules. Hiring is the better choice when the work needs judgment.","datePublished":"2026-10-20"},
  {"slug":"which-business-process-to-automate-first","title":"Which Business Process Should You Automate First?","description":"Start with the process that repeats often, follows clear rules, wastes the most hours and touches one or two tools. A 10-minute method to pick yours.","datePublished":"2026-10-20"},
  {"slug":"business-process-automation-cost","title":"How Much Does Business Process Automation Cost?","description":"What decides the price of automating a business process, how to compare it with hiring, and the questions to ask any vendor before you sign.","datePublished":"2026-10-20"},
  {"slug":"ai-discovery-mission-de-risk-ai-products","title":"The AI Discovery Mission: how we de-risk AI products in four weeks","description":"A four-week structured discovery is how we turn a vague AI ambition into a build-ready plan, vision, evals, architecture, and a defensible budget.","datePublished":"2026-04-28"},
  {"slug":"ship-ai-mvp-six-weeks","title":"Why we ship AI MVPs in six weeks, not six months","description":"Validated learning beats elaborate roadmaps. The cadence we use to put an AI product in front of real users, and real evals, in six weeks.","datePublished":"2026-04-16"},
  {"slug":"ai-engineering-pricing-fixed-vs-time-materials","title":"Fixed price vs. T&M for AI engineering: how to budget for LLM work","description":"AI projects break the assumptions behind fixed-price contracts. Here's a pricing framework that aligns incentives between AI vendors and clients.","datePublished":"2026-04-02"},
  {"slug":"ai-agents-manufacturing-operations","title":"AI agents in manufacturing: from pilot to production","description":"Production-grade AI agents are quietly absorbing the manual coordination tax in factories. Here's the architecture that's actually working.","datePublished":"2026-03-18"},
  {"slug":"ai-native-automation-crm-erp-iot","title":"AI-native automation across CRM, ERP, and IoT","description":"What changes when LLMs and agents sit at the centre of your business systems, not bolted on, but architecturally native.","datePublished":"2026-03-04"},
  {"slug":"adrenaline-ai-debugger-case-study","title":"Adrenaline: building an AI debugger on top of OpenAI","description":"How we partnered with the Adrenaline team to ship an LLM-powered debugger from MVP to AWS-scale production, in months, not years.","datePublished":"2026-02-20"},
  {"slug":"senior-engineers-ai-leverage","title":"Why senior engineers with AI beat juniors with copilots","description":"AI copilots compress the productivity gap, but they amplify the architectural one. Why we lean on senior-led pods for AI work.","datePublished":"2026-02-06"},
  {"slug":"ai-project-handover","title":"The art of an AI project handover","description":"Handing over an AI product isn't just code and docs. It's evals, prompt versioning, and the operational runbooks that keep models trustworthy.","datePublished":"2026-01-22"},
  {"slug":"running-ai-engineering-pods-across-continents","title":"Running AI engineering pods across continents","description":"How we operate distributed AI teams without losing the tight feedback loops that LLM work demands.","datePublished":"2026-01-08"},
  {"slug":"switch-ai-engineering-partner","title":"When to switch your AI engineering partner","description":"Five honest signals that your current vendor is holding back your AI roadmap, and how to make a clean transition.","datePublished":"2025-12-18"},
  {"slug":"ai-engineering-outstaffing","title":"AI engineering outstaffing, done properly","description":"Cost is not the headline. Velocity, ownership, and AI fluency are. How we set up nearshore AI pods that actually ship.","datePublished":"2025-12-04"},
  {"slug":"lessons-from-london-tech-week-ai","title":"Lessons from London Tech Week, through an AI-first lens","description":"What we heard about agentic workflows, evaluation, and AI go-to-market, and what we're betting on next.","datePublished":"2025-11-20"},
  {"slug":"logistics-tech-tailored-solutions","title":"AI-native logistics software: turning the coordination tax into competitive advantage","description":"Generic logistics platforms cover 60% of the workflow and leave the rest to spreadsheets. Integrated AI-native systems turn live data into faster decisions.","datePublished":"2023-12-10"},
  {"slug":"aws-beanstalk-to-ecs-migration","title":"Migrating from AWS Beanstalk to ECS on Fargate, the AI-engineering recipe","description":"AI services need a deploy story Beanstalk can't give them. How to move a containerised AI workload to ECS on Fargate, with a GitHub Actions deploy pipeline.","datePublished":"2023-10-25"},
  {"slug":"cms-wordpress-vs-custom-development","title":"CMS (WordPress) vs. custom development: making the right choice for your business","description":"WordPress can launch a site in days; custom development can build a moat that lasts years. How to decide which one your business actually needs.","datePublished":"2023-10-11"},
  {"slug":"osai-revolutionising-ai-interactions","title":"Osai: revolutionising AI interactions with 7code's cutting-edge expertise","description":"How we built Osai, a prompt-sharing platform that unlocks collective intelligence across teams working with GPT-4, Midjourney, and DALL-E.","datePublished":"2023-10-11"},
  {"slug":"low-code-no-code-vs-custom-development","title":"Low code / no code vs. custom development: making the right choice for your product","description":"Low-code platforms are powerful for standard needs. Custom code is the only answer when your product demands performance, flexibility, and long-term viability.","datePublished":"2023-10-10"},
  {"slug":"migrating-users-auth0-python","title":"Migrating users between Auth0 tenants in Python: handling large payloads","description":"A practical guide to the pitfalls, edge cases, and Python patterns for moving users from one Auth0 tenant to another, without data loss or downtime.","datePublished":"2023-10-25"},
  {"slug":"how-to-hire-nearshore-ai-engineers","title":"How to Hire Nearshore AI Engineers: A Practical Guide for CTOs","description":"Hiring nearshore AI engineers is faster and cheaper than most CTOs expect — if you evaluate the right signals and avoid the three most common mistakes.","datePublished":"2026-06-09"},
  {"slug":"top-nearshore-ai-development-agencies-europe","title":"How to Choose a Nearshore AI Development Agency in Europe (2026)","description":"Five checks for choosing a nearshore AI development agency in Europe: AI specialism, team seniority, delivery model, client base and time zone.","datePublished":"2026-07-14"},
];

// ──────────────────────────────────────────────────────────────────────────
// Schema.org JSON-LD generators
// ──────────────────────────────────────────────────────────────────────────

const ORG_REF = { "@id": SITE + "/#organization" };

// items: [{name, url?}] — url is optional on the last item but included for completeness
function breadcrumbEntity(pageUrl, items) {
  return {
    "@type": "BreadcrumbList",
    "@id": pageUrl + "#breadcrumb",
    "itemListElement": items.map((item, i) => {
      const li = { "@type": "ListItem", "position": i + 1, "name": item.name };
      if (item.url) li.item = item.url;
      return li;
    }),
  };
}

function serviceSchema(s) {
  const url = SITE + "/service/" + s.slug;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": url + "#service",
        "name": s.title,
        "serviceType": s.title,
        "description": s.description,
        "provider": ORG_REF,
        "areaServed": "Worldwide",
        "url": url,
      },
      breadcrumbEntity(url, [
        { name: "Home", url: SITE + "/" },
        { name: "Services", url: SITE + "/services" },
        { name: s.title, url: url },
      ]),
    ],
  };
}

function solutionSchema(s) {
  const url = SITE + "/solutions/" + s.slug;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": url + "#page",
        "name": s.title,
        "description": s.description,
        "url": url,
        "isPartOf": { "@id": SITE + "/#website" },
        "about": { "@id": SITE + "/service/" + s.service + "#service" },
        "publisher": ORG_REF,
        "mainEntity": { "@id": url + "#service" },
      },
      {
        "@type": "Service",
        "@id": url + "#service",
        "name": s.title,
        "serviceType": s.title,
        "description": s.description,
        "provider": ORG_REF,
        "areaServed": ["United Kingdom", "Europe"],
        "url": url,
        ...(s.offer ? { "offers": {
          "@type": "Offer",
          "name": s.offer.name,
          "description": s.offer.description,
          "priceSpecification": { "@type": "PriceSpecification", "minPrice": s.offer.minPrice, "priceCurrency": "EUR" },
          "url": url,
        } } : {}),
      },
      breadcrumbEntity(url, [
        { name: "Home", url: SITE + "/" },
        { name: "Solutions", url: SITE + "/solutions" },
        { name: s.title, url: url },
      ]),
    ],
  };
}

function expertiseSchema(e) {
  const url = SITE + "/expertise/" + e.slug;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": url + "#service",
        "name": "7code — " + e.title,
        "serviceType": e.title,
        "description": e.description,
        "provider": ORG_REF,
        "areaServed": "Worldwide",
        "url": url,
      },
      breadcrumbEntity(url, [
        { name: "Home", url: SITE + "/" },
        { name: "Expertise", url: SITE + "/expertise" },
        { name: e.title, url: url },
      ]),
    ],
  };
}

// Case-study publish dates on the current site (= their sitemap <lastmod>). Keep in sync when a case study is updated.
const CASE_DATES = {"daily8": "2026-05-05", "wholesum": "2026-05-05", "revote": "2026-05-05", "g42-fleet": "2026-05-05", "cloud-of-legacy": "2026-05-05", "lidl-road-safety": "2026-05-05", "hera": "2026-05-05", "melsonic": "2026-05-05", "drum-bun": "2026-05-05", "numerize": "2026-05-05", "lendit": "2026-09-07"};

function caseStudySchema(c) {
  const url = SITE + "/case-study/" + c.slug;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": url + "#case",
        "name": c.title,
        "headline": c.title,
        "description": c.description,
        "articleSection": "Case Study",
        "image": c.ogImage ? SITE + c.ogImage : DEFAULT_OG,
        "author": ORG_REF,
        "publisher": ORG_REF,
        "mainEntityOfPage": url,
        "url": url,
        ...(CASE_DATES[c.slug] ? { "datePublished": CASE_DATES[c.slug], "dateModified": CASE_DATES[c.slug] } : {}),
      },
      breadcrumbEntity(url, [
        { name: "Home", url: SITE + "/" },
        { name: "Case Studies", url: SITE + "/case-studies" },
        { name: c.title, url: url },
      ]),
    ],
  };
}

function blogPostSchema(p) {
  const url = SITE + "/blog/" + p.slug;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": url + "#article",
        "headline": p.title,
        "description": p.description,
        "image": p.ogImage ? SITE + p.ogImage : DEFAULT_OG,
        "url": url,
        "mainEntityOfPage": url,
        "author": authorEntity(POST_AUTHORS[p.slug]),
        "publisher": ORG_REF,
        ...(p.datePublished ? { "datePublished": p.datePublished, "dateModified": BLOG_UPDATED[p.slug] || p.datePublished } : {}),
      },
      breadcrumbEntity(url, [
        { name: "Home", url: SITE + "/" },
        { name: "Blog", url: SITE + "/blog" },
        { name: p.title, url: url },
      ]),
    ],
  };
}


// Article authors: read from the visible bylines in project/blog.jsx (single source of truth),
// linked to the Person entities on /about. LinkedIn only where confirmed.
const AUTHOR_SAMEAS = {
  "Nicu Mardari": ["https://www.linkedin.com/in/nicu-mardari-b39a3477/"],
};
const POST_AUTHORS = (() => {
  const src = fs.readFileSync(path.join(ROOT, "project", "blog.jsx"), "utf-8");
  const map = {};
  const re = /slug:\s*"([^"]+)"[\s\S]*?author:\s*\{\s*name:\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(src))) map[m[1]] = m[2];
  return map;
})();
function authorEntity(name) {
  if (!name) return { "@type": "Organization", "name": "7code", "url": SITE + "/" };
  const id = SITE + "/#" + name.toLowerCase().replace(/[^a-z]+/g, "-");
  return {
    "@type": "Person",
    "@id": id,
    "name": name,
    "url": SITE + "/about",
    ...(AUTHOR_SAMEAS[name] ? { "sameAs": AUTHOR_SAMEAS[name] } : {}),
    "worksFor": ORG_REF,
  };
}

function resourceSchema(r) {
  const url = SITE + "/resources/" + r.slug;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": url + "#article",
        "headline": r.title,
        "description": r.description,
        "image": DEFAULT_OG,
        "url": url,
        "mainEntityOfPage": url,
        "author": authorEntity(r.author),
        "publisher": ORG_REF,
        "datePublished": r.datePublished,
        "dateModified": r.dateModified || r.datePublished,
      },
      breadcrumbEntity(url, [
        { name: "Home", url: SITE + "/" },
        { name: r.title, url: url },
      ]),
    ],
  };
}

// breadcrumbItems: [{name, url?}] — pass null to omit breadcrumb (home page only)
function listingSchema(p, pageType, items, breadcrumbItems) {
  const url = SITE + p.path;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": pageType,
        "@id": url + "#page",
        "name": p.title,
        "description": p.description,
        "url": url,
        "isPartOf": { "@id": SITE + "/#website" },
        ...(items ? { "hasPart": items.map(i => ({ "@id": i })) } : {}),
      },
      ...(breadcrumbItems ? [breadcrumbEntity(url, breadcrumbItems)] : []),
    ],
  };
}

function genericPageSchema(p, pageType, breadcrumbItems) {
  const url = SITE + p.path;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": pageType,
        "@id": url + "#page",
        "name": p.title,
        "description": p.description,
        "url": url,
        "isPartOf": { "@id": SITE + "/#website" },
      },
      ...(breadcrumbItems ? [breadcrumbEntity(url, breadcrumbItems)] : []),
    ],
  };
}

// ──────────────────────────────────────────────────────────────────────────
// Template + per-page rewrite
// ──────────────────────────────────────────────────────────────────────────

// index.html is both the homepage and the template for every other route.
// Since the homepage body is now prerendered into index.html, empty #root here so
// no route ever inherits homepage content; scripts/prerender-body.mjs fills each route.
const TEMPLATE = fs
  .readFileSync(path.join(ROOT, "index.html"), "utf-8")
  .replace(/<div id="root">[\s\S]*?<\/div>(?=\s*<script)/, '<div id="root"></div>');

// Strip the path→hash bootstrap from a template — pre-rendered files don't
// need it (we want the URL to stay clean as /service/X, not /#/service/X).
// The bootstrap is the IIFE that calls window.history.replaceState to
// convert a pathname into a hash. Match it by the unique replaceState call.
function stripBootstrap(html) {
  return html.replace(
    /<script>\s*\(function\s*\(\s*\)\s*\{[\s\S]*?replaceState[\s\S]*?<\/script>/,
    "",
  );
}

// Clear the pre-rendered homepage content from <div id="root"> so that
// sub-pages don't briefly flash homepage HTML before React hydrates.
// Leaves a lightweight loading shell that matches the initial paint.
function clearRoot(html) {
  return html.replace(
    /<div id="root">[\s\S]*?<\/div>(?=\s*<script)/,
    '<div id="root"></div>',
  );
}

function setMeta(html, attr, name, value) {
  // Replace the value of an existing meta tag while preserving everything else.
  const re = new RegExp(
    `(<meta\\s+${attr}=["']${name.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}["']\\s+content=["'])[^"']*(["'][^>]*>)`,
  );
  return html.replace(re, `$1${escapeAttr(value)}$2`);
}

function setTitle(html, title) {
  return html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeText(title)}</title>`);
}

function setCanonical(html, url) {
  return html.replace(
    /<link\s+rel=["']canonical["']\s+href=["'][^"']*["']\s*\/?>/,
    `<link rel="canonical" href="${escapeAttr(url)}" />`,
  );
}

function setHreflang(html, url) {
  return html
    .replace(
      /(<link rel="alternate" hreflang="en" href=")[^"]*(")/,
      `$1${escapeAttr(url)}$2`,
    )
    .replace(
      /(<link rel="alternate" hreflang="en-gb" href=")[^"]*(")/,
      `$1${escapeAttr(url)}$2`,
    )
    .replace(
      /(<link rel="alternate" hreflang="x-default" href=")[^"]*(")/,
      `$1${escapeAttr(url)}$2`,
    );
}

function replaceJsonLd(html, schemaObj) {
  return html.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">\n${JSON.stringify(schemaObj, null, 2)}\n</script>`,
  );
}

function escapeAttr(s) {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escapeText(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function renderPage({ pathname, title, description, ogImage, schema }) {
  const url = SITE + pathname;
  let html = stripBootstrap(TEMPLATE);
  html = clearRoot(html);
  html = setTitle(html, title);
  html = setMeta(html, "name", "description", description);
  html = setCanonical(html, url);
  html = setHreflang(html, url);
  html = setMeta(html, "property", "og:url", url);
  html = setMeta(html, "property", "og:title", title);
  html = setMeta(html, "property", "og:description", description);
  html = setMeta(html, "property", "og:image", ogImage || DEFAULT_OG);
  html = setMeta(html, "name", "twitter:title", title);
  html = setMeta(html, "name", "twitter:description", description);
  html = setMeta(html, "name", "twitter:image", ogImage || DEFAULT_OG);
  html = replaceJsonLd(html, schema);
  return html;
}

function writeFile(relPath, html) {
  const abs = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, html);
  console.log("  ✓", relPath);
}

// ──────────────────────────────────────────────────────────────────────────
// Generate
// ──────────────────────────────────────────────────────────────────────────

console.log("Pre-rendering pages…\n");

const PAGE_TYPES = {
  "/about": "AboutPage",
  "/process": "WebPage",
  "/contact": "ContactPage",
  "/careers": "WebPage",
  "/case-studies": "CollectionPage",
  "/expertise": "CollectionPage",
  "/blog": "Blog",
  "/ai-mvp-development": "WebPage",
  "/ai-development-agency-uk": "WebPage",
  "/compare/agency-vs-freelancer": "WebPage",
  "/services": "CollectionPage",
  "/solutions": "CollectionPage",
};

// Short display names used in breadcrumb trails for main pages
const PAGE_CRUMB_NAMES = {
  "/about": "About 7code",
  "/process": "Our Process",
  "/contact": "Contact",
  "/careers": "Careers",
  "/case-studies": "Case Studies",
  "/expertise": "Expertise",
  "/blog": "Blog",
  "/ai-mvp-development": "AI MVP Development",
  "/ai-development-agency-uk": "AI Development Agency UK",
  "/compare/agency-vs-freelancer": "Agency vs Freelancer",
  "/services": "Services",
  "/solutions": "Solutions",
};

// Intermediate crumb for nested paths (e.g. /compare/* gets a "Compare" parent)
const PAGE_CRUMB_PARENT = {
  "/compare/agency-vs-freelancer": { name: "Compare" },
};

// Service URLs used for /services CollectionPage hasPart
// /service/product-strategy 301-redirects to /service/ai-product-engineering (vercel.json), so it must not be listed.
const REDIRECTED_SERVICES = new Set(["product-strategy"]);
const SERVICE_URLS = SERVICES.filter(s => !REDIRECTED_SERVICES.has(s.slug)).map(s => SITE + "/service/" + s.slug);

console.log("Main pages:");
for (const p of MAIN_PAGES) {
  const url = SITE + p.path;
  const crumbName = PAGE_CRUMB_NAMES[p.path] || p.title;
  const parent = PAGE_CRUMB_PARENT[p.path];
  const breadcrumbItems = [
    { name: "Home", url: SITE + "/" },
    ...(parent ? [parent] : []),
    { name: crumbName, url: url },
  ];
  const isServiceListing = p.path === "/services";
  const isSolutionListing = p.path === "/solutions";
  const isAbout = p.path === "/about";
  let schema;
  if (isServiceListing) {
    schema = listingSchema(p, "CollectionPage", SERVICE_URLS, breadcrumbItems);
  } else if (isSolutionListing) {
    schema = listingSchema(p, "CollectionPage", SOLUTIONS.map(x => SITE + "/solutions/" + x.slug + "#page"), breadcrumbItems);
  } else if (isAbout) {
    schema = genericPageSchema(p, "AboutPage", breadcrumbItems);
    schema["@graph"].push(
      {
        "@type": "Person",
        "@id": SITE + "/#nicu-mardari",
        "name": "Nicu Mardari",
        "jobTitle": "CEO & Founder",
        "sameAs": AUTHOR_SAMEAS["Nicu Mardari"],
        "worksFor": ORG_REF,
      },
      {
        "@type": "Person",
        "@id": SITE + "/#alessandro-merola",
        "name": "Alessandro Merola",
        "jobTitle": "CTO & Co-Founder",
        "worksFor": ORG_REF,
      },
      {
        "@type": "Person",
        "@id": SITE + "/#daniela-cazac",
        "name": "Daniela Cazac",
        "jobTitle": "CMO",
        "worksFor": ORG_REF,
      },
    );
  } else {
    schema = genericPageSchema(p, PAGE_TYPES[p.path] || "WebPage", breadcrumbItems);
  }
  const html = renderPage({
    pathname: p.path,
    title: SEO_TITLES[p.path] || p.title,
    description: p.description,
    ogImage: DEFAULT_OG,
    schema,
  });
  const relPath = p.path.startsWith("/") ? p.path.slice(1) : p.path;
  writeFile(relPath + ".html", html);
}

console.log("\nServices:");
for (const s of SERVICES) {
  const html = renderPage({
    pathname: "/service/" + s.slug,
    title: SEO_TITLES["/service/" + s.slug] || (s.title + " | 7code"),
    description: s.description,
    ogImage: s.ogImage ? SITE + s.ogImage : DEFAULT_OG,
    schema: serviceSchema(s),
  });
  writeFile("service/" + s.slug + ".html", html);
}

console.log("\nSolutions:");
for (const so of SOLUTIONS) {
  const html = renderPage({
    pathname: "/solutions/" + so.slug,
    title: SEO_TITLES["/solutions/" + so.slug] || (so.title + " | 7code"),
    description: so.description,
    ogImage: so.ogImage ? SITE + so.ogImage : DEFAULT_OG,
    schema: solutionSchema(so),
  });
  writeFile("solutions/" + so.slug + ".html", html);
}

console.log("\nExpertise:");
for (const e of EXPERTISE) {
  const html = renderPage({
    pathname: "/expertise/" + e.slug,
    title: SEO_TITLES["/expertise/" + e.slug] || (e.title + " | 7code"),
    description: e.description,
    ogImage: e.ogImage ? SITE + e.ogImage : DEFAULT_OG,
    schema: expertiseSchema(e),
  });
  writeFile("expertise/" + e.slug + ".html", html);
}

console.log("\nCase studies:");
for (const c of CASES) {
  const html = renderPage({
    pathname: "/case-study/" + c.slug,
    title: SEO_TITLES["/case-study/" + c.slug] || (c.title + " | 7code"),
    description: c.description,
    ogImage: c.ogImage ? SITE + c.ogImage : DEFAULT_OG,
    schema: caseStudySchema(c),
  });
  writeFile("case-study/" + c.slug + ".html", html);
}

console.log("\nBlog posts:");
for (const p of BLOG_POSTS) {
  const html = renderPage({
    pathname: "/blog/" + p.slug,
    title: SEO_TITLES["/blog/" + p.slug] || (p.title + " | 7code"),
    description: p.description,
    ogImage: DEFAULT_OG,
    schema: blogPostSchema(p),
  });
  writeFile("blog/" + p.slug + ".html", html);
}

console.log("\nResources:");
for (const r of RESOURCES) {
  const html = renderPage({
    pathname: "/resources/" + r.slug,
    title: r.title + " | 7code",
    description: r.description,
    ogImage: DEFAULT_OG,
    schema: resourceSchema(r),
  });
  writeFile("resources/" + r.slug + ".html", html);
}

const total = MAIN_PAGES.length + SOLUTIONS.length + SERVICES.length + EXPERTISE.length + CASES.length + BLOG_POSTS.length + RESOURCES.length;
console.log(`\nDone. ${total} pages pre-rendered.`);
