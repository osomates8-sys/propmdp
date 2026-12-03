// Genera una página liviana por propiedad (p/ID.html) y por emprendimiento (e/ID.html)
// con la vista previa para WhatsApp, Facebook, Instagram y Google, y el sitemap completo.
// Lo corre GitHub Actions cada 30 minutos (.github/workflows/compartir.yml).
// Uso local:  node scripts/build-share.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfgText = readFileSync(join(ROOT, 'assets/js/config.js'), 'utf8');
const pick = (k) => (cfgText.match(new RegExp(`${k}:\\s*'([^']*)'`)) || [])[1] || '';
const SUPABASE_URL = pick('supabaseUrl');
const KEY = pick('supabaseAnonKey');
const SITE = (process.env.SITE_URL || pick('siteUrl') || 'https://osomates8-sys.github.io/propmdp/').replace(/\/?$/, '/');
const NAME = pick('siteName') || 'Inmobiliarias MDP';

const TIPOS = { departamento: 'Departamento', casa: 'Casa', ph: 'PH', duplex: 'Dúplex', local: 'Local', oficina: 'Oficina', terreno: 'Terreno', cochera: 'Cochera', galpon: 'Galpón', quinta: 'Quinta', fondo: 'Fondo de comercio' };
const OPS = { venta: 'en venta', alquiler: 'en alquiler', temporario: 'alquiler temporario' };
const PERIODOS = { mes: 'por mes', quincena: 'por quincena', semana: 'por semana', dia: 'por día' };
const ETAPAS = { en_pozo: 'En pozo', en_construccion: 'En construcción', terminado: 'Terminado' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const money = (v, cur) => (v == null ? 'Consultar precio' : `${cur === 'USD' ? 'US$' : '$'} ${nf.format(v)}`);

async function get(path) {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Range: `${from}-${from + 999}` },
    });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    const rows = await r.json();
    all.push(...rows);
    if (rows.length < 1000) return all;
  }
}

function page({ url, back, title, description, image, ld }) {
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | ${esc(NAME)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(NAME)}">
<meta property="og:locale" content="es_AR">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<script>location.replace(${JSON.stringify(back)});</script>
<style>body{font-family:system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 16px;color:#15171a}img{max-width:100%;border-radius:12px}a{color:#ff4f2e}</style>
</head>
<body>
<p><img src="${esc(image)}" alt=""></p>
<h1>${esc(title)}</h1>
<p>${esc(description)}</p>
<p><a href="${esc(back)}">Ver la publicación completa</a></p>
</body>
</html>
`;
}

function clean(dir) {
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (f.endsWith('.html')) rmSync(join(dir, f));
}

const props = await get('properties?select=id,title,operation,type,price,currency,period,neighborhood,rooms,covered_m2,total_m2,description,photos,updated_at,agency:agencies(name)&status=in.(activa,reservada)&order=id');
const devs = await get('developments?select=id,name,stage,neighborhood,price_from,currency,units_summary,description,photos,updated_at,agency:agencies(name)&status=in.(activo,vendido)&order=id');
const defaultImg = `${SITE}assets/img/og.png`;

clean(join(ROOT, 'p'));
for (const p of props) {
  const size = p.rooms ? `${p.rooms} amb.` : (p.covered_m2 || p.total_m2) ? `${nf.format(p.covered_m2 || p.total_m2)} m²` : '';
  const price = `${money(p.price, p.currency)}${p.period ? ` ${PERIODOS[p.period] || ''}` : ''}`;
  const description = [`${price}`, `${TIPOS[p.type] || ''} ${OPS[p.operation] || ''}`.trim(), size, p.neighborhood || 'Mar del Plata', p.agency?.name].filter(Boolean).join(' · ');
  writeFileSync(join(ROOT, 'p', `${p.id}.html`), page({
    url: `${SITE}p/${p.id}.html`,
    back: `../propiedad.html?id=${p.id}`,
    title: p.title,
    description,
    image: p.photos?.[0] || defaultImg,
    ld: { '@context': 'https://schema.org', '@type': 'RealEstateListing', name: p.title, url: `${SITE}propiedad.html?id=${p.id}`, image: (p.photos || []).slice(0, 5), description: (p.description || description).slice(0, 500), dateModified: p.updated_at, ...(p.price ? { offers: { '@type': 'Offer', price: p.price, priceCurrency: p.currency } } : {}) },
  }));
}

clean(join(ROOT, 'e'));
for (const d of devs) {
  const description = [d.price_from ? `Desde ${money(d.price_from, d.currency)}` : 'Consultar precios', ETAPAS[d.stage], d.units_summary, d.neighborhood || 'Mar del Plata', d.agency?.name].filter(Boolean).join(' · ');
  writeFileSync(join(ROOT, 'e', `${d.id}.html`), page({
    url: `${SITE}e/${d.id}.html`,
    back: `../emprendimiento.html?id=${d.id}`,
    title: `${d.name} — emprendimiento en ${d.neighborhood || 'Mar del Plata'}`,
    description,
    image: d.photos?.[0] || defaultImg,
    ld: { '@context': 'https://schema.org', '@type': 'Residence', name: d.name, url: `${SITE}emprendimiento.html?id=${d.id}`, image: (d.photos || []).slice(0, 5), description: (d.description || description).slice(0, 500) },
  }));
}

// Sitemap con las páginas fijas y todas las publicaciones
const fixed = ['', 'buscar.html?op=venta', 'buscar.html?op=alquiler', 'buscar.html?op=temporario', 'emprendimientos.html', 'barrios-cerrados.html', 'inmobiliarias.html', 'busco.html'];
const urls = [
  ...fixed.map((u) => `<url><loc>${esc(SITE + u)}</loc></url>`),
  ...props.map((p) => `<url><loc>${SITE}propiedad.html?id=${p.id}</loc><lastmod>${(p.updated_at || '').slice(0, 10)}</lastmod></url>`),
  ...devs.map((d) => `<url><loc>${SITE}emprendimiento.html?id=${d.id}</loc><lastmod>${(d.updated_at || '').slice(0, 10)}</lastmod></url>`),
];
writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  ${u}`).join('\n')}\n</urlset>\n`);
if (!existsSync(join(ROOT, 'p', '.keep'))) writeFileSync(join(ROOT, 'p', '.keep'), '');
if (!existsSync(join(ROOT, 'e', '.keep'))) writeFileSync(join(ROOT, 'e', '.keep'), '');
console.log(`Listo: ${props.length} propiedades, ${devs.length} emprendimientos.`);
