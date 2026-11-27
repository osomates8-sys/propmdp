import { CONFIG } from '../config.js';
import { TIPOS, BARRIOS } from '../catalog.js';
import { getFeatured, getLatest, listAgencies, searchProperties, listDevelopments, listGatedCommunities } from '../data.js';
import { $, $$, esc, card, devCard, skeletonCards, mountLayout, optionList, icon, fmtNum } from '../ui.js';

mountLayout();

const PRECIOS = {
  venta: { moneda: 'USD', opts: [[50000, 'Hasta US$ 50.000'], [80000, 'Hasta US$ 80.000'], [120000, 'Hasta US$ 120.000'], [180000, 'Hasta US$ 180.000'], [250000, 'Hasta US$ 250.000'], [400000, 'Hasta US$ 400.000']] },
  alquiler: { moneda: 'ARS', opts: [[400000, 'Hasta $ 400.000'], [600000, 'Hasta $ 600.000'], [800000, 'Hasta $ 800.000'], [1200000, 'Hasta $ 1.200.000'], [2000000, 'Hasta $ 2.000.000']] },
  temporario: { moneda: 'ARS', opts: [[60000, 'Hasta $ 60.000'], [100000, 'Hasta $ 100.000'], [150000, 'Hasta $ 150.000'], [250000, 'Hasta $ 250.000']] },
};

$('#app').innerHTML = `
<section class="hero">
  <div class="container">
    <h1>Todas las propiedades de Mar del Plata, <em>en un solo lugar.</em></h1>
    <p class="lead">Departamentos, casas, PH, locales y terrenos de las inmobiliarias de la ciudad. En venta, alquiler y temporada.</p>
    <form class="searchbox" id="hero-search" role="search">
      <div class="op-tabs" role="group" aria-label="Operación">
        <button type="button" data-op="venta" aria-pressed="true">Comprar</button>
        <button type="button" data-op="alquiler" aria-pressed="false">Alquilar</button>
        <button type="button" data-op="temporario" aria-pressed="false">Temporario</button>
      </div>
      <div class="search-fields">
        <div><label for="hs-tipo" class="sr-only">Tipo</label><select id="hs-tipo">${optionList(TIPOS, '', 'Todos los tipos')}</select></div>
        <div><label for="hs-barrio" class="sr-only">Barrio</label><select id="hs-barrio">${optionList(Object.keys(BARRIOS).sort(), '', 'Todos los barrios')}</select></div>
        <div><label for="hs-precio" class="sr-only">Precio</label><select id="hs-precio"></select></div>
        <button class="btn btn-accent" type="submit">${icon('search')} Buscar</button>
      </div>
    </form>
    <div class="hero-stats" id="hero-stats"></div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head"><h2>Propiedades destacadas</h2><a href="buscar.html">Ver todas →</a></div>
    <div class="grid" id="featured">${skeletonCards(4)}</div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="container">
    <div class="section-head"><h2>Buscá por barrio</h2></div>
    <div class="chips" id="barrios"></div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="container">
    <div class="section-head"><h2>Últimos ingresos</h2><a href="buscar.html?orden=recientes">Ver más →</a></div>
    <div class="grid" id="latest">${skeletonCards(4)}</div>
  </div>
</section>

<section class="section" style="padding-top:0" id="devs-wrap" hidden>
  <div class="container">
    <div class="section-head"><h2>Emprendimientos</h2><a href="emprendimientos.html">Ver todos →</a></div>
    <div class="grid" id="devs"></div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="container">
    <div class="section-head"><h2>Barrios cerrados y countries</h2><a href="barrios-cerrados.html">Ver todos →</a></div>
    <div class="chips" id="gated"><a class="chip" href="barrios-cerrados.html">${icon('pin')}Ver propiedades en barrios cerrados</a></div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="container">
    <div class="busco-card">
      <div><h2>¿No encontrás lo que buscás?</h2><p>Contanos qué necesitás y les llega a todas las inmobiliarias de la ciudad.</p></div>
      <a class="btn btn-accent" href="busco.html">Dejar mi búsqueda</a>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="cta">
      <div>
        <h2>¿Tenés una inmobiliaria en Mar del Plata?</h2>
        <p>Sumate al portal y mostrá tus propiedades a miles de personas que buscan en la ciudad. Los interesados te escriben directo a tu WhatsApp.</p>
        <a class="btn btn-accent" href="panel.html#registro">Sumar mi inmobiliaria</a>
      </div>
      <ul>
        <li>Publicás en minutos desde el celular</li>
        <li>Fotos, mapa y ficha completa</li>
        <li>Contacto directo por WhatsApp, sin intermediarios</li>
        <li>Página propia con todas tus propiedades</li>
        <li>Visitas de cada aviso en tu panel</li>
      </ul>
    </div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="container">
    <div class="section-head"><h2>Inmobiliarias</h2><a href="inmobiliarias.html">Ver todas →</a></div>
    <div class="chips" id="agencies"></div>
  </div>
</section>`;

// Buscador del hero
let op = 'venta';
function fillPrices() {
  const cfg = PRECIOS[op];
  $('#hs-precio').innerHTML = `<option value="">Cualquier precio</option>` + cfg.opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
}
fillPrices();
$$('.op-tabs button').forEach((b) => b.addEventListener('click', () => {
  op = b.dataset.op;
  $$('.op-tabs button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  fillPrices();
}));
$('#hero-search').addEventListener('submit', (e) => {
  e.preventDefault();
  const p = new URLSearchParams({ op });
  if ($('#hs-tipo').value) p.set('tipo', $('#hs-tipo').value);
  if ($('#hs-barrio').value) p.set('barrio', $('#hs-barrio').value);
  if ($('#hs-precio').value) { p.set('pmax', $('#hs-precio').value); p.set('moneda', PRECIOS[op].moneda); }
  location.href = `buscar.html?${p}`;
});

// Contenido
const empty = (msg) => `<div class="empty" style="grid-column:1/-1"><p class="muted">${msg}</p></div>`;
getFeatured(8).then(async (items) => {
  if (!items.length) items = await getLatest(4);
  $('#featured').innerHTML = items.length ? items.slice(0, 8).map(card).join('') : empty('Todavía no hay propiedades publicadas.');
}).catch(() => { $('#featured').innerHTML = empty('No pudimos cargar las propiedades.'); });

getLatest(8).then((items) => {
  $('#latest').innerHTML = items.length ? items.map(card).join('') : empty('Todavía no hay propiedades publicadas.');
}).catch(() => { $('#latest').innerHTML = empty('No pudimos cargar las propiedades.'); });

listAgencies().then((ags) => {
  $('#agencies').innerHTML = ags.slice(0, 16).map((a) => `<a class="chip" href="inmobiliaria.html?slug=${encodeURIComponent(a.slug)}">${esc(a.name)} <b>${a.count}</b></a>`).join('') || '<p class="muted">Pronto vas a ver acá a las inmobiliarias de la ciudad.</p>';
}).catch(() => {});

Promise.all(['venta', 'alquiler', 'temporario'].map((o) => searchProperties({ op: o, size: 1 }))).then(([v, a, t]) => {
  listAgencies().then((ags) => {
    $('#hero-stats').innerHTML = `
      <div><b>${fmtNum(v.total)}</b>en venta</div>
      <div><b>${fmtNum(a.total)}</b>en alquiler</div>
      <div><b>${fmtNum(t.total)}</b>temporarios</div>
      <div><b>${fmtNum(ags.length)}</b>inmobiliarias</div>`;
  });
}).catch(() => {});

listDevelopments({ limit: 4 }).then((ds) => {
  if (!ds.length) return;
  $('#devs').innerHTML = ds.map(devCard).join('');
  $('#devs-wrap').hidden = false;
}).catch(() => {});

listGatedCommunities().then((gs) => {
  if (!gs.length) return;
  $('#gated').innerHTML = gs.slice(0, 14).map((g) => `<a class="chip" href="barrios-cerrados.html?barrio=${encodeURIComponent(g.name)}">${icon('pin')}${esc(g.name)} <b>${g.count}</b></a>`).join('');
}).catch(() => {});

const POPULARES = ['Centro', 'La Perla', 'Playa Grande', 'Güemes', 'Los Troncos', 'Chauvín', 'Plaza Mitre', 'Varese', 'Constitución', 'Punta Mogotes', 'Bosque Peralta Ramos', 'Sierra de los Padres', 'San Carlos', 'Stella Maris'];
$('#barrios').innerHTML = POPULARES.map((b) => `<a class="chip" href="buscar.html?barrio=${encodeURIComponent(b)}">${icon('pin')}${esc(b)}</a>`).join('');
