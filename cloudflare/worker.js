// Calamity War on Cloudflare (free plan). Every file is served straight from Cloudflare; only songs and videos pass through here,
// for two reasons: iPhones ask for media in pieces (Range requests), which plain file hosting doesn't answer, and four videos are over
// Cloudflare's 25 MB a file, so those come from the GitHub copy.
const GITHUB = 'https://emmawoods36.github.io/Calamity-War';
const BIG = new Set(['/assets/opening/opening_v5.mp4', '/assets/opening/shanti_vs_semuda.mp4', '/assets/opening/draft_v1.mp4', '/assets/opening/draft_v2.mp4']);
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (BIG.has(url.pathname)) return Response.redirect(GITHUB + url.pathname, 302);
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || ''), plain = new Request(url.toString(), { method: 'GET' });
    const res = await env.ASSETS.fetch(plain); if (!res.ok) return res;
    const h = new Headers(res.headers); h.set('Accept-Ranges', 'bytes'); h.set('Cache-Control', 'public, max-age=86400');
    if (request.method === 'HEAD') { const n = (await res.arrayBuffer()).byteLength; h.set('Content-Length', String(n)); return new Response(null, { headers: h }); }
    if (!range || (!range[1] && !range[2])) return new Response(res.body, { headers: h });
    const buf = await res.arrayBuffer(), size = buf.byteLength; let a = range[1] ? +range[1] : Math.max(0, size - +range[2]), b = range[1] && range[2] ? Math.min(+range[2], size - 1) : size - 1;
    if (a >= size || a > b) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    h.set('Content-Range', `bytes ${a}-${b}/${size}`); h.set('Content-Length', String(b - a + 1)); return new Response(buf.slice(a, b + 1), { status: 206, headers: h });
  }
};
