import { OPERACIONES, TIPOS } from '../catalog.js';
import { getProperty, getSimilar, addView, trackEvent } from '../data.js';
import {
  $, $$, esc, card, mountLayout, icon, fmtNum, fmtPrice, fmtPeriod, photoOf, waLink, timeAgo,
  setMeta, loadLeaflet, baseMap, toast, lightbox, favButton, shareUrl,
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

  const url = shareUrl(p.id);
  const msg = `Hola ${a.name || ''}! Vi esta propiedad en el portal y quiero más información:\n${p.title} (${fmtPrice(p)})\n${url}`;
  const wa = a.whatsapp ? waLink(a.whatsapp, msg) : null;
  const n = Math.min(photos.length, 5);

  // Lo principal en una línea
  const m2 = p.covered_m2 || p.total_m2;
  const line = [
    p.rooms && `${p.rooms} amb.`,
    p.bedrooms && `${p.bedrooms} dorm.`,
    p.bathrooms && `${p.bathrooms} ${p.bathrooms === 1 ? 'baño' : 'baños'}`,
    m2 && `${fmtNum(m2)} m²${p.covered_m2 ? ' cub.' : ''}`,
    p.garage && 'cochera',
  ].filter(Boolean);
  // Etiquetas de color
  const tags = [
    p.credit_ok && ['ok', 'Apto crédito'],
    p.pets_ok && ['pet', 'Acepta mascotas'],
    p.sea_view && ['sea', 'Vista al mar'],
    p.age === 0 && ['new', 'A estrenar'],
    p.gated && ['gate', p.gated_name ? `Barrio cerrado · ${p.gated_name}` : 'Barrio cerrado'],
  ].filter(Boolean);

  $('#app').innerHTML = `
  <div class="fx">
    <div class="container">
      <nav class="breadcrumb">
        <a href="index.html">Inicio</a> ›
        <a href="buscar.html?op=${p.operation}">${OPERACIONES[p.operation]}</a> ›
        <a href="buscar.html?op=${p.operation}&tipo=${p.type}">${esc(TIPOS[p.type])}</a>
        ${p.neighborhood ? `› <a href="buscar.html?op=${p.operation}&barrio=${encodeURIComponent(p.neighborhood)}">${esc(p.neighborhood)}</a>` : ''}
      </nav>
    </div>

    <div class="fx-mosaic fx-n${n}">
      ${photos.slice(0, 5).map((src, i) => `<button type="button" data-i="${i}" aria-label="Ver foto ${i + 1}"><img src="${esc(src)}" alt="${esc(p.title)} — foto ${i + 1}" ${i ? 'loading="lazy"' : ''}></button>`).join('')}
      ${photos.length > 1 ? `<button type="button" class="fx-allphotos" data-i="0">${icon('grid')} ${photos.length} fotos</button>` : ''}
    </div>

    <div class="container fx-body">
      <div class="fx-main">
        <div class="fx-kicker">
          <span class="fx-op fx-op-${p.operation}">${OPERACIONES[p.operation]}</span>
          ${p.status === 'reservada' ? '<span class="fx-op fx-op-res">Reservada</span>' : ''}
          <span>${esc(TIPOS[p.type])}${p.neighborhood ? ` en ${esc(p.neighborhood)}` : ''}</span>
        </div>
        <h1 class="fx-title">${esc(p.title)}</h1>
        <div class="fx-loc">${icon('pin')}${esc(loc)}</div>
        ${line.length ? `<p class="fx-line">${line.map(esc).join('<i>·</i>')}</p>` : ''}
        ${tags.length ? `<div class="fx-tags">${tags.map(([c, t]) => `<span class="fx-tag fx-tag-${c}">${esc(t)}</span>`).join('')}</div>` : ''}
        <div class="fx-actions">
          <button class="btn btn-ghost btn-sm" id="share" type="button">${icon('share')} Compartir</button>
          ${favButton(p.id, true)}
          <span class="muted">${esc(timeAgo(p.created_at))} · Código ${esc(p.id)}${p.views ? ` · ${fmtNum(p.views)} visitas` : ''}</span>
        </div>

        ${p.description ? `<section class="fx-sec"><h2>Sobre esta propiedad</h2><p class="desc">${esc(p.description)}</p></section>` : ''}
        <section class="fx-sec"><h2>Ficha técnica</h2>
          <table class="fx-table">${facts.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>
        </section>
        ${p.amenities?.length ? `<section class="fx-sec"><h2>Comodidades</h2><div class="fx-amen">${p.amenities.map((x) => `<span>${esc(x)}</span>`).join('')}</div></section>` : ''}
        ${p.lat && p.lng ? `<section class="fx-sec"><h2>Dónde queda</h2><div id="detail-map" class="fx-map"></div>${p.show_address === false ? '<p class="muted" style="margin:8px 0 0;font-size:.88rem">Ubicación aproximada. La dirección exacta la informa la inmobiliaria.</p>' : ''}</section>` : ''}
      </div>

      <aside class="fx-side">
        <div class="fx-card contact-card">
          <div class="fx-price">${esc(fmtPrice(p))}${period ? ` <small>${esc(period)}</small>` : ''}</div>
          ${p.expenses ? `<div class="fx-exp">+ $ ${fmtNum(p.expenses)} de expensas</div>` : ''}
          ${wa ? `<a class="btn btn-wa fx-wa" href="${wa}" target="_blank" rel="noopener">${icon('wa')} Consultar por WhatsApp</a>` : ''}
          <div class="fx-alt">
            ${a.phone ? `<a href="tel:${esc(String(a.phone).replace(/[^\d+]/g, ''))}">Llamar</a>` : ''}
            ${a.email ? `<a href="mailto:${esc(a.email)}?subject=${encodeURIComponent(`Consulta: ${p.title} (código ${p.id})`)}&body=${encodeURIComponent(msg)}">Mandar mail</a>` : ''}
          </div>
          <a class="fx-agency" href="inmobiliaria.html?slug=${encodeURIComponent(a.slug || '')}">
            <div class="agency-logo">${a.logo_url ? `<img src="${esc(a.logo_url)}" alt="">` : esc((a.name || '?').charAt(0))}</div>
            <div><span class="muted">Publica</span><b>${esc(a.name || 'Inmobiliaria')}</b><small>Ver todas sus propiedades →</small></div>
          </a>
        </div>
      </aside>
    </div>

    <div class="container">
      <section class="section" id="similar-wrap" hidden>
        <div class="section-head"><h2>Te pueden interesar</h2></div>
        <div class="grid" id="similar"></div>
      </section>
    </div>
  </div>
  ${wa ? `<div class="mobile-cta fx-bar"><div><b>${esc(fmtPrice(p))}</b>${period ? ` <small class="muted">${esc(period)}</small>` : ''}<span>${esc(a.name || '')}</span></div><a class="btn btn-wa" href="${wa}" target="_blank" rel="noopener">${icon('wa')} WhatsApp</a></div>` : ''}`;
  if (wa) document.body.classList.add('has-mobile-cta');

  // Galería con visor
  $$('.fx-mosaic [data-i]').forEach((b) => b.addEventListener('click', () => lightbox(photos, Number(b.dataset.i))));

  // Estadística de consultas: cada clic en WhatsApp, teléfono o mail se registra
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    if (a.href.startsWith('https://wa.me/') && a.closest('.contact-card, .mobile-cta')) trackEvent(p.id, 'whatsapp');
    else if (a.href.startsWith('tel:')) trackEvent(p.id, 'phone');
    else if (a.href.startsWith('mailto:')) trackEvent(p.id, 'email');
  });
  $('#share').addEventListener('click', async () => {
    trackEvent(p.id, 'share');
    const data = { title: p.title, text: `${p.title} — ${fmtPrice(p)}`, url };
    if (navigator.share) { try { await navigator.share(data); } catch { /* cancelado */ } return; }
    try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch { prompt('Copiá el link:', url); }
  });

  if (p.lat && p.lng) {
    loadLeaflet().then((L) => {
      const map = baseMap(L, $('#detail-map'), [p.lat, p.lng], p.show_address === false ? 15 : 16);
      if (p.show_address === false) L.circle([p.lat, p.lng], { radius: 250, color: '#ff4f2e' }).addTo(map);
      else L.marker([p.lat, p.lng], { icon: L.divIcon({ className: 'fx-pin', html: '<span></span>', iconSize: null }) }).addTo(map);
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
