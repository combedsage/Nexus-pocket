// Serveert de gebouwde PWA (dist/) via HTTPS op je eigen netwerk, met de lokale feed-relay.
// Gebruik: npm run build  →  npm run serve:https
// Certificaat: maak met mkcert (zie README) en zet cert.pem + key.pem in de map certs/.
import { createServer as createHttps } from 'node:https';
import { createServer as createHttp } from 'node:http';
import { existsSync, readFileSync, statSync, createReadStream } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { networkInterfaces } from 'node:os';
import { relayMiddleware } from './relay.mjs';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const DIST = join(ROOT, 'dist');
const CERTS = join(ROOT, 'certs');
const PORT = Number(process.env.PORT || 5443);
const CA_PORT = Number(process.env.CA_PORT || 8080);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

if (!existsSync(join(DIST, 'index.html'))) { console.error('✗ dist/ ontbreekt. Voer eerst "npm run build" uit.'); process.exit(1); }
const certFile = join(CERTS, 'cert.pem'), keyFile = join(CERTS, 'key.pem');
if (!existsSync(certFile) || !existsSync(keyFile)) {
  console.error('✗ Geen certificaat gevonden in certs/cert.pem en certs/key.pem.\n  Zie README → "HTTPS op je iPhone" (mkcert).');
  process.exit(1);
}

const relay = relayMiddleware();
function serveStatic(req, res) {
  const url = new URL(req.url, 'https://x');
  let p = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  if (p.includes('..')) { res.statusCode = 400; return res.end(); }
  let file = join(DIST, p || 'index.html');
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
  const ext = extname(file);
  res.setHeader('content-type', TYPES[ext] || 'application/octet-stream');
  res.setHeader('cache-control', ext === '.html' || file.endsWith('sw.js') || ext === '.webmanifest' ? 'no-cache' : 'public, max-age=31536000, immutable');
  res.setHeader('x-content-type-options', 'nosniff');
  createReadStream(file).pipe(res);
}

createHttps({ cert: readFileSync(certFile), key: readFileSync(keyFile) }, (req, res) => {
  relay(req, res, () => serveStatic(req, res));
}).listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log('\n  NEXUS POCKET draait via HTTPS:\n');
  console.log(`   • Deze pc:  https://localhost:${PORT}`);
  ips.forEach((ip) => console.log(`   • iPhone:   https://${ip}:${PORT}`));
  console.log('\n  Lokale feed-relay actief op /api/feed. Stop met Ctrl+C.\n');
});

// Kleine HTTP-server om het mkcert-rootcertificaat op je iPhone te installeren (alleen als certs/rootCA.pem bestaat).
const ca = join(CERTS, 'rootCA.pem');
if (existsSync(ca)) {
  createHttp((req, res) => {
    if (req.url.startsWith('/rootCA')) {
      res.setHeader('content-type', 'application/x-x509-ca-cert');
      res.setHeader('content-disposition', 'attachment; filename="nexus-rootCA.crt"');
      return createReadStream(ca).pipe(res);
    }
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(`<meta name=viewport content="width=device-width"><body style="font:17px -apple-system;padding:24px">
      <h2>NEXUS – certificaat installeren</h2><ol><li><a href="/rootCA.crt">Download het certificaat</a> en tik op <b>Sta toe</b>.</li>
      <li>Instellingen → <b>Profiel gedownload</b> → Installeer.</li><li>Instellingen → Algemeen → Info → <b>Certificaatvertrouwensinstellingen</b> → zet het mkcert-certificaat aan.</li>
      <li>Open daarna <b>https://&lt;ip-van-je-pc&gt;:${PORT}</b> in Safari.</li></ol></body>`);
  }).listen(CA_PORT, '0.0.0.0', () => console.log(`  Certificaat-installatiepagina: http://<ip-van-je-pc>:${CA_PORT}\n`));
}
