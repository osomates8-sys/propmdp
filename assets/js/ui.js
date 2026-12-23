// Piezas de interfaz compartidas: encabezado, pie, tarjetas, formato.
import { CONFIG } from './config.js';
import { DEMO, isFeatured } from './data.js';
import { OPERACIONES, TIPOS, PERIODOS, ETAPAS } from './catalog.js';

// Siempre con candado: si alguien entra por http al dominio, lo pasamos a https.
if (location.protocol === 'http:' && /(^|\.)inmobiliariasmdp\.com\.ar$/.test(location.hostname)) {
  location.replace(`https://${location.host}${location.pathname}${location.search}${location.hash}`);
}
// Los links de los mails (confirmar cuenta, cambiar contraseña) a veces llegan a la portada
// en vez de al panel: los mandamos al panel, que es donde se completan.
if (/[#&](access_token|error_code)=|type=(recovery|signup|invite|magiclink)/.test(location.hash) && !/panel\.html$/.test(location.pathname)) {
  location.replace(`panel.html${location.search}${location.hash}`);
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const nf = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
export const fmtNum = (n) => nf.format(n);

export function fmtPrice(p) {
  if (p.price == null || p.price === '') return 'Consultar precio';
  return `${p.currency === 'USD' ? 'US$' : '$'} ${nf.format(p.price)}`;
}
export const fmtPeriod = (p) => (p.period ? PERIODOS[p.period] : '');

export function timeAgo(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 86400000);
  if (d <= 0) return 'Publicado hoy';
  if (d === 1) return 'Publicado ayer';
  if (d < 30) return `Publicado hace ${d} días`;
  const m = Math.floor(d / 30);
  return `Publicado hace ${m} ${m === 1 ? 'mes' : 'meses'}`;
}

// Imagen de reemplazo cuando la propiedad no tiene fotos.
export function placeholder(type = 'departamento') {
  const label = TIPOS[type] || 'Propiedad';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#f1efea"/><path d="M170 226 H230" stroke="#ff4f2e" stroke-width="5" stroke-linecap="round"/><g fill="none" stroke="#15171a" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><path d="M140 168 L200 118 L260 168"/><path d="M154 156 V212 H246 V156"/><path d="M188 212 V182 H212 V212"/></g><text x="200" y="258" text-anchor="middle" font-family="system-ui,sans-serif" font-size="17" font-weight="600" fill="#6b6f76">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
export const photoOf = (p, i = 0) => (p.photos && p.photos[i]) || placeholder(p.type);

export function waLink(number, text) {
  const n = String(number || '').replace(/\D/g, '');
  return `https://wa.me/${n}?text=${encodeURIComponent(text || '')}`;
}

export function propUrl(p) { return `propiedad.html?id=${encodeURIComponent(p.id)}`; }
/** Link para compartir: muestra foto, precio y título en WhatsApp, Instagram y Facebook. */
export const shareUrl = (id, kind = 'p') => new URL(`${kind}/${encodeURIComponent(id)}.html`, location.href).href;

// Íconos (trazo, 24x24)
const ICONS = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  m2: '<path d="M3 3h18v18H3z"/><path d="M3 9h6V3M21 15h-6v6"/>',
  amb: '<path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-7h6v7"/>',
  dorm: '<path d="M2 18v-6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v6M2 18h20M2 21v-3M22 21v-3M6 10V6h5v4"/>',
  bano: '<path d="M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M6 12V5a2 2 0 0 1 4 0"/>',
  auto: '<path d="M5 17h14M6 17l1.5-6h9L18 17M4 17v3M20 17v3"/><circle cx="8" cy="14.5" r=".5"/><circle cx="16" cy="14.5" r=".5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  wa: '<path d="M3.5 20.5l1.3-4A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8c-1-.4-2.4-1.8-2.8-2.8l.8-1-1-2z"/>',
  heart: '<path d="M12 20s-7-4.4-9.3-9A5 5 0 0 1 12 6a5 5 0 0 1 9.3 5C19 15.6 12 20 12 20z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
  wave: '<path d="M2 12c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/><path d="M2 17c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/>',
};
export const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

export function specs(p, max = 4) {
  const out = [];
  const m2 = p.covered_m2 || p.total_m2;
  if (m2) out.push(`${icon('m2')}${fmtNum(m2)} m²${p.covered_m2 ? '' : ' tot.'}`);
  if (p.rooms) out.push(`${icon('amb')}${p.rooms} amb.`);
  if (p.bedrooms) out.push(`${icon('dorm')}${p.bedrooms} dorm.`);
  if (p.bathrooms) out.push(`${icon('bano')}${p.bathrooms} baño${p.bathrooms > 1 ? 's' : ''}`);
  if (p.garage) out.push(`${icon('auto')}Cochera`);
  return out.slice(0, max).map((s) => `<span>${s}</span>`).join('');
}

export function card(p) {
  const badges = [`<span class="badge badge-${esc(p.operation)}">${esc(OPERACIONES[p.operation] || '')}</span>`];
  if (p.gated) badges.push('<span class="badge badge-gated">Barrio cerrado</span>');
  if (isFeatured(p)) badges.push(`<span class="badge badge-featured">${icon('star')}Destacada</span>`);
  if (p.status === 'reservada') badges.push('<span class="badge badge-reserved">Reservada</span>');
  const period = fmtPeriod(p);
  return `
  <a class="card" href="${propUrl(p)}">
    <div class="card-media">
      <img src="${esc(photoOf(p))}" alt="${esc(p.title)}" loading="lazy" decoding="async">
      <div class="card-badges">${badges.join('')}</div>
      ${p.photos?.length > 1 ? `<span class="card-count">${p.photos.length} fotos</span>` : ''}
      ${favButton(p.id)}
    </div>
    <div class="card-body">
      <div class="card-price">${esc(fmtPrice(p))}${period ? ` <small>${esc(period)}</small>` : ''}</div>
      ${p.expenses ? `<div class="card-exp">+ $ ${fmtNum(p.expenses)} expensas</div>` : ''}
      <h3 class="card-title">${esc(p.title)}</h3>
      <div class="card-loc">${icon('pin')}${esc(p.neighborhood || 'Mar del Plata')}</div>
      <div class="card-specs">${specs(p)}</div>
      ${p.agency ? `<div class="card-agency">${esc(p.agency.name)}</div>` : ''}
    </div>
  </a>`;
}

export function skeletonCards(n = 4) {
  return Array.from({ length: n }, () => '<div class="card skeleton"><div class="card-media"></div><div class="card-body"><i></i><i></i><i></i></div></div>').join('');
}

// ---------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------
const NAV = [
  ['comprar', 'buscar.html?op=venta', 'Comprar'],
  ['alquilar', 'buscar.html?op=alquiler', 'Alquilar'],
  ['temporario', 'buscar.html?op=temporario', 'Temporario'],
  ['emprendimientos', 'emprendimientos.html', 'Emprendimientos'],
  ['cerrados', 'barrios-cerrados.html', 'Barrios cerrados'],
  ['inmobiliarias', 'inmobiliarias.html', 'Inmobiliarias'],
];


// "Inmobiliarias MDP" → la última palabra va en coral
function logoText() {
  const parts = CONFIG.siteName.split(' ');
  const last = parts.pop();
  return `${esc(parts.join(' '))} <b>${esc(last)}</b>`;
}

export function logo() {
  return `<a class="logo" href="index.html" aria-label="${esc(CONFIG.siteName)} — inicio">
    <span class="logo-mark">${icon('home')}</span>
    <span class="logo-text">${logoText()}</span>
  </a>`;
}

export function mountLayout(active = '') {
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="container header-inner">
      ${logo()}
      <button class="nav-toggle" aria-label="Abrir menú" aria-expanded="false"><span></span><span></span><span></span></button>
      <nav class="main-nav">
        ${NAV.map(([k, href, label]) => `<a href="${href}" class="${k === active ? 'active' : ''}">${label}</a>`).join('')}
        <a href="favoritos.html" class="nav-fav ${active === 'favoritos' ? 'active' : ''}" aria-label="Mis favoritos">${icon('heart')}<span class="fav-count" ${getFavs().length ? '' : 'hidden'}>${getFavs().length}</span><span class="nav-fav-label">Favoritos</span></a>
        <a href="panel.html" class="btn btn-sm btn-accent">Publicá tus propiedades</a>
      </nav>
    </div>`;
  document.body.prepend(header);
  // Corazones: un solo manejador para todas las tarjetas y fichas de la página
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fav]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const on = toggleFav(b.dataset.fav);
    toast(on ? 'Guardada en tus favoritos' : 'Quitada de tus favoritos');
  }, true);
  const tgl = $('.nav-toggle', header);
  tgl.addEventListener('click', () => {
    const open = header.classList.toggle('open');
    tgl.setAttribute('aria-expanded', String(open));
  });

  if (DEMO) {
    const b = document.createElement('div');
    b.className = 'demo-banner';
    b.innerHTML = 'Modo demostración: las inmobiliarias y propiedades son de ejemplo.';
    header.after(b);
  }

  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  const mail = CONFIG.contactEmail ? `<li><a href="mailto:${esc(CONFIG.contactEmail)}">${esc(CONFIG.contactEmail)}</a></li>` : '';
  footer.innerHTML = `
    <div class="container footer-grid">
      <div>
        ${logo()}
        <p class="muted">${esc(CONFIG.tagline)}.</p>
      </div>
      <div>
        <h4>Buscar</h4>
        <ul>
          <li><a href="buscar.html?op=venta">Propiedades en venta</a></li>
          <li><a href="buscar.html?op=alquiler">Alquileres</a></li>
          <li><a href="buscar.html?op=temporario">Alquiler temporario</a></li>
          <li><a href="emprendimientos.html">Emprendimientos</a></li>
          <li><a href="barrios-cerrados.html">Barrios cerrados</a></li>
          <li><a href="inmobiliarias.html">Inmobiliarias</a></li>
          <li><a href="busco.html">¿No encontrás lo que buscás?</a></li>
        </ul>
      </div>
      <div>
        <h4>Inmobiliarias</h4>
        <ul>
          <li><a href="panel.html">Ingresar al panel</a></li>
          <li><a href="panel.html#registro">Sumar mi inmobiliaria</a></li>
        </ul>
      </div>
      <div>
        <h4>Contacto</h4>
        <ul><li><a href="https://www.instagram.com/inmobiliariasmdp/" target="_blank" rel="noopener">Instagram @inmobiliariasmdp</a></li>${mail}<li><a href="panel.html#registro">¿Sos inmobiliaria? Sumate</a></li><li>Mar del Plata, Buenos Aires</li></ul>
      </div>
    </div>
    <div class="container footer-bottom">© ${new Date().getFullYear()} ${esc(CONFIG.siteName)} · Las publicaciones son responsabilidad de cada inmobiliaria.</div>`;
  document.body.append(footer);
}

export const fmtDate = (iso) => new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });

/** Ventana emergente simple. Devuelve { el, close }. */
export function modal(html) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-bg';
  wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><button class="modal-x" type="button" aria-label="Cerrar">×</button>${html}</div>`;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  wrap.querySelector('.modal-x').addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  return { el: wrap.querySelector('.modal'), close };
}

export function toast(msg, type = 'ok') {
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.textContent = msg;
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3200);
}

export function optionList(obj, selected = '', empty = '') {
  const opts = Array.isArray(obj) ? obj.map((v) => [v, v]) : Object.entries(obj);
  return (empty ? `<option value="">${esc(empty)}</option>` : '') +
    opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(selected) ? ' selected' : ''}>${esc(l)}</option>`).join('');
}

export function setMeta(title, description) {
  document.title = title ? `${title} | ${CONFIG.siteName}` : CONFIG.siteName;
  if (description) {
    let m = document.querySelector('meta[name="description"]');
    if (!m) { m = document.createElement('meta'); m.name = 'description'; document.head.append(m); }
    m.content = description;
  }
}

// Leaflet (mapas) se carga solo cuando hace falta.
let leafletP = null;
export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletP) {
    leafletP = new Promise((res, rej) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
      document.head.append(css);
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
      s.onload = () => res(window.L);
      s.onerror = rej;
      document.head.append(s);
    });
  }
  return leafletP;
}
export function baseMap(L, el, center, zoom = 13) {
  const map = L.map(el, { scrollWheelZoom: false }).setView(center, zoom);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© OpenStreetMap',
  }).addTo(map);
  return map;
}
export function priceMarker(L, p) {
  const short = p.price == null ? '?' : p.currency === 'USD'
    ? `US$${p.price >= 1e6 ? (p.price / 1e6).toFixed(1) + 'M' : Math.round(p.price / 1000) + 'k'}`
    : `$${p.price >= 1e6 ? (p.price / 1e6).toFixed(1) + 'M' : Math.round(p.price / 1000) + 'k'}`;
  return L.divIcon({ className: 'price-pin', html: `<span>${esc(short)}</span>`, iconSize: null });
}

export function devCard(d) {
  const from = d.price_from ? `Desde ${d.currency === 'USD' ? 'US$' : '$'} ${fmtNum(d.price_from)}` : 'Consultar precios';
  return `
  <a class="card" href="emprendimiento.html?id=${encodeURIComponent(d.id)}">
    <div class="card-media">
      <img src="${esc(d.photos?.[0] || placeholder('departamento'))}" alt="${esc(d.name)}" loading="lazy" decoding="async">
      <div class="card-badges"><span class="badge badge-stage">${esc(ETAPAS[d.stage] || '')}</span>${d.status === 'vendido' ? '<span class="badge badge-reserved">Vendido</span>' : ''}${d.financing ? '<span class="badge badge-featured">Financiación</span>' : ''}</div>
    </div>
    <div class="card-body">
      <h3 class="card-title" style="font-size:1.1rem;margin:0">${esc(d.name)}</h3>
      <div class="card-loc">${icon('pin')}${esc(d.neighborhood || 'Mar del Plata')}</div>
      <div class="card-price" style="font-size:1.1rem;margin-top:6px">${esc(from)}</div>
      ${d.units_summary ? `<div class="card-exp">${esc(d.units_summary)}</div>` : ''}
      ${d.delivery ? `<div class="card-exp">Entrega: ${esc(d.delivery)}</div>` : ''}
      ${d.agency ? `<div class="card-agency">${esc(d.agency.name)}</div>` : ''}
    </div>
  </a>`;
}

/** Visor de fotos a pantalla completa (flechas, teclado y deslizar). */
export function lightbox(photos, start) {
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

// ---------------------------------------------------------------------
// Favoritos (se guardan en el navegador de cada persona, sin registro)
// ---------------------------------------------------------------------
const FAV_KEY = 'lf_favoritos';
export function getFavs() {
  try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]').map(String); } catch { return []; }
}
export const isFav = (id) => getFavs().includes(String(id));
export function toggleFav(id) {
  const favs = getFavs(); const k = String(id);
  const on = !favs.includes(k);
  const next = on ? [k, ...favs] : favs.filter((x) => x !== k);
  try { localStorage.setItem(FAV_KEY, JSON.stringify(next.slice(0, 200))); } catch { /* sin storage */ }
  document.querySelectorAll(`[data-fav="${k}"]`).forEach((b) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  document.querySelectorAll('.fav-count').forEach((c) => { c.textContent = next.length; c.hidden = !next.length; });
  document.dispatchEvent(new CustomEvent('favs-changed'));
  return on;
}
export function favButton(id, withLabel = false) {
  const on = isFav(id);
  return `<span class="fav-btn ${on ? 'on' : ''} ${withLabel ? 'fav-btn-label' : ''}" role="button" tabindex="0" data-fav="${esc(id)}" aria-pressed="${on}" aria-label="Guardar en favoritos" title="Guardar en favoritos">${icon('heart')}${withLabel ? '<span>Guardar</span>' : ''}</span>`;
}
