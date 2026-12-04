// Genera el HTML estático y el JSON-LD a partir de data/itinerary.json.
// Un solo origen de datos para lo visible y lo estructurado: así no pueden divergir
// (mismo modelo que HubDB + módulo HubL en HubSpot).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const d = JSON.parse(readFileSync(join(root, 'data', 'itinerary.json'), 'utf8'));
const out = join(root, 'docs');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const base = d.site.baseUrl;
const pageUrl = base + d.page.path;
const abs = (p) => `${base}/${p}`;
const ids = {
  org: `${d.site.operatorUrl}#organization`,
  site: `${base}/#website`,
  ship: `${base}/#ship`,
  page: `${pageUrl}#webpage`,
  crumbs: `${pageUrl}#breadcrumb`,
  trip: `${pageUrl}#trip`,
  product: `${pageUrl}#product`,
  faq: `${pageUrl}#faq`,
};

export function buildJsonLd(data = d) {
  const offer = {
    '@type': 'Offer',
    url: pageUrl,
    price: String(data.trip.priceFrom),
    priceCurrency: data.trip.currency,
    availability: 'https://schema.org/InStock',
    priceValidUntil: data.trip.priceValidUntil,
    seller: { '@id': ids.org },
  };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': ids.org,
        name: data.site.operator,
        url: data.site.operatorUrl,
        logo: abs('assets/logo.png'),
      },
      { '@type': 'WebSite', '@id': ids.site, url: `${base}/`, name: data.site.name, publisher: { '@id': ids.org } },
      {
        '@type': 'WebPage',
        '@id': ids.page,
        url: pageUrl,
        name: data.page.title,
        description: data.page.metaDescription,
        isPartOf: { '@id': ids.site },
        breadcrumb: { '@id': ids.crumbs },
        primaryImageOfPage: abs('assets/og-western-galapagos.png'),
        about: { '@id': ids.trip },
        mainEntity: { '@id': ids.trip },
        datePublished: data.page.datePublished,
        dateModified: data.page.dateModified,
        inLanguage: 'en-US',
      },
      {
        '@type': 'BreadcrumbList',
        '@id': ids.crumbs,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` },
          { '@type': 'ListItem', position: 2, name: 'Itineraries', item: `${base}/itineraries/` },
          { '@type': 'ListItem', position: 3, name: data.trip.name, item: pageUrl },
        ],
      },
      {
        '@type': 'TouristTrip',
        '@id': ids.trip,
        name: `${data.trip.name} aboard ${data.site.name}`,
        description: data.page.lead,
        url: pageUrl,
        image: abs('assets/og-western-galapagos.png'),
        touristType: data.trip.touristType,
        provider: { '@id': ids.org },
        subjectOf: { '@id': ids.page },
        offers: offer,
        itinerary: {
          '@type': 'ItemList',
          numberOfItems: data.days.length,
          itemListElement: data.days.map((day) => ({
            '@type': 'ListItem',
            position: day.day,
            item: {
              '@type': 'TouristAttraction',
              name: `Day ${day.day}: ${day.title}`,
              description: day.summary,
              url: `${pageUrl}#day-${day.day}`,
            },
          })),
        },
      },
      {
        '@type': 'Product',
        '@id': ids.product,
        name: `${data.trip.name} aboard ${data.site.name}`,
        description: data.page.metaDescription,
        image: abs('assets/og-western-galapagos.png'),
        sku: 'GG-W8D',
        brand: { '@type': 'Brand', name: data.site.name },
        category: 'Galápagos expedition cruise',
        mainEntityOfPage: { '@id': ids.page },
        isRelatedTo: { '@id': ids.trip },
        offers: offer,
      },
      {
        '@type': 'FAQPage',
        '@id': ids.faq,
        isPartOf: { '@id': ids.page },
        mainEntity: data.faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  };
}

const allActivities = [...new Set(d.days.flatMap((x) => x.activities))].sort();
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: d.trip.currency, maximumFractionDigits: 0 }).format(d.trip.priceFrom);

const dayHtml = (day) => `
        <article class="day" id="day-${day.day}" data-day="${day.day}" data-activities="${day.activities.map(slug).join(' ')}">
          <h3><span class="day-num">Day ${day.day}</span> ${esc(day.title)}</h3>
          <p>${esc(day.summary)}</p>
          <dl class="day-meta">
            <div><dt>Islands</dt><dd>${day.islands.map(esc).join(', ')}</dd></div>
            <div><dt>Activities</dt><dd>${day.activities.map(esc).join(', ')}</dd></div>
            <div><dt>Wildlife highlights</dt><dd>${day.wildlife.map(esc).join(', ')}</dd></div>
            <div><dt>Activity level</dt><dd>${esc(day.level)}</dd></div>
          </dl>
        </article>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(d.page.title)}</title>
  <meta name="description" content="${esc(d.page.metaDescription)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${pageUrl}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(d.page.title)}">
  <meta property="og:description" content="${esc(d.page.metaDescription)}">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:image" content="${abs('assets/og-western-galapagos.png')}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="preload" as="image" href="../../${d.page.heroImage.src}" fetchpriority="high">
  <link rel="icon" type="image/png" href="../../assets/logo.png">
  <link rel="stylesheet" href="../../assets/styles.css">
  <script type="application/ld+json">
${JSON.stringify(buildJsonLd(), null, 2)}
  </script>
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="site-header">
    <a class="brand" href="../../">M/V Galapagos George</a>
    <nav aria-label="Main">
      <ul>
        <li><a href="../../the-ship/">The ship</a></li>
        <li><a href="../">Itineraries</a></li>
        <li><a href="../../dates-and-rates/">Dates &amp; rates</a></li>
        <li><a href="../../blog/">Blog</a></li>
        <li><a class="btn btn-small" href="${d.site.bookingUrl}">Book now</a></li>
      </ul>
    </nav>
  </header>

  <main id="main">
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <ol>
        <li><a href="../../">Home</a></li>
        <li><a href="../">Itineraries</a></li>
        <li aria-current="page">${esc(d.trip.name)}</li>
      </ol>
    </nav>

    <section class="hero" aria-labelledby="page-title">
      <img src="../../${d.page.heroImage.src}" alt="${esc(d.page.heroImage.alt)}" width="${d.page.heroImage.width}" height="${d.page.heroImage.height}" fetchpriority="high" decoding="async">
      <div class="hero-text">
        <p class="eyebrow">${d.days.length} days · ${d.trip.nights} nights · Western islands</p>
        <h1 id="page-title">${esc(d.page.h1)}</h1>
        <p class="lead">${esc(d.page.lead)}</p>
        <ul class="facts">
          <li><strong>From ${usd}</strong> per person*</li>
          <li>Up to ${d.trip.guests} guests</li>
          <li>Embarks in ${esc(d.trip.departurePort)}</li>
        </ul>
        <p><a class="btn" href="${d.site.bookingUrl}">Check 2027 departures</a></p>
        <p class="note">*Illustrative fare: M/V Galapagos George is a fictional ship created for a case study.</p>
      </div>
    </section>

    <section class="itinerary" aria-labelledby="itinerary-title">
      <h2 id="itinerary-title">Day-by-day itinerary</h2>
      <figure class="route">
        <img src="../../${d.page.routeImage.src}" alt="${esc(d.page.routeImage.alt)}" width="${d.page.routeImage.width}" height="${d.page.routeImage.height}" loading="lazy" decoding="async">
        <figcaption>Route: Baltra → Isabela → Fernandina → Santiago → Bartolomé → North Seymour → Baltra.</figcaption>
      </figure>
      <div class="itinerary-controls" hidden>
        <div class="day-tabs" role="tablist" aria-label="Select a day">
${d.days.map((x) => `          <button type="button" role="tab" data-target="${x.day}" aria-controls="day-${x.day}">Day ${x.day}</button>`).join('\n')}
        </div>
        <p><button type="button" data-target="all" class="all">Show all days</button></p>
        <fieldset class="filters">
          <legend>Highlight days with</legend>
${allActivities.map((a) => `          <label><input type="checkbox" value="${slug(a)}"> ${esc(a)}</label>`).join('\n')}
        </fieldset>
        <p class="filter-status" aria-live="polite"></p>
      </div>
      <div class="days">${d.days.map(dayHtml).join('')}
      </div>
      <div class="pager" hidden>
        <button type="button" data-step="-1">← Previous day</button>
        <button type="button" data-step="1">Next day →</button>
      </div>
    </section>

    <section class="included" aria-labelledby="included-title">
      <h2 id="included-title">What's included in your Galápagos cruise</h2>
      <ul>
        <li>Cabin accommodation for ${d.trip.nights} nights</li>
        <li>All meals and snacks on board</li>
        <li>Daily excursions with certified Galápagos National Park naturalist guides</li>
        <li>Snorkeling equipment and sea kayaks</li>
        <li>Transfers between Baltra airport and the ship</li>
      </ul>
      <p>Not included: flights to Galápagos, National Park entrance fee, Transit Control Card, travel insurance and gratuities.</p>
    </section>

    <section class="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">Frequently asked questions</h2>
${d.faq.map((f, i) => `      <div class="faq-item">
        <h3 id="faq-${i + 1}">${esc(f.q)}</h3>
        <p>${esc(f.a)}</p>
      </div>`).join('\n')}
    </section>

    <section class="related" aria-labelledby="related-title">
      <h2 id="related-title">Plan your expedition</h2>
      <ul>
        <li><a href="../../the-ship/">Discover the M/V Galapagos George expedition ship</a></li>
        <li><a href="../">Compare all Galápagos cruise itineraries</a></li>
        <li><a href="../../dates-and-rates/">Galápagos cruises 2027: dates and rates</a></li>
        <li><a href="../../blog/best-time-to-visit-western-galapagos/">When to sail the western Galápagos: wildlife by month</a></li>
        <li><a href="../../blog/how-to-choose-the-best-galapagos-cruise/">Expedition ship or small yacht? How to choose your Galápagos cruise</a></li>
      </ul>
    </section>
  </main>

  <footer class="site-footer">
    <p>Prototype built for a web &amp; SEO case study. M/V Galapagos George is fictional; fares and capacity are illustrative.</p>
  </footer>
  <script src="../../assets/itinerary.js" defer></script>
</body>
</html>
`;

const home = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Luxury Galápagos Expedition Cruise | M/V Galapagos George</title>
  <meta name="description" content="Prototype of the M/V Galapagos George site, a fictional luxury expedition cruise ship in the Galápagos Islands built for a web and SEO case study.">
  <link rel="canonical" href="${base}/">
  <link rel="icon" type="image/png" href="assets/logo.png">
  <link rel="stylesheet" href="assets/styles.css">
</head>
<body>
  <main id="main" class="home">
    <h1>M/V Galapagos George — luxury Galápagos expedition cruise (prototype)</h1>
    <p>This site is a prototype for a case study. The page built for it is the 8-day itinerary:</p>
    <p><a class="btn" href="itineraries/8-day-western-galapagos-cruise/">8-Day Western Galápagos Cruise</a></p>
  </main>
</body>
</html>
`;

export function writeAll() {
  const pageDir = join(out, ...d.page.path.split('/').filter(Boolean));
  mkdirSync(pageDir, { recursive: true });
  writeFileSync(join(pageDir, 'index.html'), html);
  writeFileSync(join(out, 'index.html'), home);
  writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`);
  writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${base}/</loc><lastmod>${d.page.dateModified}</lastmod></url>
  <url><loc>${pageUrl}</loc><lastmod>${d.page.dateModified}</lastmod></url>
</urlset>
`);
  writeFileSync(join(out, '.nojekyll'), '');
  // Páginas fuera del alcance del caso: stub noindex para que el enlazado interno no dé 404.
  const stubs = {
    'the-ship': 'The ship: M/V Galapagos George',
    'itineraries': 'Galápagos cruise itineraries',
    'dates-and-rates': 'Galápagos cruises 2027: dates and rates',
    'blog': 'Galápagos travel blog',
    'blog/best-time-to-visit-western-galapagos': 'When to sail the western Galápagos: wildlife by month',
    'blog/how-to-choose-the-best-galapagos-cruise': 'Expedition ship or small yacht? How to choose your Galápagos cruise',
  };
  for (const [p, h] of Object.entries(stubs)) {
    const dir = join(out, ...p.split('/'));
    mkdirSync(dir, { recursive: true });
    const up = '../'.repeat(p.split('/').length);
    writeFileSync(join(dir, 'index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(h)} | M/V Galapagos George</title>
  <meta name="robots" content="noindex, follow">
  <link rel="icon" type="image/png" href="${up}assets/logo.png">
  <link rel="stylesheet" href="${up}assets/styles.css">
</head>
<body>
  <main id="main">
    <h1>${esc(h)}</h1>
    <p>This page is outside the scope of the prototype. See the <a href="${up}itineraries/8-day-western-galapagos-cruise/">8-Day Western Galápagos Cruise</a>.</p>
  </main>
</body>
</html>
`);
  }
  return { pageDir };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { pageDir } = writeAll();
  console.log('OK ->', pageDir);
}
