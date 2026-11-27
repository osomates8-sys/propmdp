import { OPERACIONES, TIPOS } from '../catalog.js';
import { getProperty, getSimilar, addView } from '../data.js';
import {
  $, $$, esc, card, mountLayout, icon, fmtNum, fmtPrice, fmtPeriod, photoOf, waLink, timeAgo,
  setMeta, loadLeaflet, baseMap, toast,
} from '../ui.js';

const id = new URLSearchParams(location.search).get('id');
const prop = id ? await getProperty(id).catch(() => null) : null;

mountLayout({ venta: 'comprar', alquiler: 'alquilar', temporario: 'temporario' }[prop?.operation] || '');

if (!prop || !['activa', 'reservada'].includes(prop.status)) {
  setMeta('Propiedad no disponible');
  $('#app').innerHTML = `<div class="container section"><div class="empty">
    <h1>Esta propiedad ya no está disponible</h1>
    <p class="muted">Puede que se haya vendido, alquilado o que la inmobiliaria haya pausado el aviso.</p>
    <a class="btn" href="buscar.html">Ver otras propiedades</a></div></div>`;
} else {
  render(prop);
}

function render(p) {
  const a = p.agency || {};
  const photos = p.photos?.length ? p.photos : [photoOf(p)];
  const period = fmtPeriod(p);
  const opLabel = { venta: 'en venta', alquiler: 'en alquiler', temporario: 'en alquiler temporario' }[p.operation];
  const loc = [p.show_address !== false ? p.address : null, p.neighborhood, 'Mar del Plata'].filter(Boolean).join(', ');
  setMeta(`${p.title} — ${fmtPrice(p)}`, `${TIPOS[p.type]} ${opLabel} en ${p.neighborhood || 'Mar del Plata'}. ${(p.description || '').slice(0, 140)}`);

  const facts = [
    ['Tipo', TIPOS[p.type]],
    ['Operación', OPERACIONES[p.operation]],
    ['Sup. cubierta', p.covered_m2 && `${fmtNum(p.covered_m2)} m²`],
    ['Sup. total', p.total_m2 && `${fmtNum(p.total_m2)} m²`],
    ['Ambientes', p.rooms],
    ['Dormitorios', p.bedrooms || null],
    ['Baños', p.bathrooms],
    ['Antigüedad', p.age != null ? (p.age === 0 ? 'A estrenar' : `${p.age} años`) : null],
    ['Cochera', p.garage ? 'Sí' : null],
    ['Expensas', p.expenses && `$ ${fmtNum(p.expenses)}`],
    ['Apto crédito', p.credit_ok ? 'Sí' : null],
    ['Mascotas', p.pets_ok ? 'Acepta' : null],
    ['Vista al mar', p.sea_view ? 'Sí' : null],
  ].filter(([, v]) => v != null && v !== '' && v !== 0);

  const url = location.href.split('#')[0];
  const msg = `Hola ${a.name || ''}! Vi esta propiedad en el portal y quiero más información:\n${p.title} (${fmtPrice(p)})\n${url}`;
  const wa = a.whatsapp ? waLink(a.whatsapp, msg) : null;
  const galleryCls = photos.length === 1 ? 'one' : photos.length === 2 ? 'two' : '';

  $('#app').innerHTML = `
  <div class="container">
    <nav class="breadcrumb">
      <a href="index.html">Inicio</a> ›
      <a href="buscar.html?op=${p.operation}">${OPERACIONES[p.operation]}</a> ›
      <a href="buscar.html?op=${p.operation}&tipo=${p.type}">${esc(TIPOS[p.type])}</a> ›
      ${p.neighborhood ? `<a href="buscar.html?op=${p.operation}&barrio=${encodeURIComponent(p.neighborhood)}">${esc(p.neighborhood)}</a>` : ''}
    </nav>
    <div class="gallery ${galleryCls}">
      ${photos.slice(0, 3).map((src, i) => `<button type="button" data-i="${i}" aria-label="Ver foto ${i + 1}"><img src="${esc(src)}" alt="${esc(p.title)} — foto ${i + 1}" ${i ? 'loading="lazy"' : ''}></button>`).join('')}
      ${photos.length > 3 ? `<button type="button" class="btn btn-ghost btn-sm gallery-all" data-i="0" style="cursor:pointer">Ver las ${photos.length} fotos</button>` : ''}
    </div>

    <div class="detail-layout">
      <div>
        <div class="detail-head">
          <span class="badge badge-${p.operation}">${OPERACIONES[p.operation]}</span>
          ${p.status === 'reservada' ? '<span class="badge badge-reserved">Reservada</span>' : ''}
          <h1>${esc(p.title)}</h1>
          <div class="card-loc">${icon('pin')}${esc(loc)}</div>
          <div class="detail-price" style="margin-top:10px">${esc(fmtPrice(p))} ${period ? `<small>${esc(period)}</small>` : ''}</div>
          ${p.expenses ? `<div class="muted">+ $ ${fmtNum(p.expenses)} de expensas</div>` : ''}
          <div class="meta-line">
            <span>${esc(timeAgo(p.created_at))}</span>
            <span>Código: ${esc(p.id)}</span>
            ${p.views ? `<span>${icon('eye')} ${fmtNum(p.views)} visitas</span>` : ''}
            <button class="btn btn-ghost btn-sm" id="share" type="button">${icon('share')} Compartir</button>
          </div>
        </div>

        <div class="panel" style="margin-top:20px">
          <h2>Características</h2>
          <dl class="kv">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        </div>

        ${p.description ? `<div class="panel"><h2>Descripción</h2><p class="desc">${esc(p.description)}</p></div>` : ''}
        ${p.amenities?.length ? `<div class="panel"><h2>Comodidades</h2><ul class="amen">${p.amenities.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${p.lat && p.lng ? `<div class="panel"><h2>Ubicación</h2><div id="detail-map"></div>${p.show_address === false ? '<p class="muted" style="margin:8px 0 0;font-size:.88rem">Ubicación aproximada. La dirección exacta la informa la inmobiliaria.</p>' : ''}</div>` : ''}
      </div>

      <aside>
        <div class="panel contact-card">
          <a class="agency-mini" href="inmobiliaria.html?slug=${encodeURIComponent(a.slug || '')}" style="color:inherit;text-decoration:none">
            <div class="agency-logo">${a.logo_url ? `<img src="${esc(a.logo_url)}" alt="">` : esc((a.name || '?').charAt(0))}</div>
            <div><b>${esc(a.name || 'Inmobiliaria')}</b><div class="muted" style="font-size:.85rem">${esc(a.license || '')}</div><div style="font-size:.85rem">Ver todas sus propiedades →</div></div>
          </a>
          ${wa ? `<a class="btn btn-wa" href="${wa}" target="_blank" rel="noopener">${icon('wa')} Consultar por WhatsApp</a>` : ''}
          ${a.phone ? `<a class="btn btn-ghost" href="tel:${esc(String(a.phone).replace(/[^\d+]/g, ''))}">Llamar ${esc(a.phone)}</a>` : ''}
          ${a.email ? `<a class="btn btn-ghost" href="mailto:${esc(a.email)}?subject=${encodeURIComponent(`Consulta: ${p.title} (código ${p.id})`)}&body=${encodeURIComponent(msg)}">Enviar mail</a>` : ''}
          ${a.address ? `<p class="muted" style="margin:12px 0 0;font-size:.88rem">${icon('pin')} ${esc(a.address)}</p>` : ''}
        </div>
      </aside>
    </div>

    <section class="section" style="padding-top:0" id="similar-wrap" hidden>
      <div class="section-head"><h2>Propiedades similares</h2></div>
      <div class="grid" id="similar"></div>
    </section>
  </div>
  ${wa ? `<div class="mobile-cta"><div><b>${esc(fmtPrice(p))}</b>${period ? ` <small class="muted">${esc(period)}</small>` : ''}</div><a class="btn btn-wa" href="${wa}" target="_blank" rel="noopener">${icon('wa')} WhatsApp</a></div>` : ''}`;
  if (wa) document.body.classList.add('has-mobile-cta');

  // Galería con visor
  $$('.gallery [data-i]').forEach((b) => b.addEventListener('click', () => lightbox(photos, Number(b.dataset.i))));

  $('#share').addEventListener('click', async () => {
    const data = { title: p.title, text: `${p.title} — ${fmtPrice(p)}`, url };
    if (navigator.share) { try { await navigator.share(data); } catch { /* cancelado */ } return; }
    try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch { prompt('Copiá el link:', url); }
  });

  if (p.lat && p.lng) {
    loadLeaflet().then((L) => {
      const map = baseMap(L, $('#detail-map'), [p.lat, p.lng], p.show_address === false ? 15 : 16);
      if (p.show_address === false) L.circle([p.lat, p.lng], { radius: 250, color: '#1b74c4' }).addTo(map);
      else L.marker([p.lat, p.lng]).addTo(map);
    }).catch(() => {});
  }

  getSimilar(p).then((items) => {
    if (!items.length) return;
    $('#similar').innerHTML = items.map(card).join('');
    $('#similar-wrap').hidden = false;
  }).catch(() => {});

  addView(p.id);

  // Datos estructurados para Google
  const ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'RealEstateListing', name: p.title, url,
    image: p.photos?.slice(0, 5), datePosted: p.created_at,
    offers: p.price ? { '@type': 'Offer', price: p.price, priceCurrency: p.currency } : undefined,
    address: { '@type': 'PostalAddress', addressLocality: 'Mar del Plata', addressRegion: 'Buenos Aires', addressCountry: 'AR' },
  });
  document.head.append(ld);
}

function lightbox(photos, start) {
  let i = start;
  const el = document.createElement('div');
  el.className = 'lightbox';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<img alt=""><button class="lb-close" aria-label="Cerrar">×</button>
    ${photos.length > 1 ? '<button class="lb-prev" aria-label="Anterior">‹</button><button class="lb-next" aria-label="Siguiente">›</button>' : ''}
    <div class="lb-count"></div>`;
  const show = () => { $('img', el).src = photos[i]; $('.lb-count', el).textContent = `${i + 1} / ${photos.length}`; };
  const go = (d) => { i = (i + d + photos.length) % photos.length; show(); };
  const close = () => { el.remove(); document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  const onKey = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); };
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  $('.lb-close', el).addEventListener('click', close);
  $('.lb-prev', el)?.addEventListener('click', () => go(-1));
  $('.lb-next', el)?.addEventListener('click', () => go(1));
  let x0 = null;
  el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); x0 = null; });
  document.addEventListener('keydown', onKey);
  document.body.style.overflow = 'hidden';
  document.body.append(el);
  show();
  $('.lb-close', el).focus();
}
