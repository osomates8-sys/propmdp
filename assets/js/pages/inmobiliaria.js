import { CONFIG } from '../config.js';
import { OPERACIONES } from '../catalog.js';
import { getAgencyBySlug, searchProperties } from '../data.js';
import { $, $$, esc, card, mountLayout, setMeta, icon, waLink, skeletonCards } from '../ui.js';

mountLayout('inmobiliarias');
const slug = new URLSearchParams(location.search).get('slug');
const a = slug ? await getAgencyBySlug(slug).catch(() => null) : null;

if (!a) {
  setMeta('Inmobiliaria no encontrada');
  $('#app').innerHTML = '<div class="container section"><div class="empty"><h1>No encontramos esta inmobiliaria</h1><a class="btn" href="inmobiliarias.html">Ver todas</a></div></div>';
} else {
  setMeta(`${a.name} — propiedades en Mar del Plata`, a.description || `Propiedades de ${a.name} en Mar del Plata.`);
  const wa = a.whatsapp ? waLink(a.whatsapp, `Hola ${a.name}! Los contacto desde ${CONFIG.siteName}.`) : null;
  const site = /^https?:\/\//i.test(a.website || '') ? a.website : null;
  $('#app').innerHTML = `
  <div class="agency-hero">
    <div class="container inner">
      <div class="agency-logo">${a.logo_url ? `<img src="${esc(a.logo_url)}" alt="">` : esc(a.name.charAt(0))}</div>
      <div style="flex:1;min-width:220px">
        <h1 style="margin:0 0 4px">${esc(a.name)}</h1>
        ${a.description ? `<p class="muted" style="margin:0 0 4px">${esc(a.description)}</p>` : ''}
        <div class="muted" style="font-size:.9rem">${[a.address, a.license].filter(Boolean).map(esc).join(' · ')}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${wa ? `<a class="btn btn-wa" href="${wa}" target="_blank" rel="noopener">${icon('wa')} WhatsApp</a>` : ''}
        ${site ? `<a class="btn btn-ghost" href="${esc(site)}" target="_blank" rel="noopener nofollow">Sitio web</a>` : ''}
      </div>
    </div>
  </div>
  <div class="container section">
    <div class="section-head">
      <h2 id="count">Propiedades</h2>
      <div class="seg" id="ops" style="min-width:min(340px,100%)">
        <button type="button" data-v="" aria-pressed="true">Todas</button>
        ${Object.entries(OPERACIONES).map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="false">${v}</button>`).join('')}
      </div>
    </div>
    <div class="grid" id="list">${skeletonCards(4)}</div>
    <div style="text-align:center;margin-top:24px"><button class="btn btn-ghost" id="more" hidden>Ver más</button></div>
  </div>`;

  let op = ''; let page = 1;
  const SIZE = 24;
  async function load(reset) {
    if (reset) { page = 1; $('#list').innerHTML = skeletonCards(4); }
    const { items, total } = await searchProperties({ agencia: a.id, op: op || undefined, page, size: SIZE });
    const html = items.map(card).join('');
    if (reset) $('#list').innerHTML = html || '<div class="empty" style="grid-column:1/-1"><p class="muted">No hay propiedades publicadas en esta categoría.</p></div>';
    else $('#list').insertAdjacentHTML('beforeend', html);
    $('#count').textContent = `${total} ${total === 1 ? 'propiedad' : 'propiedades'}`;
    $('#more').hidden = page * SIZE >= total;
  }
  $$('#ops button').forEach((b) => b.addEventListener('click', () => {
    op = b.dataset.v;
    $$('#ops button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    load(true);
  }));
  $('#more').addEventListener('click', () => { page++; load(false); });
  load(true);
}
