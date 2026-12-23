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
const pop = (id, label, body) => `
  <details class="sx-pop" id="${id}">
    <summary><span class="sx-pop-l">${label}</span><span class="sx-pop-v"></span>${icon('chev')}</summary>
    <div class="sx-pop-panel">${body}</div>
  </details>`;

$('#app').innerHTML = `
<div class="sx">
  <div class="sx-top">
    <div class="container">
      <div class="sx-ops" id="f-op" role="group" aria-label="Operación">
        <button type="button" data-v="">Todo</button>
        ${Object.entries(OPERACIONES).map(([k, v]) => `<button type="button" data-v="${k}">${v}</button>`).join('')}
      </div>
      <div class="sx-bar" id="filters" aria-label="Filtros">
        <label class="sx-q">${icon('search')}<input id="f-q" type="search" placeholder="Palabra clave: pileta, balcón…" aria-label="Palabras clave"></label>
        <div class="sx-sel"><select id="f-tipo" aria-label="Tipo de propiedad">${optionList(TIPOS, '', 'Cualquier tipo')}</select></div>
        <div class="sx-sel"><select id="f-barrio" aria-label="Barrio">${optionList(Object.keys(BARRIOS).sort(), '', 'Todos los barrios')}</select></div>
        ${pop('p-precio', 'Precio', `
          <div class="price-row">
            <select id="f-moneda" aria-label="Moneda"><option value="USD">US$</option><option value="ARS">$</option></select>
            <input id="f-pmin" type="number" inputmode="numeric" min="0" placeholder="Desde" aria-label="Precio desde">
            <input id="f-pmax" type="number" inputmode="numeric" min="0" placeholder="Hasta" aria-label="Precio hasta">
          </div>
          <button class="btn btn-block sx-ok" type="button">Listo</button>`)}
        ${pop('p-amb', 'Ambientes', `
          <div class="seg" id="f-amb">
            <button type="button" data-v="">Todos</button>
            ${[1, 2, 3, 4].map((n) => `<button type="button" data-v="${n}">${n}</button>`).join('')}
            <button type="button" data-v="5">5+</button>
          </div>
          <button class="btn btn-block sx-ok" type="button">Listo</button>`)}
        ${pop('p-mas', 'Más filtros', `
          <div class="row">
            <div class="field"><label for="f-dorm">Dormitorios</label><select id="f-dorm">${optionList({ 1: '1 o más', 2: '2 o más', 3: '3 o más', 4: '4 o más' }, '', 'Indistinto')}</select></div>
            <div class="field"><label for="f-banos">Baños</label><select id="f-banos">${optionList({ 1: '1 o más', 2: '2 o más', 3: '3 o más' }, '', 'Indistinto')}</select></div>
          </div>
          <div class="sx-checks">
            <label class="check"><input type="checkbox" id="f-cochera"> Con cochera</label>
            <label class="check"><input type="checkbox" id="f-credito"> Apto crédito</label>
            <label class="check"><input type="checkbox" id="f-mascotas"> Acepta mascotas</label>
            <label class="check"><input type="checkbox" id="f-mar"> Vista al mar</label>
            <label class="check"><input type="checkbox" id="f-cerrado"> En barrio cerrado</label>
          </div>
          <div class="sx-pop-foot">
            <button class="btn btn-ghost" id="f-clear" type="button">Limpiar todo</button>
            <button class="btn" id="f-apply" type="button">Ver resultados</button>
          </div>`)}
      </div>
    </div>
  </div>

  <div class="sx-body" id="sx-body">
    <section class="sx-list">
      <div class="sx-head">
        <div>
          <h1 id="r-title">Propiedades en Mar del Plata</h1>
          <div class="active-filters" id="chips"></div>
        </div>
        <div class="sx-tools">
          <select id="f-orden" aria-label="Ordenar">
            <option value="">Más relevantes</option>
            <option value="recientes">Más recientes</option>
            <option value="precio_asc">Menor precio</option>
            <option value="precio_desc">Mayor precio</option>
            <option value="m2">Más metros</option>
          </select>
          <button class="sx-maptg" id="map-toggle" type="button">${icon('map')}<span>Mapa</span></button>
        </div>
      </div>
      <button class="sx-alert" id="alert-btn" type="button">
        <span class="sx-alert-ic">🔔</span>
        <span><b>Avisame cuando entre algo así</b><small>Te mandamos un mail con cada propiedad nueva que coincida.</small></span>
        ${icon('arrow')}
      </button>
      <div id="r-list"><div class="grid">${skeletonCards(6)}</div></div>
      <nav class="pager" id="pager" aria-label="Páginas"></nav>
    </section>
    <aside class="sx-mapwrap" id="r-map"><div id="results-map"></div></aside>
  </div>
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
  $('#map-toggle').setAttribute('aria-pressed', String(mapOn()));
  const sym = state.moneda === 'USD' ? 'US$' : '$';
  const k = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : n);
  const precio = state.pmin && state.pmax ? `${sym}${k(state.pmin)}–${k(state.pmax)}` : state.pmax ? `hasta ${sym}${k(state.pmax)}` : state.pmin ? `desde ${sym}${k(state.pmin)}` : '';
  const mas = ['dorm', 'banos', ...BOOL].filter((x) => state[x]).length;
  [['#p-precio', precio], ['#p-amb', state.amb ? (state.amb >= 5 ? '5+' : String(state.amb)) : ''], ['#p-mas', mas ? String(mas) : '']].forEach(([sel, v]) => {
    $(`${sel} .sx-pop-v`).textContent = v;
    $(sel).classList.toggle('on', !!v);
  });
  $('#f-tipo').parentElement.classList.toggle('on', !!state.tipo);
  $('#f-barrio').parentElement.classList.toggle('on', !!state.barrio);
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

// Mapa al lado en compu; en celular se elige lista o mapa.
const isDesk = () => matchMedia('(min-width: 1100px)').matches;
function mapOn() { return state.vista === 'mapa' || (state.vista !== 'lista' && isDesk()); }
const auto = () => apply(readControls());
const closePops = (except) => $$('.sx-pop[open]').forEach((d) => { if (d !== except) d.open = false; });
$$('.sx-pop').forEach((d) => d.addEventListener('toggle', () => { if (d.open) closePops(d); document.body.classList.toggle('sx-sheet', !!$('.sx-pop[open]') && !isDesk()); }));
document.addEventListener('click', (e) => { if (!e.target.closest('.sx-pop')) closePops(); });
$$('.sx-ok').forEach((b) => b.addEventListener('click', () => { apply(readControls()); closePops(); }));

$$('#f-op button').forEach((b) => b.addEventListener('click', () => {
  state.op = b.dataset.v || undefined;
  const s = readControls();
  if (!s.pmin && !s.pmax) s.moneda = s.op && s.op !== 'venta' ? 'ARS' : 'USD';
  $('#f-moneda').value = s.moneda;
  apply(s);
}));
$$('#f-amb button').forEach((b) => b.addEventListener('click', () => {
  state.amb = Number(b.dataset.v) || undefined;
  paintControls();
  auto();
}));
['#f-tipo', '#f-barrio', '#f-dorm', '#f-banos', ...BOOL.map((k) => `#f-${k}`)].forEach((sel) => $(sel).addEventListener('change', auto));
['#f-q'].forEach((sel) => $(sel).addEventListener('change', auto));
$$('#f-pmin, #f-pmax').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(readControls()); closePops(); } }));
$('#f-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(readControls()); closeFilters(); } });
$('#f-orden').addEventListener('change', () => { state.orden = $('#f-orden').value || undefined; apply({ ...state, page: 1 }); });
$('#f-apply').addEventListener('click', () => { apply(readControls()); closeFilters(); });
$('#f-clear').addEventListener('click', () => { apply({ op: state.op, vista: state.vista }); closeFilters(); });
$('#map-toggle').addEventListener('click', () => { state.vista = mapOn() ? 'lista' : 'mapa'; apply({ ...state }, { push: false }); });
function closeFilters() { closePops(); }
window.addEventListener('popstate', () => { state = readState(); paintControls(); run(); });
matchMedia('(min-width: 1100px)').addEventListener('change', () => { paintControls(); run(); });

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

let map = null; let layer = null; let runId = 0; let markers = {};
// Al pasar por una tarjeta se resalta su precio en el mapa
function hoverLink() {
  $$('#r-list .card').forEach((c) => {
    const id = (c.getAttribute('href') || '').match(/(\d+)(?:\.html)?$/)?.[1];
    if (!id) return;
    c.addEventListener('mouseenter', () => markers[id]?.getElement()?.classList.add('hot'));
    c.addEventListener('mouseleave', () => markers[id]?.getElement()?.classList.remove('hot'));
  });
}
async function run() {
  const id = ++runId;
  chips(state);
  const withMap = mapOn();
  $('#sx-body').classList.toggle('with-map', withMap);
  $('#sx-body').classList.toggle('map-only', withMap && !isDesk());
  $('#r-list').innerHTML = `<div class="grid">${skeletonCards(withMap ? 4 : 6)}</div>`;
  try {
    const { items, total } = await searchProperties({ ...state, orden: state.orden || '' });
    if (id !== runId) return;
    const t = titleFor(state, total);
    $('#r-title').textContent = t;
    setMeta(t, `${t}. Fotos, precios y contacto directo con inmobiliarias de Mar del Plata.`);
    if (withMap) drawMap().catch(() => {});
    if (!items.length) {
      $('#r-list').innerHTML = `<div class="sx-empty"><span class="sx-empty-n">0</span><h2>Todavía no hay propiedades con estos filtros</h2><p class="muted">Las inmobiliarias de Mar del Plata se están sumando. Dejanos lo que buscás y te escriben cuando tengan algo.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-ghost" id="e-clear">Limpiar filtros</button><a class="btn btn-accent" href="busco.html?${new URLSearchParams({ op: state.op || 'venta', ...(state.tipo ? { tipo: state.tipo } : {}), ...(state.barrio ? { barrio: state.barrio } : {}) })}">Dejar mi búsqueda</a></div></div>`;
      $('#e-clear').addEventListener('click', () => apply({ op: state.op }));
    } else {
      $('#r-list').innerHTML = `<div class="grid">${items.map(card).join('')}</div>`;
    }
    pager(total, state.page || 1);
    hoverLink();
  } catch (err) {
    console.error(err);
    $('#r-list').innerHTML = `<div class="empty"><h2>Algo salió mal</h2><p class="muted">No pudimos cargar las propiedades. Probá de nuevo en un rato.</p></div>`;
  }
}

async function drawMap() {
  const L = await loadLeaflet();
  if (!map) map = baseMap(L, $('#results-map'), MDP_CENTER, 12);
  setTimeout(() => map.invalidateSize(), 50);
  const pts = (await searchMapPoints({ ...state })).filter((p) => p.lat && p.lng);
  if (layer) layer.remove();
  layer = L.layerGroup().addTo(map);
  markers = {};
  pts.forEach((p) => {
    markers[p.id] = L.marker([p.lat, p.lng], { icon: priceMarker(L, p) }).addTo(layer).bindPopup(`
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
