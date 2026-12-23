/* LanguageTicket Learn — Interactive Hub, Quiz, Search, Reading UX & Google Discount Popup */
(function () {
  const ROOT = document.documentElement;
  const LANG = ROOT.dataset.ltLang || 'en';
  const LANG_PREFIX = LANG === 'en' ? '' : '/' + LANG;
  const PAGE_PERSONA = ROOT.dataset.persona || 'students';
  const APP_ORIGIN = 'https://languageticket.app';
  const DISCOUNT_API = APP_ORIGIN + '/api/public/learn-discount-config';
  const OAUTH_START = APP_ORIGIN + '/api/auth/google/start';
  const REWARD_ROLES = new Set(['student', 'parent', 'organization']);
  const ROLE_MAP = { students: 'student', parents: 'parent', teachers: 'teacher', organizations: 'organization', affiliates: 'affiliate', compare: 'student' };

  const LS_THEME = 'lt_learn_theme';
  const LS_ROLE = 'lt_learn_persona';
  const LS_QUIZ = 'lt_learn_quiz_v1';
  const LS_SAVED = 'lt_learn_saved_v1';
  const LS_POPUP_DISMISS = 'lt_learn_popup_dismiss_ts';
  const LS_POPUP_CLAIMED = 'lt_learn_popup_claimed';
  const SNOOZE_MS = 14 * 24 * 3600 * 1000;

  let indexCache = null;
  let discountCfg = { enabled: true, discountPct: 10, expiryDays: 14 };
  let activePersona = PAGE_PERSONA;
  let quizAnswers = {};
  let popupTimer = null;

  const qs = (sel, ctx = document) => ctx.querySelector(sel);
  const qsa = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function readJsonLs(k, fb) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; }
  }
  function writeLs(k, v) {
    try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch {}
  }

  /* 1. Theme Toggle */
  function initTheme() {
    const saved = localStorage.getItem(LS_THEME);
    const sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    ROOT.dataset.theme = saved || (sysDark ? 'dark' : 'light');
    qsa('[data-lt-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = ROOT.dataset.theme === 'dark' ? 'light' : 'dark';
        ROOT.dataset.theme = next;
        writeLs(LS_THEME, next);
      });
    });
  }

  /* 2. Mobile Menu & Language Switcher */
  function initNav() {
    const menuBtn = qs('[data-lt-menu-btn]');
    const drawer = qs('[data-lt-drawer]');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', () => {
        const open = drawer.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    qsa('[data-lt-lang-select]').forEach((langSel) => {
      langSel.addEventListener('change', () => {
        const target = langSel.value;
        if (target) location.href = target;
      });
    });
  }

  /* 3. Load compact per-locale catalog JSON lazily */
  async function loadIndex() {
    if (indexCache) return indexCache;
    try {
      const res = await fetch('/data/articles-index-' + encodeURIComponent(LANG) + '.json', { cache: 'default' });
      if (res.ok) {
        indexCache = await res.json();
        return indexCache;
      }
    } catch {}
    try {
      const res = await fetch('/data/articles-index-en.json', { cache: 'default' });
      if (res.ok) {
        indexCache = await res.json();
        return indexCache;
      }
    } catch {}
    return [];
  }

  /* 4. Reading Progress, Auto-TOC, Copy & Bookmarks */
  function initArticleUx() {
    const prog = qs('.lt-progress > span');
    const article = qs('article.article-entry');
    if (prog && article) {
      const onScroll = () => {
        const rect = article.getBoundingClientRect();
        const total = Math.max(1, article.offsetHeight - window.innerHeight * 0.6);
        const pct = Math.max(0, Math.min(100, ((-rect.top + 80) / total) * 100));
        prog.style.width = pct.toFixed(1) + '%';
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }

    const headings = qsa('.prose h2');
    const tocList = qs('#lt-toc-list');
    const mobileSel = qs('#lt-mobile-toc-select');
    if (!headings.length) {
      const card = qs('.lt-side-card--toc');
      if (card) card.style.display = 'none';
      const mt = qs('.lt-mobile-toc');
      if (mt) mt.style.display = 'none';
    } else {
      const links = [];
      headings.forEach((h2, idx) => {
        if (!h2.id) {
          h2.id = 'sec-' + (idx + 1) + '-' + h2.textContent.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '-').replace(/^-|-$/g, '').slice(0, 42);
        }
        if (tocList) {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = '#' + h2.id;
          a.textContent = h2.textContent;
          li.appendChild(a);
          tocList.appendChild(li);
          links.push({ id: h2.id, a });
        }
        if (mobileSel) {
          const opt = document.createElement('option');
          opt.value = '#' + h2.id;
          opt.textContent = h2.textContent;
          mobileSel.appendChild(opt);
        }
      });
      if (mobileSel) {
        mobileSel.addEventListener('change', () => {
          if (mobileSel.value) qs(mobileSel.value)?.scrollIntoView({ behavior: 'smooth' });
        });
      }
      if ('IntersectionObserver' in window && links.length) {
        const io = new IntersectionObserver((entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) {
              links.forEach((l) => l.a.classList.toggle('active', l.id === en.target.id));
            }
          });
        }, { rootMargin: '-15% 0px -70% 0px' });
        headings.forEach((h) => io.observe(h));
      }
    }

    const copyBtn = qs('[data-lt-copy]');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(location.href.split('#')[0]);
          const orig = copyBtn.textContent;
          copyBtn.textContent = copyBtn.dataset.copiedLabel || 'Copied!';
          setTimeout(() => { copyBtn.textContent = orig; }, 1600);
        } catch {}
      });
    }

    const saveBtn = qs('[data-lt-save]');
    if (saveBtn && article) {
      const slug = article.dataset.slug || location.pathname;
      const syncSave = () => {
        const list = readJsonLs(LS_SAVED, []);
        const saved = list.includes(slug);
        saveBtn.textContent = saved ? (saveBtn.dataset.savedLabel || 'Saved') : (saveBtn.dataset.saveLabel || 'Save');
        saveBtn.classList.toggle('active', saved);
      };
      syncSave();
      saveBtn.addEventListener('click', () => {
        const list = readJsonLs(LS_SAVED, []);
        const next = list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug];
        writeLs(LS_SAVED, next);
        syncSave();
      });
    }
  }

  /* 5. Track Filters on Persona Hubs */
  function initTrackFilters() {
    const bar = qs('[data-lt-track-bar]');
    const grid = qs('[data-lt-filter-grid]');
    if (!bar || !grid) return;
    const chips = qsa('[data-track-filter]', bar);
    const cards = qsa('[data-track]', grid);
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const val = chip.dataset.trackFilter;
        chips.forEach((c) => c.classList.toggle('active', c === chip));
        cards.forEach((card) => {
          card.style.display = (!val || val === 'all' || card.dataset.track === val) ? '' : 'none';
        });
      });
    });
  }

  /* 6. Instant Search Modal (/ or Cmd/Ctrl+K) */
  function initSearch() {
    const modal = qs('#lt-search-modal');
    const input = qs('#lt-search-input');
    const out = qs('#lt-search-results');
    if (!modal || !input || !out) return;

    const open = async () => {
      modal.classList.add('open');
      input.focus();
      const data = await loadIndex();
      render(data.slice(0, 8));
    };
    const close = () => modal.classList.remove('open');

    const render = (items) => {
      if (!items.length) {
        out.innerHTML = `<p style="color:var(--muted);font-size:.9rem;margin:8px 0">${esc(modal.dataset.noResults || 'No matching guides found.')}</p>`;
        return;
      }
      out.innerHTML = items.slice(0, 14).map((it) => (
        `<a class="lt-search-item" href="${esc(it.url)}"><strong>${esc(it.title)}</strong><small>${esc(it.personaLabel || it.persona)} · ${esc(it.trackLabel || it.track)} · ${it.readMin || 6} min</small></a>`
      )).join('');
    };

    qsa('[data-lt-search-open]').forEach((b) => b.addEventListener('click', open));
    qsa('[data-lt-modal-close]', modal).forEach((b) => b.addEventListener('click', close));
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

    input.addEventListener('input', async () => {
      const q = input.value.trim().toLowerCase();
      const data = await loadIndex();
      if (!q) return render(data.slice(0, 8));
      const matched = data.filter((it) => (
        String(it.title || '').toLowerCase().includes(q)
        || String(it.deck || '').toLowerCase().includes(q)
        || String(it.track || '').toLowerCase().includes(q)
        || String(it.persona || '').toLowerCase().includes(q)
        || (it.tags || []).some((t) => String(t).toLowerCase().includes(q))
      ));
      render(matched);
    });

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
      else if (e.key === 'Escape') {
        close();
        qs('#lt-discount-modal')?.classList.remove('open');
      }
    });
  }

  /* 7. Interactive Role Picker + 3-Question Recommender */
  function initQuiz() {
    const root = qs('#lt-quiz-root');
    if (!root) return;
    let dataEl;
    try { dataEl = JSON.parse(qs('#lt-quiz-config')?.textContent || '{}'); } catch { dataEl = {}; }
    const questionsByPersona = dataEl.questions || {};
    const labels = dataEl.labels || {};

    const step1 = qs('[data-quiz-step="1"]', root);
    const step2 = qs('[data-quiz-step="2"]', root);
    const step3 = qs('[data-quiz-step="3"]', root);
    const qWrap = qs('#lt-quiz-questions', root);
    const resGrid = qs('#lt-quiz-results', root);
    const openHub = qs('#lt-quiz-hub-link', root);
    const offerBtn = qs('#lt-quiz-offer-btn', root);
    const resetBtn = qs('#lt-quiz-reset', root);

    const savedPersona = localStorage.getItem(LS_ROLE);
    const savedQuiz = readJsonLs(LS_QUIZ, {});

    function applyPersonaTheme(p) {
      if (!p) return;
      activePersona = p;
      ROOT.dataset.persona = p;
      qsa('[data-quiz-role]', root).forEach((b) => b.classList.toggle('active', b.dataset.quizRole === p));
    }

    async function renderResults(persona, answers) {
      const catalog = await loadIndex();
      const kwSet = new Set(Object.values(answers || {}).map((v) => String(v).toLowerCase()));
      const scored = catalog.map((it) => {
        let score = 0;
        if (it.persona === persona) score += 20;
        if (it.featured) score += 4;
        const hay = `${it.slug} ${it.title} ${it.deck} ${it.track} ${(it.tags || []).join(' ')}`.toLowerCase();
        kwSet.forEach((kw) => { if (kw && hay.includes(kw)) score += 6; });
        return { it, score };
      }).sort((a, b) => b.score - a.score).slice(0, 6).map((x) => x.it);

      if (resGrid) {
        resGrid.innerHTML = scored.map((it) => (
          `<article class="lt-card"><div class="lt-card-meta"><span class="lt-card-track">${esc(it.trackLabel || it.track)}</span></div><h3><a href="${esc(it.url)}">${esc(it.title)}</a></h3><p>${esc((it.deck || '').slice(0, 120))}</p><div class="lt-card-foot"><span>${esc(it.personaLabel || it.persona)}</span><span>${it.readMin || 6} ${esc(labels.readMin || 'min')}</span></div></article>`
        )).join('');
      }
      if (openHub) openHub.href = `${LANG_PREFIX}/for/${persona}/`;
      if (offerBtn) {
        const isBuyer = REWARD_ROLES.has(ROLE_MAP[persona] || 'student');
        offerBtn.textContent = isBuyer ? (labels.getOffer || 'Claim 10% Reader Code') : (labels.getKit || 'Get Free Role Kit');
      }
      step1.hidden = true; step2.hidden = true; step3.hidden = false;
    }

    function renderQuestions(persona) {
      const qsList = questionsByPersona[persona] || [];
      quizAnswers = savedQuiz[persona] || {};
      qWrap.innerHTML = qsList.map((item) => (
        `<div class="lt-quiz-group"><h4>${esc(item.q)}</h4><div class="lt-chip-row">${
          item.options.map(([val, lbl]) => (
            `<button type="button" class="lt-chip${quizAnswers[item.key] === val ? ' active' : ''}" data-qk="${esc(item.key)}" data-qv="${esc(val)}">${esc(lbl)}</button>`
          )).join('')
        }</div></div>`
      )).join('');

      qsa('[data-qk]', qWrap).forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = btn.dataset.qk, v = btn.dataset.qv;
          quizAnswers[k] = v;
          qsa(`[data-qk="${k}"]`, qWrap).forEach((b) => b.classList.toggle('active', b === btn));
          const all = readJsonLs(LS_QUIZ, {});
          all[persona] = quizAnswers;
          writeLs(LS_QUIZ, all);
          if (qsList.every((q) => quizAnswers[q.key])) {
            setTimeout(() => renderResults(persona, quizAnswers), 180);
          }
        });
      });
      step1.hidden = true; step2.hidden = false; step3.hidden = true;
    }

    qsa('[data-quiz-role]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.quizRole;
        applyPersonaTheme(p);
        writeLs(LS_ROLE, p);
        renderQuestions(p);
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => { step1.hidden = false; step2.hidden = true; step3.hidden = true; });
    }
    if (offerBtn) {
      offerBtn.addEventListener('click', () => window.__ltOpenDiscountModal?.(ROLE_MAP[activePersona] || 'student'));
    }

    if (savedPersona && questionsByPersona[savedPersona] && savedQuiz[savedPersona] && Object.keys(savedQuiz[savedPersona]).length >= 3) {
      applyPersonaTheme(savedPersona);
      quizAnswers = savedQuiz[savedPersona];
      renderResults(savedPersona, quizAnswers);
    }
  }

  /* 8. Google Sign-In Discount Code Popup */
  async function initDiscountPopup() {
    const modal = qs('#lt-discount-modal');
    const pill = qs('#lt-offer-pill');
    if (!modal) return;

    const alreadyClaimed = localStorage.getItem(LS_POPUP_CLAIMED) === '1';
    const dismissedAt = Number(localStorage.getItem(LS_POPUP_DISMISS) || 0);
    const isSnoozed = dismissedAt > 0 && (Date.now() - dismissedAt < SNOOZE_MS);

    try {
      const r = await fetch(DISCOUNT_API, { cache: 'default' });
      if (r.ok) {
        const cfg = await r.json();
        if (cfg && typeof cfg.enabled === 'boolean') discountCfg = cfg;
      }
    } catch {}

    if (!discountCfg.enabled) {
      pill?.classList.add('hidden');
      return;
    }

    const roleSel = qs('#lt-disc-role', modal);
    const titleEl = qs('#lt-disc-title', modal);
    const subEl = qs('#lt-disc-sub', modal);
    const optIn = qs('#lt-disc-optin', modal);
    const gBtn = qs('#lt-disc-google-btn', modal);
    const formState = qs('#lt-disc-form-state', modal);
    const doneState = qs('#lt-disc-done-state', modal);
    const doneTitle = qs('#lt-disc-done-title', modal);
    const doneBody = qs('#lt-disc-done-body', modal);

    const tTitle = modal.dataset.tplTitle || 'Unlock {pct}% Off Your First Credit Pack';
    const tSub = modal.dataset.tplSub || 'Verify with Google (email only—no Calendar access).';
    const tKitTitle = modal.dataset.tplKitTitle || 'Get Your Free {role} Welcome Kit';
    const tKitSub = modal.dataset.tplKitSub || 'Verify with Google to receive your starter kit.';

    function syncCopy() {
      const role = roleSel?.value || 'student';
      const buying = REWARD_ROLES.has(role);
      if (titleEl) titleEl.textContent = buying ? tTitle.replace('{pct}', String(discountCfg.discountPct || 10)) : tKitTitle.replace('{role}', role);
      if (subEl) subEl.textContent = buying ? tSub : tKitSub.replace('{role}', role);
    }

    function openModal(roleOverride) {
      const p = localStorage.getItem(LS_ROLE) || PAGE_PERSONA;
      const defaultRole = roleOverride || ROLE_MAP[p] || 'student';
      if (roleSel && ['student', 'parent', 'organization', 'teacher', 'affiliate'].includes(defaultRole)) roleSel.value = defaultRole;
      syncCopy();
      if (formState) formState.hidden = false;
      if (doneState) doneState.hidden = true;
      modal.classList.add('open');
    }
    window.__ltOpenDiscountModal = openModal;

    function dismissModal() {
      modal.classList.remove('open');
      writeLs(LS_POPUP_DISMISS, String(Date.now()));
    }

    roleSel?.addEventListener('change', syncCopy);
    pill?.addEventListener('click', () => openModal());
    qsa('[data-lt-modal-close]', modal).forEach((b) => b.addEventListener('click', dismissModal));
    qsa('[data-lt-disc-dismiss]', modal).forEach((b) => b.addEventListener('click', dismissModal));
    modal.addEventListener('click', (e) => { if (e.target === modal) dismissModal(); });

    if (alreadyClaimed) {
      pill?.classList.add('hidden');
    } else {
      // Handle redirect fallback URL flags (?lt_reward=sent|existing)
      const sp = new URLSearchParams(location.search);
      if (sp.has('lt_reward')) {
        writeLs(LS_POPUP_CLAIMED, '1');
        pill?.classList.add('hidden');
        if (formState) formState.hidden = true;
        if (doneState) doneState.hidden = false;
        const ex = sp.get('lt_reward') === 'existing';
        if (doneTitle) doneTitle.textContent = ex ? (modal.dataset.existingTitle || 'Already Claimed') : (modal.dataset.doneTitle || 'Check Your Inbox!');
        if (doneBody) doneBody.textContent = (ex ? (modal.dataset.existingBody || 'Already sent.') : (modal.dataset.doneBody || 'Check your inbox or Wallet.')).replace('{email}', 'your Google email');
        modal.classList.add('open');
        history.replaceState({}, '', location.pathname + location.hash);
      } else if (!isSnoozed) {
        let fired = false;
        const autoOpen = () => { if (fired || modal.classList.contains('open')) return; fired = true; openModal(); };
        popupTimer = setTimeout(autoOpen, 32000);
        const onScroll = () => {
          const pct = (window.scrollY + window.innerHeight) / Math.max(1, document.body.scrollHeight);
          if (pct >= 0.45) { window.removeEventListener('scroll', onScroll); autoOpen(); }
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        if (window.matchMedia('(pointer:fine)').matches) {
          document.addEventListener('mouseout', (e) => {
            if (e.clientY <= 4 && !e.relatedTarget) autoOpen();
          });
        }
      }
    }

    if (gBtn) {
      gBtn.addEventListener('click', () => {
        const role = roleSel?.value || 'student';
        const qJson = JSON.stringify(quizAnswers || {});
        const params = new URLSearchParams({
          flow: 'learn_discount',
          role,
          lang: LANG,
          return_origin: location.origin,
          source_url: location.href.split('#')[0],
          marketing_opt_in: optIn?.checked ? '1' : '0',
          quiz: qJson,
          popup: '1',
        });
        const url = `${OAUTH_START}?${params.toString()}`;
        const w = 500, h = 640;
        const left = Math.max(0, window.screenX + (window.outerWidth - w) / 2);
        const top = Math.max(0, window.screenY + (window.outerHeight - h) / 2);
        const pop = window.open(url, 'lt_google_discount', `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`);
        if (!pop || pop.closed) {
          params.set('popup', '0');
          location.href = `${OAUTH_START}?${params.toString()}`;
        }
      });
    }

    window.addEventListener('message', (event) => {
      if (event.origin !== APP_ORIGIN) return;
      const d = event.data;
      if (!d || d.type !== 'lt-learn-discount') return;
      clearTimeout(popupTimer);
      if (d.ok) {
        writeLs(LS_POPUP_CLAIMED, '1');
        pill?.classList.add('hidden');
        if (formState) formState.hidden = true;
        if (doneState) doneState.hidden = false;
        if (doneTitle) doneTitle.textContent = d.alreadyClaimed ? (modal.dataset.existingTitle || 'Already Claimed') : (modal.dataset.doneTitle || 'Check Your Inbox!');
        if (doneBody) doneBody.textContent = (d.alreadyClaimed ? (modal.dataset.existingBody || 'Already sent to {email}.') : (modal.dataset.doneBody || 'Sent to {email}.')).replace('{email}', d.maskedEmail || 'your email');
        modal.classList.add('open');
      }
    });
  }

  function initAnalytics() {
    try {
      const c = localStorage.getItem('lt_cookie_consent');
      if (c === 'essential_only' || c === 'rejected') return;
    } catch {}
    const id = 'G-CPD65FS01T';
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
    if (!document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
      const s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
      document.head.appendChild(s);
    }
  }

  initTheme();
  initNav();
  initArticleUx();
  initTrackFilters();
  initSearch();
  initQuiz();
  initDiscountPopup();
  initAnalytics();
})();
