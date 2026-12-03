import { OPERACIONES, TIPOS, TIPOS_PLURAL, BARRIOS, MDP_CENTER } from '../catalog.js';
import { searchProperties, searchMapPoints, createAlert } from '../data.js';
import { CONFIG } from '../config.js';
import {
  $, $$, esc, card, skeletonCards, mountLayout, optionList, icon, fmtNum, fmtPrice,
  setMeta, loadLeaflet, baseMap, priceMarker, photoOf, propUrl, modal, toast,
} from '../ui.js';

// ---- estado desde la URL ------------------------------------------------
const NUM = ['pmin', 'pmax', 'amb', 'dorm', 'banos', 'page'];
const BOOL = ['cochera', 'credito', 'mascotas', 'mar', 'cerrado'];
const STR = ['op', 'tipo', 'barrio', 'moneda', 'q', 'orden', 'agencia', 'vista'];

function readState() {
  const u = new URLSearchParams(location.search);
  const s = {};
  STR.forEach((k) => { if (u.get(k)) s[k] = u.get(k); });
  NUM.forEach((k) => { const v = Number(u.get(k)); if (v > 0) s[k] = v; });
  BOOL.forEach((k) => { if (u.get(k) === '1') s[k] = true; });
  if (!s.moneda) s.moneda = s.op && s.op !== 'venta' ? 'ARS' : 'USD';
  return s;
}
function writeState(s, push = true) {
  const u = new URLSearchParams();
  [...STR, ...NUM].forEach((k) => { if (s[k] && !(k === 'page' && s[k] === 1)) u.set(k, s[k]); });
  BOOL.forEach((k) => { if (s[k]) u.set(k, '1'); });
  if (!s.pmin && !s.pmax) u.delete('moneda');
  const url = `buscar.html${u.toString() ? `?${u}` : ''}`;
  history[push ? 'pushState' : 'replaceState'](null, '', url);
}
let state = readState();

mountLayout({ venta: 'comprar', alquiler: 'alquilar', temporario: 'temporario' }[state.op] || '');

// ---- maquetado ----------------------------------------------------------
$('#app').innerHTML = `
<div class="container search-layout">
  <aside class="filters" id="filters" aria-label="Filtros">
    <h3>Filtros <button class="btn btn-ghost btn-sm filters-close" type="button">${icon('close')} Cerrar</button></h3>
    <div class="field">
      <label>Operación</label>
      <div class="seg" id="f-op">
        <button type="button" data-v="">Todas</button>
        ${Object.entries(OPERACIONES).map(([k, v]) => `<button type="button" data-v="${k}">${v}</button>`).join('')}
      </div>
    </div>
    <div class="field"><label for="f-tipo">Tipo de propiedad</label><select id="f-tipo">${optionList(TIPOS, '', 'Todos')}</select></div>
    <div class="field"><label for="f-barrio">Barrio</label><select id="f-barrio">${optionList(Object.keys(BARRIOS).sort(), '', 'Todos los barrios')}</select></div>
    <div class="field">
      <label>Precio</label>
      <div class="price-row">
        <select id="f-moneda" aria-label="Moneda"><option value="USD">US$</option><option value="ARS">$</option></select>
        <input id="f-pmin" type="number" inputmode="numeric" min="0" placeholder="Desde" aria-label="Precio desde">
        <input id="f-pmax" type="number" inputmode="numeric" min="0" placeholder="Hasta" aria-label="Precio hasta">
      </div>
    </div>
    <div class="field">
      <label>Ambientes</label>
      <div class="seg" id="f-amb">
        <button type="button" data-v="">Todos</button>
        ${[1, 2, 3, 4].map((n) => `<button type="button" data-v="${n}">${n}</button>`).join('')}
        <button type="button" data-v="5">5+</button>
      </div>
    </div>
    <div class="row">
      <div class="field"><label for="f-dorm">Dormitorios</label><select id="f-dorm">${optionList({ 1: '1 o más', 2: '2 o más', 3: '3 o más', 4: '4 o más' }, '', 'Indistinto')}</select></div>
      <div class="field"><label for="f-banos">Baños</label><select id="f-banos">${optionList({ 1: '1 o más', 2: '2 o más', 3: '3 o más' }, '', 'Indistinto')}</select></div>
    </div>
    <div class="field" style="display:grid;gap:8px">
      <label class="check"><input type="checkbox" id="f-cochera"> Con cochera</label>
      <label class="check"><input type="checkbox" id="f-credito"> Apto crédito</label>
      <label class="check"><input type="checkbox" id="f-mascotas"> Acepta mascotas</label>
      <label class="check"><input type="checkbox" id="f-mar"> Vista al mar</label>
      <label class="check"><input type="checkbox" id="f-cerrado"> En barrio cerrado</label>
    </div>
    <div class="field"><label for="f-q">Palabras clave</label><input id="f-q" type="search" placeholder="Ej: pileta, balcón, Güemes"></div>
    <div class="filters-apply"><button class="btn btn-block" id="f-apply" type="button">Ver resultados</button>
    <button class="btn btn-ghost btn-block" id="f-clear" type="button" style="margin-top:8px">Limpiar filtros</button></div>
  </aside>

  <section>
    <div class="results-bar">
      <h1 id="r-title">Propiedades en Mar del Plata</h1>
      <div class="results-tools">
        <button class="btn btn-ghost btn-sm filters-open" type="button">${icon('filter')} Filtros</button>
        <select id="f-orden" aria-label="Ordenar">
          <option value="">Más relevantes</option>
          <option value="recientes">Más recientes</option>
          <option value="precio_asc">Menor precio</option>
          <option value="precio_desc">Mayor precio</option>
          <option value="m2">Más metros</option>
        </select>
        <div class="view-toggle" role="group" aria-label="Vista">
          <button type="button" data-view="lista">${icon('grid')}<span>Lista</span></button>
          <button type="button" data-view="mapa">${icon('map')}<span>Mapa</span></button>
        </div>
      </div>
    </div>
    <div class="alert-bar"><div class="active-filters" id="chips"></div>
      <button class="btn btn-ghost btn-sm" id="alert-btn" type="button">🔔 Avisame cuando entre algo así</button></div>
    <div id="r-list"><div class="grid">${skeletonCards(6)}</div></div>
    <div id="r-map" hidden><div id="results-map"></div></div>
    <nav class="pager" id="pager" aria-label="Páginas"></nav>
  </section>
</div>`;

// ---- sincronizar controles con el estado -------------------------------
function paintControls() {
  $$('#f-op button').forEach((b) => b.setAttribute('aria-pressed', String((state.op || '') === b.dataset.v)));
  $$('#f-amb button').forEach((b) => b.setAttribute('aria-pressed', String(String(state.amb || '') === b.dataset.v)));
  $('#f-tipo').value = state.tipo || '';
  $('#f-barrio').value = state.barrio || '';
  $('#f-moneda').value = state.moneda || 'USD';
  $('#f-pmin').value = state.pmin || '';
  $('#f-pmax').value = state.pmax || '';
  $('#f-dorm').value = state.dorm || '';
  $('#f-banos').value = state.banos || '';
  BOOL.forEach((k) => { $(`#f-${k}`).checked = !!state[k]; });
  $('#f-q').value = state.q || '';
  $('#f-orden').value = state.orden || '';
  $$('.view-toggle button').forEach((b) => b.setAttribute('aria-pressed', String((state.vista || 'lista') === b.dataset.view)));
}

function readControls() {
  const s = { op: state.op, amb: state.amb, orden: state.orden, vista: state.vista, agencia: state.agencia };
  s.tipo = $('#f-tipo').value || undefined;
  s.barrio = $('#f-barrio').value || undefined;
  s.moneda = $('#f-moneda').value;
  s.pmin = Number($('#f-pmin').value) || undefined;
  s.pmax = Number($('#f-pmax').value) || undefined;
  s.dorm = Number($('#f-dorm').value) || undefined;
  s.banos = Number($('#f-banos').value) || undefined;
  BOOL.forEach((k) => { s[k] = $(`#f-${k}`).checked || undefined; });
  s.q = $('#f-q').value.trim() || undefined;
  return s;
}

function apply(next, { push = true } = {}) {
  state = { ...next, page: next.page || 1 };
  writeState(state, push);
  paintControls();
  run();
}

// Cambios instantáneos (escritorio); en celular se aplica con el botón.
const isMobile = () => matchMedia('(max-width: 920px)').matches;
const auto = () => { if (!isMobile()) apply(readControls()); };

$$('#f-op button').forEach((b) => b.addEventListener('click', () => {
  state.op = b.dataset.v || undefined;
  const s = readControls();
  if (!s.pmin && !s.pmax) s.moneda = s.op && s.op !== 'venta' ? 'ARS' : 'USD';
  $('#f-moneda').value = s.moneda;
  paintControls();
  if (!isMobile()) apply(s);
}));
$$('#f-amb button').forEach((b) => b.addEventListener('click', () => {
  state.amb = Number(b.dataset.v) || undefined;
  paintControls();
  auto();
}));
['#f-tipo', '#f-barrio', '#f-dorm', '#f-banos', '#f-moneda', ...BOOL.map((k) => `#f-${k}`)].forEach((sel) => $(sel).addEventListener('change', auto));
['#f-pmin', '#f-pmax', '#f-q'].forEach((sel) => $(sel).addEventListener('change', auto));
$('#f-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(readControls()); closeFilters(); } });
$('#f-orden').addEventListener('change', () => { state.orden = $('#f-orden').value || undefined; apply({ ...state, page: 1 }); });
$('#f-apply').addEventListener('click', () => { apply(readControls()); closeFilters(); });
$('#f-clear').addEventListener('click', () => { apply({ op: state.op, vista: state.vista }); closeFilters(); });
$$('.view-toggle button').forEach((b) => b.addEventListener('click', () => { state.vista = b.dataset.view === 'lista' ? undefined : 'mapa'; apply({ ...state }, { push: false }); }));
$('.filters-open').addEventListener('click', () => { $('#filters').classList.add('open'); document.body.style.overflow = 'hidden'; });
function closeFilters() { $('#filters').classList.remove('open'); document.body.style.overflow = ''; }
$('.filters-close').addEventListener('click', closeFilters);
window.addEventListener('popstate', () => { state = readState(); paintControls(); run(); });

// ---- resultados ---------------------------------------------------------
function titleFor(s, total) {
  const what = total === 1 ? (s.tipo ? TIPOS[s.tipo].toLowerCase() : 'propiedad') : s.tipo ? TIPOS_PLURAL[s.tipo] : 'propiedades';
  const opTxt = { venta: 'en venta', alquiler: 'en alquiler', temporario: 'en alquiler temporario' }[s.op] || '';
  const t = `${fmtNum(total)} ${what} ${opTxt} en ${s.barrio || 'Mar del Plata'}`.replace(/\s+/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function chips(s) {
  const out = [];
  if (s.op) out.push(['op', OPERACIONES[s.op]]);
  if (s.tipo) out.push(['tipo', TIPOS[s.tipo]]);
  if (s.barrio) out.push(['barrio', s.barrio]);
  const sym = s.moneda === 'USD' ? 'US$' : '$';
  if (s.pmin) out.push(['pmin', `Desde ${sym} ${fmtNum(s.pmin)}`]);
  if (s.pmax) out.push(['pmax', `Hasta ${sym} ${fmtNum(s.pmax)}`]);
  if (s.amb) out.push(['amb', s.amb >= 5 ? '5+ ambientes' : `${s.amb} ambiente${s.amb > 1 ? 's' : ''}`]);
  if (s.dorm) out.push(['dorm', `${s.dorm}+ dormitorios`]);
  if (s.banos) out.push(['banos', `${s.banos}+ baños`]);
  if (s.cochera) out.push(['cochera', 'Con cochera']);
  if (s.credito) out.push(['credito', 'Apto crédito']);
  if (s.mascotas) out.push(['mascotas', 'Acepta mascotas']);
  if (s.mar) out.push(['mar', 'Vista al mar']);
  if (s.cerrado) out.push(['cerrado', 'Barrio cerrado']);
  if (s.q) out.push(['q', `“${s.q}”`]);
  if (s.agencia) out.push(['agencia', 'Inmobiliaria']);
  $('#chips').innerHTML = out.map(([k, l]) => `<button type="button" data-k="${k}">${esc(l)} ${icon('close')}</button>`).join('');
  $$('#chips button').forEach((b) => b.addEventListener('click', () => { const n = { ...state }; delete n[b.dataset.k]; apply(n); }));
}

function pager(total, page) {
  const pages = Math.ceil(total / CONFIG.pageSize);
  if (pages <= 1) { $('#pager').innerHTML = ''; return; }
  const link = (p) => { const u = new URLSearchParams(location.search); u.set('page', p); return `buscar.html?${u}`; };
  const nums = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  let html = page > 1 ? `<a href="${link(page - 1)}" data-p="${page - 1}" aria-label="Anterior">‹</a>` : '';
  let prev = 0;
  [...nums].sort((a, b) => a - b).forEach((n) => {
    if (n - prev > 1) html += '<span>…</span>';
    html += n === page ? `<span class="current" aria-current="page">${n}</span>` : `<a href="${link(n)}" data-p="${n}">${n}</a>`;
    prev = n;
  });
  if (page < pages) html += `<a href="${link(page + 1)}" data-p="${page + 1}" aria-label="Siguiente">›</a>`;
  $('#pager').innerHTML = html;
  $$('#pager a').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); apply({ ...state, page: Number(a.dataset.p) }); scrollTo({ top: 0, behavior: 'smooth' });
  }));
}

let map = null; let layer = null; let runId = 0;
async function run() {
  const id = ++runId;
  chips(state);
  const isMap = state.vista === 'mapa';
  $('#r-list').hidden = isMap;
  $('#r-map').hidden = !isMap;
  if (!isMap) $('#r-list').innerHTML = `<div class="grid">${skeletonCards(6)}</div>`;
  try {
    const { items, total } = await searchProperties({ ...state, orden: state.orden || '' });
    if (id !== runId) return;
    const t = titleFor(state, total);
    $('#r-title').textContent = t;
    setMeta(t, `${t}. Fotos, precios y contacto directo con inmobiliarias de Mar del Plata.`);
    if (isMap) {
      $('#pager').innerHTML = '';
      await drawMap();
      return;
    }
    if (!items.length) {
      $('#r-list').innerHTML = `<div class="empty"><h2>No encontramos propiedades</h2><p class="muted">Probá sacando algún filtro, o dejanos tu búsqueda y las inmobiliarias te avisan cuando aparezca algo.</p><div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn btn-ghost" id="e-clear">Limpiar filtros</button><a class="btn btn-accent" href="busco.html?${new URLSearchParams({ op: state.op || 'venta', ...(state.tipo ? { tipo: state.tipo } : {}), ...(state.barrio ? { barrio: state.barrio } : {}) })}">Dejar mi búsqueda</a></div></div>`;
      $('#e-clear').addEventListener('click', () => apply({ op: state.op }));
    } else {
      $('#r-list').innerHTML = `<div class="grid">${items.map(card).join('')}</div>`;
    }
    pager(total, state.page || 1);
  } catch (err) {
    console.error(err);
    $('#r-list').innerHTML = `<div class="empty"><h2>Algo salió mal</h2><p class="muted">No pudimos cargar las propiedades. Probá de nuevo en un rato.</p></div>`;
  }
}

async function drawMap() {
  const L = await loadLeaflet();
  if (!map) map = baseMap(L, $('#results-map'), MDP_CENTER, 13);
  setTimeout(() => map.invalidateSize(), 50);
  const pts = (await searchMapPoints({ ...state })).filter((p) => p.lat && p.lng);
  if (layer) layer.remove();
  layer = L.layerGroup().addTo(map);
  pts.forEach((p) => {
    L.marker([p.lat, p.lng], { icon: priceMarker(L, p) }).addTo(layer).bindPopup(`
      <a class="map-pop" href="${propUrl(p)}">
        <img src="${esc(photoOf(p))}" alt="">
        <b>${esc(fmtPrice(p))}</b>
        <span style="color:#17212f">${esc(p.title)}</span>
      </a>`);
  });
  if (pts.length) map.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng])).pad(0.15), { maxZoom: 15 });
}

// Alerta por mail con los filtros actuales
$('#alert-btn').addEventListener('click', () => {
  const filters = {};
  Object.entries(state).forEach(([k, v]) => { if (v && !['page', 'orden', 'vista', 'agencia'].includes(k)) filters[k] = v; });
  if (!filters.pmin && !filters.pmax) delete filters.moneda;
  const label = $('#r-title').textContent.replace(/^\d+[\d.]*\s+/, '').replace(/^./, (c) => c.toUpperCase());
  const { el, close } = modal(`
    <h2>🔔 Te avisamos por mail</h2>
    <p class="muted" style="margin-top:0">Cuando entre una propiedad que coincida con <b>${esc(label)}</b>, te llega un mail. Te podés dar de baja cuando quieras.</p>
    <form id="af" novalidate>
      <div class="field"><label for="a-email">Tu mail</label><input id="a-email" type="email" autocomplete="email" maxlength="120" placeholder="nombre@mail.com"></div>
      <div id="a-msg"></div>
      <button class="btn btn-accent btn-block" type="submit">Crear alerta</button>
    </form>`);
  el.querySelector('#af').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = el.querySelector('#a-email').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { el.querySelector('#a-msg').innerHTML = '<div class="notice notice-err">Revisá el mail.</div>'; return; }
    const b = el.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Guardando…';
    try {
      await createAlert(email, filters, label);
      el.innerHTML = `<h2>¡Listo!</h2><p>Te vamos a avisar a <b>${esc(email)}</b> cuando entren propiedades nuevas para esta búsqueda.</p><button class="btn btn-block" type="button" id="a-ok">Seguir buscando</button>`;
      el.querySelector('#a-ok').addEventListener('click', close);
    } catch (err) {
      el.querySelector('#a-msg').innerHTML = `<div class="notice notice-err">${esc(err.message)}</div>`;
      b.disabled = false; b.textContent = 'Crear alerta';
    }
  });
});

paintControls();
run();
