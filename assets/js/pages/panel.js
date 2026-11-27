// Panel de cada inmobiliaria: registrarse, completar sus datos y
// publicar / editar / dar de baja SUS propias propiedades.
import { CONFIG } from '../config.js';
import { OPERACIONES, TIPOS, BARRIOS, ESTADOS, AMENITIES, PERIODOS, MDP_CENTER } from '../catalog.js';
import {
  DEMO, currentUser, signIn, signUp, signOut, resetPassword, getMyAgency, saveMyAgency,
  listMyProperties, getMyProperty, saveProperty, setPropertyStatus, deleteProperty, uploadPhoto,
  checkInvitation, redeemInvitation, isAdmin,
  isFeatured, listPlans, getSetting, requestFeature, cancelFeatureRequest, listMyFeatureRequests,
} from '../data.js';
import {
  $, $$, esc, mountLayout, optionList, icon, fmtNum, fmtPrice, photoOf, toast, setMeta,
  loadLeaflet, baseMap, propUrl, modal, fmtDate, waLink,
} from '../ui.js';

mountLayout();
setMeta('Panel de inmobiliarias');
const app = $('#app');

// La invitación llega como ?invitacion=CODIGO. La guardamos por si el
// usuario tiene que confirmar el mail y vuelve más tarde.
const INV_KEY = 'lf_invitacion';
const urlInv = new URLSearchParams(location.search).get('invitacion');
if (urlInv) { try { localStorage.setItem(INV_KEY, urlInv); } catch { /* nada */ } }
let invMem = urlInv;
const invCode = () => { try { return localStorage.getItem(INV_KEY) || invMem; } catch { return invMem; } };
const rememberInv = (code) => { invMem = code; try { localStorage.setItem(INV_KEY, code); } catch { /* nada */ } };
const clearInv = () => { invMem = null; try { localStorage.removeItem(INV_KEY); } catch { /* nada */ } };

const goHome = () => { if (location.hash) location.hash = ''; else route(); };
const btnBusy = (b, busy, txt) => { b.disabled = busy; if (txt) b.textContent = txt; };

route();
window.addEventListener('hashchange', route);

async function route() {
  try { await routeInner(); } catch (err) {
    console.error(err);
    app.innerHTML = `<div class="container section"><div class="empty"><h2>Algo salió mal</h2><p class="muted">${esc(err.message || 'Error inesperado')}</p><button class="btn" onclick="location.reload()">Reintentar</button></div></div>`;
  }
}

async function routeInner() {
  const user = await currentUser().catch(() => null);
  if (!user) return renderAuth();
  // Si se registró con invitación, el código quedó guardado en su cuenta.
  const metaInv = user.user_metadata?.invitacion;
  if (metaInv && !invCode()) rememberInv(metaInv);
  const agency = await getMyAgency().catch(() => null);
  if (!agency) return renderAgencyForm(null, true);
  const h = location.hash;
  if (h === '#nueva') return renderPropertyForm(agency, null);
  if (h.startsWith('#editar-')) return renderPropertyForm(agency, await getMyProperty(h.slice(8)));
  if (h === '#datos') return renderAgencyForm(agency, false);
  return renderDashboard(agency);
}

// ---------------------------------------------------------------------
// Ingresar / registrarse
// ---------------------------------------------------------------------
async function renderAuth() {
  const inv = await checkInvitation(invCode());
  const startRegister = location.hash === '#registro' || !!inv;
  app.innerHTML = `
  <div class="container">
    <div class="auth-box">
      <div class="panel">
        <h1 style="font-size:1.5rem">Panel de inmobiliarias</h1>
        ${inv?.valid ? `<div class="notice notice-ok">Te invitaron a sumar ${inv.agency_name ? `<b>${esc(inv.agency_name)}</b>` : 'tu inmobiliaria'} a ${esc(CONFIG.siteName)}. Creá tu cuenta y empezá a publicar.</div>` : ''}
        ${inv && !inv.valid ? '<div class="notice notice-warn">Esta invitación ya fue usada. Si ya tenés cuenta, ingresá.</div>' : ''}
        ${DEMO ? '<div class="notice notice-warn">Modo demostración: podés entrar con cualquier mail y contraseña. Lo que cargues queda solo en este navegador.</div>' : ''}
        <div class="tabs" role="tablist">
          <button role="tab" data-t="login" aria-selected="${!startRegister}">Ingresar</button>
          <button role="tab" data-t="registro" aria-selected="${startRegister}">Crear cuenta</button>
        </div>
        <form id="auth-form" novalidate>
          <div class="field"><label for="email">Mail</label><input id="email" type="email" autocomplete="email" required></div>
          <div class="field"><label for="pass">Contraseña</label><input id="pass" type="password" autocomplete="current-password" minlength="6" required></div>
          <div id="auth-msg"></div>
          <button class="btn btn-block" id="auth-btn" type="submit"></button>
          <p style="text-align:center;margin:12px 0 0"><a href="#" id="forgot">Me olvidé la contraseña</a></p>
        </form>
      </div>
      <p class="muted" style="text-align:center;font-size:.9rem">Cada inmobiliaria administra sus propias publicaciones. Los interesados te contactan directo por WhatsApp.</p>
    </div>
  </div>`;

  let mode = startRegister ? 'registro' : 'login';
  const paint = () => {
    $$('[role=tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.t === mode)));
    $('#auth-btn').textContent = mode === 'login' ? 'Ingresar' : 'Crear cuenta';
    $('#pass').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    $('#forgot').hidden = mode !== 'login';
    $('#auth-msg').innerHTML = '';
  };
  paint();
  $$('[role=tab]').forEach((t) => t.addEventListener('click', () => { mode = t.dataset.t; paint(); }));
  const msg = (html, cls = 'err') => { $('#auth-msg').innerHTML = `<div class="notice notice-${cls}">${html}</div>`; };

  $('#forgot').addEventListener('click', async (e) => {
    e.preventDefault();
    const email = $('#email').value.trim();
    if (!email) return msg('Escribí tu mail y volvé a tocar “Me olvidé la contraseña”.');
    try { await resetPassword(email); msg('Te mandamos un mail para cambiar la contraseña.', 'ok'); } catch (err) { msg(esc(err.message)); }
  });

  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#email').value.trim();
    const pass = $('#pass').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return msg('Revisá el mail.');
    if (pass.length < 6) return msg('La contraseña tiene que tener al menos 6 caracteres.');
    const b = $('#auth-btn');
    btnBusy(b, true, 'Un momento…');
    try {
      if (mode === 'login') {
        await signIn(email, pass);
      } else {
        const r = await signUp(email, pass, inv?.valid ? invCode() : null);
        if (r?.needsConfirmation) {
          msg(`Listo. Te mandamos un mail a <b>${esc(email)}</b> para confirmar la cuenta. Después volvé a esta página e ingresá.`, 'ok');
          btnBusy(b, false, 'Crear cuenta');
          return;
        }
      }
      goHome();
    } catch (err) {
      msg(esc(err.message));
      btnBusy(b, false, mode === 'login' ? 'Ingresar' : 'Crear cuenta');
    }
  });
}

// ---------------------------------------------------------------------
// Datos de la inmobiliaria
// ---------------------------------------------------------------------
async function renderAgencyForm(agency, isNew) {
  const inv = isNew ? await checkInvitation(invCode()) : null;
  const admin = isNew && !inv?.valid && await isAdmin().catch(() => false);
  const a = agency || { name: inv?.agency_name || '' };
  app.innerHTML = `
  <div class="container" style="max-width:760px">
    <div class="dash-head">
      <h1 style="margin:0">${isNew ? 'Datos de tu inmobiliaria' : 'Editar datos de la inmobiliaria'}</h1>
      ${isNew ? `<button class="btn btn-ghost btn-sm" id="logout">Salir</button>` : `<a class="btn btn-ghost btn-sm" href="#">← Volver</a>`}
    </div>
    ${admin ? '<div class="notice notice-ok"><b>Sos administrador del portal.</b> No hace falta que cargues una inmobiliaria: <a href="admin.html">ir a Administración →</a></div>' : ''}
    ${isNew ? '<p class="muted">Estos datos se muestran en cada propiedad que publiques. El WhatsApp es donde te van a llegar las consultas.</p>' : ''}
    <form class="panel" id="ag-form" novalidate>
      <div class="field"><label for="ag-name">Nombre de la inmobiliaria *</label><input id="ag-name" required maxlength="120" value="${esc(a.name)}"></div>
      <div class="row">
        <div class="field"><label for="ag-wa">WhatsApp para consultas *</label><input id="ag-wa" inputmode="tel" placeholder="223 555-1234" value="${esc(a.whatsapp ? String(a.whatsapp).replace(/^549/, '') : '')}"></div>
        <div class="field"><label for="ag-phone">Teléfono fijo</label><input id="ag-phone" inputmode="tel" value="${esc(a.phone || '')}"></div>
      </div>
      <div class="row">
        <div class="field"><label for="ag-email">Mail de contacto</label><input id="ag-email" type="email" value="${esc(a.email || '')}"></div>
        <div class="field"><label for="ag-license">Matrícula</label><input id="ag-license" placeholder="Mat. CMCPMdP N°" value="${esc(a.license || '')}"></div>
      </div>
      <div class="field"><label for="ag-address">Dirección de la oficina</label><input id="ag-address" value="${esc(a.address || '')}"></div>
      <div class="field"><label for="ag-web">Sitio web</label><input id="ag-web" type="url" placeholder="https://" value="${esc(a.website || '')}"></div>
      <div class="field"><label for="ag-desc">Descripción breve</label><textarea id="ag-desc" maxlength="500" style="min-height:90px">${esc(a.description || '')}</textarea></div>
      ${agency ? `
      <div class="field">
        <label>Logo</label>
        <div style="display:flex;gap:12px;align-items:center">
          <div class="agency-logo" id="ag-logo-prev">${a.logo_url ? `<img src="${esc(a.logo_url)}" alt="">` : esc(a.name.charAt(0))}</div>
          <label class="btn btn-ghost btn-sm" style="margin:0;color:var(--ink)">Subir logo<input type="file" id="ag-logo" accept="image/*" hidden></label>
        </div>
      </div>` : ''}
      <div id="ag-msg"></div>
      <button class="btn btn-block" id="ag-save" type="submit">${isNew ? 'Guardar y empezar a publicar' : 'Guardar cambios'}</button>
    </form>
  </div>`;

  $('#logout')?.addEventListener('click', async () => { await signOut(); route(); });
  let logoUrl = a.logo_url || null;
  $('#ag-logo')?.addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { logoUrl = await uploadPhoto(f); $('#ag-logo-prev').innerHTML = `<img src="${esc(logoUrl)}" alt="">`; } catch (err) { toast(err.message, 'err'); }
  });

  $('#ag-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#ag-name').value.trim();
    let wa = $('#ag-wa').value.replace(/\D/g, '');
    const err = (m) => { $('#ag-msg').innerHTML = `<div class="notice notice-err">${m}</div>`; };
    if (name.length < 2) return err('Escribí el nombre de la inmobiliaria.');
    if (wa.length < 8) return err('Escribí un WhatsApp válido, con característica (ej: 223 555-1234).');
    // Normaliza a formato internacional argentino: 549 + área + número
    wa = wa.replace(/^0/, '').replace(/^54/, '').replace(/^9/, '');
    wa = `549${wa.replace(/^(\d{2,4})15/, '$1')}`;
    const website = $('#ag-web').value.trim();
    const fields = {
      name, whatsapp: wa,
      phone: $('#ag-phone').value.trim() || null,
      email: $('#ag-email').value.trim() || null,
      license: $('#ag-license').value.trim() || null,
      address: $('#ag-address').value.trim() || null,
      website: website ? (/^https?:\/\//i.test(website) ? website : `https://${website}`) : null,
      description: $('#ag-desc').value.trim() || null,
    };
    if (agency) fields.logo_url = logoUrl;
    const b = $('#ag-save');
    btnBusy(b, true, 'Guardando…');
    try {
      await saveMyAgency(fields);
      if (isNew && inv?.valid) {
        const ok = await redeemInvitation(invCode()).catch(() => false);
        if (ok) toast('¡Listo! Tu inmobiliaria ya está aprobada.');
      }
      clearInv();
      toast('Datos guardados');
      goHome();
    } catch (ex) {
      err(esc(ex.message));
      btnBusy(b, false, 'Guardar');
    }
  });
}

// ---------------------------------------------------------------------
// Tablero: mis propiedades
// ---------------------------------------------------------------------
async function renderDashboard(agency) {
  // Si llegó con una invitación y la inmobiliaria todavía no está aprobada, canjearla.
  if (!agency.approved && invCode()) {
    if (await redeemInvitation(invCode()).catch(() => false)) { clearInv(); agency = await getMyAgency(); }
  }
  const [props, requests, adminWa] = await Promise.all([
    listMyProperties(), listMyFeatureRequests().catch(() => []), getSetting('contacto_whatsapp').catch(() => ''),
  ]);
  const pending = {};
  requests.filter((r) => r.status === 'pendiente').forEach((r) => { pending[r.property_id] = r; });
  const featCell = (p) => {
    if (isFeatured(p)) return `<span class="feat-on">⭐ Destacada${p.featured_until ? `<br><small class="muted">hasta el ${fmtDate(p.featured_until)}</small>` : ''}</span>${p.featured_until && !pending[p.id] ? '<br><button class="btn btn-ghost btn-sm feat" type="button" style="margin-top:4px">Extender</button>' : ''}`;
    if (pending[p.id]) return `<span class="feat-pend">Pedido pendiente</span><br><small class="muted">${pending[p.id].days} días · $ ${fmtNum(pending[p.id].price)}</small><br><button class="btn btn-ghost btn-sm cancel-feat" type="button" data-r="${pending[p.id].id}" style="margin-top:4px">Cancelar pedido</button>`;
    if (!['activa', 'reservada'].includes(p.status)) return '<small class="muted">—</small>';
    return '<button class="btn btn-accent btn-sm feat" type="button">⭐ Destacar</button>';
  };
  const count = (st) => props.filter((p) => p.status === st).length;
  const views = props.reduce((s, p) => s + (p.views || 0), 0);

  app.innerHTML = `
  <div class="container">
    <div class="dash-head">
      <div>
        <h1 style="margin:0">${esc(agency.name)}</h1>
        <a href="inmobiliaria.html?slug=${encodeURIComponent(agency.slug)}" target="_blank">Ver mi página pública →</a>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn btn-ghost btn-sm" href="#datos">Datos de la inmobiliaria</a>
        <button class="btn btn-ghost btn-sm" id="logout">Salir</button>
        <a class="btn btn-accent" href="#nueva">+ Publicar propiedad</a>
      </div>
    </div>
    ${agency.approved ? '' : `<div class="notice notice-warn"><b>Tu inmobiliaria está pendiente de aprobación.</b> Ya podés cargar tus propiedades; se van a ver en el portal apenas te aprobemos.${adminWa ? ` Si querés acelerar, <a href="${waLink(adminWa, `Hola! Soy ${agency.name} y me registré en el portal.`)}" target="_blank" rel="noopener">escribinos por WhatsApp</a>.` : ''}</div>`}
    ${props.length ? '<div class="notice" style="background:var(--sky);border:1px solid #ffd3c6">⭐ <b>Destacá tus avisos</b> para que aparezcan en la portada y primero en las búsquedas. Tocá “Destacar” en la propiedad que quieras.</div>' : ''}
    <div class="stats">
      <div class="stat"><b>${count('activa')}</b><span>Activas</span></div>
      <div class="stat"><b>${count('reservada')}</b><span>Reservadas</span></div>
      <div class="stat"><b>${count('vendida') + count('alquilada')}</b><span>Vendidas / alquiladas</span></div>
      <div class="stat"><b>${fmtNum(views)}</b><span>Visitas totales</span></div>
    </div>
    ${props.length ? `
    <div class="field" style="max-width:320px"><input id="flt" type="search" placeholder="Buscar en mis propiedades" aria-label="Buscar en mis propiedades"></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th></th><th>Propiedad</th><th>Precio</th><th>Estado</th><th>Visitas</th><th>Destacado</th><th></th></tr></thead>
        <tbody id="rows">
          ${props.map((p) => `
          <tr data-id="${esc(p.id)}" data-q="${esc((p.title + ' ' + (p.neighborhood || '') + ' ' + p.id).toLowerCase())}">
            <td><img class="thumb" src="${esc(photoOf(p))}" alt=""></td>
            <td><b>${esc(p.title)}</b><div class="muted" style="font-size:.82rem">${esc(OPERACIONES[p.operation])} · ${esc(TIPOS[p.type])} · Cód. ${esc(p.id)}</div></td>
            <td style="white-space:nowrap">${esc(fmtPrice(p))}</td>
            <td><select class="st" aria-label="Estado">${optionList(ESTADOS, p.status)}</select></td>
            <td>${fmtNum(p.views || 0)}</td>
            <td class="feat-cell">${featCell(p)}</td>
            <td><div class="actions">
              <a class="btn btn-ghost btn-sm" href="${propUrl(p)}" target="_blank">Ver</a>
              <a class="btn btn-ghost btn-sm" href="#editar-${esc(p.id)}">Editar</a>
              <button class="btn btn-danger btn-sm del" type="button">Borrar</button>
            </div></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>` : `
    <div class="empty">
      <h2>Todavía no publicaste propiedades</h2>
      <p class="muted">Cargá la primera: con fotos, precio y ubicación. Tarda un par de minutos.</p>
      <a class="btn btn-accent" href="#nueva">+ Publicar mi primera propiedad</a>
    </div>`}
  </div>`;

  $('#logout').addEventListener('click', async () => { await signOut(); goHome(); });
  $('#flt')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    $$('#rows tr').forEach((tr) => { tr.hidden = q && !tr.dataset.q.includes(q); });
  });
  $$('#rows .st').forEach((sel) => sel.addEventListener('change', async () => {
    const id = Number(sel.closest('tr').dataset.id);
    try { await setPropertyStatus(id, sel.value); toast(`Estado: ${ESTADOS[sel.value]}`); } catch (e) { toast(e.message, 'err'); }
  }));
  $$('#rows .feat').forEach((b) => b.addEventListener('click', () => {
    const p = props.find((x) => String(x.id) === b.closest('tr').dataset.id);
    openFeatureModal(agency, p);
  }));
  $$('#rows .cancel-feat').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('¿Cancelar el pedido de destacado?')) return;
    try { await cancelFeatureRequest(Number(b.dataset.r)); toast('Pedido cancelado'); route(); } catch (e) { toast(e.message, 'err'); }
  }));
  $$('#rows .del').forEach((b) => b.addEventListener('click', async () => {
    const tr = b.closest('tr');
    if (!confirm('¿Borrar esta propiedad? No se puede deshacer. Si se vendió o alquiló, mejor cambiale el estado.')) return;
    try { await deleteProperty(Number(tr.dataset.id)); tr.remove(); toast('Propiedad borrada'); } catch (e) { toast(e.message, 'err'); }
  }));
}

// ---------------------------------------------------------------------
// Pedir destacado
// ---------------------------------------------------------------------
async function openFeatureModal(agency, p) {
  const [plans, payInfo, adminWa] = await Promise.all([
    listPlans(), getSetting('pago_instrucciones').catch(() => ''), getSetting('contacto_whatsapp').catch(() => ''),
  ]);
  if (!plans.length) { toast('Por ahora no hay planes de destacado disponibles.', 'err'); return; }
  const { el, close } = modal(`
    <h2>Destacar propiedad</h2>
    <p class="muted" style="margin:0">${esc(p.title)}</p>
    <p style="margin:12px 0 0;font-size:.93rem">Tu aviso aparece en la portada y primero en las búsquedas, con la etiqueta ⭐ Destacada.</p>
    <form id="ff">
      <div class="plans">${plans.map((pl, i) => `
        <label class="plan"><input type="radio" name="plan" value="${pl.id}" ${i === 0 ? 'checked' : ''}>
          <span><b>${pl.days} días</b><small>${pl.price > 0 ? `$ ${fmtNum(Math.round(pl.price / pl.days))} por día` : 'Sin cargo'}</small></span>
          <span class="plan-price">${pl.price > 0 ? `$ ${fmtNum(pl.price)}` : 'Gratis'}</span></label>`).join('')}
      </div>
      ${isFeatured(p) && p.featured_until ? `<p class="muted" style="font-size:.88rem">Ya está destacada hasta el ${fmtDate(p.featured_until)}. Los días nuevos se suman a partir de esa fecha.</p>` : ''}
      ${payInfo ? `<div class="notice notice-warn" style="white-space:pre-line"><b>Cómo se paga</b>\n${esc(payInfo)}</div>` : ''}
      <button class="btn btn-accent btn-block" type="submit">Pedir destacado</button>
    </form>`);
  el.querySelector('#ff').addEventListener('submit', async (e) => {
    e.preventDefault();
    const planId = Number(el.querySelector('input[name=plan]:checked').value);
    const plan = plans.find((x) => x.id === planId);
    const btn = el.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      await requestFeature(p.id, planId);
      const msg = `Hola! Soy ${agency.name}. Pedí destacar la propiedad "${p.title}" (código ${p.id}) por ${plan.days} días ($ ${fmtNum(plan.price)}). ¿Cómo hago el pago?`;
      el.innerHTML = `<h2>¡Pedido enviado!</h2>
        <p>Cuando se confirme el pago, tu propiedad pasa a estar destacada por ${plan.days} días.</p>
        ${adminWa ? `<a class="btn btn-wa btn-block" href="${waLink(adminWa, msg)}" target="_blank" rel="noopener">${icon('wa')} Avisar por WhatsApp</a>` : ''}
        <button class="btn btn-ghost btn-block" type="button" id="ok" style="margin-top:8px">Listo</button>`;
      el.querySelector('#ok').addEventListener('click', () => { close(); route(); });
    } catch (err) {
      toast(err.message, 'err'); btn.disabled = false; btn.textContent = 'Pedir destacado';
    }
  });
}

// ---------------------------------------------------------------------
// Alta / edición de propiedad
// ---------------------------------------------------------------------
async function renderPropertyForm(agency, prop) {
  if (location.hash.startsWith('#editar-') && !prop) {
    app.innerHTML = '<div class="container section"><div class="empty"><h2>No encontramos esa propiedad</h2><a class="btn" href="#">Volver</a></div></div>';
    return;
  }
  const p = prop || { operation: 'venta', type: 'departamento', currency: 'USD', status: 'activa', show_address: true, photos: [], amenities: [] };
  let photos = [...(p.photos || [])];
  let lat = p.lat; let lng = p.lng;

  const num = (id, label, val, extra = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="number" inputmode="decimal" min="0" value="${val ?? ''}" ${extra}></div>`;

  app.innerHTML = `
  <div class="container" style="max-width:860px">
    <div class="dash-head">
      <h1 style="margin:0">${prop ? 'Editar propiedad' : 'Publicar propiedad'}</h1>
      <a class="btn btn-ghost btn-sm" href="#">← Volver</a>
    </div>
    <form class="panel" id="pf" novalidate>
      <div class="form-section">
        <h3>Operación y tipo</h3>
        <div class="row">
          <div class="field"><label for="p-op">Operación *</label><select id="p-op">${optionList(OPERACIONES, p.operation)}</select></div>
          <div class="field"><label for="p-type">Tipo de propiedad *</label><select id="p-type">${optionList(TIPOS, p.type)}</select></div>
          <div class="field"><label for="p-status">Estado</label><select id="p-status">${optionList(ESTADOS, p.status)}</select></div>
        </div>
        <div class="field"><label for="p-title">Título del aviso *</label><input id="p-title" maxlength="140" placeholder="Ej: Departamento 3 ambientes con balcón a la calle en Güemes" value="${esc(p.title || '')}"></div>
      </div>

      <div class="form-section">
        <h3>Precio</h3>
        <div class="row">
          <div class="field"><label for="p-cur">Moneda</label><select id="p-cur">${optionList({ USD: 'Dólares (US$)', ARS: 'Pesos ($)' }, p.currency)}</select></div>
          ${num('p-price', 'Precio (vacío = consultar)', p.price)}
          <div class="field" id="period-wrap"><label for="p-period">Período</label><select id="p-period">${optionList(PERIODOS, p.period || 'mes')}</select></div>
          ${num('p-exp', 'Expensas ($ por mes)', p.expenses)}
        </div>
      </div>

      <div class="form-section">
        <h3>Fotos</h3>
        <p class="muted" style="font-size:.9rem;margin-top:-4px">La primera es la portada. Podés reordenarlas con las flechas. Se achican solas para que carguen rápido.</p>
        <div class="photos-grid" id="photos"></div>
        <input type="file" id="p-files" accept="image/*" multiple hidden>
      </div>

      <div class="form-section">
        <h3>Ubicación</h3>
        <div class="row">
          <div class="field"><label for="p-barrio">Barrio *</label><select id="p-barrio">${optionList(Object.keys(BARRIOS).sort(), p.neighborhood, 'Elegí el barrio')}</select></div>
          <div class="field"><label for="p-addr">Dirección</label><input id="p-addr" placeholder="Calle y altura" value="${esc(p.address || '')}"></div>
        </div>
        <label class="check" style="margin-bottom:10px"><input type="checkbox" id="p-showaddr" ${p.show_address !== false ? 'checked' : ''}> Mostrar la dirección exacta en el aviso</label>
        <p class="muted" style="font-size:.88rem;margin:0 0 6px">Tocá el mapa para marcar dónde está la propiedad.</p>
        <div id="pick-map"></div>
      </div>

      <div class="form-section">
        <h3>Características</h3>
        <div class="row">
          ${num('p-rooms', 'Ambientes', p.rooms, 'step="1"')}
          ${num('p-bed', 'Dormitorios', p.bedrooms, 'step="1"')}
          ${num('p-bath', 'Baños', p.bathrooms, 'step="1"')}
          ${num('p-age', 'Antigüedad (años, 0 = a estrenar)', p.age, 'step="1"')}
        </div>
        <div class="row">
          ${num('p-cov', 'Sup. cubierta (m²)', p.covered_m2)}
          ${num('p-tot', 'Sup. total (m²)', p.total_m2)}
        </div>
        <div class="checks" style="margin:6px 0 14px">
          <label class="check"><input type="checkbox" id="p-garage" ${p.garage ? 'checked' : ''}> Cochera</label>
          <label class="check"><input type="checkbox" id="p-credit" ${p.credit_ok ? 'checked' : ''}> Apto crédito</label>
          <label class="check"><input type="checkbox" id="p-pets" ${p.pets_ok ? 'checked' : ''}> Acepta mascotas</label>
          <label class="check"><input type="checkbox" id="p-sea" ${p.sea_view ? 'checked' : ''}> Vista al mar</label>
        </div>
        <label>Comodidades</label>
        <div class="amen-checks">${AMENITIES.map((x) => `<label class="check"><input type="checkbox" class="p-amen" value="${esc(x)}" ${p.amenities?.includes(x) ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</div>
      </div>

      <div class="form-section">
        <h3>Descripción</h3>
        <textarea id="p-desc" maxlength="5000" placeholder="Contá cómo es la propiedad, su estado, orientación, qué hay cerca…">${esc(p.description || '')}</textarea>
      </div>

      <div id="pf-msg"></div>
      <div class="form-actions">
        <a class="btn btn-ghost" href="#">Cancelar</a>
        <button class="btn btn-accent" id="pf-save" type="submit">${prop ? 'Guardar cambios' : 'Publicar'}</button>
      </div>
    </form>
  </div>`;

  // Período solo para alquileres; moneda por defecto según operación
  const syncOp = () => {
    const op = $('#p-op').value;
    $('#period-wrap').hidden = op === 'venta';
    if (!prop && !$('#p-price').value) $('#p-cur').value = op === 'venta' ? 'USD' : 'ARS';
    if (op === 'temporario' && $('#p-period').value === 'mes' && !prop) $('#p-period').value = 'dia';
  };
  $('#p-op').addEventListener('change', syncOp);
  syncOp();

  // ---- fotos ----
  const paintPhotos = () => {
    $('#photos').innerHTML = photos.map((src, i) => `
      <div class="photo-item"><img src="${esc(src)}" alt="Foto ${i + 1}">
        <div class="ph-tools">
          ${i > 0 ? `<button type="button" data-a="left" data-i="${i}" title="Mover antes">←</button>` : ''}
          ${i < photos.length - 1 ? `<button type="button" data-a="right" data-i="${i}" title="Mover después">→</button>` : ''}
          <button type="button" data-a="del" data-i="${i}" title="Quitar">×</button>
        </div></div>`).join('') +
      `<div class="photo-drop" id="drop" role="button" tabindex="0">+ Agregar fotos<br><small>o arrastralas acá</small></div>`;
    $$('#photos [data-a]').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.i);
      if (b.dataset.a === 'del') photos.splice(i, 1);
      else { const j = b.dataset.a === 'left' ? i - 1 : i + 1; [photos[i], photos[j]] = [photos[j], photos[i]]; }
      paintPhotos();
    }));
    const drop = $('#drop');
    drop.addEventListener('click', () => $('#p-files').click());
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#p-files').click(); } });
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('drag'); addFiles(e.dataTransfer.files); });
  };
  let uploading = 0;
  async function addFiles(list) {
    const files = [...list].filter((f) => f.type.startsWith('image/')).slice(0, 30 - photos.length);
    if (!files.length) return;
    uploading += files.length;
    $('#pf-save').disabled = true;
    $('#drop').innerHTML = `Subiendo ${uploading} foto${uploading > 1 ? 's' : ''}…`;
    for (const f of files) {
      try { photos.push(await uploadPhoto(f)); } catch (e) { toast(`No se pudo subir ${f.name}: ${e.message}`, 'err'); }
      uploading--;
      paintPhotos();
      if (uploading) $('#drop').innerHTML = `Subiendo ${uploading}…`;
    }
    $('#pf-save').disabled = false;
  }
  $('#p-files').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
  paintPhotos();

  // ---- mapa para marcar la ubicación ----
  loadLeaflet().then((L) => {
    const start = lat && lng ? [lat, lng] : (BARRIOS[p.neighborhood] || MDP_CENTER);
    const map = baseMap(L, $('#pick-map'), start, lat ? 16 : 13);
    let marker = lat && lng ? L.marker([lat, lng], { draggable: true }).addTo(map) : null;
    const setPoint = (ll) => {
      lat = +ll.lat.toFixed(6); lng = +ll.lng.toFixed(6);
      if (!marker) { marker = L.marker(ll, { draggable: true }).addTo(map); marker.on('dragend', () => setPoint(marker.getLatLng())); }
      else marker.setLatLng(ll);
    };
    marker?.on('dragend', () => setPoint(marker.getLatLng()));
    map.on('click', (e) => setPoint(e.latlng));
    $('#p-barrio').addEventListener('change', () => { const c = BARRIOS[$('#p-barrio').value]; if (c && !marker) map.setView(c, 15); });
  }).catch(() => { $('#pick-map').innerHTML = '<p class="muted" style="padding:12px">No se pudo cargar el mapa.</p>'; });

  // ---- guardar ----
  $('#pf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = (id) => $(id).value.trim();
    const n = (id) => (val(id) === '' ? null : Number(val(id)));
    const err = (m) => { $('#pf-msg').innerHTML = `<div class="notice notice-err">${m}</div>`; $('#pf-msg').scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    const title = val('#p-title');
    if (title.length < 5) return err('Escribí un título para el aviso (mínimo 5 letras).');
    if (!val('#p-barrio')) return err('Elegí el barrio.');
    if (uploading) return err('Esperá a que terminen de subir las fotos.');
    const op = val('#p-op');
    // Si no marcó el mapa, usamos el centro del barrio como ubicación aproximada.
    let showAddr = $('#p-showaddr').checked;
    if (!lat || !lng) { [lat, lng] = BARRIOS[val('#p-barrio')] || MDP_CENTER; showAddr = false; }
    const data = {
      id: prop?.id,
      operation: op, type: val('#p-type'), status: val('#p-status'), title,
      currency: val('#p-cur'), price: n('#p-price'), period: op === 'venta' ? null : val('#p-period'), expenses: n('#p-exp'),
      neighborhood: val('#p-barrio'), address: val('#p-addr') || null, show_address: showAddr, lat, lng,
      rooms: n('#p-rooms'), bedrooms: n('#p-bed'), bathrooms: n('#p-bath'), age: n('#p-age'),
      covered_m2: n('#p-cov'), total_m2: n('#p-tot'),
      garage: $('#p-garage').checked, credit_ok: $('#p-credit').checked, pets_ok: $('#p-pets').checked, sea_view: $('#p-sea').checked,
      amenities: $$('.p-amen:checked').map((c) => c.value),
      description: val('#p-desc') || null,
      photos,
    };
    const b = $('#pf-save');
    btnBusy(b, true, 'Guardando…');
    try {
      await saveProperty(data);
      toast(prop ? 'Cambios guardados' : '¡Propiedad publicada!');
      location.hash = '';
    } catch (ex) {
      err(esc(ex.message));
      btnBusy(b, false, prop ? 'Guardar cambios' : 'Publicar');
    }
  });
}
