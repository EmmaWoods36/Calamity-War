// Calamity War public beta, the private half: Amber and Aaron only. Two locks: Cloudflare Access in front of the whole Worker, and the
// address list below, checked again on every request. If either is missing the answer is no.
import page from './dashboard.html';
import { KEEP_DAYS } from './rules.js';
const HEAD = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...HEAD, 'Content-Type': 'application/json' } });
async function who(env, ctx) {
  if (!ctx.access) return null; const id = await ctx.access.getIdentity(), mail = String(id && id.email || '').toLowerCase();
  return mail && (env.ALLOWED || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean).includes(mail) ? mail : null;
}
export default {
  async fetch(request, env, ctx) {
    let me = null; try { me = await who(env, ctx); } catch (e) {} if (!me) return new Response('This page is private.', { status: 403, headers: { ...HEAD, 'Content-Type': 'text/plain' } });
    const url = new URL(request.url), p = url.pathname;
    if (p === '/' && request.method === 'GET') return new Response(page, { headers: { ...HEAD, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" } });
    if (p === '/data' && request.method === 'GET') {
      const days = [7, 30, 90, 365].includes(+url.searchParams.get('days')) ? +url.searchParams.get('days') : 30, from = new Date(Date.now() - (days - 1) * 864e5).toISOString().slice(0, 10);
      const [totals, daily, notes] = await env.DB.batch([
        env.DB.prepare('SELECT metric, value, SUM(n) AS n FROM stats WHERE day >= ?1 GROUP BY metric, value ORDER BY n DESC').bind(from),
        env.DB.prepare("SELECT day, metric, SUM(n) AS n FROM stats WHERE day >= ?1 AND metric IN ('visit', 'seconds') GROUP BY day, metric ORDER BY day").bind(from),
        env.DB.prepare('SELECT id, day, category, message, version, place, device, done FROM feedback WHERE day >= ?1 ORDER BY id DESC LIMIT 300').bind(from)]);
      return json({ days, from, keep: KEEP_DAYS, totals: totals.results, daily: daily.results, feedback: notes.results });
    }
    const m = /^\/feedback\/(\d+)\/(done|open|delete)$/.exec(p);
    if (m && request.method === 'POST') {
      if (request.headers.get('X-Calamity') !== '1' || request.headers.get('Sec-Fetch-Site') === 'cross-site') return json({ ok: false }, 403);   // only this page can press the buttons
      await (m[2] === 'delete' ? env.DB.prepare('DELETE FROM feedback WHERE id = ?1').bind(+m[1]) : env.DB.prepare('UPDATE feedback SET done = ?2 WHERE id = ?1').bind(+m[1], m[2] === 'done' ? 1 : 0)).run(); return json({ ok: true });
    }
    return json({ ok: false }, 404);
  }
};
