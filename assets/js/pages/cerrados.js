// Barrios cerrados, privados y countries
import { OPERACIONES } from '../catalog.js';
import { searchProperties, listGatedCommunities } from '../data.js';
import { $, $$, esc, card, skeletonCards, mountLayout, setMeta, icon } from '../ui.js';

mountLayout('cerrados');
const params = new URLSearchParams(location.search);
let barrio = params.get('barrio') || '';
let op = params.get('op') || '';
let page = 1;
const SIZE = 24;

setMeta(barrio ? `${barrio}: propiedades en barrio cerrado` : 'Barrios cerrados y countries en Mar del Plata',
  'Casas y lotes en barrios cerrados, privados y countries de Mar del Plata y la zona.');

$('#app').innerHTML = `
<section class="page-hero">
  <div class="container">
    <h1>Barrios cerrados y countries</h1>
    <p>Casas, lotes y departamentos en barrios privados de Mar del Plata y la zona.</p>
    <div class="seg" id="ops">
      <button type="button" data-v="">Todas</button>
      ${Object.entries(OPERACIONES).map(([k, v]) => `<button type="button" data-v="${k}">${v}</button>`).join('')}
    </div>
  </div>
</section>
<div class="container section">
  <div class="chips" id="names" style="margin-bottom:20px"></div>
  <div class="section-head"><h2 id="count" style="font-size:1.2rem">Propiedades</h2>
    <a href="buscar.html?cerrado=1">Buscar con más filtros →</a></div>
  <div class="grid" id="list">${skeletonCards(4)}</div>
  <div style="text-align:center;margin-top:24px"><button class="btn btn-ghost" id="more" hidden>Ver más</button></div>
</div>`;

const syncUrl = () => {
  const u = new URLSearchParams();
  if (barrio) u.set('barrio', barrio);
  if (op) u.set('op', op);
  history.replaceState(null, '', `barrios-cerrados.html${u.toString() ? `?${u}` : ''}`);
};

async function paintNames() {
  const names = await listGatedCommunities().catch(() => []);
  $('#names').innerHTML = names.length
    ? `<button type="button" class="chip" data-n="" style="${barrio ? '' : 'border-color:var(--ink);font-weight:700'}">Todos</button>` +
      names.map((n) => `<button type="button" class="chip" data-n="${esc(n.name)}" style="${n.name === barrio ? 'border-color:var(--ink);font-weight:700' : ''}">${icon('pin')}${esc(n.name)} <b>${n.count}</b></button>`).join('')
    : '';
  $$('#names [data-n]').forEach((b) => b.addEventListener('click', () => { barrio = b.dataset.n; syncUrl(); paintNames(); load(true); }));
}

async function load(reset) {
  if (reset) { page = 1; $('#list').innerHTML = skeletonCards(4); }
  $$('#ops button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === op)));
  try {
    const { items, total } = await searchProperties({ cerrado: true, cerradoNombre: barrio || undefined, op: op || undefined, page, size: SIZE });
    const html = items.map(card).join('');
    if (reset) {
      $('#list').innerHTML = html || `<div class="empty" style="grid-column:1/-1"><h2>Todavía no hay propiedades acá</h2>
        <p class="muted">Contanos qué estás buscando y las inmobiliarias te avisan cuando aparezca.</p>
        <a class="btn btn-accent" href="busco.html">Dejar mi búsqueda</a></div>`;
    } else $('#list').insertAdjacentHTML('beforeend', html);
    $('#count').textContent = `${total} ${total === 1 ? 'propiedad' : 'propiedades'}${barrio ? ` en ${barrio}` : ' en barrios cerrados'}`;
    $('#more').hidden = page * SIZE >= total;
  } catch {
    $('#list').innerHTML = '<div class="empty" style="grid-column:1/-1"><p class="muted">No pudimos cargar las propiedades.</p></div>';
  }
}

$$('#ops button').forEach((b) => b.addEventListener('click', () => { op = b.dataset.v; syncUrl(); load(true); }));
$('#more').addEventListener('click', () => { page++; load(false); });
paintNames();
load(true);
