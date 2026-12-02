/**
 * OPTIONEEL: eigen CORS-proxy als gratis Cloudflare Worker (alleen nodig als je de app NIET vanaf je pc serveert
 * en je bronnen wilt lezen die CORS blokkeren). Jij beheert hem zelf; NEXUS werkt ook zonder.
 * Zet het adres daarna in Instellingen → Ophaalroutes:  https://<naam>.<account>.workers.dev/?url={url}
 * Pas ALLOWED_ORIGIN aan naar het adres waar jouw NEXUS draait.
 */
const ALLOWED_ORIGIN = '*'; // bv. 'https://jouwnaam.github.io'
export default {
  async fetch(request) {
    const cors = { 'access-control-allow-origin': ALLOWED_ORIGIN, 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': '*' };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const target = new URL(request.url).searchParams.get('url');
    if (!target || !/^https?:\/\//.test(target)) return new Response('url ontbreekt', { status: 400, headers: cors });
    const r = await fetch(target, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; NexusPocket/1.0)' }, cf: { cacheTtl: 300 } });
    const h = new Headers(cors);
    h.set('content-type', r.headers.get('content-type') || 'text/plain');
    return new Response(r.body, { status: r.status, headers: h });
  },
};
