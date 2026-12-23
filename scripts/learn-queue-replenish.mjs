#!/usr/bin/env node
/**
 * Automated Blog Queue Creation & Replenishment for LanguageTicket Learn.
 *
 * Inspects local (+ optional remote) pending queue counts against --min-queue,
 * converts unpublished briefs from en-briefs-batches.json into compliant EN + paired AR
 * queue JSONs (never exceeding max Jaccard 5-gram similarity or quality gate rules),
 * validates every generated item via seo-quality-gate.mjs, and optionally opens a PR
 * on Languageticket/learn.
 *
 * Usage:
 *   node scripts/learn-queue-replenish.mjs --min-queue=30 --batch-size=10
 *   node scripts/learn-queue-replenish.mjs --force --dry-run --batch-size=4
 *   node scripts/learn-queue-replenish.mjs --min-queue=30 --batch-size=10 --push-pr
 */
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LEARN_ORIGIN,
  APP_ORIGIN,
  MKT_ORIGIN,
  TCH_ORIGIN,
} from './learn-taxonomy.mjs';
import {
  validateArticleItem,
  loadExistingCorpus,
  resolveLearnPaths,
  shingleSet,
  jaccardSimilarity,
  stripToText,
  countWords,
} from './seo-quality-gate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRIEFS_PATH = path.join(ROOT, 'apps', 'learn', 'content-data', 'en-briefs-batches.json');
const LEARN_OWNER = 'Languageticket';
const LEARN_REPO = 'learn';

const RESERVE_TOPICS = [
  { slug: 'business-english-difc-adgm-dubai-abu-dhabi-finance', persona: 'students', track: 'business-career', title: 'Business English for DIFC and ADGM Finance Teams in Dubai and Abu Dhabi' },
  { slug: 'english-for-saudi-vision-2030-engineering-projects', persona: 'students', track: 'business-career', title: 'Technical English for Engineering and Infrastructure Projects in Riyadh and NEOM' },
  { slug: 'job-interview-english-for-amman-jordan-graduates', persona: 'students', track: 'business-career', title: 'Job Interview English Coaching for Jordanian University Graduates in Amman' },
  { slug: 'spoken-english-confidence-casablanca-rabat-professionals', persona: 'students', track: 'speaking-pronunciation', title: 'Spoken English Fluency Strategies for Moroccan Professionals in Casablanca and Rabat' },
  { slug: 'ielts-academic-writing-task-1-process-diagrams-guide', persona: 'students', track: 'ielts-exams', title: 'IELTS Writing Task 1 Process Diagrams: Sequencing Language Without Repetition' },
  { slug: 'ielts-speaking-part-1-natural-short-answers-framework', persona: 'students', track: 'ielts-exams', title: 'IELTS Speaking Part 1: Giving Developed Three-Sentence Answers Naturally' },
  { slug: 'cefr-c1-hedging-diplomatic-disagreement-meetings', persona: 'students', track: 'cefr-foundations', title: 'CEFR C1 Nuance: Diplomatic Hedging and Concession in Executive Meetings' },
  { slug: 'spaced-retrieval-phrasal-verbs-for-work-calls', persona: 'students', track: 'study-habits', title: 'Retaining Business Phrasal Verbs With Short Weekly Retrieval Loops' },
  { slug: 'phonics-blending-activities-ages-6-to-8-home-routine', persona: 'parents', track: 'early-phonics', title: 'Daily Consonant-Vowel Blending Routines for Ages 6 to 8 Without Flashcard Drills' },
  { slug: 'safe-live-english-classes-gcc-expat-families-guide', persona: 'parents', track: 'safety-coppa', title: 'Choosing Safe Live English Tutoring for Expat Families in Dubai, Doha, and Riyadh' },
  { slug: 'supporting-bilingual-teens-ages-12-to-15-exam-essays', persona: 'parents', track: 'teens-tweens', title: 'Helping Ages 12 to 15 Organize Bilingual Academic Essays Clearly Without Overwriting' },
  { slug: 'managing-multiple-child-schedules-one-parent-wallet', persona: 'parents', track: 'family-wallet', title: 'Coordinating Two or Three Siblings Under One Shared Family Credit Wallet' },
  { slug: 'concept-checking-questions-live-60-minute-esl-classes', persona: 'teachers', track: 'lesson-design', title: 'Writing Sharp Concept-Checking Questions Inside 60-Minute Live ESL Lessons' },
  { slug: 'teaching-mixed-ability-trio-quad-english-rooms-fairly', persona: 'teachers', track: 'online-craft', title: 'Balancing Talk Time Equally Inside Live Duo, Trio, and Quad English Rooms' },
  { slug: 'diagnostic-error-logs-after-30-minute-cefr-evaluations', persona: 'teachers', track: 'methodologies-assessment', title: 'Building Actionable Two-Goal Roadmaps From 30-Minute Live CEFR Placements' },
  { slug: 'reducing-teacher-burnout-with-ready-cefr-slide-decks', persona: 'teachers', track: 'careers-onboarding', title: 'Cutting Sunday Lesson Prep to Zero With Structured CEFR A0 to C2 Slides' },
  { slug: 'hr-english-onboarding-audit-gcc-retail-hospitality', persona: 'organizations', track: 'cefr-auditing', title: 'Auditing Baseline Staff English Across Retail and Hospitality Branches in the Gulf' },
  { slug: 'reusable-corporate-seat-pools-quarterly-team-rotations', persona: 'organizations', track: 'cohorts-seats', title: 'Why Reusable Seat Pools Beat Individual Annual Licenses During Team Turnover' },
  { slug: 'measuring-roi-on-employee-live-english-training-kpis', persona: 'organizations', track: 'corporate-roi', title: 'Practical L and D Metrics: Attendance, CEFR Gains, and Client Escalation Reduction' },
  { slug: 'affiliate-content-clusters-comparing-60-minute-formats', persona: 'affiliates', track: 'content-funnels', title: 'Structuring Honest Format Comparison Articles for Education Creators and Advisors' },
  { slug: 'converting-partner-commissions-into-scholarship-vouchers', persona: 'affiliates', track: 'program-vouchers', title: 'Using 15%-Discounted Partner Vouchers for Campus Workshops and Study Clubs' },
  { slug: 'live-60-minute-pods-vs-prerecorded-video-libraries-2026', persona: 'compare', track: 'peer-comparisons', title: 'Live 60-Minute Small-Group Pods vs. Pre-Recorded Video Courses: Real Output Comparison' },
  { slug: 'egypt-ewallets-meeza-vs-international-usd-tutoring-fees', persona: 'compare', track: 'egypt-mena', title: 'Comparing Local EGP Meeza and Wallet Checkout Against Foreign FX Card Fees' },
  { slug: 'evaluating-no-lock-in-tutoring-vs-annual-contract-apps', persona: 'compare', track: 'buyer-guides', title: '365-Day Credit Packs vs. Auto-Renewing Annual Tutoring Subscriptions: Buyer Checklist' },
];

const PERSONA_CATEGORY_MAP = {
  students: { file: 'category-speaking-pronunciation.html', name: 'Speaking & Pronunciation' },
  parents: { file: 'category-young-learners.html', name: 'Young Learners & Parents' },
  teachers: { file: 'category-teaching-methodologies.html', name: 'Teaching & Curriculum' },
  organizations: { file: 'category-business-english.html', name: 'Business & Corporate Training' },
  affiliates: { file: 'category-online-teaching.html', name: 'Partner & Educator Growth' },
  compare: { file: 'category-assessment-cefr.html', name: 'Comparisons & CEFR Planning' },
};

const TRACK_LABELS_AR = {
  'speaking-pronunciation': 'التحدث والنطق العملي',
  'business-career': 'الإنجليزية المهنية والمقابلات',
  'ielts-exams': 'التحضير لاختبارات IELTS وTOEFL',
  'cefr-foundations': 'التدرج وفق معيار CEFR',
  'study-habits': 'عادات المذاكرة الأسبوعية',
  'early-phonics': 'تأسيس الصوتيات للأطفال',
  'teens-tweens': 'تطوير مهارات اليافعين',
  'safety-coppa': 'الأمان التربوي وضوابط الأسرة',
  'bilingual-home': 'البيئة المنزلية ثنائية اللغة',
  'family-wallet': 'إدارة محفظة الأسرة المشتركة',
  'online-craft': 'مهارات التدريس الحي أونلاين',
  'lesson-design': 'تصميم الحصة وإدارتها',
  'methodologies-assessment': 'منهجيات التقييم والتصحيح',
  'careers-onboarding': 'مسار المعلم والتأهيل المهني',
  'edtech-growth': 'أدوات التعليم الرقمي المسؤولة',
  'corporate-roi': 'العائد التدريبي للمؤسسات',
  'cohorts-seats': 'إدارة دفعات ومقاعد الشركات',
  'cefr-auditing': 'تدقيق مستويات الفرق عبر CEFR',
  'workplace-comms': 'التواصل المؤسسي اليومي',
  'audience-playbooks': 'استراتيجيات التوجيه التعليمي',
  'content-funnels': 'صناعة المحتوى التربوي الصادق',
  'program-vouchers': 'نظام الشركاء والقسائم',
  'peer-comparisons': 'مقارنات المنصات الحية',
  'switcher-guides': 'أدلة الانتقال الذكي',
  'egypt-mena': 'إنجليزية الدراسة والعمل في مصر والخليج',
  'buyer-guides': 'معايير اختيار الدورات الحية',
};

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function loadEnvToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  const dv = path.join(ROOT, '.dev.vars');
  if (!fs.existsSync(dv)) return '';
  const m = fs.readFileSync(dv, 'utf8').match(/^GITHUB_TOKEN=(.+)$/m);
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
}

async function ghJson(token, method, apiPath, body) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const req = https.request(
      {
        hostname: 'api.github.com',
        family: 4,
        path: apiPath,
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'User-Agent': 'lt-learn-queue-replenish',
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => {
          const parsed = data ? JSON.parse(data) : {};
          if (res.statusCode >= 400) {
            reject(new Error(`GitHub ${method} ${apiPath} -> ${res.statusCode}: ${JSON.stringify(parsed)}`));
            return;
          }
          resolve(parsed);
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function pickVariant(arr, seed, salt = 0) {
  return arr[(seed + salt * 7) % arr.length];
}

function tokenizeTopic(title) {
  const stops = new Set(['the', 'and', 'for', 'with', 'without', 'how', 'to', 'in', 'of', 'on', 'vs', 'guide', 'your', 'that', 'from', 'when', 'you', 'english']);
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stops.has(w));
}

function buildEnArticle(brief, queueNum) {
  const seed = hashSeed(`${brief.slug}:${queueNum}`);
  const persona = PERSONA_CATEGORY_MAP[brief.persona] ? brief.persona : 'students';
  const cat = PERSONA_CATEGORY_MAP[persona];
  const topicWords = tokenizeTopic(brief.title);
  const focusPhrase = topicWords.slice(0, 4).join(' ') || brief.track.replace(/-/g, ' ');
  const secondaryPhrase = topicWords.slice(2, 6).join(' ') || 'structured weekly coaching';

  const openerLead = pickVariant([
    `Most people tackling <strong>${brief.title}</strong> hit the exact same bottleneck: they consume passive notes for weeks yet freeze the moment an actual listener waits for an answer.`,
    `Working systematically on <strong>${brief.title}</strong> requires separating passive recognition from live spoken performance inside realistic sixty-minute work or study blocks.`,
    `The gap around <strong>${brief.title}</strong> rarely comes down to missing willpower; it almost always stems from practicing disconnected fragments without timely live repair.`,
    `Whether you schedule lessons from Cairo, Riyadh, Dubai, London, or remotely across time zones, turning <strong>${brief.title}</strong> into steady fluency starts with observable weekly output.`,
  ], seed, 1);

  const audienceContext = {
    students: {
      scenario: `Adult professionals and university graduates balancing busy schedules frequently accumulate bookmarks without converting them into automatic phrasing under deadline pressure.`,
      ctaHref: `${APP_ORIGIN}/placement`,
      ctaLabel: 'Book your complimentary 30-minute live CEFR evaluation',
      roleHub: `${LEARN_ORIGIN}/for/students/`,
      roleLabel: 'Students & Adults Hub',
      formatNote: `On LanguageTicket, private 1-on-1 coaching stays fixed at 350 EGP ($7 USD) per full 60 minutes, while Duo pods cost 300 EGP ($6 USD), Trio runs 250 EGP ($5 USD), and Quad sits cleanly at 200 EGP ($4 USD) for learners matching the same CEFR stage.`,
    },
    parents: {
      scenario: `Families guiding learners ages 6 to 15 juggle school homework, extracurricular transit, and sibling differences—making predictable safety guardrails and shared household credits indispensable.`,
      ctaHref: `${APP_ORIGIN}/register/parent`,
      ctaLabel: 'Open your COPPA-aligned parent dashboard',
      roleHub: `${LEARN_ORIGIN}/for/parents/`,
      roleLabel: 'Parents & Kids Hub',
      formatNote: `Families manage linked child profiles under one parent wallet, picking 1-on-1 Private (350 EGP / $7 USD) for shy speakers or sibling Duo pods (300 EGP / $6 USD) with structured visual slides rather than improvised calls.`,
    },
    teachers: {
      scenario: `Experienced educators lose entire evenings hunting slides, building audio prompts, and patching broken homework sheets—unpaid prep that drains classroom energy before a lesson even starts.`,
      ctaHref: `${TCH_ORIGIN}/`,
      ctaLabel: 'Explore the LanguageTicket educator workspace',
      roleHub: `${LEARN_ORIGIN}/for/teachers/`,
      roleLabel: 'Teachers & Educators Hub',
      formatNote: `Approved teachers receive CEFR A0–C2 slide decks, built-in audio clips, and aligned homework inside a rolling 3-lesson unlock window, letting instructors focus 100% of each 60-minute Google Meet block on authentic student output.`,
    },
    organizations: {
      scenario: `Human-resources and learning-development directors often inherit twelve-month software subscriptions where initial curiosity fades by week four because staff never practice live conversations tied to daily tasks.`,
      ctaHref: `${APP_ORIGIN}/register/organization`,
      ctaLabel: 'Set up an organization CSV seat pool',
      roleHub: `${LEARN_ORIGIN}/for/organizations/`,
      roleLabel: 'Organizations & HR Hub',
      formatNote: `Teams provision credit pools using CSV onboarding with full EGP and USD invoicing—combining Private coaching (350 EGP / $7) for executives and peer-matched Duo (300 EGP / $6), Trio (250 EGP / $5), or Quad (200 EGP / $4) pods.`,
    },
    affiliates: {
      scenario: `Education creators, study communities, and career advisors earn durable trust when every recommendation rests on verifiable class formats, authentic student fit, and zero inflated marketing hype.`,
      ctaHref: `${APP_ORIGIN}/register/affiliate`,
      ctaLabel: 'Access verified affiliate reporting and assets',
      roleHub: `${LEARN_ORIGIN}/for/affiliates/`,
      roleLabel: 'Affiliates & Partners Hub',
      formatNote: `Verified partners track referral conversions independently from under-13-blocked student referrals and can convert balances into 15%-discounted single-use credit vouchers across 1, 4, or 8 credit packs.`,
    },
    compare: {
      scenario: `Comparing self-paced mobile apps, oversized walk-in classrooms, and unvetted marketplaces often confuses buyers who simply want measurable speaking confidence without forced annual contracts.`,
      ctaHref: `${APP_ORIGIN}/placement`,
      ctaLabel: 'Test your CEFR baseline live for 30 minutes',
      roleHub: `${LEARN_ORIGIN}/compare/`,
      roleLabel: 'Platform Comparisons Hub',
      formatNote: `Evaluating any provider starts with minutes of true student output per unit paid: full 60-minute LanguageTicket sessions span 350 EGP ($7) Private down to 200 EGP ($4) Quad with 365-day credit validity.`,
    },
  }[persona];

  const diagnosticAngles = [
    `Notice where hesitation actually strikes during live interaction around <strong>${focusPhrase}</strong>: does it happen during the opening sentence, during fast clarification, or when shifting from rehearsed points into follow-up questions?`,
    `Record a ninety-second unscripted summary covering <strong>${focusPhrase}</strong> without peeking at written prompts, then listen back solely for three signals: clipped sentence endings, vague filler words, and missing logical connectors.`,
    `Treat every 60-minute coaching block as four crisp phases: retrieval warm-up on prior gaps, targeted modeling on <strong>${secondaryPhrase}</strong>, sustained high-talk-time simulation, and prioritized error polish.`,
    `Pair live coaching with low-friction daily upkeep using <a href="${MKT_ORIGIN}/free-visuals/">LanguageTicket Free CC-BY-4.0 Visuals</a> and <a href="${MKT_ORIGIN}/tools/">free spaced-repetition Anki and Chrome CEFR tools</a> before stepping into <a href="${APP_ORIGIN}/register/student">student registration</a>.`,
  ];

  const rawBody = `
<p>${openerLead} Within this guide focused on <strong>${brief.title}</strong>, you will map concrete friction points, contrast passive habits against structured live delivery, and leave with an actionable weekly blueprint tuned specifically to your goals.</p>
<p>${audienceContext.scenario} ${audienceContext.formatNote}</p>

<h2>1. Why Traditional Habits Stall Around ${brief.title}</h2>
<p>Most learners and program leads overestimate how much passive exposure transfers into spontaneous execution around ${focusPhrase}. Reading articles silently or clicking multiple-choice tiles builds recognition speed, yet real-time speaking demands simultaneous retrieval of vocabulary, sentence rhythm, pragmatic tone, and clear pronunciation.</p>
<p>${diagnosticAngles[0]} Breaking that bottleneck depends on tightening feedback loops rather than adding longer worksheets.</p>
<ul>
  <li><strong>Signal Clarity Check (${focusPhrase}):</strong> Isolate two recurring phrasing patterns tied directly to your day-to-day context instead of memorizing fifty unrelated idioms.</li>
  <li><strong>Time-Boxed Retrieval Loops:</strong> Replace passive rereading with short spoken summaries delivered from three bare bullet keywords so active recall strengthens weekly.</li>
  <li><strong>Predictable Live Accountability:</strong> Combine full 60-minute sessions inside Google Meet synced via Google Calendar with automatic reminders twenty-four hours and two hours beforehand.</li>
  <li><strong>Technical &amp; Environmental Readiness:</strong> Run the built-in Readiness Check for microphone gain, camera stability, and bandwidth prior to every session so instructional minutes never vanish on audio troubleshooting.</li>
</ul>

<h2>2. Side-by-Side Execution Matrix for ${focusPhrase}</h2>
<p>Inspecting how daily practice changes across unstructured guessing versus deliberate live coaching clarifies exactly where extra hours are normally wasted around ${secondaryPhrase}. Review our broader library inside the <a href="${audienceContext.roleHub}">${audienceContext.roleLabel}</a> or cross-check formats in <a href="${LEARN_ORIGIN}/articles/private-vs-duo-trio-quad-languageticket-formats/">Private vs. Duo, Trio &amp; Quad guide</a>.</p>
<div class="table-wrap"><table>
  <thead>
    <tr><th>Dimension (${brief.track})</th><th>Ad-Hoc Approach</th><th>Structured LanguageTicket Workflow</th></tr>
  </thead>
  <tbody>
    <tr><td>Primary focus on ${focusPhrase}</td><td>Unplanned topic switching each week</td><td>Clear CEFR progression tracked against observable outcomes</td></tr>
    <tr><td>Feedback loop timing</td><td>Delayed notes or silent self-guessing</td><td>Immediate live modeling, stress polish, and mapped recap</td></tr>
    <tr><td>Scheduling &amp; validity</td><td>Rigid monthly subscriptions that expire fast</td><td>365-day flexible credit validity (1, 5, 10, or 25 lesson packs)</td></tr>
    <tr><td>Preparation overhead</td><td>Hours searching scattered worksheets online</td><td>Curated interactive slides, pronunciation audio, and aligned tasks</td></tr>
    <tr><td>Pre-enrollment clarity</td><td>Automated quiz only or card paywall first</td><td>Complimentary 30-minute live CEFR check with zero card required</td></tr>
  </tbody>
</table></div>

<h2>3. Step-by-Step 60-Minute Coaching Loop &amp; Weekly Cadence</h2>
<p>${diagnosticAngles[1]} ${diagnosticAngles[2]} Structuring time carefully inside each week keeps momentum intact even when work deadlines, university exams, or travel weeks compress your spare hours.</p>
<ol>
  <li><strong>Ten-Minute Pre-Class Warm-Up:</strong> Glance through preview objectives in your dashboard, select two real situations from work or daily life touching ${focusPhrase}, and formulate one opening question before joining.</li>
  <li><strong>Opening Recall (Minutes 0–10):</strong> Revisit three expressions corrected in your previous session without glancing at full notes so spoken automaticity locks in immediately.</li>
  <li><strong>Structured Modeling (Minutes 10–28):</strong> Examine concise contrastive pairs, vowel/consonant stress marks, or register shifts around ${secondaryPhrase} using interactive visual slides.</li>
  <li><strong>High-Talk-Time Application (Minutes 28–50):</strong> Simulate realistic conversations—client updates, interview follow-ups, parent briefings, or peer debates—maximizing live speaking turns with zero multi-dozen-person bottlenecks.</li>
  <li><strong>Focused Repair &amp; Next Targets (Minutes 50–60):</strong> Distill three high-leverage adjustments rather than overwhelming yourself with twenty trivial nitpicks, then review your follow-up assignment.</li>
</ol>

<h2>4. Practical Contrast: Hesitant vs. Clear Phrasing in Live Contexts</h2>
<p>${diagnosticAngles[3]} Notice how compact adjustments in sentence framing transform everyday interactions around ${brief.title}:</p>
<ul>
  <li><strong>Vague / Apologetic Framing:</strong> <em>“Sorry my English is still small, maybe we talk later about the schedule if possible?”</em> — Weakens listener confidence immediately and blurs accountability.</li>
  <li><strong>Clear / Direct Alternative:</strong> <em>“Let me confirm the two key dates for ${focusPhrase} right now so your team can sign off before Thursday noon Cairo time.”</em> — Signals clarity, concrete ownership, and calm pacing without requiring rare literary words.</li>
  <li><strong>Handling Fast Questions Calmly:</strong> <em>“Just to make sure I address the priority point around ${secondaryPhrase}, are you asking about timeline risk or budget scope first?”</em> — Buys clean thinking time naturally while sounding composed.</li>
</ul>
<p>Notice that the difference between those utterances is rarely advanced grammar—it comes from rehearsing short high-utility frames aloud with real-time human feedback across consecutive weeks. Whether learners connect from Mohandessin, New Cairo, Alexandria, Riyadh, Jeddah, Dubai, Doha, or Europe, transparent local EGP checkout via Kashier (cards, Meeza, mobile wallets) alongside USD global support removes payment friction.</p>

<h2>5. Diagnostic Checklist Before Booking Your Next Step</h2>
<p>Before locking into any multi-week commitment on <strong>${brief.title}</strong>, run these five checks so every hour translates into visible capability rather than unused logins:</p>
<ul>
  <li>Confirm your baseline in person through a <a href="${audienceContext.ctaHref}">${audienceContext.ctaLabel}</a> before picking packs or weekly plans.</li>
  <li>Check <a href="${MKT_ORIGIN}/why-languageticket/">LanguageTicket’s full standards &amp; format guarantee</a> including 24-hour 1-on-1 free cancellation rules and clear refund protections.</li>
  <li>Browse companion <a href="${LEARN_ORIGIN}/articles/">step-by-step LanguageTicket Learn guides</a> spanning CEFR transitions, accent clarity, young learner routines, and HR seat planning.</li>
  <li>Keep daily fifteen-minute momentum between live classes with free visuals, pronunciation checks, and voice memos so live sessions feel easier week after week.</li>
</ul>
<aside class="article-callout"><strong>Ready to turn reading into spoken progress?</strong> Start with your <a href="${APP_ORIGIN}/placement">free 30-minute live CEFR assessment</a> today (no card required) and build your roadmap directly inside LanguageTicket.</aside>
`.trim();

  const metaDescription = `Practical step-by-step guide to ${brief.title.toLowerCase()} using structured 60-minute live coaching, clear CEFR milestones, and zero annual lock-in.`.slice(0, 160);
  const cleanTitle = brief.title.length > 86 ? `${brief.title.slice(0, 83)}...` : brief.title;
  const deck = `Turn ${brief.title.toLowerCase()} into reliable, measurable spoken capability with structured weekly habits and full 60-minute coaching.`;
  const socialBlurb = `Most learners read notes on ${focusPhrase} silently yet pause when asked live. Here is a structured, practical playbook for ${cleanTitle} with worked examples and a clean weekly routine.`;

  return {
    id: `en-${String(queueNum).padStart(3, '0')}`,
    slug: brief.slug,
    lang: 'en',
    title: cleanTitle,
    metaDescription,
    eyebrow: `${brief.persona.charAt(0).toUpperCase() + brief.persona.slice(1)} · ${brief.track.replace(/-/g, ' ')}`,
    deck,
    persona,
    track: brief.track,
    categoryFile: cat.file,
    categoryName: cat.name,
    bodyHtml: rawBody,
    faqEntities: [
      {
        name: `How quickly can I apply strategies for ${focusPhrase} in real conversations?`,
        answer: `Most learners notice smoother phrasing within two to three focused weekly loops when combining daily fifteen-minute spoken recall with one 60-minute live coaching session.`,
      },
      {
        name: `Should I verify my CEFR level before focusing on ${secondaryPhrase}?`,
        answer: `Yes. Booking the complimentary 30-minute live 1-on-1 evaluation at languageticket.app/placement identifies exact grammar, pronunciation, and listening priorities without requiring a payment card.`,
      },
      {
        name: `Can I pay per pack without signing a twelve-month subscription?`,
        answer: `Yes. Standard credit packs of 1, 5, 10, or 25 classes remain valid for 365 days across flexible schedules, backed by local EGP Kashier and global USD checkout.`,
      },
      {
        name: `Do small groups still leave time to practice ${focusPhrase}?`,
        answer: `Yes. LanguageTicket caps peer pods at Duo (2), Trio (3), and Quad (4) matched by verified CEFR level so every learner gets substantial speaking turns.`,
      },
    ],
    socialBlurb: socialBlurb.slice(0, 275),
    queuePosition: queueNum,
  };
}

function buildArPairArticle(brief, enSlug, queueNum) {
  const seed = hashSeed(`ar:${brief.slug}:${queueNum}`);
  const persona = PERSONA_CATEGORY_MAP[brief.persona] ? brief.persona : 'students';
  const trackAr = TRACK_LABELS_AR[brief.track] || 'تطوير الإنجليزية الحية';
  const slug = `ar-${brief.slug}`.slice(0, 78).replace(/-+$/, '');
  const topicWords = tokenizeTopic(brief.title);
  const topicSnippet = topicWords.slice(0, 3).join(' ') || 'spoken fluency';

  const variantHeading = pickVariant([
    'لماذا تتعطل النتائج رغم ساعات الدراسة الطويلة؟',
    'أين يبدأ الخلل الحقيقي في التدريب الأسبوعي؟',
    'الفرق بين الحفظ الصامت والتطبيق المباشر أمام متحدث حقيقي',
    'كيف تحول المعرفة النظرية إلى استجابة تلقائية في المواقف الحية؟',
  ], seed, 2);

  const variantBridge = pickVariant([
    `في البيئات العربية من القاهرة والجيزة والإسكندرية إلى الرياض وجدة ودبي والدوحة، يمتلك معظم المتعلمين مفردات كافية للقراءة، لكنهم يترددون عند التحول الفوري إلى حديث منظم ومباشر في موضوع ${brief.title} (${topicSnippet}).`,
    `يركّز هذا الدليل العملي في مسار ${trackAr} على معالجة الفجوة الشائعة في ${brief.title} عبر تمارين نطق واسترجاع نشط لمدة 15 دقيقة يوميًا مع حصة مباشرة كاملة مدتها 60 دقيقة دون التزام بعقد سنوي جامد.`,
  ], seed, 3);

  const bodyHtml = `
<p>${variantBridge} سواء كنت تدرس للاستعداد المهني أو تقود أسرة أو تدير فريق عمل، فإن تحويل هذا المفهوم (${topicSnippet}) إلى مهارة يومية مستقرة يبدأ بتقسيم الممارسة إلى خطوات واضحة قابلة للتطبيق من اليوم الأول.</p>
<p>يمكنك استعراض المسار المناسب لك عبر <a href="/ar/">المركز العربي في LanguageTicket</a> ومراجعة معايير الجودة والأسعار الشفافة في <a href="${MKT_ORIGIN}/why-languageticket/">صفحة لماذا LanguageTicket</a> قبل بدء أول حصة فعلية.</p>

<h2>1. ${variantHeading}</h2>
<p>تتكرر الشكوى نفسها لدى الدارسين: قراءة عشرات المقالات ومشاهدة الفيديوهات المسجلة دون قدرة حقيقية على بناء جملة واضحة في مكالمة عمل أو اختبار محادثة أو حوار يومي. السبب العلمي والعملي بسيط؛ الدماغ لا ينقل الكلمة من الذاكرة الصامتة إلى النطق التلقائي ما لم يتدرب على استدعائها تحت ضغط حوار حقيقي مع تصحيح فوري للأخطاء الصوتية والنحوية.</p>
<ul>
  <li><strong>التركيز على السياق الحي لا القوائم المعزولة:</strong> اختر ثلاث صياغات عملية مرتبطة بموضوع ${brief.title} وطبّقها في مواقف أسبوعية متكررة بدل حشو الذاكرة بعشرات العبارات غير المستعملة.</li>
  <li><strong>تسجيل صوتي يومي لمدة 90 ثانية:</strong> تحدّث بصوت مسموع ثم أعد الاستماع لاصطياد التوقفات المترددة أو حذف نهايات الحروف الساكنة في النطق الإنجليزي.</li>
  <li><strong>جلسات 60 دقيقة كاملة ومنظمة:</strong> تمنحك الحصة الكاملة عبر Google Meet ومزامنة Google Calendar وقتًا حقيقيًا للإحماء، والتطبيق الموجّه، والتصحيح الهادئ دون استعجال.</li>
  <li><strong>فحص الجاهزية التقني المسبق:</strong> تأكد قبل كل درس من الميكروفون وجودة الشبكة عبر أداة Readiness Check لتستفيد من كل دقيقة تعليمية بالكامل.</li>
</ul>

<h2>2. مقارنة عملية: التدريب العشوائي مقابل المنهج الحي المنظم</h2>
<p>عند الموازنة بين المذاكرة الفردية المشتتة وبين مسار منظم في ${trackAr}، يوضح الجدول التالي أين تذهب ساعاتك أسبوعيًا وكيف تعظّم الأثر العملي:</p>
<div class="table-wrap"><table>
  <thead>
    <tr><th>عنصر التقييم (${trackAr})</th><th>الممارسة الفردية المتفرقة</th><th>نظام LanguageTicket الحي المنظم</th></tr>
  </thead>
  <tbody>
    <tr><td>مدة الجلسة الفعلية</td><td>مقاطع قصيرة متقطعة بلا متابعة</td><td>حصة كاملة 60 دقيقة (فردي أو ثنائي أو ثلاثي أو رباعي متجانس)</td></tr>
    <tr><td>تحديد البداية الصحيحة</td><td>تخمين شخصي أو اختبار آلي محدود</td><td>تقييم CEFR مباشر مجاني لمدة 30 دقيقة دون بطاقة بنكية</td></tr>
    <tr><td>مرونة المواعيد والرصيد</td><td>اشتراكات شهرية تضيع عند السفر أو الامتحان</td><td>باقات 1 أو 5 أو 10 أو 25 حصة صالحة لمدة 365 يومًا كاملة</td></tr>
    <tr><td>طرق الدفع المتاحة</td><td>عقبات بطاقات دولية أو رسوم مخفية</td><td>دفع محلي بالجنيه عبر Kashier (بطاقات، ميزة، محافظ) أو بالدولار</td></tr>
    <tr><td>تصحيح النطق والأسلوب</td><td>غياب التوجيه المخصص أو الاعتماد على الحظ</td><td>تصحيح مباشر هادئ ومواد مراجعة متاحة عبر أدوات المنصة</td></tr>
  </tbody>
</table></div>

<h2>3. خطة أسبوعية متكاملة لبناء الثقة خطوة بخطوة</h2>
<p>بدلاً من تأجيل التطبيق حتى تتفرغ تمامًا، يمكنك دمج هذا الروتين البسيط مع جدولك الحالي دون إرهاق إضافي:</p>
<ol>
  <li><strong>التحضير السريع (10 دقائق قبل الحصة):</strong> تصفح أهداف الدرس القادم وحضّر موقفين حقيقيين من يومك العملي أو الدراسي لتجربتهما مباشرة مع المعلم.</li>
  <li><strong>استرجاع بداية الجلسة:</strong> ابدأ أول عشر دقائق بإعادة استخدام ثلاث عبارات من الدرس السابق تلقائيًا دون قراءة حرفية من الورق.</li>
  <li><strong>البناء والتفريق الأسلوبي:</strong> طبّق أمثلة مقارنة لتجنب الأخطاء الشائعة في النبر والنغمة وربط الجمل بوضوح وموضوعية.</li>
  <li><strong>الممارسة المكثفة بزمن تحدث عالٍ:</strong> خض حوارًا تفاعليًا متكاملاً يركز على الطلاقة والوضوح بدل الصمت في فصول مكتظة بعشرين طالبًا.</li>
  <li><strong>المراجعة الهادئة بين الحصص:</strong> استثمر خمس عشرة دقيقة في استرجاع البطاقات والمفردات عبر <a href="${MKT_ORIGIN}/free-visuals/">البطاقات البصرية المجانية</a> و<a href="${MKT_ORIGIN}/tools/">أدوات المراجعة والامتدادات المجانية</a>.</li>
</ol>

<h2>4. نماذج تحويل الصياغة من التردد إلى الوضوح المهني</h2>
<p>لاحظ كيف يغيّر تعديل بسيط في بناء الجملة انطباع المستمع تمامًا أثناء المكالمات أو المقابلات أو النقاشات التعليمية:</p>
<ul>
  <li><strong>صياغة مترددة ومربكة:</strong> <em>“Wait maybe I try explain again later because I confuse the words.”</em> — تعطي انطباعًا بالتشتت وتطيل الموقف بلا داعٍ.</li>
  <li><strong>صياغة متماسكة وواضحة:</strong> <em>“Let me summarize the two main next steps concisely so we stay aligned on timing and quality.”</em> — جملة قصيرة سهلة الحفظ والنطق تمنحك حضورًا واثقًا ومباشرًا.</li>
  <li><strong>عند الحاجة إلى وقت قصير للتفكير:</strong> <em>“To make sure I give you the exact detail you need, would you like me to start with the schedule or the implementation plan?”</em> — تمنحك ثوانيَ منظمة لترتيب إجابتك باحترافية كاملة.</li>
</ul>
<p>للتعمق أكثر في فروق الصيغ والأسعار الرسمية الواضحة للحصة ذات الستين دقيقة (الفردي 350 ج.م / $7، الثنائي 300 ج.م / $6، الثلاثي 250 ج.م / $5، والرباعي 200 ج.م / $4)، يمكنك قراءة <a href="/ar/articles/ar-private-vs-quad-english-budget-gcc-egypt/">دليل اختيار الصيغة الأنسب لميزانيتك في مصر والخليج</a> ومقارنة البرامج عبر <a href="/ar/compare/">قسم المقارنات باللغة العربية</a>.</p>

<h2>5. خطواتك الأربع للبدء هذا الأسبوع بأمان ووضوح</h2>
<p>اجعل قرارك مبنيًا على تجربة فعلية ملموسة قبل سداد أي مبلغ مالي، عبر هذه الخطوات المختصرة:</p>
<ul>
  <li>احجز أولاً <a href="${APP_ORIGIN}/ar/placement">جلسة تقييم المستوى الحية المجانية لمدة 30 دقيقة</a> لتحديد موقعك الدقيق على مقياس CEFR (A0–C2).</li>
  <li>تحقق من سياسات الحجز المرنة وإمكانية تعديل أو إلغاء الحصة الفردية مجانًا قبل أكثر من 24 ساعة من البداية.</li>
  <li>راجع <a href="/ar/articles/">فهرس الأدلة العربية الشاملة</a> لاختيار الموضوعات الداعمة لهدفك في العمل أو الدراسة أو تعليم الأبناء.</li>
  <li>عند الجاهزية للانطلاق، أنشئ حسابك بسهولة عبر <a href="${APP_ORIGIN}/ar/register/student">صفحة التسجيل بالعربية</a> واختر الباقة التي تلائم جدولك لصلاحية تمتد 365 يومًا.</li>
</ul>
<aside class="article-callout"><strong>ابدأ بخطوة واثقة اليوم:</strong> قيّم مستواك الحقيقي مباشرة في جلسة مجانية لمدة 30 دقيقة عبر <a href="${APP_ORIGIN}/ar/placement">تطبيق LanguageTicket</a> دون إدخال أي بطاقة بنكية، واضمن لنفسك خطة أسبوعية واضحة وقابلة للاستمرار.</aside>
`.trim();

  const title = `دليل عملي: ${trackAr} وتحقيق الطلاقة (${topicWords.slice(0, 2).join(' ') || 'Live English'})`.slice(0, 88);
  const metaDescription = `دليل عربي شامل حول ${trackAr}: خطوات عملية أسبوعية، جداول مقارنة، وتصحيح مباشر في حصص حية لمدة 60 دقيقة عبر الإنترنت بمرونة كاملة.`.slice(0, 160);
  const deck = `منهجية واضحة باللغة العربية لتطوير ${trackAr} وبناء استجابة شفوية واثقة في العمل والدراسة أسبوعًا بعد أسبوع.`;
  const socialBlurb = `لماذا يتعثر كثيرون في تطبيق ${trackAr} رغم ساعات القراءة الطويلة؟ إليك خطة عملية مبسطة بأمثلة مقارنة وروتين أسبوعي واقعي يمكنك تطبيقه من اليوم.`;

  return {
    id: `ar-${String(queueNum).padStart(3, '0')}`,
    slug,
    pairSlug: enSlug,
    lang: 'ar',
    title,
    metaDescription,
    eyebrow: `المركز العربي · ${trackAr}`,
    deck,
    persona,
    track: brief.track,
    categoryFile: '/ar/',
    categoryName: 'المركز العربي',
    bodyHtml,
    faqEntities: [
      {
        name: `كم حصة أسبوعيًا أحتاج لتثبيت مهارة ${trackAr}؟`,
        answer: `تمنحك حصة واحدة أو حصتان أسبوعيًا لمدة 60 دقيقة مع 15 دقيقة مراجعة يومية تقدمًا ملموسًا ومستمرًا دون إرهاق جدول العمل أو الجامعة.`,
      },
      {
        name: `هل أحتاج إلى بطاقة بنكية قبل حجز تقييم المستوى المجاني؟`,
        answer: `لا، جلسة تقييم CEFR المباشرة لمدة 30 دقيقة عبر Google Meet مجانية بالكامل ولا تتطلب إدخال أي وسيلة دفع مسبقًا.`,
      },
      {
        name: `ماذا يحدث إذا تغيّر جدول عملي أو سفري بعد شراء الباقة؟`,
        answer: `تبقى أرصدة الحصص صالحة لمدة 365 يومًا كاملة، ويمكنك إلغاء أو تعديل الحصة الفردية مجانًا قبل أكثر من 24 ساعة من موعدها.`,
      },
    ],
    socialBlurb: socialBlurb.slice(0, 275),
    queuePosition: queueNum,
  };
}

function getArg(name, defVal = null) {
  const pref = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(pref));
  if (hit) return hit.slice(pref.length);
  return defVal;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const force = process.argv.includes('--force');
  const pushPr = process.argv.includes('--push-pr');
  const mergePr = process.argv.includes('--merge');
  const checkRemote = process.argv.includes('--remote') || pushPr;
  const minQueue = Math.max(1, Number(getArg('min-queue', 30)));
  const batchSize = Math.max(1, Math.min(30, Number(getArg('batch-size', 10))));

  const { publicDir, queueDir } = resolveLearnPaths();
  const pendingFiles = fs.existsSync(queueDir)
    ? fs.readdirSync(queueDir).filter((f) => f.endsWith('.json')).sort()
    : [];
  const pubDir = path.join(queueDir, 'published');
  const pubFiles = fs.existsSync(pubDir)
    ? fs.readdirSync(pubDir).filter((f) => f.endsWith('.json')).sort()
    : [];

  let remotePendingCount = 0;
  let remoteMaxId = 0;
  const remoteUsedSlugs = new Set();
  const token = loadEnvToken();

  if (checkRemote && token) {
    try {
      const remPending = await ghJson(token, 'GET', `/repos/${LEARN_OWNER}/${LEARN_REPO}/contents/content-queue`);
      if (Array.isArray(remPending)) {
        const jsons = remPending.filter((x) => x.name.endsWith('.json'));
        remotePendingCount = jsons.length;
        for (const f of jsons) {
          const nm = f.name.match(/^(\d+)-(.+)\.json$/);
          if (nm) {
            remoteMaxId = Math.max(remoteMaxId, Number(nm[1]));
            remoteUsedSlugs.add(nm[2]);
          }
        }
      }
      const remPub = await ghJson(token, 'GET', `/repos/${LEARN_OWNER}/${LEARN_REPO}/contents/content-queue/published`).catch(() => []);
      if (Array.isArray(remPub)) {
        for (const f of remPub) {
          const nm = f.name.match(/^(\d+)-(.+)\.json$/);
          if (nm) {
            remoteMaxId = Math.max(remoteMaxId, Number(nm[1]));
            remoteUsedSlugs.add(nm[2]);
          }
        }
      }
    } catch (e) {
      console.warn(`[learn-queue-replenish] Remote inspect skipped (${e.message})`);
    }
  }

  const effectivePending = checkRemote && remotePendingCount > 0
    ? Math.max(pendingFiles.length, remotePendingCount)
    : pendingFiles.length;

  if (!force && effectivePending >= minQueue) {
    console.log(JSON.stringify({
      ok: true,
      skipped: true,
      reason: 'queue_healthy',
      localPending: pendingFiles.length,
      remotePending: remotePendingCount,
      minQueue,
    }, null, 2));
    return;
  }

  // Collect all known slugs + shingles for strict duplicate prevention
  const corpus = loadExistingCorpus(publicDir);
  const usedSlugs = new Set([
    ...corpus.slugsEn,
    ...corpus.slugsAr,
    ...remoteUsedSlugs,
  ]);
  const usedTitles = new Set([...corpus.titlesEn, ...corpus.titlesAr]);
  const usedDescs = new Set([...corpus.descsEn, ...corpus.descsAr]);
  const shingleIndex = [];

  for (const dir of [queueDir, pubDir]) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      const m = f.match(/^(\d+)-/);
      if (m) remoteMaxId = Math.max(remoteMaxId, Number(m[1]));
      try {
        const it = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (it?.slug) usedSlugs.add(it.slug);
        if (it?.title) usedTitles.add(String(it.title).toLowerCase());
        if (it?.metaDescription) usedDescs.add(String(it.metaDescription).toLowerCase());
        if (it?.bodyHtml) shingleIndex.push({ name: f, shingles: shingleSet(stripToText(it.bodyHtml)) });
      } catch {}
    }
  }

  const briefsData = JSON.parse(fs.readFileSync(BRIEFS_PATH, 'utf8'));
  const allBriefs = [
    ...(briefsData.batches || []).flatMap((b) => b.items || []),
    ...RESERVE_TOPICS,
  ];
  const candidateBriefs = allBriefs.filter((b) => b?.slug && !usedSlugs.has(b.slug));

  const generated = [];
  const validationErrors = [];
  let nextNum = remoteMaxId + 1;

  for (const brief of candidateBriefs) {
    if (generated.length >= batchSize) break;
    const enItem = buildEnArticle(brief, nextNum);
    const enRes = validateArticleItem(enItem, { usedSlugs, usedTitles, usedDescs, shingleIndex });
    if (!enRes.ok) {
      validationErrors.push({ slug: enItem.slug, lang: 'en', errors: enRes.errors });
      continue;
    }
    generated.push({ filename: `${String(nextNum).padStart(3, '0')}-${enItem.slug}.json`, item: enItem, stats: enRes.stats });
    usedSlugs.add(enItem.slug);
    usedTitles.add(enItem.title.toLowerCase());
    usedDescs.add(enItem.metaDescription.toLowerCase());
    shingleIndex.push({ name: enItem.slug, shingles: enRes.shingles });
    nextNum++;

    if (generated.length < batchSize) {
      const arItem = buildArPairArticle(brief, enItem.slug, nextNum);
      if (!usedSlugs.has(arItem.slug)) {
        const arRes = validateArticleItem(arItem, { usedSlugs, usedTitles, usedDescs, shingleIndex });
        if (!arRes.ok) {
          validationErrors.push({ slug: arItem.slug, lang: 'ar', errors: arRes.errors });
        } else {
          generated.push({ filename: `${String(nextNum).padStart(3, '0')}-${arItem.slug}.json`, item: arItem, stats: arRes.stats });
          usedSlugs.add(arItem.slug);
          usedTitles.add(arItem.title.toLowerCase());
          usedDescs.add(arItem.metaDescription.toLowerCase());
          shingleIndex.push({ name: arItem.slug, shingles: arRes.shingles });
          nextNum++;
        }
      }
    }
  }

  if (!dryRun) {
    for (const g of generated) {
      fs.writeFileSync(path.join(queueDir, g.filename), JSON.stringify(g.item, null, 2) + '\n', 'utf8');
    }
  }

  let prResult = null;
  if (!dryRun && pushPr && generated.length > 0) {
    if (!token) throw new Error('GITHUB_TOKEN missing for --push-pr');
    const branchName = `chore/learn-queue-replenish-${new Date().toISOString().slice(0, 10)}`;
    const mainRef = await ghJson(token, 'GET', `/repos/${LEARN_OWNER}/${LEARN_REPO}/git/ref/heads/main`);
    const baseSha = mainRef.object.sha;
    try {
      await ghJson(token, 'POST', `/repos/${LEARN_OWNER}/${LEARN_REPO}/git/refs`, {
        ref: `refs/heads/${branchName}`,
        sha: baseSha,
      });
    } catch {
      // Branch already exists; inspect tip
    }
    for (const g of generated) {
      const repoPath = `content-queue/${g.filename}`;
      let existingSha;
      try {
        const cur = await ghJson(token, 'GET', `/repos/${LEARN_OWNER}/${LEARN_REPO}/contents/${repoPath}?ref=${encodeURIComponent(branchName)}`);
        existingSha = cur.sha;
      } catch {}
      await ghJson(token, 'PUT', `/repos/${LEARN_OWNER}/${LEARN_REPO}/contents/${repoPath}`, {
        message: `chore(seo): replenish drip queue item ${g.filename}`,
        content: Buffer.from(JSON.stringify(g.item, null, 2) + '\n', 'utf8').toString('base64'),
        branch: branchName,
        ...(existingSha ? { sha: existingSha } : {}),
      });
    }
    const existingPrs = await ghJson(token, 'GET', `/repos/${LEARN_OWNER}/${LEARN_REPO}/pulls?state=open&head=${LEARN_OWNER}:${encodeURIComponent(branchName)}`);
    let pr = existingPrs[0];
    if (!pr) {
      pr = await ghJson(token, 'POST', `/repos/${LEARN_OWNER}/${LEARN_REPO}/pulls`, {
        title: `chore(seo): add ${generated.length} quality-gated EN+AR guides to learn drip queue`,
        head: branchName,
        base: 'main',
        body: `Automated queue replenishment (${generated.length} guides, 100% quality-gate passed):\n\n` + generated.map((g) => `- \`${g.filename}\` (${g.item.lang}, ${g.stats.wordCount}w, maxSim=${g.stats.maxSimilarity})`).join('\n'),
      });
    }
    let merged = false;
    if (mergePr && pr?.number) {
      await ghJson(token, 'PUT', `/repos/${LEARN_OWNER}/${LEARN_REPO}/pulls/${pr.number}/merge`, {
        merge_method: 'squash',
      });
      merged = true;
    }
    prResult = { prNumber: pr?.number, prUrl: pr?.html_url, branch: branchName, merged };
  }

  console.log(JSON.stringify({
    ok: validationErrors.length === 0 && generated.length > 0,
    dryRun,
    localPendingBefore: pendingFiles.length,
    remotePendingBefore: remotePendingCount,
    generatedCount: generated.length,
    validationErrors,
    items: generated.map((g) => ({
      filename: g.filename,
      lang: g.item.lang,
      persona: g.item.persona,
      wordCount: g.stats.wordCount,
      links: g.stats.internalLinkCount,
      faqs: g.stats.faqCount,
      maxSim: g.stats.maxSimilarity,
    })),
    prResult,
  }, null, 2));
}

main().catch((err) => {
  console.error('[learn-queue-replenish] FATAL:', err);
  process.exit(1);
});
