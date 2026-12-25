#!/usr/bin/env node
/**
 * Optional Auto-Distributor & Weekly Digest for LanguageTicket SEO Drip.
 * Every channel activates ONLY when its secret env vars are present.
 * Enforces: zero prices in social blurbs, UTM tracking, max 2 posts/channel/day,
 * canonical_url / originalArticleURL on syndication platforms.
 *
 * Usage:
 *   node scripts/seo-distribute.mjs
 *   node scripts/seo-distribute.mjs --dry-run
 *   node scripts/seo-distribute.mjs --weekly-digest
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hasPriceInSocial, resolveLearnPaths } from './seo-quality-gate.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OMNI_ORIGIN = 'https://languageticket.app';

const MAX_PER_CHANNEL_PER_DAY = 2;
const LEARN_ORIGIN = 'https://www.languageticket.org';
const PERSONA_OG_IMAGES = {
  students: `${LEARN_ORIGIN}/images/spoken-english.webp`,
  parents: `${LEARN_ORIGIN}/images/kids-picture-cards.webp`,
  teachers: `${LEARN_ORIGIN}/images/teachers-workshop.webp`,
  organizations: `${LEARN_ORIGIN}/images/corporate-workplace.webp`,
  affiliates: `${LEARN_ORIGIN}/images/edtech-laptop.webp`,
  compare: `${LEARN_ORIGIN}/images/cefr-review.webp`,
};

function readJsonSafe(fp, fallback) {
  if (!fs.existsSync(fp)) return fallback;
  try { return JSON.parse(fs.readFileSync(fp, 'utf8')); } catch { return fallback; }
}

function writeJson(fp, obj) {
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}

export function withUtm(baseUrl, source, slug, medium = 'social') {
  const u = new URL(baseUrl);
  u.searchParams.set('utm_source', source);
  u.searchParams.set('utm_medium', medium);
  u.searchParams.set('utm_campaign', 'seo_drip');
  u.searchParams.set('utm_content', slug);
  return u.toString();
}

export function countPostsToday(distLog, channel, today) {
  return (distLog.posts || []).filter((p) => p.channel === channel && p.date === today && p.status === 'posted').length;
}

export function buildDevtoPayload(entry) {
  const utmUrl = withUtm(entry.url, 'devto', entry.slug, 'syndication');
  return {
    article: {
      title: entry.title,
      published: true,
      canonical_url: entry.url,
      description: entry.metaDescription,
      tags: ['english', 'learning', 'career', 'education'],
      body_markdown: `${entry.metaDescription}\n\n${entry.socialBlurb}\n\nRead the full interactive guide (with 3-Ring playable challenges, verified primary sources, and FAQ) on LanguageTicket Open Learning:\n\n[${entry.title}](${utmUrl})\n\n---\n*Originally published on [LanguageTicket Open Learning](https://www.languageticket.org/).*`,
    },
  };
}

export function buildHashnodePayload(entry, publicationId) {
  const utmUrl = withUtm(entry.url, 'hashnode', entry.slug, 'syndication');
  return {
    query: `mutation PublishPost($input: PublishPostInput!) { publishPost(input: $input) { post { id url } } }`,
    variables: {
      input: {
        publicationId,
        title: entry.title,
        subtitle: entry.metaDescription,
        originalArticleURL: entry.url,
        contentMarkdown: `${entry.metaDescription}\n\n${entry.socialBlurb}\n\nRead the full guide on [LanguageTicket Learn](${utmUrl}).`,
        tags: [{ slug: 'education', name: 'Education' }],
      },
    },
  };
}

export function buildPinterestPayload(entry, boardId) {
  const link = withUtm(entry.url, 'pinterest', entry.slug, 'social');
  const personaKey = String(entry.persona || 'students').toLowerCase();
  const isAr = String(entry.lang || '').toLowerCase() === 'ar';
  const defaultPin = isAr
    ? 'https://www.languageticket.com/pinterest-assets/v2/pin-v2-16-ar-free-cefr.webp'
    : (PERSONA_OG_IMAGES[personaKey] || 'https://www.languageticket.com/pinterest-assets/v2/pin-v2-01-readiness-check.webp');
  const imageUrl = entry.pinImageUrl || defaultPin;
  return {
    board_id: boardId,
    title: String(entry.title || '').slice(0, 100),
    description: `${String(entry.socialBlurb || entry.metaDescription || '').slice(0, 420)}\n\nLearn more: ${link}`,
    link,
    alt_text: String(entry.altText || entry.title || 'LanguageTicket English learning visual guide').slice(0, 500),
    media_source: {
      source_type: 'image_url',
      url: imageUrl,
    },
  };
}

export function buildXPayload(entry) {
  const link = withUtm(entry.url, 'x', entry.slug, 'social');
  const prefix = String(entry.socialBlurb || entry.title || '').replace(/\s+/g, ' ').trim().slice(0, 235);
  return { text: `${prefix}\n\n${link}` };
}

async function postX(entry, env, fetchFn = globalThis.fetch) {
  const payload = buildXPayload(entry);
  if (env.X_POST_WEBHOOK_URL) {
    const r = await fetchFn(env.X_POST_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, slug: entry.slug, url: entry.url }),
    });
    if (!r.ok) throw new Error(`x_webhook_${r.status}`);
    return { remoteId: 'x_webhook_ok' };
  }
  let tok = String(env.X_BEARER_TOKEN || '').trim();
  const expMs = Date.parse(env.X_TOKEN_EXPIRES_AT || '');
  if ((!tok || !Number.isFinite(expMs) || expMs - Date.now() < 600000) && env.X_REFRESH_TOKEN && env.X_CLIENT_ID && env.X_CLIENT_SECRET) {
    const basic = Buffer.from(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`).toString('base64');
    const rr = await fetchFn('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: env.X_REFRESH_TOKEN }).toString(),
    }).catch(() => null);
    const rj = await rr?.json().catch(() => null);
    if (rr?.ok && rj?.access_token) {
      tok = rj.access_token;
      env.X_BEARER_TOKEN = rj.access_token;
      if (rj.refresh_token) env.X_REFRESH_TOKEN = rj.refresh_token;
      env.X_TOKEN_EXPIRES_AT = new Date(Date.now() + Number(rj.expires_in || 7200) * 1000).toISOString();
    }
  }
  const res = await fetchFn('https://api.x.com/2/tweets', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tok}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  const errMsg = data?.detail || data?.title || 'error';
  if (res.status === 402 || /credit|balance|payment|billing|spend\s*cap|enroll/i.test(String(errMsg))) {
    return { skipped: 'credits_depleted', error: errMsg };
  }
  if (!res.ok) throw new Error(`x_${res.status}:${errMsg}`);
  return { remoteId: String(data?.data?.id || '') };
}

export function buildLinkedInPayload(entry, orgUrn) {
  const link = withUtm(entry.url, 'linkedin', entry.slug, 'social');
  return {
    author: orgUrn,
    commentary: `${entry.socialBlurb}\n\n${entry.metaDescription}\n\nRead full guide: ${link}`,
    visibility: 'PUBLIC',
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    content: {
      article: {
        source: link,
        title: String(entry.title || '').slice(0, 200),
        description: String(entry.metaDescription || '').slice(0, 250),
      },
    },
    lifecycleState: 'PUBLISHED',
    isReshareDisabledByAuthor: false,
  };
}

async function postPinterest(entry, env, fetchFn = globalThis.fetch) {
  const res = await fetchFn('https://api.pinterest.com/v5/pins', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.PINTEREST_ACCESS_TOKEN}`,
    },
    body: JSON.stringify(buildPinterestPayload(entry, env.PINTEREST_BOARD_ID)),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 403 && /Trial access may not create Pins/i.test(String(data?.message || ''))) {
    return { skipped: 'trial_access_rss_active' };
  }
  if (!res.ok) throw new Error(`pinterest_${res.status}:${data?.message || 'error'}`);
  return { remoteId: String(data.id || '') };
}

async function postLinkedIn(entry, env, fetchFn = globalThis.fetch) {
  const res = await fetchFn('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.LINKEDIN_ACCESS_TOKEN}`,
      'Linkedin-Version': '202401',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify(buildLinkedInPayload(entry, env.LINKEDIN_ORG_URN)),
  });
  const remoteId = res.headers.get('x-restli-id') || '';
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`linkedin_${res.status}:${errText.slice(0, 120)}`);
  }
  return { remoteId };
}

async function postTelegramChannel(entry, env, fetchFn = globalThis.fetch) {
  const link = withUtm(entry.url, 'telegram', entry.slug, 'social');
  const text = `${entry.title}\n\n${entry.socialBlurb}\n\n${link}`;
  const res = await fetchFn(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: env.TELEGRAM_PUBLIC_CHANNEL_ID,
      text,
      disable_web_page_preview: false,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(`telegram_${res.status}`);
  return { remoteId: String(data?.result?.message_id || '') };
}

async function postDiscordAnnounce(entry, env, fetchFn = globalThis.fetch) {
  const link = withUtm(entry.url, 'discord', entry.slug, 'social');
  const res = await fetchFn(env.DISCORD_ANNOUNCEMENTS_WEBHOOK, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: `**${entry.title}**\n${entry.socialBlurb}\n${link}`.slice(0, 1950),
    }),
  });
  if (!res.ok) throw new Error(`discord_${res.status}`);
  return { remoteId: 'webhook_ok' };
}

function loadEnvFromDevVars() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dv = path.join(root, '.dev.vars');
  if (!fs.existsSync(dv)) return;
  for (const line of fs.readFileSync(dv, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  }
}

async function postFacebook(entry, env, fetchFn = globalThis.fetch) {
  const link = withUtm(entry.url, 'facebook', entry.slug, 'social');
  const message = `${entry.socialBlurb}\n\n${link}`;
  const res = await fetchFn(`https://graph.facebook.com/v21.0/${env.META_PAGE_ID}/feed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, link, access_token: env.META_PAGE_ACCESS_TOKEN }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`facebook_${res.status}:${data?.error?.message || 'error'}`);
  return { remoteId: data.id };
}

export function buildBlueskyPostRecord(entry) {
  const link = withUtm(entry.url, 'bluesky', entry.slug, 'social');
  const ctaLabel = String(entry.lang || '').toLowerCase() === 'ar'
    ? 'اقرأ الدليل الكامل ← languageticket.org'
    : 'Read full guide → languageticket.org';
  const maxPrefix = Math.max(40, 292 - [...ctaLabel].length);
  const rawBlurb = String(entry.socialBlurb || entry.title || '').trim();
  const prefixChars = [...rawBlurb];
  const prefix = (prefixChars.length > maxPrefix ? `${prefixChars.slice(0, maxPrefix - 1).join('').trim()}…` : rawBlurb);
  const fullText = `${prefix}\n\n${ctaLabel}`;
  const byteStart = Buffer.byteLength(`${prefix}\n\n`, 'utf8');
  const byteEnd = byteStart + Buffer.byteLength(ctaLabel, 'utf8');
  return {
    $type: 'app.bsky.feed.post',
    text: fullText,
    createdAt: new Date().toISOString(),
    facets: [{
      index: { byteStart, byteEnd },
      features: [{ $type: 'app.bsky.richtext.facet#link', uri: link }],
    }],
  };
}

async function postBluesky(entry, env, fetchFn = globalThis.fetch) {
  const authRes = await fetchFn('https://bsky.social/xrpc/com.atproto.server.createSession', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: env.BLUESKY_HANDLE, password: env.BLUESKY_APP_PASSWORD }),
  });
  const session = await authRes.json().catch(() => ({}));
  if (!authRes.ok || !session.accessJwt) throw new Error(`bluesky_auth_${authRes.status}`);

  const record = buildBlueskyPostRecord(entry);
  const postRes = await fetchFn('https://bsky.social/xrpc/com.atproto.repo.createRecord', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.accessJwt}`,
    },
    body: JSON.stringify({
      repo: session.did,
      collection: 'app.bsky.feed.post',
      record,
    }),
  });
  const data = await postRes.json().catch(() => ({}));
  if (!postRes.ok) throw new Error(`bluesky_post_${postRes.status}:${data?.message || ''}`);
  return { remoteId: data.uri };
}

async function postDevto(entry, env, fetchFn = globalThis.fetch) {
  if (entry.lang !== 'en') return { skipped: 'english_only_channel' };
  const res = await fetchFn('https://dev.to/api/articles', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': env.DEVTO_API_KEY,
    },
    body: JSON.stringify(buildDevtoPayload(entry)),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`devto_${res.status}:${data.error || 'error'}`);
  return { remoteId: String(data.id || ''), remoteUrl: data.url };
}

async function postHashnode(entry, env, fetchFn = globalThis.fetch) {
  if (entry.lang !== 'en') return { skipped: 'english_only_channel' };
  const res = await fetchFn('https://gql-beta.hashnode.com', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: env.HASHNODE_API_KEY,
    },
    body: JSON.stringify(buildHashnodePayload(entry, env.HASHNODE_PUBLICATION_ID)),
  });
  const data = await res.json().catch(() => null);
  const errMsg = data?.errors?.[0]?.message || '';
  if (/active Pro plan/i.test(errMsg)) return { skipped: 'pro_plan_required' };
  const post = data?.data?.publishPost?.post;
  if (!res.ok || data?.errors?.length || !post?.id) {
    throw new Error(`hashnode_${res.status}:${errMsg || 'error'}`);
  }
  return { remoteId: post.id, remoteUrl: post.url };
}

export function resolveSocialImageUrl(entry) {
  const personaKey = String(entry?.persona || 'students').toLowerCase();
  const isAr = String(entry?.lang || '').toLowerCase() === 'ar';
  return entry?.pinImageUrl || (isAr
    ? 'https://www.languageticket.com/pinterest-assets/v2/pin-v2-16-ar-free-cefr.webp'
    : (PERSONA_OG_IMAGES[personaKey] || 'https://www.languageticket.com/pinterest-assets/v2/pin-v2-01-readiness-check.webp'));
}

export async function fetchVaultSocialSnapshot(env, fetchFn = globalThis.fetch) {
  const token = String(env?.OMNI_BRIDGE_TOKEN || '').trim();
  if (!token) return null;
  const baseUrl = String(env?.LT_PUBLIC_ORIGIN || env?.OMNI_API_BASE || DEFAULT_OMNI_ORIGIN).replace(/\/+$/, '');
  try {
    const res = await fetchFn(`${baseUrl}/api/ops/omni/social/status`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res?.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data?.ok) return null;
    return {
      channels: data.channels || {},
      recentLogs: Array.isArray(data.recentLogs) ? data.recentLogs : [],
    };
  } catch {
    return null;
  }
}

export async function fetchVaultSocialStatus(env, fetchFn = globalThis.fetch) {
  const snap = await fetchVaultSocialSnapshot(env, fetchFn);
  return snap ? snap.channels : null;
}

async function transcodeRemoteImageToJpeg(imageUrl) {
  const imgRes = await fetch(imageUrl);
  if (!imgRes.ok) throw new Error(`img_fetch_${imgRes.status}`);
  const arrBuf = await imgRes.arrayBuffer();
  const ct = String(imgRes.headers.get('content-type') || 'image/webp').split(';')[0];
  if (ct.includes('jpeg') || ct.includes('jpg')) return Buffer.from(arrBuf);
  const pwPath = path.join(ROOT_DIR, 'apps', 'languageticket-platform', 'node_modules', 'playwright', 'index.mjs');
  if (!fs.existsSync(pwPath)) throw new Error('playwright_missing_for_jpeg_transcode');
  const { chromium } = await import(pathToFileURL(pwPath).href);
  const exe = [
    process.env.BROWSER_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].find((p) => p && fs.existsSync(p));
  const browser = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    const dataUri = `data:${ct};base64,${Buffer.from(arrBuf).toString('base64')}`;
    const jpgB64 = await page.evaluate(async (src) => {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('img_onload_error'));
        img.src = src;
      });
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => {});
      }
      const w = img.naturalWidth || 1200;
      const h = img.naturalHeight || 630;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0b0f17';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', 0.88).split(',')[1] || '';
    }, dataUri);
    const outBuf = Buffer.from(jpgB64, 'base64');
    if (outBuf.byteLength < 64) throw new Error('jpeg_transcode_empty');
    return outBuf;
  } finally {
    await browser.close();
  }
}

export async function publishViaVaultBridge(entry, channel, env, opts = {}) {
  const fetchFn = opts.fetchFn || globalThis.fetch;
  const dryRun = Boolean(opts.dryRun);
  const targetType = opts.targetType || 'social';
  const token = String(env?.OMNI_BRIDGE_TOKEN || '').trim();
  if (!token) throw new Error('missing_omni_bridge_token');
  const baseUrl = String(env?.LT_PUBLIC_ORIGIN || env?.OMNI_API_BASE || DEFAULT_OMNI_ORIGIN).replace(/\/+$/, '');
  const vaultChannel = channel === 'telegram_channel' ? 'telegram' : (channel === 'discord_announce' ? 'discord' : channel);
  const link = targetType === 'digest' ? '' : withUtm(entry.url, vaultChannel, entry.slug, 'social');
  const rawBlurb = String(entry.socialBlurb || entry.metaDescription || entry.title || '').trim();
  const caption = targetType === 'digest'
    ? rawBlurb
    : (vaultChannel === 'telegram' ? `${entry.title}\n\n${rawBlurb}\n\n${link}` : `${rawBlurb}\n\n${link}`);

  let imageUrl = '';
  if (targetType !== 'digest') {
    const srcImage = resolveSocialImageUrl(entry);
    if (vaultChannel === 'instagram') {
      if (/\.jpe?g$/i.test(srcImage)) {
        imageUrl = srcImage;
      } else if (dryRun) {
        imageUrl = `${baseUrl}/assets/social/${encodeURIComponent(entry.slug)}.jpg`;
      } else {
        const jpgBuf = await transcodeRemoteImageToJpeg(srcImage);
        const stRes = await fetchFn(`${baseUrl}/api/ops/omni/social/stage-asset?slug=${encodeURIComponent(`${entry.slug}.jpg`)}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/jpeg' },
          body: jpgBuf,
        });
        const stData = await stRes.json().catch(() => ({}));
        if (!stRes.ok || !stData?.publicUrl) throw new Error(`stage_asset_${stRes.status}`);
        imageUrl = stData.publicUrl;
      }
    } else if (/\.(?:png|jpe?g)$/i.test(srcImage)) {
      imageUrl = srcImage;
    }
  }

  const res = await fetchFn(`${baseUrl}/api/ops/omni/social/publish`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      slug: entry.slug,
      lang: entry.lang || 'en',
      title: entry.title || '',
      link,
      caption,
      imageUrl,
      channels: [vaultChannel],
      targetType,
      ...(opts.publicBroadcastOnly ? { publicBroadcastOnly: true } : {}),
      dryRun,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) throw new Error(`vault_publish_${res.status}:${data?.message || data?.error || 'err'}`);
  const first = (data.results || [])[0] || {};
  if (first.status === 'failed') throw new Error(first.error || 'vault_channel_failed');
  if (first.status === 'skipped_duplicate') return { skipped: 'already_posted_vault', remoteId: first.externalPostId || '' };
  return { remoteId: first.externalPostId || (dryRun ? 'dry_run_vault' : 'vault_ok'), via: 'integrations_vault' };
}

export async function distributeEntries(options = {}) {
  loadEnvFromDevVars();
  const env = options.env || process.env;
  const fetchFn = options.fetchFn || globalThis.fetch;
  const dryRun = Boolean(options.dryRun);
  const today = options.today || new Date().toISOString().slice(0, 10);
  const paths = resolveLearnPaths();
  const pubLogPath = options.pubLogPath || paths.logPath;
  const distLogPath = options.distLogPath || path.join(path.dirname(pubLogPath), 'seo-distribution-log.json');

  const pubLog = readJsonSafe(pubLogPath, { entries: [], failures: [] });
  const distLog = readJsonSafe(distLogPath, { posts: [] });
  const candidates = options.entries || (pubLog.entries || []).filter((e) => e.date === today);
  const vaultSnap = await fetchVaultSocialSnapshot(env, fetchFn);
  const vaultChannels = vaultSnap ? vaultSnap.channels : null;
  const vaultPublishedKeys = new Set();
  for (const r of (vaultSnap?.recentLogs || [])) {
    if (String(r?.status || '') !== 'published' || !r?.slug || !r?.channel) continue;
    const mappedCh = r.channel === 'telegram' ? 'telegram_channel' : (r.channel === 'discord' ? 'discord_announce' : r.channel);
    vaultPublishedKeys.add(`${mappedCh}::${String(r.slug).toLowerCase()}`);
  }

  const channels = [
    {
      name: 'facebook',
      enabled: Boolean((env.META_PAGE_ID && env.META_PAGE_ACCESS_TOKEN) || vaultChannels?.facebookReady),
      fn: (entry, e, f) => (e.META_PAGE_ID && e.META_PAGE_ACCESS_TOKEN) ? postFacebook(entry, e, f) : publishViaVaultBridge(entry, 'facebook', e, { fetchFn: f }),
    },
    {
      name: 'instagram',
      enabled: Boolean(vaultChannels?.instagramReady),
      fn: (entry, e, f) => publishViaVaultBridge(entry, 'instagram', e, { fetchFn: f }),
    },
    { name: 'bluesky', enabled: Boolean(env.BLUESKY_HANDLE && env.BLUESKY_APP_PASSWORD), fn: postBluesky },
    { name: 'devto', enabled: Boolean(env.DEVTO_API_KEY), fn: postDevto },
    { name: 'hashnode', enabled: Boolean(env.HASHNODE_API_KEY && env.HASHNODE_PUBLICATION_ID), fn: postHashnode },
    { name: 'pinterest', enabled: Boolean(env.PINTEREST_ACCESS_TOKEN && env.PINTEREST_BOARD_ID), fn: postPinterest },
    { name: 'linkedin', enabled: Boolean(env.LINKEDIN_ACCESS_TOKEN && env.LINKEDIN_ORG_URN), fn: postLinkedIn },
    {
      name: 'telegram_channel',
      enabled: Boolean((env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_PUBLIC_CHANNEL_ID) || (typeof vaultChannels?.telegramBroadcastConfigured === 'boolean' ? vaultChannels.telegramBroadcastConfigured : vaultChannels?.telegramReady)),
      fn: (entry, e, f) => (e.TELEGRAM_BOT_TOKEN && e.TELEGRAM_PUBLIC_CHANNEL_ID) ? postTelegramChannel(entry, e, f) : publishViaVaultBridge(entry, 'telegram_channel', e, { fetchFn: f, publicBroadcastOnly: true }),
    },
    {
      name: 'discord_announce',
      enabled: Boolean(env.DISCORD_ANNOUNCEMENTS_WEBHOOK || vaultChannels?.discordReady),
      fn: (entry, e, f) => e.DISCORD_ANNOUNCEMENTS_WEBHOOK ? postDiscordAnnounce(entry, e, f) : publishViaVaultBridge(entry, 'discord_announce', e, { fetchFn: f }),
    },
    {
      name: 'x',
      enabled: Boolean(env.X_POST_WEBHOOK_URL || vaultChannels?.xReady || env.X_BEARER_TOKEN || (env.X_REFRESH_TOKEN && env.X_CLIENT_ID && env.X_CLIENT_SECRET)),
      fn: (entry, e, f) => (!e.X_POST_WEBHOOK_URL && vaultChannels?.xReady && e.OMNI_BRIDGE_TOKEN)
        ? publishViaVaultBridge(entry, 'x', e, { fetchFn: f })
        : postX(entry, e, f),
    },
  ];

  const results = [];
  for (const entry of candidates) {
    if (hasPriceInSocial(entry.socialBlurb)) {
      results.push({ slug: entry.slug, channel: 'all', status: 'blocked_price_in_social' });
      continue;
    }
    for (const ch of channels) {
      if (!ch.enabled) {
        results.push({ slug: entry.slug, channel: ch.name, status: 'skipped_unconfigured' });
        continue;
      }
      if ((ch.name === 'devto' || ch.name === 'hashnode') && entry.lang !== 'en') {
        results.push({ slug: entry.slug, channel: ch.name, status: 'skipped_english_only_channel' });
        continue;
      }
      const alreadyLocal = (distLog.posts || []).some((p) => p.channel === ch.name && p.slug === entry.slug && p.status === 'posted');
      const alreadyEntry = Array.isArray(entry.distributedChannels) && entry.distributedChannels.includes(ch.name);
      const alreadyVault = vaultPublishedKeys.has(`${ch.name}::${String(entry.slug || '').toLowerCase()}`);
      if (alreadyLocal || alreadyEntry || alreadyVault) {
        results.push({ slug: entry.slug, channel: ch.name, status: 'skipped_already_posted' });
        continue;
      }
      if (countPostsToday(distLog, ch.name, today) >= MAX_PER_CHANNEL_PER_DAY) {
        results.push({ slug: entry.slug, channel: ch.name, status: 'skipped_daily_cap' });
        continue;
      }
      if (dryRun) {
        results.push({ slug: entry.slug, channel: ch.name, status: 'dry_run_ready' });
        continue;
      }
      try {
        const res = await ch.fn(entry, env, fetchFn);
        if (res.skipped) {
          results.push({ slug: entry.slug, channel: ch.name, status: `skipped_${res.skipped}` });
          continue;
        }
        const rec = { date: today, slug: entry.slug, channel: ch.name, status: 'posted', ...res };
        distLog.posts.push(rec);
        results.push(rec);
      } catch (e) {
        const rec = { date: today, slug: entry.slug, channel: ch.name, status: 'error', error: String(e?.message || e) };
        distLog.posts.push(rec);
        results.push(rec);
      }
    }
  }

  if (!dryRun) writeJson(distLogPath, distLog);
  console.log(JSON.stringify({ today, results }, null, 2));
  return { today, results };
}

async function runWeeklyDigest() {
  loadEnvFromDevVars();
  const paths = resolveLearnPaths();
  const pubLog = readJsonSafe(paths.logPath, { entries: [], failures: [] });
  const distLog = readJsonSafe(path.join(path.dirname(paths.logPath), 'seo-distribution-log.json'), { posts: [] });
  const since = new Date(Date.now() - 7 * 86400 * 1000).toISOString().slice(0, 10);
  const weekPubs = (pubLog.entries || []).filter((e) => e.date >= since);
  const weekFails = (pubLog.failures || []).filter((f) => f.date >= since);
  const weekDist = (distLog.posts || []).filter((p) => p.date >= since);
  const remaining = fs.existsSync(paths.queueDir)
    ? fs.readdirSync(paths.queueDir).filter((f) => f.endsWith('.json')).length
    : 0;

  let brokenUrls = [];
  for (const p of weekPubs.slice(-10)) {
    try {
      const r = await fetch(p.url, { method: 'HEAD' });
      if (r.status >= 400) brokenUrls.push(`${p.url} (${r.status})`);
    } catch {
      brokenUrls.push(`${p.url} (network_error)`);
    }
  }

  const byChannel = {};
  for (const d of weekDist) {
    byChannel[d.channel] = byChannel[d.channel] || { posted: 0, error: 0 };
    if (d.status === 'posted') byChannel[d.channel].posted++;
    if (d.status === 'error') byChannel[d.channel].error++;
  }

  const digest = [
    `📊 LanguageTicket SEO Drip — Weekly Digest (since ${since})`,
    `• Published: ${weekPubs.length} article(s)`,
    `• Gate failures: ${weekFails.length}`,
    `• Queue remaining: ${remaining} day(s)`,
    `• Broken URLs (checked ${Math.min(10, weekPubs.length)}): ${brokenUrls.length ? brokenUrls.join(', ') : '0'}`,
    `• Distribution: ${Object.keys(byChannel).length ? JSON.stringify(byChannel) : 'no active social channels configured'}`,
  ].join('\n');
  console.log(digest);

  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_FOUNDER_CHAT_ID) {
    await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: process.env.TELEGRAM_FOUNDER_CHAT_ID, text: digest }),
    }).catch(() => {});
  } else if (process.env.OMNI_BRIDGE_TOKEN) {
    await publishViaVaultBridge(
      { slug: `seo-weekly-digest-${new Date().toISOString().slice(0, 10)}`, lang: 'en', title: 'LanguageTicket SEO Drip Digest', socialBlurb: digest, url: 'https://learn.languageticket.com/' },
      'telegram',
      process.env,
      { targetType: 'digest' }
    ).catch(() => {});
  }
  if (process.env.DISCORD_ESCALATION_WEBHOOK) {
    await fetch(process.env.DISCORD_ESCALATION_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: digest }),
    }).catch(() => {});
  } else if (process.env.OMNI_BRIDGE_TOKEN) {
    await publishViaVaultBridge(
      { slug: `seo-weekly-digest-${new Date().toISOString().slice(0, 10)}`, lang: 'en', title: 'LanguageTicket SEO Drip Digest', socialBlurb: digest, url: 'https://learn.languageticket.com/' },
      'discord',
      process.env,
      { targetType: 'digest' }
    ).catch(() => {});
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes('--weekly-digest')) {
    runWeeklyDigest().catch((e) => { console.error(e); process.exit(1); });
  } else {
    distributeEntries({ dryRun: args.includes('--dry-run') }).catch((e) => { console.error(e); process.exit(1); });
  }
}
