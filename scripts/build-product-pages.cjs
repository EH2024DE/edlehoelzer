const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'products.json'), 'utf8'));
const source = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const view = vm.runInNewContext(source.slice(0, source.indexOf('document.documentElement.classList')) + '\n({copy:EdleProductCopy, packageItems:productPackageItems, legalNotice:renderLegalGuaranteeNotice, recreationLink:boardRecreationUrl,stockOverview:renderEtsyStockOverview})', { });
const copy = view.copy;
const esc = value => String(value || '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const json = value => JSON.stringify(value).replace(/</g, '\\u003c');
const origin = 'https://edlehoelzer.de';
const previewListings = new Set(JSON.parse(fs.readFileSync(path.join(root,'tools/kitchen-preview/preview-eligibility.json'),'utf8')).listingIds);
const catalog = data.products.filter(p => !p.canonicalProductId);

// Pilot: keep quotes in the published archive, with an explicit listing and
// excerpt allowlist. Skip any quote removed, updated or held for review.
const reviewPilot = new Map([
  ['4297451235', [
    ["etsy-review-jonas-20261220-4297451235", "Das Brett ist schöner als ich es mir vorgestellt habe.", "de"],
  ]],
  ['4471048251', [
    ["etsy-review-oliver-20261222-4471048251", "Top Service, top Ware.", "de"],
    ["etsy-review-marion-20261217-4471048251", "It's beautiful and I think my father is going to use it for many years to come!", "en"],
    ["etsy-review-caroline-20261218-4471048251", "Bedankt! Wij zijn heel tevreden! Top service en vriendelijkheid!", "nl"],
    ['etsy-review-8491ddd212bb90c3', 'Der Teigschaber liegt super in der Hand, lässt sich sehr gut reinigen und bereichert mein Backhandwerk ungemein.'],
    ['etsy-review-dcb27b7eaf7b85e2', 'Mein ausgewählter Schaber sieht sehr schön aus und liegt gut in der Hand.'],
    ['etsy-review-a4923d8a8efa6e04', 'Das Holz ist gut gearbeitet und sehr wertig. Es lässt sich auch sehr gut damit arbeiten. Gravur ist auch sehr schön geworden.'],
  ]],
  ['4470469056', [
    ["etsy-review-c00d40e9b1653f0c","Liegen toll in der Hand, man spürt die liebevolle Bearbeitung"],
    ['etsy-review-3c63e63b70aeace6', 'außerdem ist es das Gleiche Holz wie schon unsere Schneidebretter.'],
    ['etsy-review-192e86544e311e24', 'Alles super. Lässt sich gut mit arbeiten'],
  ]],
  ['1881802291', [
    ['etsy-review-c934fc24564469fc', 'Die Qualität ist top, das Holz nimmt das Wachs super auf und fühlt sich danach wie neu an.'],
    ['etsy-review-adaf66c318d743cc', 'Gute Grösse, lässt sich sehr gut auftragen'],
  ]],
  ['1874454440', [
    ["etsy-review-michael-20261218-1874454440", "Ich bin absolut begeistert. Einerseits vom Produkt und andererseits von Serkan und seinem Kundensupport.", "de"],
    ['etsy-review-a3b44ce62573c86e', 'So müssen sie nicht einfach in einer Schublade verschwinden, sondern sind ordentlich und gleichzeitig griffbereit.'],
    ['etsy-review-d4835950774eb5e9', 'Serkan and the team did a fantastic job creating a custom heartwood black walnut holder for my cutting board.', 'en'],
  ]],
  ['4389604739', [
    ['etsy-review-c01c58c17bc83e0a', 'Exzellenter Kundenservice, hochwertige und ausgefallene/individualisierte Ware.'],
  ]],
  ['1818046728', [
    ["etsy-review-jonas-20261220-1818046728", "Ein wunderschönes Einzelstück und genau nach meinen Wünschen angepasst.", "de"],
    ['etsy-review-a246ac4ee1c88672', 'You can really tell this was made with care—the wood is high quality, the finish is smooth, and the weight is perfect.', 'en'],
  ]],
]);
const reviewFile = path.join(root, 'data/reviews-all.json');
const publishedReviews = fs.existsSync(reviewFile) ? JSON.parse(fs.readFileSync(reviewFile, 'utf8')) : [];
function productReviews(listingId, en) {
  const archive = en ? '/en/reviews/' : '/bewertungen/';
  const reviews = (reviewPilot.get(String(listingId)) || []).flatMap(([id, excerpt, lang = 'de']) => {
    const review = publishedReviews.find(r => r.id === id && r.source === 'Etsy' &&
      String(r.listingId) === String(listingId) && r.needsReview === false &&
      r.reviewerName && Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5 && r.text?.includes(excerpt));
    return review ? [{...review, quote: excerpt, lang}] : [];
  });
  if (!reviews.length) return '';
  const items = reviews.map(r => `<article class="productReviews__item">
    <blockquote lang="${r.lang}">${r.lang === 'de' ? '„' : '“'}${esc(r.quote)}${r.lang === 'de' ? '“' : '”'}</blockquote>${r.excerpt && (en ? r.summaryEn : r.summaryDe) ? '<p>'+esc(en ? r.summaryEn : r.summaryDe)+'</p>' : ''}
    <p class="productReviews__meta">${esc(r.reviewerName)} · Etsy · <span aria-label="${r.rating} ${en ? 'out of 5 stars' : 'von 5 Sternen'}">${'★'.repeat(r.rating)}</span></p>
    <p><a href="${archive}#${esc(r.id)}">${r.excerpt ? (en ? 'See the review in the archive' : 'Bewertung in der Übersicht ansehen') : (en ? 'Read the full review' : 'Ganze Bewertung lesen')}</a></p>
  </article>`).join('');
  return `<section class="productDetail__browse" id="${en ? 'product-reviews' : 'produktbewertungen'}" aria-labelledby="product-reviews-title">
  <h2 id="product-reviews-title">${en ? 'Reviews for this product' : 'Bewertungen zu diesem Produkt'}</h2>
  <p>${en ? 'Excerpts from Etsy reviews for this item, in their original language.' : 'Auszüge aus Etsy-Bewertungen zu diesem Artikel.'}</p>
  <div class="productReviews__items">${items}</div>
</section>`;
}

const onlyListing = process.argv.find(arg=>arg.startsWith('--listing='))?.slice('--listing='.length);
if (onlyListing && !catalog.some(p=>String(p.listingId)===onlyListing)) throw new Error('Unknown listing: '+onlyListing);
for (const en of [false, true]) {
  const template = fs.readFileSync(path.join(root, en ? 'en/products.html' : 'produkte.html'), 'utf8');
  const header = template.slice(template.indexOf('<header'), template.indexOf('</header>') + 9).replace(/href="#(?:produktfinder|product-finder)"/g, 'href="' + (en ? '/en/products.html#product-finder' : '/produkte.html#produktfinder') + '"');
  const footer = template.slice(template.indexOf('<footer'), template.indexOf('</footer>') + 9);
  const directory = '<!-- Generated product directory -->\n<details class="container productDirectory"><summary>' + (en ? 'All product pages' : 'Alle Produktseiten') + '</summary><ul>' + catalog.map(p => '<li><a href="' + (en ? '/en' : '') + p.productPath + '">' + esc(copy.text(p.displayName || p.name, en)) + '</a></li>').join('') + '</ul></details>\n<!-- End generated product directory -->';
  const index = template.replace(/\s*<!-- Generated product directory -->[\s\S]*?<!-- End generated product directory -->/g, '').replace('</main>', directory + '\n</main>');
  fs.writeFileSync(path.join(root, en ? 'en/products.html' : 'produkte.html'), index);
  for (const p of catalog) {
    if (onlyListing && String(p.listingId)!==onlyListing) continue;
    if (!p.productPath) throw new Error('Missing stable productPath: ' + p.id);
    const url = (en ? '/en' : '') + p.productPath;
    const title = copy.text(p.displayName || p.name, en);
    const description = en ? (p.shortDescriptionEn || copy.text(p.shortDescription || p.displayName, true)) : (p.shortDescription || p.displayName || p.name);
    const sold = p.availabilityStatus === 'sold';
    const available = p.active === true && ['available', 'made_to_order'].includes(p.availabilityStatus) && (p.availabilityStatus === 'made_to_order' || !(Number.isFinite(p.stock) && p.stock <= 0));
    const archivedBoard = sold && p.visibility === 'archive' && p.category === 'board';
    const status = sold ? (archivedBoard ? (en ? 'Currently sold out' : 'Aktuell ausverkauft') : (en ? 'Sold · One-of-a-kind inspiration' : 'Verkauft · Ein Unikat als Inspiration')) : available ? (p.availabilityStatus === 'made_to_order' ? (en ? 'Made to order' : 'Auf Bestellung') : (en ? 'Available' : 'Verfügbar')) : (en ? 'Currently unavailable' : 'Aktuell nicht verfügbar');
    const canRequestRecreation = p.category === 'board' && ['sold','unavailable'].includes(p.availabilityStatus);
    const recreationUrl = variantId => view.recreationLink(p, en, variantId);
    const inquiryLink = canRequestRecreation ? recreationUrl() :
      (en ? (p.requestUrlEn || 'mailto:info@edlehoelzer.de?subject=Custom%20board%20inquiry') : (p.requestUrl || '/schneidebrett-nach-mass/'));
    const inquiryLabel = canRequestRecreation ? (en ? 'Request a new build' : 'Nachfertigung anfragen') :
      (en ? 'Request a similar piece' : 'Ähnliches Stück anfragen');
    const inquiryNote = archivedBoard ? (en ? p.availabilityNoteEn : p.availabilityNote) : '';
    const facts = [[en ? 'Wood / material' : 'Holz / Material', en && p.materialEn || p.material], [en ? 'Dimensions' : 'Maße', p.dimensionsReviewRequired ? (en ? 'See current offer' : 'Siehe aktuelles Angebot') : (en && p.sizeLabelEn || p.sizeLabel)], [en ? 'Thickness' : 'Stärke', p.dimensionsReviewRequired ? '' : (en && p.thicknessLabelEn || p.thicknessLabel)]];
    const schema = {'@context':'https://schema.org', '@type':'Product', name:title, description, image:(p.gallery?.length ? p.gallery : [p.image]).map(image=>new URL(image,origin).href), sku:p.id, url:origin + url, brand:{'@type':'Brand',name:'Edle Hölzer'}};
    // No offer for archived/sold pieces, and no invented prices for variants.
    if (available && p.directListingUrlVerified && p.priceOrder > 0 && !p.variants?.length) schema.offers = {'@type':'Offer', url:origin + url, priceCurrency:'EUR', price:p.priceOrder, availability:'https://schema.org/' + (p.availabilityStatus === 'made_to_order' ? 'PreOrder' : 'InStock')};
    const stockOverview = p.variantMode === 'etsy-stock-overview';
    if (stockOverview && available && p.directListingUrlVerified) {
      const current = (p.variants || []).filter(v => v.availabilityStatus === 'available' && (v.stock == null || v.stock > 0) && v.priceOrder > 0);
      if (current.length) schema.offers = {'@type':'AggregateOffer', url:p.etsyListingUrl || p.etsyUrl, priceCurrency:'EUR', lowPrice:Math.min(...current.map(v=>v.priceOrder)), highPrice:Math.max(...current.map(v=>v.priceOrder)), offerCount:current.length};
    }
    if (!stockOverview && p.variants?.length) {
      schema['@type'] = 'ProductGroup';
      schema.productGroupID = p.id;
      schema.variesBy = [p.listingId === '4417507555' ? 'https://schema.org/material' : 'https://schema.org/pattern'];
      schema.hasVariant = p.variants.map(v => ({'@type':'Product', sku:p.id + '-' + v.id,
        name:title + ' · ' + (en ? v.nameEn : v.name), description,
        image:new URL(v.image || p.image, origin).href,
        ...(v.dimensions ? {size:en && v.dimensionsEn || v.dimensions} : {}),
        ...(p.listingId === '4417507555' ? {material:en ? v.nameEn : v.name} : {pattern:en ? v.nameEn : v.name}),
        ...(available && ['available','made_to_order'].includes(v.availabilityStatus) ? {offers:{'@type':'Offer', url:origin + url + '?variante=' + encodeURIComponent(v.id), price:v.priceOrder, priceCurrency:'EUR', availability:'https://schema.org/' + (v.availabilityStatus === 'made_to_order' ? 'PreOrder' : 'InStock')}} : {})
      }));
    }
    const variantText = stockOverview ? view.stockOverview(p,en) : p.variants?.length ? '<h2>' + (en ? 'Versions' : 'Ausführungen') + '</h2><ul>' + p.variants.map(v => '<li>' + esc(en ? v.nameEn : v.name) + (v.dimensions ? ' · ' + esc(en && v.dimensionsEn || v.dimensions) : '') + ' · ' + Number(v.priceOrder).toLocaleString(en ? 'en-IE' : 'de-DE', {style:'currency',currency:'EUR'}) + (v.availabilityStatus === 'sold' ? (en ? ' · Sold' : ' · Verkauft') : v.availabilityStatus === 'made_to_order' ? (en ? ' · Made to order' : ' · Auf Bestellung') : '') + (recreationUrl(v.id) ? ' · <a href="' + esc(recreationUrl(v.id)) + '">' + (en ? 'Enquire about this version' : 'Diese Ausführung anfragen') + '</a>' : '') + '</li>').join('') + '</ul>' : '';
    const pageHeader = header.replace(/href="\/produkte.html"/g, 'href="' + p.productPath + '"').replace(/href="\/en\/products.html"/g, 'href="/en' + p.productPath + '"');
    const reviews = productReviews(p.listingId, en);
    const html = `<!doctype html>
<html lang="${en ? 'en' : 'de'}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | Edle Hölzer</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${origin + url}">
<link rel="alternate" hreflang="de" href="${origin + p.productPath}">
<link rel="alternate" hreflang="en" href="${origin + '/en' + p.productPath}">
<link rel="alternate" hreflang="x-default" href="${origin + p.productPath}">
<meta property="og:type" content="product"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${origin + url}"><meta property="og:image" content="${esc(new URL(p.image,origin).href)}">
<link rel="icon" href="/assets/favicon-32x32.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&amp;family=Playfair+Display:wght@500;600&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css?v=20261026-care-guarantee-r5">
${reviews ? '<link rel="stylesheet" href="/assets/css/product-reviews.css">' : ''}
<script type="application/ld+json">${json(schema)}</script>
<script src="/assets/js/consent-manager.js?v=20261027-compact" defer></script>
</head><body class="productDetailPage">
${pageHeader}
<main class="container productDetail" id="main-content">
<nav class="productDetail__breadcrumb" aria-label="${en ? 'Breadcrumb' : 'Brotkrümelnavigation'}"><a href="${en ? '/en/products.html' : '/produkte.html'}">${en ? 'All products' : 'Alle Produkte'}</a> / <span>${esc(en ? copy.text(p.displayName || p.name, true) : p.displayName || p.name)}</span></nav>
<div data-product-page="${esc(p.id)}" data-current-product-id="${esc(p.id)}" data-current-product-source="product-page">
<article class="productPreview"><div class="productPreview__media"><img src="${esc(p.image)}" alt="${esc(title)}" width="900" height="900" loading="eager" fetchpriority="high"></div><div class="productPreview__content">
<h1>${esc(title)}</h1><p>${esc(status)}</p>
${available && stockOverview ? '<p>' + (en ? 'From ' : 'Ab ') + new Intl.NumberFormat(en ? 'en-IE' : 'de-DE', {style:'currency',currency:'EUR'}).format(p.priceOrder) + '</p>' : available && !p.variants?.length ? '<p>' + esc(p.priceLabel) + '</p>' : ''}
<dl class="productPreview__facts">${facts.filter(f => f[1]).map(f => '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(copy.text(f[1], en)) + '</dd></div>').join('')}</dl>
${variantText}
<section class="productPreview__package"><h2>${en ? 'Included with your selection' : 'Das ist dabei'}</h2><ul>${view.packageItems(p,data.purchaseRules).map(item=>'<li>'+esc(en ? item.labelEn : item.label)+'</li>').join('')}</ul><p>${en ? 'Other products and decorative items shown in photos are not included.' : 'Weitere abgebildete Produkte und Dekoration sind nicht enthalten.'}</p></section>
${inquiryNote ? '<p>' + esc(inquiryNote) + '</p>' : ''}
${canRequestRecreation ? '<p>' + (en ? 'This board is not in stock. Ask us about making a new one, with your choice of details. No order is placed.' : 'Dieses Brett ist nicht auf Lager. Frag uns unverbindlich an, wenn wir ein ähnliches Brett nach deinen Wünschen fertigen sollen.') + '</p>' : ''}
${available ? '<a class="btn btn--emphasis" href="' + esc(p.etsyListingUrl || p.etsyUrl) + '" target="_blank" rel="noopener">' + (stockOverview ? (en ? 'Choose your board on Etsy' : 'Exemplar auf Etsy auswählen') : (en ? 'Configure and buy on Etsy' : 'Auf Etsy konfigurieren und kaufen')) + '</a>' : '<a class="btn btn--emphasis" href="' + esc(inquiryLink) + '">' + inquiryLabel + '</a>'}
<details class="productPreview__detail"><summary>${en ? 'Material & craft' : 'Material & Handwerk'}</summary><p>${esc(description)}</p></details>
${previewListings.has(p.listingId) ? '<a href="/brettvorschau/?listing=' + encodeURIComponent(p.listingId) + '&amp;entry=product' + (en ? '&amp;lang=en' : '') + '">' + (en ? 'View on my worktop' : 'Auf meinem Tresen ansehen') + '</a>' : ''}
${view.legalNotice(en)}
</div></article></div>
${reviews}
<section class="productDetail__browse"><h2>${en ? 'Find your next favourite' : 'Dein nächstes Lieblingsstück'}</h2><a href="${en ? '/en/products.html#product-finder' : '/produkte.html#produktfinder'}">${en ? 'Explore the product finder' : 'Zum Produktfinder'}</a><details><summary>${en ? 'Browse all products' : 'Alle Produkte entdecken'}</summary><ul>${catalog.map(other => '<li><a href="' + (en ? '/en' : '') + other.productPath + '">' + esc(copy.text(other.displayName || other.name, en)) + '</a></li>').join('')}</ul></details></section>
</main>${footer}
<script src="/main.js?v=20261026-care-guarantee-r5"></script>
</body></html>\n`;
    const destination = path.join(root, url, 'index.html');
    fs.mkdirSync(path.dirname(destination), {recursive:true});
    fs.writeFileSync(destination, html);
  }
}
const sitemapPath = path.join(root, 'sitemap.xml');
let sitemap = fs.readFileSync(sitemapPath, 'utf8').replace(/\s*<!-- Generated product pages -->[\s\S]*?<!-- End generated product pages -->/g, '');
sitemap = sitemap.replace('</urlset>', '  <!-- Generated product pages -->\n' + catalog.flatMap(p => [p.productPath, '/en' + p.productPath]).map(url => '  <url><loc>' + origin + url + '</loc></url>').join('\n') + '\n  <!-- End generated product pages -->\n</urlset>');
fs.writeFileSync(sitemapPath, sitemap);
console.log(`Generated ${onlyListing ? 1 : catalog.length} product pages in each language.`);
