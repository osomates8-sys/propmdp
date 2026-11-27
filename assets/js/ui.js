// Piezas de interfaz compartidas: encabezado, pie, tarjetas, formato.
import { CONFIG } from './config.js';
import { DEMO } from './data.js';
import { OPERACIONES, TIPOS, PERIODOS } from './catalog.js';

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
const PALETTE = {
  departamento: ['#1e5aa8', '#59a8e8'], casa: ['#1f7a5c', '#6cc7a1'], ph: ['#7b4fb8', '#c19ae8'],
  duplex: ['#a8551e', '#f0a868'], local: ['#b8325a', '#ef8fae'], oficina: ['#3d4c66', '#93a6c8'],
  terreno: ['#6b7a1f', '#c7d36c'], cochera: ['#4a4a4a', '#a8a8a8'], galpon: ['#5c4630', '#c2a07c'],
  quinta: ['#2b6b2b', '#8fd18f'], fondo: ['#8a3b8a', '#dc9adc'],
};
export function placeholder(type = 'departamento') {
  const [a, b] = PALETTE[type] || PALETTE.departamento;
  const label = TIPOS[type] || 'Propiedad';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><path d="M0 240 Q100 215 200 240 T400 240 V300 H0Z" fill="#fff" opacity=".18"/><path d="M0 262 Q100 240 200 262 T400 262 V300 H0Z" fill="#fff" opacity=".18"/><g fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round" opacity=".9"><path d="M150 170 L200 125 L250 170"/><path d="M162 160 V205 H238 V160"/><path d="M190 205 V180 H210 V205"/></g><text x="200" y="236" text-anchor="middle" font-family="system-ui,sans-serif" font-size="20" font-weight="600" fill="#fff" opacity=".85">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
export const photoOf = (p, i = 0) => (p.photos && p.photos[i]) || placeholder(p.type);

export function waLink(number, text) {
  const n = String(number || '').replace(/\D/g, '');
  return `https://wa.me/${n}?text=${encodeURIComponent(text || '')}`;
}

export function propUrl(p) { return `propiedad.html?id=${encodeURIComponent(p.id)}`; }

// Íconos (trazo, 24x24)
const ICONS = {
  m2: '<path d="M3 3h18v18H3z"/><path d="M3 9h6V3M21 15h-6v6"/>',
  amb: '<path d="M3 21V8l9-5 9 5v13"/><path d="M9 21v-7h6v7"/>',
  dorm: '<path d="M2 18v-6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v6M2 18h20M2 21v-3M22 21v-3M6 10V6h5v4"/>',
  bano: '<path d="M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M6 12V5a2 2 0 0 1 4 0"/>',
  auto: '<path d="M5 17h14M6 17l1.5-6h9L18 17M4 17v3M20 17v3"/><circle cx="8" cy="14.5" r=".5"/><circle cx="16" cy="14.5" r=".5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  wa: '<path d="M3.5 20.5l1.3-4A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8c-1-.4-2.4-1.8-2.8-2.8l.8-1-1-2z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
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
  if (p.featured) badges.push(`<span class="badge badge-featured">${icon('star')}Destacada</span>`);
  if (p.status === 'reservada') badges.push('<span class="badge badge-reserved">Reservada</span>');
  const period = fmtPeriod(p);
  return `
  <a class="card" href="${propUrl(p)}">
    <div class="card-media">
      <img src="${esc(photoOf(p))}" alt="${esc(p.title)}" loading="lazy" decoding="async">
      <div class="card-badges">${badges.join('')}</div>
      ${p.photos?.length > 1 ? `<span class="card-count">${p.photos.length} fotos</span>` : ''}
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
  ['inmobiliarias', 'inmobiliarias.html', 'Inmobiliarias'],
];

export function logo() {
  return `<a class="logo" href="index.html" aria-label="${esc(CONFIG.siteName)} — inicio">
    <span class="logo-mark">${icon('wave')}</span>
    <span class="logo-text">${esc(CONFIG.siteName)}</span>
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
        <a href="panel.html" class="btn btn-sm btn-accent">Publicá tus propiedades</a>
      </nav>
    </div>`;
  document.body.prepend(header);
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
  const wa = CONFIG.contactWhatsapp ? `<li><a href="${waLink(CONFIG.contactWhatsapp, 'Hola! Les escribo desde el portal.')}" target="_blank" rel="noopener">WhatsApp</a></li>` : '';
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
          <li><a href="inmobiliarias.html">Inmobiliarias</a></li>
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
        <ul>${wa}${mail}<li>Mar del Plata, Buenos Aires</li></ul>
      </div>
    </div>
    <div class="container footer-bottom">© ${new Date().getFullYear()} ${esc(CONFIG.siteName)} · Las publicaciones son responsabilidad de cada inmobiliaria.</div>`;
  document.body.append(footer);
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
