import { CONFIG } from '../config.js';
import { TIPOS, BARRIOS } from '../catalog.js';
import { getFeatured, getLatest, listAgencies, searchProperties, searchMapPoints, listDevelopments, listGatedCommunities } from '../data.js';
import { $, $$, esc, card, devCard, skeletonCards, mountLayout, icon, fmtNum, loadLeaflet, baseMap, priceMarker, propUrl, fmtPrice } from '../ui.js';

mountLayout();

const PRECIOS = {
  venta: { moneda: 'USD', opts: [[50000, 'US$ 50.000'], [80000, 'US$ 80.000'], [120000, 'US$ 120.000'], [180000, 'US$ 180.000'], [250000, 'US$ 250.000'], [400000, 'US$ 400.000']] },
  alquiler: { moneda: 'ARS', opts: [[400000, '$ 400.000'], [600000, '$ 600.000'], [800000, '$ 800.000'], [1200000, '$ 1.200.000'], [2000000, '$ 2.000.000']] },
  temporario: { moneda: 'ARS', opts: [[60000, '$ 60.000'], [100000, '$ 100.000'], [150000, '$ 150.000'], [250000, '$ 250.000']] },
};
const OPS = { venta: 'comprar', alquiler: 'alquilar', temporario: 'alquilar por temporada' };
// "un departamento", "una casa"…
const conArticulo = (k, label) => {
  const l = label.split(' / ')[0].toLowerCase().replace(/^ph$/, 'PH');
  const fem = ['casa', 'oficina', 'cochera', 'quinta'].includes(k);
  return `${fem ? 'una' : 'un'} ${l}`;
};
const BARRIOS_TOP = ['Centro', 'La Perla', 'Güemes', 'Playa Grande', 'Los Troncos', 'Chauvín', 'Plaza Mitre', 'Constitución', 'Punta Mogotes', 'Bosque Peralta Ramos', 'Sierra de los Padres', 'Stella Maris'];

$('#app').innerHTML = `
<section class="hx">
  <div class="container hx-grid">
    <div class="hx-copy">
      <span class="hx-eyebrow">${icon('pin')} El portal de las inmobiliarias de Mar del Plata</span>
      <h1>Encontrá tu lugar<br>en <em>Mar del Plata.</em></h1>
      <form class="phrase" id="hero-search" role="search" aria-label="Buscar propiedades">
        <span>Quiero</span>
        <label class="pick"><span class="sr-only">Operación</span><select id="hs-op">${Object.entries(OPS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label class="pick"><span class="sr-only">Tipo</span><select id="hs-tipo"><option value="">una propiedad</option>${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}">${esc(conArticulo(k, v))}</option>`).join('')}</select></label>
        <span>en</span>
        <label class="pick"><span class="sr-only">Barrio</span><select id="hs-barrio"><option value="">cualquier barrio</option>${Object.keys(BARRIOS).sort().map((b) => `<option>${esc(b)}</option>`).join('')}</select></label>
        <span>hasta</span>
        <label class="pick"><span class="sr-only">Precio</span><select id="hs-precio"></select></label>
        <button class="btn btn-accent hx-go" type="submit">Ver propiedades ${icon('search')}</button>
      </form>
      <div class="hx-links">
        <a href="emprendimientos.html">Emprendimientos</a>
        <a href="barrios-cerrados.html">Barrios cerrados</a>
        <a href="busco.html">¿No encontrás lo que buscás?</a>
      </div>
    </div>
    <div class="hx-map">
      <div id="home-map" aria-label="Mapa de propiedades"></div>
      <div class="hx-map-tag" id="map-tag">Mapa de Mar del Plata</div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="ops3">
      <a class="op3" href="buscar.html?op=venta"><span class="op3-k">01</span><b>Comprar</b><span id="c-venta">Casas, deptos, PH y lotes</span>${icon('arrow')}</a>
      <a class="op3" href="buscar.html?op=alquiler"><span class="op3-k">02</span><b>Alquilar</b><span id="c-alquiler">Alquileres anuales</span>${icon('arrow')}</a>
      <a class="op3 op3-hot" href="buscar.html?op=temporario"><span class="op3-k">03</span><b>Temporada</b><span id="c-temporario">Para el verano ☀️</span>${icon('arrow')}</a>
    </div>
  </div>
</section>

<div id="listings">
  <section class="section" style="padding-top:0">
    <div class="container">
      <div class="section-head"><h2>Propiedades destacadas</h2><a href="buscar.html">Ver todas →</a></div>
      <div class="grid" id="featured">${skeletonCards(4)}</div>
    </div>
  </section>
  <section class="section" style="padding-top:0">
    <div class="container">
      <div class="section-head"><h2>Recién publicadas</h2><a href="buscar.html?orden=recientes">Ver más →</a></div>
      <div class="grid" id="latest">${skeletonCards(4)}</div>
    </div>
  </section>
</div>

<section class="section" style="padding-top:0" id="devs-wrap" hidden>
  <div class="container">
    <div class="section-head"><h2>Emprendimientos</h2><a href="emprendimientos.html">Ver todos →</a></div>
    <div class="grid" id="devs"></div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="container">
    <div class="section-head"><h2>Barrios</h2><a href="buscar.html">Todos los barrios →</a></div>
    <div class="btiles" id="barrios"></div>
    <div class="chips" id="gated" style="margin-top:14px"></div>
  </div>
</section>

<section class="section how">
  <div class="container">
    <h2>Así de simple</h2>
    <ol class="how-steps">
      <li><b>Buscás</b><span>Filtrás por barrio, precio y ambientes, o mirás todo en el mapa.</span></li>
      <li><b>Guardás</b><span>Marcás con ❤️ las que te gustan y las comparás después.</span></li>
      <li><b>Escribís</b><span>Le hablás directo a la inmobiliaria por WhatsApp. Sin intermediarios.</span></li>
    </ol>
    <a class="how-busco" href="busco.html">¿No aparece lo que buscás? <b>Dejá tu búsqueda</b> y les llega a todas las inmobiliarias →</a>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="cta2">
      <div>
        <h2>¿Tenés una inmobiliaria en Mar del Plata?</h2>
        <p>Publicá gratis y recibí las consultas en tu WhatsApp. Si ya tenés tus propiedades en tu web, se cargan solas.</p>
        <a class="btn btn-dark" href="panel.html#registro">Sumar mi inmobiliaria</a>
      </div>
      <ul>
        <li>Publicás en minutos desde el celular</li>
        <li>Importás desde tu web, con fotos</li>
        <li>Página propia con todas tus propiedades</li>
        <li>Visitas y consultas de cada aviso</li>
      </ul>
    </div>
  </div>
</section>

<section class="section" style="padding-top:0" id="ags-wrap" hidden>
  <div class="container">
    <div class="section-head"><h2>Inmobiliarias</h2><a href="inmobiliarias.html">Ver todas →</a></div>
    <div class="chips" id="agencies"></div>
  </div>
</section>`;

// ---------- Buscador en forma de frase ----------
function fillPrices() {
  const op = $('#hs-op').value;
  $('#hs-precio').innerHTML = `<option value="">cualquier precio</option>` + PRECIOS[op].opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
}
// El select se ajusta al ancho de la opción elegida, como una palabra más de la frase
const fit = (sel) => {
  const m = document.createElement('span');
  m.className = 'pick-measure';
  m.textContent = sel.options[sel.selectedIndex]?.text || '';
  document.body.append(m);
  sel.style.width = `${m.offsetWidth + 34}px`;
  m.remove();
};
fillPrices();
$$('.phrase select').forEach((s) => { fit(s); s.addEventListener('change', () => { if (s.id === 'hs-op') { fillPrices(); fit($('#hs-precio')); } fit(s); }); });
document.fonts?.ready.then(() => $$('.phrase select').forEach(fit));
$('#hero-search').addEventListener('submit', (e) => {
  e.preventDefault();
  const op = $('#hs-op').value;
  const p = new URLSearchParams({ op });
  if ($('#hs-tipo').value) p.set('tipo', $('#hs-tipo').value);
  if ($('#hs-barrio').value) p.set('barrio', $('#hs-barrio').value);
  if ($('#hs-precio').value) { p.set('pmax', $('#hs-precio').value); p.set('moneda', PRECIOS[op].moneda); }
  location.href = `buscar.html?${p}`;
});

// ---------- Mapa ----------
(async () => {
  try {
    const L = await loadLeaflet();
    const map = baseMap(L, $('#home-map'), [-38.005, -57.555], 12);
    map.attributionControl.setPrefix(false);
    const pts = (await searchMapPoints({})).filter((p) => p.lat && p.lng);
    pts.forEach((p) => L.marker([p.lat, p.lng], { icon: priceMarker(L, p) }).addTo(map)
      .bindPopup(`<a href="${propUrl(p)}"><b>${esc(p.title || '')}</b><br>${esc(fmtPrice(p))}</a>`));
    if (pts.length) {
      map.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng])).pad(0.2), { maxZoom: 14 });
      $('#map-tag').innerHTML = `<b>${fmtNum(pts.length)}</b> propiedades en el mapa · <a href="buscar.html?vista=mapa">Abrir mapa</a>`;
    } else {
      const PINS = ['Constitución', 'La Perla', 'Centro', 'Güemes', 'Playa Grande', 'Punta Mogotes'];
      PINS.forEach((b) => BARRIOS[b] && L.marker(BARRIOS[b], { icon: L.divIcon({ className: 'barrio-pin', html: `<span>${esc(b)}</span>`, iconSize: null }) }).addTo(map)
        .on('click', () => { location.href = `buscar.html?barrio=${encodeURIComponent(b)}`; }));
      map.setView(L.latLngBounds(PINS.map((b) => BARRIOS[b])).getCenter(), innerWidth < 600 ? 11 : 12);
      $('#map-tag').textContent = 'Tocá un barrio para ver sus propiedades';
    }
  } catch { $('.hx-map').hidden = true; }
})();

// ---------- Cantidades por operación (solo si hay) ----------
Promise.all(['venta', 'alquiler', 'temporario'].map((o) => searchProperties({ op: o, size: 1 }))).then((rs) => {
  ['venta', 'alquiler', 'temporario'].forEach((o, i) => {
    if (rs[i].total > 0) $(`#c-${o}`).textContent = `${fmtNum(rs[i].total)} ${rs[i].total === 1 ? 'propiedad' : 'propiedades'}`;
  });
}).catch(() => {});

// ---------- Avisos ----------
const launch = `
  <section class="section" style="padding-top:0">
    <div class="container">
      <div class="launch">
        <div>
          <span class="hx-eyebrow">${icon('pin')} Recién lanzado</span>
          <h2>Estamos sumando a las inmobiliarias de la ciudad.</h2>
          <p>Muy pronto vas a ver acá cientos de propiedades. Mientras tanto, contanos qué buscás y te avisamos apenas aparezca.</p>
        </div>
        <div class="launch-actions">
          <a class="btn btn-accent" href="busco.html">Dejar mi búsqueda</a>
          <a class="btn btn-ghost" href="https://www.instagram.com/inmobiliariasmdp/" target="_blank" rel="noopener">Seguinos en Instagram</a>
        </div>
      </div>
    </div>
  </section>`;
Promise.all([getFeatured(8), getLatest(8)]).then(([feat, latest]) => {
  if (!feat.length && !latest.length) { $('#listings').innerHTML = launch; return; }
  if (feat.length) $('#featured').innerHTML = feat.map(card).join('');
  else $('#featured').closest('section').remove();
  $('#latest').innerHTML = latest.map(card).join('');
}).catch(() => { $('#listings').innerHTML = launch; });

listAgencies().then((ags) => {
  if (!ags.length) return;
  $('#agencies').innerHTML = ags.slice(0, 16).map((a) => `<a class="chip" href="inmobiliaria.html?slug=${encodeURIComponent(a.slug)}">${esc(a.name)} <b>${a.count}</b></a>`).join('');
  $('#ags-wrap').hidden = false;
}).catch(() => {});

listDevelopments({ limit: 4 }).then((ds) => {
  if (!ds.length) return;
  $('#devs').innerHTML = ds.map(devCard).join('');
  $('#devs-wrap').hidden = false;
}).catch(() => {});

$('#barrios').innerHTML = BARRIOS_TOP.map((b, i) => `<a class="btile" href="buscar.html?barrio=${encodeURIComponent(b)}"><span>${String(i + 1).padStart(2, '0')}</span><b>${esc(b)}</b>${icon('arrow')}</a>`).join('');
listGatedCommunities().then((gs) => {
  $('#gated').innerHTML = (gs.length ? gs.slice(0, 10).map((g) => `<a class="chip" href="barrios-cerrados.html?barrio=${encodeURIComponent(g.name)}">${icon('pin')}${esc(g.name)} <b>${g.count}</b></a>`).join('') : '')
    + `<a class="chip" href="barrios-cerrados.html">${icon('pin')}Barrios cerrados y countries</a>`;
}).catch(() => {});
