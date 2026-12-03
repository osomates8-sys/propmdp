// Ficha de un emprendimiento
import { ETAPAS } from '../catalog.js';
import { getDevelopment, getDevelopmentUnits, addDevelopmentView } from '../data.js';
import {
  $, $$, esc, card, mountLayout, icon, fmtNum, placeholder, waLink, setMeta, loadLeaflet, baseMap, toast, lightbox, shareUrl,
} from '../ui.js';

mountLayout('emprendimientos');
const id = new URLSearchParams(location.search).get('id');
const d = id ? await getDevelopment(id).catch(() => null) : null;

if (!d || d.status === 'pausado') {
  setMeta('Emprendimiento no disponible');
  $('#app').innerHTML = `<div class="container section"><div class="empty"><h1>Este emprendimiento no está disponible</h1>
    <a class="btn" href="emprendimientos.html">Ver otros emprendimientos</a></div></div>`;
} else {
  render(d);
}

function render(d) {
  const a = d.agency || {};
  const photos = d.photos?.length ? d.photos : [placeholder('departamento')];
  const from = d.price_from ? `Desde ${d.currency === 'USD' ? 'US$' : '$'} ${fmtNum(d.price_from)}` : 'Consultar precios';
  const url = shareUrl(d.id, 'e');
  const msg = `Hola ${a.name || ''}! Vi el emprendimiento "${d.name}" en Inmobiliarias MDP y quiero más información.\n${url}`;
  const wa = a.whatsapp ? waLink(a.whatsapp, msg) : null;
  const galleryCls = photos.length === 1 ? 'one' : photos.length === 2 ? 'two' : '';
  setMeta(`${d.name} — emprendimiento en ${d.neighborhood || 'Mar del Plata'}`, (d.description || '').slice(0, 150));

  const facts = [
    ['Etapa', ETAPAS[d.stage]],
    ['Entrega', d.delivery],
    ['Unidades', d.units_summary],
    ['Precio', from],
    ['Financiación', d.financing ? 'Sí' : null],
    ['Barrio', d.neighborhood],
  ].filter(([, v]) => v);

  $('#app').innerHTML = `
  <div class="container">
    <nav class="breadcrumb"><a href="index.html">Inicio</a> › <a href="emprendimientos.html">Emprendimientos</a> › ${esc(d.name)}</nav>
    <div class="gallery ${galleryCls}">
      ${photos.slice(0, 3).map((src, i) => `<button type="button" data-i="${i}" aria-label="Ver foto ${i + 1}"><img src="${esc(src)}" alt="${esc(d.name)} — foto ${i + 1}" ${i ? 'loading="lazy"' : ''}></button>`).join('')}
      ${photos.length > 3 ? `<button type="button" class="btn btn-ghost btn-sm gallery-all" data-i="0">Ver las ${photos.length} fotos</button>` : ''}
    </div>
    <div class="detail-layout">
      <div>
        <div class="detail-head">
          <span class="badge badge-stage">${esc(ETAPAS[d.stage])}</span>
          ${d.status === 'vendido' ? '<span class="badge badge-reserved">Vendido</span>' : ''}
          <h1>${esc(d.name)}</h1>
          <div class="card-loc">${icon('pin')}${esc([d.address, d.neighborhood, 'Mar del Plata'].filter(Boolean).join(', '))}</div>
          <div class="detail-price" style="margin-top:10px">${esc(from)}</div>
          <div class="meta-line"><button class="btn btn-ghost btn-sm" id="share" type="button">${icon('share')} Compartir</button></div>
        </div>
        <div class="panel" style="margin-top:20px"><h2>Datos del emprendimiento</h2>
          <dl class="kv">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
        ${d.description ? `<div class="panel"><h2>Descripción</h2><p class="desc">${esc(d.description)}</p></div>` : ''}
        ${d.amenities?.length ? `<div class="panel"><h2>Amenities</h2><ul class="amen">${d.amenities.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        <div class="panel" id="units-wrap" hidden><h2>Unidades disponibles</h2><div class="grid" id="units"></div></div>
        ${d.lat && d.lng ? '<div class="panel"><h2>Ubicación</h2><div id="detail-map"></div></div>' : ''}
      </div>
      <aside>
        <div class="panel contact-card">
          <a class="agency-mini" href="inmobiliaria.html?slug=${encodeURIComponent(a.slug || '')}" style="color:inherit;text-decoration:none">
            <div class="agency-logo">${a.logo_url ? `<img src="${esc(a.logo_url)}" alt="">` : esc((a.name || '?').charAt(0))}</div>
            <div><b>${esc(a.name || 'Inmobiliaria')}</b><div class="muted" style="font-size:.85rem">${esc(a.license || '')}</div></div>
          </a>
          ${wa ? `<a class="btn btn-wa" href="${wa}" target="_blank" rel="noopener">${icon('wa')} Consultar por WhatsApp</a>` : ''}
          ${a.phone ? `<a class="btn btn-ghost" href="tel:${esc(String(a.phone).replace(/[^\d+]/g, ''))}">Llamar ${esc(a.phone)}</a>` : ''}
        </div>
      </aside>
    </div>
  </div>
  ${wa ? `<div class="mobile-cta"><div><b>${esc(from)}</b></div><a class="btn btn-wa" href="${wa}" target="_blank" rel="noopener">${icon('wa')} WhatsApp</a></div>` : ''}`;
  if (wa) document.body.classList.add('has-mobile-cta');

  $$('.gallery [data-i]').forEach((b) => b.addEventListener('click', () => lightbox(photos, Number(b.dataset.i))));
  $('#share').addEventListener('click', async () => {
    if (navigator.share) { try { await navigator.share({ title: d.name, url }); } catch { /* cancelado */ } return; }
    try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch { prompt('Copiá el link:', url); }
  });
  if (d.lat && d.lng) {
    loadLeaflet().then((L) => { const map = baseMap(L, $('#detail-map'), [d.lat, d.lng], 16); L.marker([d.lat, d.lng]).addTo(map); }).catch(() => {});
  }
  getDevelopmentUnits(d.id).then((units) => {
    if (!units.length) return;
    $('#units').innerHTML = units.map(card).join('');
    $('#units-wrap').hidden = false;
  }).catch(() => {});
  addDevelopmentView(d.id);
}
