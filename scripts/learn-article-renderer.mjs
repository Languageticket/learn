/**
 * Shared standalone HTML renderer for LanguageTicket Learn v2 (13 languages, 6 personas).
 * Used identically by build-learn-content.mjs, build-multilingual-sites.mjs & seo-drip-publish.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  LEARN_ORIGIN,
  APP_ORIGIN,
  MKT_ORIGIN,
  TCH_ORIGIN,
  ALL_LANGS,
  NON_EN_LANGS,
  PERSONA_KEYS,
  PERSONA_DEFS,
  PERSONA_SVG_ICONS,
  QUIZ_QUESTIONS,
  getUiCopy,
  getRingLabels,
  classifyArticle,
} from './learn-taxonomy.mjs';

export { LEARN_ORIGIN };
export const SUPPORTED_LOCALES = NON_EN_LANGS;

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function stripTags(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function estimateReadMin(html) {
  const words = stripTags(html).split(/\s+/).filter(Boolean).length;
  return Math.max(3, Math.round(words / 200));
}

export const FAVICON_TAGS = `<link rel="manifest" href="/manifest.webmanifest?v=6">
<link rel="shortcut icon" href="/favicon.ico?v=6">
<link rel="icon" type="image/x-icon" href="/favicon.ico?v=6">
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png?v=6">
<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png?v=6">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=6">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=6">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png?v=6">
<link rel="icon" type="image/svg+xml" href="/icon.svg?v=6">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=6">`;

export function discoverHreflangs(learnPubDir, slug, pairSlug = null) {
  const tags = [];
  if (!learnPubDir || !slug) return tags;
  const enSlug = pairSlug || slug;
  const enExists = fs.existsSync(path.join(learnPubDir, 'articles', enSlug, 'index.html'));
  if (enExists) {
    tags.push({ hreflang: 'en', href: `${LEARN_ORIGIN}/articles/${enSlug}/`, code: 'en' });
  }
  for (const loc of NON_EN_LANGS) {
    const locSlug = loc.code === 'ar' ? slug : enSlug;
    const p1 = path.join(learnPubDir, loc.code, 'articles', locSlug, 'index.html');
    const p2 = path.join(learnPubDir, loc.code, 'articles', enSlug, 'index.html');
    if (fs.existsSync(p1)) {
      tags.push({ hreflang: loc.hreflang, href: `${LEARN_ORIGIN}/${loc.code}/articles/${locSlug}/`, code: loc.code });
    } else if (locSlug !== enSlug && fs.existsSync(p2)) {
      tags.push({ hreflang: loc.hreflang, href: `${LEARN_ORIGIN}/${loc.code}/articles/${enSlug}/`, code: loc.code });
    }
  }
  if (enExists && tags.length > 1) {
    tags.push({ hreflang: 'x-default', href: `${LEARN_ORIGIN}/articles/${enSlug}/`, code: 'x-default' });
  }
  return tags;
}

export function renderSharedHeader({ lang = 'en', activePersona = '', subPath = '/', hreflangs = [] }) {
  const langObj = ALL_LANGS.find((l) => l.code === lang) || ALL_LANGS[0];
  const lp = langObj.prefix;
  const ui = getUiCopy(lang);
  const availableMap = new Map(hreflangs.map((h) => [h.code, h.href]));

  const langOptions = ALL_LANGS.map((l) => {
    const fallbackHref = l.prefix + (subPath.startsWith('/') ? subPath : '/' + subPath);
    const target = availableMap.get(l.code) || (subPath.includes('/articles/') ? `${l.prefix}/` : fallbackHref);
    return `<option value="${esc(target)}"${l.code === lang ? ' selected' : ''}>${esc(l.name)}</option>`;
  }).join('');

  const navItems = [
    ['students', ui.navStudents],
    ['parents', ui.navParents],
    ['teachers', ui.navTeachers],
    ['organizations', ui.navOrganizations],
    ['affiliates', ui.navAffiliates],
    ['compare', ui.navCompare],
  ];

  const navLinks = navItems
    .map(([k, lbl]) => `<a href="${lp}/for/${k}/"${activePersona === k ? ' aria-current="page"' : ''}>${esc(lbl)}</a>`)
    .join('\n      ')
    .replace(`/for/compare/`, `/compare/`);

  const drawerLinks = navItems
    .map(([k, lbl]) => `<a href="${k === 'compare' ? `${lp}/compare/` : `${lp}/for/${k}/`}">${esc(lbl)}</a>`)
    .join('\n    ');

  return `<a class="lt-skip" href="#lt-main">Skip to content</a>
<div class="lt-progress" aria-hidden="true"><span></span></div>
<header class="lt-header">
  <div class="lt-header-inner">
    <a class="lt-brand" href="${lp}/">
      <img src="/logo.png" alt="LanguageTicket" width="32" height="32" decoding="async">
      <span>LanguageTicket</span>
      <span class="lt-brand-badge">${esc(ui.badge)}</span>
    </a>
    <nav class="lt-nav" aria-label="Primary">
      ${navLinks}
    </nav>
    <div class="lt-header-actions">
      <button type="button" class="lt-icon-btn" data-lt-search-open aria-label="${esc(ui.searchBtn)}" title="${esc(ui.searchBtn)} (⌘K)">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.4" y2="16.4"/></svg>
      </button>
      <button type="button" class="lt-icon-btn" data-lt-theme-toggle aria-label="${esc(ui.darkLabel)}" title="${esc(ui.darkLabel)}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      </button>
      <select class="lt-lang-select" data-lt-lang-select aria-label="Language">${langOptions}</select>
      <a class="lt-btn sm lt-header-cta" href="${APP_ORIGIN}${lp}/register/student">${esc(ui.navCta)}</a>
      <button type="button" class="lt-icon-btn lt-menu-btn" data-lt-menu-btn aria-expanded="false" aria-label="Menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
      </button>
    </div>
  </div>
  <nav class="lt-mobile-drawer" data-lt-drawer aria-label="Mobile navigation">
    ${drawerLinks}
    <a href="${lp}/articles/">${esc(ui.allArticles)}</a>
    <a href="${APP_ORIGIN}${lp}/register/student" style="color:var(--accent-ink)">${esc(ui.navCta)} →</a>
    <select class="lt-lang-select" data-lt-lang-select aria-label="Language">${langOptions}</select>
  </nav>
</header>`;
}

export function renderSharedOverlays({ lang = 'en' }) {
  const ui = getUiCopy(lang);
  const gIcon = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>';

  return `
<div class="lt-modal-backdrop" id="lt-search-modal" role="dialog" aria-modal="true" aria-label="${esc(ui.searchBtn)}" data-no-results="${esc(ui.noResults)}">
  <div class="lt-modal">
    <button type="button" class="lt-modal-close" data-lt-modal-close aria-label="Close">×</button>
    <h2 style="font-size:1.25rem;margin-bottom:12px">${esc(ui.searchBtn)}</h2>
    <input type="search" id="lt-search-input" class="lt-search-input" placeholder="${esc(ui.searchPh)}" autocomplete="off">
    <div id="lt-search-results" class="lt-search-results"></div>
  </div>
</div>

<button type="button" class="lt-offer-pill" id="lt-offer-pill" aria-label="${esc(ui.popupPill)}">
  <span style="width:10px;height:10px;border-radius:50%;background:var(--accent);display:inline-block"></span>
  <span>${esc(ui.popupPill)}</span>
</button>

<div class="lt-modal-backdrop" id="lt-discount-modal" role="dialog" aria-modal="true" aria-labelledby="lt-disc-title"
  data-tpl-title="${esc(ui.popupTitle)}" data-tpl-sub="${esc(ui.popupSub)}"
  data-tpl-kit-title="${esc(ui.popupKitTitle)}" data-tpl-kit-sub="${esc(ui.popupKitSub)}"
  data-done-title="${esc(ui.popupDoneTitle)}" data-done-body="${esc(ui.popupDoneBody)}"
  data-existing-title="${esc(ui.popupExistingTitle)}" data-existing-body="${esc(ui.popupExistingBody)}">
  <div class="lt-modal">
    <button type="button" class="lt-modal-close" data-lt-modal-close aria-label="Close">×</button>
    <div id="lt-disc-form-state">
      <span class="lt-eyebrow">LanguageTicket · Live &amp; Online</span>
      <h2 id="lt-disc-title" style="font-size:1.5rem;margin:10px 0 8px">${esc(ui.popupTitle.replace('{pct}', '10'))}</h2>
      <p id="lt-disc-sub" style="color:var(--muted);font-size:.92rem;margin:0 0 14px">${esc(ui.popupSub)}</p>
      <label style="display:block;font-size:.82rem;font-weight:700;margin-bottom:6px" for="lt-disc-role">${esc(ui.quizStep1.replace(/^[^·]*·\s*/, ''))}</label>
      <select id="lt-disc-role" style="width:100%;min-height:44px;border-radius:10px;border:1px solid var(--line-strong);background:var(--bg);padding:0 12px;margin-bottom:14px">
        <option value="student">${esc(ui.personas.students.label)}</option>
        <option value="parent">${esc(ui.personas.parents.label)}</option>
        <option value="organization">${esc(ui.personas.organizations.label)}</option>
        <option value="teacher">${esc(ui.personas.teachers.label)}</option>
        <option value="affiliate">${esc(ui.personas.affiliates.label)}</option>
      </select>
      <button type="button" class="lt-google-btn" id="lt-disc-google-btn">${gIcon}<span>${esc(ui.popupGoogleBtn)}</span></button>
      <label class="lt-optin-row"><input type="checkbox" id="lt-disc-optin"><span>${esc(ui.popupOptIn)}</span></label>
      <p style="font-size:.76rem;color:var(--muted);margin:0 0 10px">${esc(ui.popupNoSpam)}</p>
      <button type="button" class="lt-btn secondary sm" style="width:100%" data-lt-disc-dismiss>${esc(ui.popupDismiss)}</button>
    </div>
    <div id="lt-disc-done-state" hidden style="text-align:center;padding:12px 0">
      <span class="lt-eyebrow">LanguageTicket</span>
      <h2 id="lt-disc-done-title" style="font-size:1.55rem;margin:12px 0 8px">${esc(ui.popupDoneTitle)}</h2>
      <p id="lt-disc-done-body" style="color:var(--muted);margin:0 0 18px"></p>
      <a class="lt-btn" href="${APP_ORIGIN}/#/wallet" target="_blank" rel="noopener">${esc(ui.appLabel)} →</a>
    </div>
  </div>
</div>`;
}

export function renderSharedFooter({ lang = 'en' }) {
  const langObj = ALL_LANGS.find((l) => l.code === lang) || ALL_LANGS[0];
  const lp = langObj.prefix;
  const ui = getUiCopy(lang);
  const langLinks = ALL_LANGS.map((l) => `<a href="${l.prefix}/"${l.code === lang ? ' style="border-color:var(--accent);font-weight:800"' : ''}>${esc(l.name)}</a>`).join('');

  return `<footer class="lt-footer">
  <div class="lt-footer-inner">
    <div>
      <strong style="font-family:var(--heading);font-size:1.05rem">${esc(ui.siteName)}</strong>
      <p style="font-size:.84rem;color:var(--muted);margin:8px 0 0">${esc(ui.footerHours)}</p>
    </div>
    <div>
      <h4>${esc(ui.allHubsHeading)}</h4>
      <ul>
        <li><a href="${lp}/for/students/">${esc(ui.personas.students.label)}</a></li>
        <li><a href="${lp}/for/parents/">${esc(ui.personas.parents.label)}</a></li>
        <li><a href="${lp}/for/teachers/">${esc(ui.personas.teachers.label)}</a></li>
        <li><a href="${lp}/for/organizations/">${esc(ui.personas.organizations.label)}</a></li>
        <li><a href="${lp}/for/affiliates/">${esc(ui.personas.affiliates.label)}</a></li>
        <li><a href="${lp}/compare/">${esc(ui.personas.compare.label)}</a></li>
      </ul>
    </div>
    <div>
      <h4>LanguageTicket</h4>
      <ul>
        <li><a href="${MKT_ORIGIN}/">${esc(ui.mainSite)}</a></li>
        <li><a href="${MKT_ORIGIN}/customersupport/">Customer Support</a></li>
        <li><a href="${APP_ORIGIN}${lp}/">${esc(ui.appLabel)}</a></li>
        <li><a href="${TCH_ORIGIN}${lp}/">${esc(ui.teachLabel)}</a></li>
        <li><a href="${MKT_ORIGIN}/free-visuals/">${esc(ui.ctaSecondary)}</a></li>
        <li><a href="${MKT_ORIGIN}/tools/">Free Tools</a></li>
        <li><a href="${lp}/articles/">${esc(ui.allArticles)}</a></li>
      </ul>
    </div>
    <div>
      <h4>13 Languages</h4>
      <div class="lt-footer-lang">${langLinks}</div>
    </div>
  </div>
  <div class="lt-footer-bottom">
    <span>${esc(ui.footerBrand)} · <a href="${LEARN_ORIGIN}/rss.xml">RSS</a> · <a href="${LEARN_ORIGIN}/sitemap.xml">Sitemap</a> · <a href="${LEARN_ORIGIN}/llms.txt">llms.txt</a></span>
    <span>${esc(ui.supportLabel)}: <a href="mailto:support@languageticket.com" style="text-decoration:underline">support@languageticket.com</a></span>
  </div>
</footer>
<script src="/learn-app.js" defer></script>`;
}

export function renderQuizSection({ lang = 'en' }) {
  const ui = getUiCopy(lang);
  const quizPayload = JSON.stringify({
    questions: QUIZ_QUESTIONS,
    labels: { readMin: ui.readMin, getOffer: ui.quizGetOffer, getKit: ui.quizGetKit },
  }).replace(/</g, '\\u003c');

  const roleCards = ['students', 'parents', 'teachers', 'organizations', 'affiliates'].map((k) => (
    `<button type="button" class="lt-persona-card" data-persona="${k}" data-quiz-role="${k}">
      <span class="lt-p-icon">${PERSONA_SVG_ICONS[k]}</span>
      <h3>${esc(ui.personas[k].label)}</h3>
      <p>${esc(ui.personas[k].desc)}</p>
    </button>`
  )).join('\n');

  return `<section class="lt-section" id="personalize">
  <div class="lt-container">
    <div class="lt-quiz" id="lt-quiz-root">
      <div class="lt-quiz-head">
        <div>
          <h2 style="font-size:clamp(1.35rem,2.6vw,1.85rem)">${esc(ui.quizTitle)}</h2>
          <p style="margin:6px 0 0;color:var(--muted);font-size:.94rem">${esc(ui.quizSub)}</p>
        </div>
        <button type="button" class="lt-btn secondary sm" id="lt-quiz-reset">${esc(ui.quizReset)}</button>
      </div>
      <div data-quiz-step="1">
        <div class="lt-quiz-step">${esc(ui.quizStep1)}</div>
        <div class="lt-persona-grid">${roleCards}</div>
      </div>
      <div data-quiz-step="2" hidden>
        <div class="lt-quiz-step">${esc(ui.quizStep2)}</div>
        <div id="lt-quiz-questions" class="lt-quiz-qgrid"></div>
      </div>
      <div data-quiz-step="3" hidden>
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center;margin-bottom:8px">
          <div class="lt-quiz-step">${esc(ui.quizResultTitle)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <a id="lt-quiz-hub-link" class="lt-btn secondary sm" href="/for/students/">${esc(ui.quizOpenHub)}</a>
            <button type="button" id="lt-quiz-offer-btn" class="lt-btn sm">${esc(ui.quizGetOffer)}</button>
          </div>
        </div>
        <div id="lt-quiz-results" class="lt-card-grid"></div>
      </div>
    </div>
    <script type="application/json" id="lt-quiz-config">${quizPayload}</script>
  </div>
</section>`;
}

export function renderInformationGainHtml(informationGain, lang = 'en') {
  if (!informationGain || typeof informationGain !== 'object' || !informationGain.title) return '';
  const rl = getRingLabels(lang);
  const badge = informationGain.badge || rl.infoGainBadge;
  const summaryHtml = informationGain.summaryHtml || `<p>${esc(informationGain.summary || '')}</p>`;
  return `<aside class="lt-info-gain-box" aria-label="${esc(badge)}">
    <div class="lt-info-gain-kicker">✦ ${esc(badge)}</div>
    <h2 class="lt-info-gain-title">${esc(informationGain.title)}</h2>
    <div class="lt-info-gain-body">${summaryHtml}</div>
  </aside>`;
}

export function renderSingleRingHtml(ring, idx, lang = 'en') {
  const rl = getRingLabels(lang);
  const ringNo = idx + 1;
  const payload = JSON.stringify({ ...ring, index: idx, labels: rl }).replace(/</g, '\\u003c');
  const typeBadgeMap = {
    spot_the_trap: 'Diagnostic Hoop',
    sequence_builder: 'Syntax Builder',
    bucket_sort: 'Rapid Sorter',
    audio_ipa_hoop: 'Sound & IPA Lab',
    timed_speed_round: '20s Speed Arena',
    branching_dialogue: 'Boss Scenario',
  };
  const mechanicLabel = ring.badge || typeBadgeMap[ring.type] || 'Interactive Hoop';
  return `<section class="lt-ring-card" id="lt-ring-${ringNo}" data-lt-ring-card="${idx}" data-ring-type="${esc(ring.type)}">
    <div class="lt-ring-head">
      <div class="lt-ring-title-wrap">
        <span class="lt-ring-pill">${esc(rl.ringPrefix)} ${ringNo} / 3 · ${esc(mechanicLabel)}</span>
        <h3 class="lt-ring-title">${esc(ring.title)}</h3>
      </div>
      <span class="lt-ring-state-dot" data-lt-ring-status="${idx}" aria-hidden="true">○</span>
    </div>
    <p class="lt-ring-prompt">${esc(ring.prompt)}</p>
    <div class="lt-ring-stage" data-lt-ring-stage="${idx}"></div>
    <div class="lt-ring-feedback" data-lt-ring-feedback="${idx}" hidden></div>
    <script type="application/json" class="lt-ring-data">${payload}</script>
  </section>`;
}

export function renderCheatSheetVaultHtml(cheatSheet, lang = 'en', pDef = null, lp = '') {
  if (!cheatSheet || !Array.isArray(cheatSheet.bullets) || !cheatSheet.bullets.length) return '';
  const rl = getRingLabels(lang);
  const copyPlain = `${cheatSheet.title}\n` + cheatSheet.bullets.map((b) => `• ${stripTags(b)}`).join('\n');
  const evalHref = pDef ? pDef.secondaryHref(lp) : `${APP_ORIGIN}${lp}/register/student`;
  return `<section class="lt-cheatsheet-vault" id="lt-cheatsheet-vault" data-lt-cheatsheet>
    <div class="lt-cheatsheet-lock" data-lt-cs-locked>
      <div class="lt-ring-hud-inline">
        <span class="lt-ring-dot" data-lt-hud-dot="0">1</span>
        <span class="lt-ring-dot" data-lt-hud-dot="1">2</span>
        <span class="lt-ring-dot" data-lt-hud-dot="2">3</span>
      </div>
      <strong>${esc(rl.hudLabel)}</strong>
      <p>${esc(rl.cheatSheetLocked)}</p>
    </div>
    <div class="lt-cheatsheet-content" data-lt-cs-unlocked hidden>
      <div class="lt-cheatsheet-top">
        <div>
          <span class="lt-eyebrow">◉ ◉ ◉ ${esc(rl.cheatSheetTitle)}</span>
          <h3 style="margin:8px 0 0;font-size:1.28rem">${esc(cheatSheet.title)}</h3>
        </div>
        <button type="button" class="lt-btn sm" data-lt-copy-cheatsheet data-copy-text="${esc(copyPlain)}">${esc(rl.copyCheatSheet)}</button>
      </div>
      <ul class="lt-cheatsheet-list">
        ${cheatSheet.bullets.map((b) => `<li>${esc(stripTags(b))}</li>`).join('')}
      </ul>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
        <a class="lt-btn secondary sm" href="${esc(evalHref)}">Test This Live in 30-Min Evaluation →</a>
      </div>
    </div>
  </section>`;
}

export function renderSourcesAndFactChecksHtml(sources = [], factChecks = [], lang = 'en') {
  if (!Array.isArray(sources) || !sources.length) return '';
  const rl = getRingLabels(lang);
  const srcMap = new Map(sources.map((s, i) => [s.id, { ...s, num: i + 1 }]));
  const listHtml = sources.map((s, i) => (
    `<li id="ref-${esc(s.id || String(i + 1))}">
      <span class="lt-ref-num">[${i + 1}]</span>
      <div>
        <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>
        <span class="lt-ref-pub"> — ${esc(s.publisher)}${s.year ? ` (${esc(String(s.year))})` : ''}</span>
      </div>
    </li>`
  )).join('\n');

  const ledgerHtml = Array.isArray(factChecks) && factChecks.length
    ? `<details class="lt-fact-ledger">
        <summary>${esc(rl.factLedgerHeading)} (${factChecks.length})</summary>
        <ul>
          ${factChecks.map((fc) => {
            const ref = srcMap.get(fc.sourceId);
            return `<li><strong>Verified (${esc(fc.verifiedAt || '2026')}):</strong> ${esc(fc.claim)}${ref ? ` <a href="#ref-${esc(ref.id)}">[${ref.num}]</a>` : ''}</li>`;
          }).join('')}
        </ul>
      </details>`
    : '';

  return `<section class="lt-sources-box" id="lt-verified-sources">
    <h2>${esc(rl.sourcesHeading)}</h2>
    <ol class="lt-sources-list">${listHtml}</ol>
    ${ledgerHtml}
  </section>`;
}

export function injectInteractiveFeaturesIntoInnerHtml({
  innerHtml,
  informationGain = null,
  interactiveRings = [],
  cheatSheet = null,
  sources = [],
  factChecks = [],
  lang = 'en',
  pDef = null,
  lp = '',
}) {
  let out = String(innerHtml || '');
  const igHtml = renderInformationGainHtml(informationGain, lang);
  const rings = Array.isArray(interactiveRings) ? interactiveRings.slice(0, 3) : [];
  const csHtml = renderCheatSheetVaultHtml(cheatSheet, lang, pDef, lp);
  const srcHtml = renderSourcesAndFactChecksHtml(sources, factChecks, lang);

  if (!rings.length && !igHtml && !srcHtml) return out;

  // Weave rings between H2 sections inside <div class="prose">...</div> so prose stays 100% visible & crawlable
  const proseOpenRe = /<div class="prose">/i;
  if (proseOpenRe.test(out)) {
    if (rings.length) {
      const h2Matches = [...out.matchAll(/<h2\b[^>]*>/gi)];
      const ringHtmls = rings.map((r, i) => renderSingleRingHtml(r, i, lang));
      if (h2Matches.length >= 4) {
        const pos2 = h2Matches[1].index;
        const pos4 = h2Matches[Math.min(3, h2Matches.length - 1)].index;
        out = out.slice(0, pos4) + ringHtmls[1] + '\n' + out.slice(pos4);
        out = out.slice(0, pos2) + ringHtmls[0] + '\n' + out.slice(pos2);
        const rem = ringHtmls.slice(2).join('\n') + '\n' + csHtml + '\n' + srcHtml;
        if (/<section class="faq-list">/i.test(out)) {
          out = out.replace(/<section class="faq-list">/i, `${rem}\n<section class="faq-list">`);
        } else {
          out = out.replace(/<\/div>\s*$/, `\n${rem}\n</div>`);
        }
      } else {
        const bundle = ringHtmls.join('\n') + '\n' + csHtml + '\n' + srcHtml;
        if (/<section class="faq-list">/i.test(out)) {
          out = out.replace(/<section class="faq-list">/i, `${bundle}\n<section class="faq-list">`);
        } else {
          out += `\n${bundle}`;
        }
      }
    }
    if (igHtml) {
      out = out.replace(proseOpenRe, `<div class="prose">\n${igHtml}\n`);
    }
    return out;
  }

  return `${igHtml}\n${out}\n${rings.map((r, i) => renderSingleRingHtml(r, i, lang)).join('\n')}\n${csHtml}\n${srcHtml}`;
}

export function renderStandaloneArticle({
  slug,
  title,
  eyebrow,
  deck,
  categoryFile,
  categoryName,
  persona = null,
  track = null,
  innerHtml,
  datePublished = '2026-12-21',
  dateModified = '2026-12-21',
  lang = 'en',
  ldExtra = {},
  faqEntities = null,
  hreflangs = [],
  canonicalOverride = null,
  rssUrl = null,
  switchLink = null,
  relatedItems = [],
  informationGain = null,
  sources = null,
  factChecks = null,
  interactiveRings = null,
  cheatSheet = null,
  robotsMeta = 'index,follow,max-image-preview:large,max-snippet:-1',
}) {
  const langObj = ALL_LANGS.find((l) => l.code === lang) || ALL_LANGS[0];
  const lp = langObj.prefix;
  const ui = getUiCopy(lang);
  const autoCls = classifyArticle(slug, categoryFile || '', title || '');
  const pKey = persona && PERSONA_DEFS[persona] ? persona : autoCls.persona;
  const tKey = track || autoCls.track;
  const pDef = PERSONA_DEFS[pKey] || PERSONA_DEFS.students;
  const pLabel = ui.personas[pKey]?.label || pKey;
  const tLabel = ui.tracks[tKey] || categoryName || tKey;
  const hubHref = pKey === 'compare' ? `${lp}/compare/` : `${lp}/for/${pKey}/`;
  const canonical = canonicalOverride || `${LEARN_ORIGIN}${lp}/articles/${slug}/`;
  const feedHref = rssUrl || (lang === 'en' ? `${LEARN_ORIGIN}/rss.xml` : `${LEARN_ORIGIN}${lp}/rss.xml`);
  const heroImagePath = pDef.image || '/logo.png';
  const heroImageUrl = `${LEARN_ORIGIN}${heroImagePath}`;
  const cleanTitle = title.replace(/\s*\|\s*(?:LanguageTicket Learn|مركز تعلّم LanguageTicket)\s*$/i, '').trim();
  const cleanDesc = esc((deck || stripTags(innerHtml)).slice(0, 158));
  const readMin = estimateReadMin(innerHtml);

  const rl = getRingLabels(lang);
  const validSources = Array.isArray(sources) ? sources : [];
  const validRings = Array.isArray(interactiveRings) ? interactiveRings.slice(0, 3) : [];
  const enrichedInnerHtml = injectInteractiveFeaturesIntoInnerHtml({
    innerHtml,
    informationGain,
    interactiveRings: validRings,
    cheatSheet,
    sources: validSources,
    factChecks: Array.isArray(factChecks) ? factChecks : [],
    lang,
    pDef,
    lp,
  });

  const citationLd = validSources.length
    ? {
        citation: validSources.map((s) => ({
          '@type': 'CreativeWork',
          name: s.title,
          publisher: { '@type': 'Organization', name: s.publisher || 'Reference' },
          url: s.url,
        })),
      }
    : {};

  const articleObj = {
    '@type': 'Article',
    headline: cleanTitle,
    description: (deck || cleanTitle).slice(0, 200),
    image: heroImageUrl,
    url: canonical,
    datePublished,
    dateModified,
    inLanguage: lang,
    audience: { '@type': 'EducationalAudience', educationalRole: pDef.roleValue },
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    author: { '@type': 'Organization', name: 'LanguageTicket Editorial & Academic Team', url: LEARN_ORIGIN },
    publisher: {
      '@type': 'EducationalOrganization',
      name: 'LanguageTicket',
      url: MKT_ORIGIN,
      logo: { '@type': 'ImageObject', url: `${MKT_ORIGIN}/logo.png` },
    },
    ...citationLd,
    ...ldExtra,
  };

  const breadcrumbObj = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: ui.crumbRoot, item: `${LEARN_ORIGIN}${lp}/` },
      { '@type': 'ListItem', position: 2, name: pLabel, item: `${LEARN_ORIGIN}${hubHref}` },
      { '@type': 'ListItem', position: 3, name: cleanTitle, item: canonical },
    ],
  };

  const graph = [articleObj, breadcrumbObj];
  if (Array.isArray(faqEntities) && faqEntities.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqEntities.map((q) => ({
        '@type': 'Question',
        name: q.name,
        acceptedAnswer: { '@type': 'Answer', text: q.answer },
      })),
    });
  }
  const ldJson = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
  const hreflangHtml = Array.isArray(hreflangs) && hreflangs.length
    ? hreflangs.map((h) => `<link rel="alternate" hreflang="${esc(h.hreflang)}" href="${esc(h.href)}">`).join('\n')
    : '';

  const relatedHtml = Array.isArray(relatedItems) && relatedItems.length
    ? `<section class="lt-related-section"><h2 style="font-size:1.35rem;margin-bottom:4px">${esc(ui.relatedHeading)}</h2><div class="lt-card-grid">${
      relatedItems.slice(0, 3).map((r) => (
        `<article class="lt-card"><div class="lt-card-meta"><span class="lt-card-track">${esc(ui.tracks[r.track] || r.track)}</span></div><h3><a href="${esc(r.url)}">${esc(r.title)}</a></h3><p>${esc((r.deck || '').slice(0, 110))}</p></article>`
      )).join('')
    }</div></section>`
    : '';

  return `<!doctype html>
<html lang="${esc(lang)}" dir="${langObj.dir}" data-lt-lang="${esc(lang)}" data-persona="${esc(pKey)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="${esc(robotsMeta)}">
<title>${esc(cleanTitle)} | ${esc(ui.siteName)}</title>
<meta name="description" content="${cleanDesc}">
<link rel="canonical" href="${esc(canonical)}">
${hreflangHtml}
<link rel="alternate" type="application/rss+xml" title="${esc(ui.siteName)} RSS" href="${esc(feedHref)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(ui.siteName)}">
<meta property="og:title" content="${esc(cleanTitle)}">
<meta property="og:description" content="${cleanDesc}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(heroImageUrl)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(cleanTitle)}">
<meta name="twitter:description" content="${cleanDesc}">
<meta name="twitter:image" content="${esc(heroImageUrl)}">
<meta name="theme-color" content="#ffffff">
${FAVICON_TAGS}
<link rel="stylesheet" href="/learn-shared.css">
<script type="application/ld+json">${ldJson}</script>
</head>
<body>
${renderSharedHeader({ lang, activePersona: pKey, subPath: `/articles/${slug}/`, hreflangs })}
<main id="lt-main" class="lt-article-shell">
  <aside class="lt-sidebar" aria-label="Article navigation">
    ${validRings.length ? `<div class="lt-side-card lt-ring-hud-card" data-lt-ring-hud>
      <div class="lt-side-title">${esc(rl.hudLabel)}</div>
      <div class="lt-ring-hud-dots">
        ${validRings.map((_, i) => `<a href="#lt-ring-${i + 1}" class="lt-ring-dot" data-lt-hud-dot="${i}" aria-label="${esc(rl.ringPrefix)} ${i + 1}">${i + 1}</a>`).join('')}
      </div>
      <div class="lt-ring-hud-score"><span data-lt-ring-count>0</span> / ${validRings.length} ${esc(rl.cleared)}</div>
    </div>` : ''}
    <div class="lt-side-card lt-side-card--toc">
      <div class="lt-side-title">${esc(ui.tocHeading)}</div>
      <ul id="lt-toc-list" class="lt-toc"></ul>
    </div>
    <div class="lt-side-card">
      <div class="lt-side-title">${esc(pLabel)}</div>
      <p style="margin:0 0 12px;font-size:.86rem;color:var(--muted)">${esc(ui.personas[pKey]?.desc || '')}</p>
      <a class="lt-btn sm" style="width:100%" href="${esc(pDef.ctaHref(lp))}">${esc(ui.ctaPrimary)}</a>
      <a class="lt-btn secondary sm" style="width:100%;margin-top:8px" href="${esc(hubHref)}">${esc(ui.quizOpenHub)}</a>
    </div>
  </aside>
  <article class="article-entry" data-slug="${esc(slug)}" data-persona="${esc(pKey)}">
    <nav class="lt-crumbs" aria-label="Breadcrumb">
      <a href="${lp}/">${esc(ui.crumbRoot)}</a><span>/</span>
      <a href="${esc(hubHref)}">${esc(pLabel)}</a><span>/</span>
      <span>${esc(tLabel)}</span>
    </nav>
    <div class="lt-article-head">
      <span class="lt-eyebrow">${esc(eyebrow || tLabel)}</span>
      <div class="lt-meta-row" style="margin-top:10px">
        <span>${readMin} ${esc(ui.readMin)}</span>
        <span>·</span>
        <span>${esc(dateModified)}</span>
        ${validSources.length ? `<a href="#lt-verified-sources" class="lt-fact-badge">✓ ${esc(rl.factCheckedBadge.replace('{n}', String(validSources.length)))}</a>` : ''}
        ${switchLink ? `<a href="${esc(switchLink.href)}" style="text-decoration:underline;font-weight:700">${esc(switchLink.label)}</a>` : ''}
        <div class="lt-meta-actions">
          <button type="button" class="lt-btn secondary sm" data-lt-save data-save-label="${esc(ui.saveLabel)}" data-saved-label="${esc(ui.savedLabel)}">${esc(ui.saveLabel)}</button>
          <button type="button" class="lt-btn secondary sm" data-lt-copy data-copied-label="${esc(ui.copiedLabel)}">${esc(ui.copyLabel)}</button>
        </div>
      </div>
      ${validRings.length ? `<div class="lt-mobile-ring-bar" data-lt-ring-hud>
        <strong>${esc(rl.hudLabel)}:</strong>
        <div class="lt-ring-hud-dots">
          ${validRings.map((_, i) => `<a href="#lt-ring-${i + 1}" class="lt-ring-dot" data-lt-hud-dot="${i}">${i + 1}</a>`).join('')}
        </div>
        <span class="lt-ring-hud-score"><span data-lt-ring-count>0</span>/${validRings.length}</span>
      </div>` : ''}
    </div>
    ${enrichedInnerHtml.replace(/<\/header>/i, `<div class="lt-best-for"><strong>${esc(ui.bestFor)}:</strong> ${esc(pLabel)} — ${esc(tLabel)}</div><div class="lt-mobile-toc"><select id="lt-mobile-toc-select" aria-label="${esc(ui.tocHeading)}"><option value="">${esc(ui.tocHeading)}…</option></select></div></header>${pDef.image && !enrichedInnerHtml.includes('lt-article-hero') ? `<figure class="lt-article-hero"><img src="${esc(heroImagePath)}" alt="${esc(cleanTitle)}" width="800" height="500" loading="eager" decoding="async" fetchpriority="high"></figure>` : ''}`)}
    <div class="lt-cta-box">
      <h2>${esc(ui.ctaTitle)}</h2>
      <p>${esc(ui.ctaBody)}</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        <a class="lt-btn" href="${esc(pDef.ctaHref(lp))}">${esc(ui.ctaPrimary)}</a>
        <a class="lt-btn secondary" style="background:#1a2233;color:#f8fafc;border-color:#334155" href="${esc(pDef.secondaryHref(lp))}">${esc(ui.ctaSecondary)}</a>
      </div>
    </div>
    ${relatedHtml}
  </article>
</main>
${renderSharedFooter({ lang })}
${renderSharedOverlays({ lang })}
</body>
</html>
`;
}

export function renderFaqBlockHtml(faqEntities, heading = 'Frequently Asked Questions') {
  if (!Array.isArray(faqEntities) || !faqEntities.length) return '';
  return `<section class="faq-list"><h2>${esc(heading)}</h2>${faqEntities
    .map((q, i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(q.name)}</summary><p>${esc(q.answer)}</p></details>`)
    .join('\n')}</section>`;
}

export function renderStandalone404({ knownSlugs = [], lang = 'en' } = {}) {
  const ui = getUiCopy(lang);
  const heroImg = `${LEARN_ORIGIN}/images/spoken-english.webp`;
  const knownPayload = JSON.stringify([...new Set(knownSlugs)]).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en" dir="ltr" data-lt-lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,follow">
<title>Page Moved or Not Found | ${esc(ui.siteName)}</title>
<meta name="description" content="Browse LanguageTicket Learn guides across 13 languages for students, parents, teachers, organizations, and affiliates.">
<meta property="og:image" content="${esc(heroImg)}">
<meta name="theme-color" content="#ffffff">
${FAVICON_TAGS}
<link rel="stylesheet" href="/learn-shared.css">
</head>
<body>
${renderSharedHeader({ lang: 'en', activePersona: null, subPath: '/', hreflangs: [] })}
<main id="lt-main" class="lt-404-wrap">
  <div class="lt-404-card">
    <span class="lt-eyebrow">LanguageTicket Learn · 404</span>
    <h1 style="margin:12px 0 10px">We couldn’t find that exact guide URL</h1>
    <p style="margin:0 0 18px;color:var(--muted)">We reorganized our library into role-based hubs so every guide is faster to browse. Try instant search or pick your role below.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button type="button" class="lt-btn" data-lt-open-search>Search All Guides (Ctrl+K)</button>
      <a class="lt-btn secondary" href="/">Back to Learn Home</a>
      <a class="lt-btn secondary" href="/articles/">Browse Full Index</a>
    </div>
    <div class="lt-404-grid" aria-label="Role hubs">
      <a href="/for/students/"><span>Students &amp; Adults</span><span>→</span></a>
      <a href="/for/parents/"><span>Parents &amp; Kids</span><span>→</span></a>
      <a href="/for/teachers/"><span>Teachers</span><span>→</span></a>
      <a href="/for/organizations/"><span>Organizations &amp; HR</span><span>→</span></a>
      <a href="/for/affiliates/"><span>Affiliates</span><span>→</span></a>
      <a href="/compare/"><span>Comparisons</span><span>→</span></a>
    </div>
  </div>
</main>
<script>
(function(){
  try {
    var known = new Set(${knownPayload});
    var path = window.location.pathname.replace(/\\/+$/, '');
    var raw = path.split('/').filter(Boolean).pop() || '';
    var research = {
      'cefr-english-levels-explained': 'https://www.languageticket.com/research/cefr-english-levels-explained/',
      'raising-bilingual-children-guide': 'https://www.languageticket.com/research/raising-bilingual-children-guide/',
      'why-1-on-1-native-lessons-beat-apps': 'https://www.languageticket.com/research/why-1-on-1-native-lessons-beat-apps/'
    };
    if (research[raw]) { window.location.replace(research[raw]); return; }
    if (raw && known.has(raw) && path.indexOf('/articles/') === -1) {
      window.location.replace('/articles/' + raw + '/');
      return;
    }
    var btn = document.querySelector('[data-lt-open-search]');
    if (btn) btn.addEventListener('click', function(){
      var trigger = document.getElementById('lt-search-btn') || document.querySelector('[data-lt-search-trigger]');
      if (trigger) trigger.click();
    });
  } catch (_) {}
})();
</script>
${renderSharedFooter({ lang: 'en' })}
${renderSharedOverlays({ lang: 'en' })}
</body>
</html>
`;
}
