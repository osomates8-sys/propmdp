import { listAgencies } from '../data.js';
import { $, esc, mountLayout, setMeta } from '../ui.js';

mountLayout('inmobiliarias');
setMeta('Inmobiliarias de Mar del Plata', 'Conocé las inmobiliarias de Mar del Plata y todas sus propiedades en venta y alquiler.');

$('#app').innerHTML = `
<div class="container section">
  <div class="section-head">
    <div><h1>Inmobiliarias de Mar del Plata</h1><p class="muted" style="margin:0">Elegí una inmobiliaria para ver todas sus propiedades.</p></div>
    <input id="q" type="search" placeholder="Buscar inmobiliaria" style="max-width:280px" aria-label="Buscar inmobiliaria">
  </div>
  <div class="grid" id="list"><div class="spinner"></div></div>
</div>`;

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
let all = [];
function paint() {
  const q = norm($('#q').value);
  const items = all.filter((a) => !q || norm(a.name).includes(q));
  $('#list').innerHTML = items.map((a) => `
    <a class="agency-card" href="inmobiliaria.html?slug=${encodeURIComponent(a.slug)}">
      <div class="agency-logo">${a.logo_url ? `<img src="${esc(a.logo_url)}" alt="">` : esc(a.name.charAt(0))}</div>
      <h3>${esc(a.name)}</h3>
      ${a.description ? `<p>${esc(a.description)}</p>` : ''}
      ${a.address ? `<p>${esc(a.address)}</p>` : ''}
      <div class="count">${a.count} ${a.count === 1 ? 'propiedad' : 'propiedades'} →</div>
    </a>`).join('') || '<div class="empty" style="grid-column:1/-1"><p class="muted">No encontramos inmobiliarias con ese nombre.</p></div>';
}
listAgencies().then((ags) => { all = ags; paint(); })
  .catch(() => { $('#list').innerHTML = '<div class="empty" style="grid-column:1/-1"><p class="muted">No pudimos cargar el listado.</p></div>'; });
$('#q').addEventListener('input', paint);
