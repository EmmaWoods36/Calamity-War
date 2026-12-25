// Calamity War public beta, the public half: takes in statistics (only from players who said yes) and feedback. It can add, never read back.
// The IP address is used for one thing, Cloudflare's rate limiter, and is never stored or logged here.
import { RULES, CAP, VERSION, CATEGORIES, PLACE, KEEP_DAYS, today } from './rules.js';
const MAX = 8192;
const reply = (status, body, cors) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors } });
async function read(request) {
  if (+(request.headers.get('Content-Length') || 0) > MAX) return null;
  const s = await request.text(); if (s.length > MAX) return null; try { const j = JSON.parse(s); return j && typeof j === 'object' && !Array.isArray(j) ? j : null; } catch (e) { return null; }
}
const clean = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\r\n?/g, '\n').trim();
async function stats(request, env, cors) {
  const b = await read(request); if (!b || !VERSION.test(b.v || '') || !Array.isArray(b.c)) return reply(400, { ok: false }, cors);
  const sum = new Map(), add = (m, v, n) => sum.set(m + '\n' + v, (sum.get(m + '\n' + v) || 0) + n);
  for (const row of b.c.slice(0, 60)) {
    if (!Array.isArray(row)) continue; const [m, v, n] = row; if (typeof m !== 'string' || typeof v !== 'string' || !Object.hasOwn(RULES, m) || !RULES[m](v)) continue;
    const k = Math.floor(Number(n)); if (!(k > 0)) continue; add(m, v, Math.min(k, CAP[m] || CAP.default));
  }
  if (sum.has('visit\n1')) {   // where: from Cloudflare's own estimate for the connection, never the device's location
    sum.set('visit\n1', 1); const cf = request.cf || {}, c = /^[A-Z]{2}$/.test(cf.country || '') ? cf.country : 'unknown';
    add('country', c, 1); add('region', c === 'unknown' ? c : `${c} · ${String(cf.region || 'unknown').replace(/[^\p{L}\p{M} .'-]/gu, '').slice(0, 40)}`, 1); add('version', b.v, 1);
  }
  if (!sum.size) return reply(400, { ok: false }, cors);
  const q = env.DB.prepare('INSERT INTO stats (day, metric, value, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (day, metric, value) DO UPDATE SET n = n + excluded.n'), d = today();
  await env.DB.batch([...sum].map(([k, n]) => q.bind(d, ...k.split('\n'), n))); return reply(202, { ok: true }, cors);
}
// A copy goes to the studio inbox (feedback-mail.gs). The message is saved first, so a failed email is tried again within the hour, never lost.
async function mail(env, limit = 20) {
  if (!env.MAIL_URL || !env.MAIL_KEY) return;
  const { results } = await env.DB.prepare('SELECT id, day, category, message, version, place, device FROM feedback WHERE mailed = 0 ORDER BY id LIMIT ?1').bind(limit).all();
  for (const m of results) {
    const mine = await env.DB.prepare('UPDATE feedback SET mailed = 2 WHERE id = ?1 AND mailed = 0').bind(m.id).run(); if (!mine.meta.changes) continue;   // claimed, so two runs never email it twice
    let ok = false; try { const r = await fetch(env.MAIL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...m, key: env.MAIL_KEY }), signal: AbortSignal.timeout(15000) }); ok = r.ok && (await r.json()).ok === true; } catch (e) {}
    await env.DB.prepare('UPDATE feedback SET mailed = ?2 WHERE id = ?1').bind(m.id, ok ? 1 : 0).run(); if (!ok) break;
  }
}
async function feedback(request, env, cors, ctx) {
  const b = await read(request); if (!b) return reply(400, { ok: false, why: 'bad' }, cors);
  if (b.website) return reply(200, { ok: true }, cors);   // a hidden box people never see; only bots fill it in
  const msg = clean(b.message || ''); if (msg.length < 5 || msg.length > 2000 || !CATEGORIES.includes(b.category) || !VERSION.test(b.version || '') || !PLACE.test(b.place || '') || !RULES.device(b.device)) return reply(400, { ok: false, why: 'bad' }, cors);
  if ((msg.match(/https?:\/\//g) || []).length > 2) return reply(400, { ok: false, why: 'links' }, cors);
  // one statement: at most 200 a day from everybody together, and never the same message twice in a day
  const r = await env.DB.prepare(`INSERT INTO feedback (day, category, message, version, place, device) SELECT ?1, ?2, ?3, ?4, ?5, ?6
    WHERE (SELECT COUNT(*) FROM feedback WHERE day = ?1) < 200 AND NOT EXISTS (SELECT 1 FROM feedback WHERE day = ?1 AND message = ?3)`).bind(today(), b.category, msg, b.version, b.place, b.device).run();
  if (r.meta.changes) { ctx.waitUntil(mail(env, 3)); return reply(201, { ok: true }, cors); }
  const same = await env.DB.prepare('SELECT 1 FROM feedback WHERE day = ?1 AND message = ?2').bind(today(), msg).first(); return same ? reply(200, { ok: true }, cors) : reply(429, { ok: false, why: 'full' }, cors);
}
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname, origin = request.headers.get('Origin') || '', okay = (env.ORIGINS || '').split(',').includes(origin), cors = okay ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' } : {};
    if (path !== '/stats' && path !== '/feedback') return reply(404, { ok: false }, {});
    if (!okay) return reply(403, { ok: false }, {});
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
    if (request.method !== 'POST') return reply(405, { ok: false }, cors);
    if (env[path === '/stats' ? 'STATS_ON' : 'FEEDBACK_ON'] !== 'yes') return reply(503, { ok: false, why: 'off' }, cors);   // a second off switch on the server
    const { success } = await env[path === '/stats' ? 'STATS_LIMIT' : 'FEEDBACK_LIMIT'].limit({ key: request.headers.get('CF-Connecting-IP') || 'none' }); if (!success) return reply(429, { ok: false, why: 'slow' }, cors);
    try { return await (path === '/stats' ? stats : feedback)(request, env, cors, ctx); } catch (e) { console.error(path, e.message); return reply(500, { ok: false }, cors); }
  },
  async scheduled(event, env) {   // every hour: emails that failed go out again, and what is past its time is deleted
    const cut = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
    await env.DB.batch([env.DB.prepare('DELETE FROM stats WHERE day < ?1').bind(cut(KEEP_DAYS.stats)), env.DB.prepare('DELETE FROM feedback WHERE day < ?1').bind(cut(KEEP_DAYS.feedback)), env.DB.prepare('UPDATE feedback SET mailed = 0 WHERE mailed = 2')]); await mail(env);
  }
};
