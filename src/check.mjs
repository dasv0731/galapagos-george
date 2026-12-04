// Verificador SEO on-page del prototipo (sin dependencias). Sale con código 1 si algo falla.
// Uso: node src/check.mjs [ruta-al-html]
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(root, 'data', 'itinerary.json'), 'utf8'));
const file = process.argv[2] || join(root, 'docs', ...data.page.path.split('/').filter(Boolean), 'index.html');
const html = readFileSync(file, 'utf8');
const fails = [];
const ok = [];
const check = (cond, msg) => (cond ? ok : fails).push(msg);
const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

// Title y meta description
const title = text((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
check(title.length >= 30 && title.length <= 60, `title 30-60 car. (tiene ${title.length}): "${title}"`);
const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
check(desc.length >= 120 && desc.length <= 160, `meta description 120-160 car. (tiene ${desc.length})`);

// URL y canonical
const pageUrl = data.site.baseUrl + data.page.path;
const canonical = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
check(canonical === pageUrl, `canonical autorreferenciado (${canonical})`);
check(/^\/[a-z0-9-]+\/[a-z0-9-]+\/$/.test(data.page.path), `URL en minúsculas, con guiones y 2 niveles (${data.page.path})`);
check(!/<meta name="robots" content="[^"]*noindex/.test(html), 'la página no lleva noindex');
check(/<html lang="en">/.test(html), 'lang="en" declarado');

// Encabezados: un solo H1 y sin saltos de nivel
const heads = [...html.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => ({ lvl: Number(m[1]), t: text(m[2]) }));
check(heads.filter((h) => h.lvl === 1).length === 1, `exactamente 1 H1 (hay ${heads.filter((h) => h.lvl === 1).length})`);
check(heads[0] && heads[0].lvl === 1, 'el primer encabezado es el H1');
const skips = heads.filter((h, i) => i > 0 && h.lvl > heads[i - 1].lvl + 1);
check(skips.length === 0, `sin saltos de nivel en encabezados (${skips.map((s) => 'H' + s.lvl + ' ' + s.t).join('; ') || 'ninguno'})`);
const h1 = heads.find((h) => h.lvl === 1)?.t || '';
check(/8-day/i.test(h1) && /galápagos cruise/i.test(h1), `H1 contiene la keyword ("${h1}")`);

// Imágenes: alt no vacío y dimensiones
const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
check(imgs.length > 0, `hay imágenes (${imgs.length})`);
for (const img of imgs) {
  const src = (img.match(/src="([^"]+)"/) || [])[1];
  check(/\balt="[^"]{10,}"/.test(img), `alt descriptivo en ${src}`);
  check(/\bwidth="\d+"/.test(img) && /\bheight="\d+"/.test(img), `width/height en ${src} (evita CLS)`);
  check(existsSync(resolve(dirname(file), src)), `la imagen existe: ${src}`);
}

// Enlaces internos: deben resolver a un archivo del sitio
for (const href of [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((m) => m[1])) {
  if (/^(https?:|#|mailto:)/.test(href)) continue;
  const target = resolve(dirname(file), href, href.endsWith('/') ? 'index.html' : '');
  check(existsSync(target), `enlace interno resuelve: ${href}`);
}

// JSON-LD: parsea, tipos requeridos y coherencia con lo visible
const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
let graph = [];
try {
  graph = blocks.flatMap((b) => JSON.parse(b)['@graph'] || []);
  ok.push(`JSON-LD parsea (${blocks.length} bloque/s, ${graph.length} nodos)`);
} catch (e) {
  fails.push('JSON-LD no parsea: ' + e.message);
}
const byType = (t) => graph.find((n) => [].concat(n['@type']).includes(t));
for (const t of ['TouristTrip', 'Product', 'FAQPage', 'BreadcrumbList', 'Organization', 'WebPage']) check(!!byType(t), `JSON-LD incluye ${t}`);

const faqLd = byType('FAQPage')?.mainEntity || [];
const faqVisible = [...html.matchAll(/<h3 id="faq-\d+">([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => ({ q: text(m[1]), a: text(m[2]) }));
check(faqLd.length === faqVisible.length && faqLd.length > 0, `FAQ: ${faqLd.length} en JSON-LD = ${faqVisible.length} visibles`);
faqLd.forEach((q, i) => {
  check(q.name === faqVisible[i]?.q, `FAQ ${i + 1}: pregunta idéntica a la visible`);
  check(q.acceptedAnswer?.text === faqVisible[i]?.a, `FAQ ${i + 1}: respuesta idéntica a la visible`);
});

const dayLd = byType('TouristTrip')?.itinerary?.itemListElement || [];
const dayVisible = [...html.matchAll(/<article class="day" id="day-(\d+)"/g)];
check(dayLd.length === dayVisible.length && dayLd.length === data.days.length, `itinerario: ${dayLd.length} días en JSON-LD = ${dayVisible.length} visibles`);
const offer = byType('Product')?.offers;
check(offer && Number(offer.price) > 0 && offer.priceCurrency === 'USD' && offer.availability, 'Product.offers con price, priceCurrency y availability');
check(!byType('Product')?.aggregateRating && !byType('Product')?.review, 'sin reseñas/ratings inventados en el schema');

console.log(ok.map((m) => '  PASS ' + m).join('\n'));
if (fails.length) {
  console.log(fails.map((m) => '  FAIL ' + m).join('\n'));
  console.log(`\n${fails.length} FAIL / ${ok.length} PASS`);
  process.exit(1);
}
console.log(`\n0 FAIL / ${ok.length} PASS`);
