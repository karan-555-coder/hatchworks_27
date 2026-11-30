// Rebrand step, applied to the built output (dist/) at the end of `npm run build`.
//
// Swaps the site name for "Glocal AI" in visible text, titles, alt text and labels,
// and replaces the wordmark and favicon. File paths, links, e-mail addresses and
// class names are left alone, so nothing structural changes. `BRAND=off npm run build`
// skips it. src/ keeps the original wording, so a fresh import is rebranded automatically.
import fs from 'node:fs/promises';
import path from 'node:path';

const NAME = 'Glocal';

// "HatchWorks AI", "HatchWorksAI", "Hatchworks", "HATCHWORKS AI", "Hatch Works"...
// Not when it is part of a path, domain, e-mail or identifier.
const RE = /(?<![\/@.\w-])(H(?:atch ?[Ww]orks|ATCH ?WORKS))(\s?A[Ii]\b)?(?!\w|\.(?:com|ai|io|net|org)\b)/g;
const swap = s => s.replace(RE, (_, a, ai) => (a === a.toUpperCase() ? NAME.toUpperCase() : NAME) + (ai ? ' AI' : ''));

const TEXT_ATTR = /\b(alt|title|aria-label|placeholder|content|data-tip|data-settings|data-[\w-]*(?:title|label|text|name))="([^"]*)"/g;
const isUrl = v => /^(?:[a-z]+:)?\/\//i.test(v) || v.startsWith('/');

// logo files that are overwritten in place (same paths, so no markup changes)
const LOGOS = {
  'assets/wp-content/uploads/2021/04/HatchWorks-AIor.svg': ['#ffffff', '#ff7a45'],
  'assets/wp-content/uploads/2026/04/HatchWorks-AIor.svg': ['#ffffff', '#ff7a45'],
  'assets/wp-content/uploads/2024/07/HatchWorks-AI.svg': ['#ffffff', '#ffffff'],
  'assets/wp-content/uploads/2024/06/HatchworksAI.svg': ['#373a44', '#373a44'],
};
const wordmark = (ink, accent) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="270" height="56" viewBox="0 0 270 56" role="img" aria-label="${NAME} AI">` +
  `<text x="0" y="45" textLength="266" lengthAdjust="spacingAndGlyphs" font-family="'Segoe UI','Helvetica Neue',Arial,sans-serif" font-size="54" font-weight="700" letter-spacing="-1.5" fill="${ink}">` +
  `${NAME}<tspan fill="${accent}" font-weight="400"> AI</tspan></text></svg>\n`;
const FAVICON =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
  `<stop offset="0" stop-color="#7c3aed"/><stop offset=".55" stop-color="#ec4899"/><stop offset="1" stop-color="#fb923c"/></linearGradient></defs>` +
  `<rect width="64" height="64" rx="14" fill="url(#g)"/><text x="32" y="46" text-anchor="middle" font-family="'Segoe UI',Arial,sans-serif" font-size="42" font-weight="700" fill="#fff">G</text></svg>\n`;

function brandHtml(html) {
  const parts = html.split(/(<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<[^>]+>)/gi);
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p) continue;
    if (p[0] !== '<') { parts[i] = swap(p); continue; }                       // text
    if (/^<style/i.test(p)) continue;
    if (/^<script/i.test(p)) { parts[i] = swap(p); continue; }               // inline data / JSON-LD
    parts[i] = p.replace(TEXT_ATTR, (m, k, v) => (isUrl(v) ? m : `${k}="${swap(v)}"`));
  }
  return parts.join('')
    .replace(TEXT_ATTR, (m, k, v) => (isUrl(v) ? m : `${k}="${swap(v)}"`))      // tags the splitter could not isolate
    .replace(/\/assets\/wp-content\/uploads\/2022\/10\/hatchworks-white-logo[^"\s,]*\.png/g, '/assets/brand/glocal-ai-white.svg')
    .replace(/\/assets\/wp-content\/uploads\/2021\/04\/favicon-hw-ai-\d+x\d+\.png/g, '/assets/brand/favicon.svg');
}

const brandJson = v =>
  typeof v === 'string' ? (isUrl(v) ? v : swap(v))
    : Array.isArray(v) ? v.map(brandJson)
      : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, brandJson(x)]))
        : v;

export async function brandDist(dist) {
  let html = 0, other = 0;
  const assets = path.join(dist, 'assets') + path.sep;
  async function walk(dir) {
    for (const e of await fs.readdir(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!(p + path.sep).startsWith(assets)) await walk(p); continue; }
      const ext = path.extname(e.name).toLowerCase();
      if (ext !== '.html' && ext !== '.js' && ext !== '.json') continue;
      const src = await fs.readFile(p, 'utf8');
      let out = src;
      if (ext === '.html') out = brandHtml(src);
      else if (ext === '.js') out = swap(src);
      else { try { out = JSON.stringify(brandJson(JSON.parse(src))); } catch { out = src; } }
      if (out !== src) { await fs.writeFile(p, out); if (ext === '.html') html++; else other++; }
    }
  }
  await walk(dist);

  for (const [rel, [ink, accent]] of Object.entries(LOGOS)) {
    const f = path.join(dist, rel);
    if (await fs.access(f).then(() => true, () => false)) await fs.writeFile(f, wordmark(ink, accent));
  }
  await fs.mkdir(path.join(dist, 'assets', 'brand'), { recursive: true });
  await fs.writeFile(path.join(dist, 'assets', 'brand', 'glocal-ai-white.svg'), wordmark('#ffffff', '#ffffff'));
  await fs.writeFile(path.join(dist, 'assets', 'brand', 'favicon.svg'), FAVICON);
  return { html, other };
}
