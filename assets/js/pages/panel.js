// Panel de cada inmobiliaria: registrarse, completar sus datos y
// publicar / editar / dar de baja SUS propias propiedades.
import { CONFIG } from '../config.js';
import { OPERACIONES, TIPOS, BARRIOS, ESTADOS, AMENITIES, PERIODOS, MDP_CENTER, ETAPAS } from '../catalog.js';
import {
  DEMO, currentUser, signIn, signUp, signOut, resetPassword, getMyAgency, saveMyAgency,
  listMyProperties, getMyProperty, saveProperty, setPropertyStatus, deleteProperty, uploadPhoto,
  checkInvitation, redeemInvitation, isAdmin, updatePassword,
  isFeatured, listPlans, getSetting, requestFeature, cancelFeatureRequest, listMyFeatureRequests, getStats,
  listMyDevelopments, saveDevelopment, deleteDevelopment, listSearchRequests, listGatedCommunities,
  importFromLink, connectTokko, disconnectTokko, getMyIntegration,
} from '../data.js';
import {
  $, $$, esc, mountLayout, optionList, icon, fmtNum, fmtPrice, photoOf, toast, setMeta,
  loadLeaflet, baseMap, propUrl, modal, fmtDate, waLink, shareUrl,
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

// El link del mail "me olvidé la contraseña" llega con #...type=recovery.
// Hay que leerlo antes de que Supabase limpie la dirección.
let isRecovery = /type=recovery/.test(location.hash);

const goHome = () => { if (location.hash) location.hash = ''; else route(); };
const btnBusy = (b, busy, txt) => { b.disabled = busy; if (txt) b.textContent = txt; };

let routing = false; let routeAgain = false;
route();
window.addEventListener('hashchange', route);

async function route() {
  if (routing) { routeAgain = true; return; }
  routing = true;
  try { await routeInner(); } catch (err) {
    console.error(err);
    app.innerHTML = `<div class="container section"><div class="empty"><h2>Algo salió mal</h2><p class="muted">${esc(err.message || 'Error inesperado')}</p><button class="btn" onclick="location.reload()">Reintentar</button></div></div>`;
  } finally {
    routing = false;
    // Si cambió la sección mientras cargaba, se dibuja la última que se pidió.
    if (routeAgain) { routeAgain = false; route(); }
  }
}

async function routeInner() {
  const user = await currentUser().catch(() => null);
  if (isRecovery && user) return renderNewPassword();
  if (!user) return renderAuth();
  // Si se registró con invitación, el código quedó guardado en su cuenta.
  const metaInv = user.user_metadata?.invitacion;
  if (metaInv && !invCode()) rememberInv(metaInv);
  const agency = await getMyAgency().catch(() => null);
  if (!agency) return renderAgencyForm(null, true);
  const h = location.hash;
  if (h === '#nueva') return renderPropertyForm(agency, null);
  if (h.startsWith('#duplicar-')) return renderPropertyForm(agency, null, await getMyProperty(h.slice(10)));
  if (h === '#emprendimientos') return renderDevelopments(agency);
  if (h === '#emprendimiento-nuevo') return renderDevelopmentForm(agency, null);
  if (h.startsWith('#editar-emp-')) {
    const id = h.slice(12);
    return renderDevelopmentForm(agency, (await listMyDevelopments()).find((d) => String(d.id) === id) || null);
  }
  if (h.startsWith('#editar-')) return renderPropertyForm(agency, await getMyProperty(h.slice(8)));
  if (h === '#busquedas') return renderSearches(agency);
  if (h === '#importar') return renderImport(agency);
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

  const askPortal = 'Escribile al portal a <a href="mailto:inmobiliariasmdp@gmail.com">inmobiliariasmdp@gmail.com</a> o por Instagram a <b>@inmobiliariasmdp</b>';
  $('#forgot').addEventListener('click', async (e) => {
    e.preventDefault();
    const email = $('#email').value.trim();
    if (!email) return msg('Escribí tu mail y volvé a tocar “Me olvidé la contraseña”.');
    try {
      await resetPassword(email);
      msg(`Te mandamos un mail para cambiar la contraseña (revisá también spam). Si no te llega en unos minutos, ${askPortal} y te damos una nueva.`, 'ok');
    } catch {
      msg(`Pedinos una contraseña nueva: ${askPortal}. Te la mandamos por WhatsApp.`, 'warn');
    }
  });

  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#email').value.trim();
    const pass = $('#pass').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return msg('Revisá el mail.');
    if (pass.length < 6) return msg('La contraseña tiene que tener al menos 6 caracteres.');
    // Las inmobiliarias se suman con una invitación del portal
    if (mode === 'registro' && !DEMO && !inv?.valid) {
      return msg(`Para sumar tu inmobiliaria necesitás una invitación. ${askPortal} y te mandamos el link.`, 'warn');
    }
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
      ${isNew ? `<button class="btn btn-ghost btn-sm" id="logout">Salir</button>` : ''}
    </div>
    ${isNew ? '' : panelTabs('datos')}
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
  const [props, requests, adminWa, searches, stats] = await Promise.all([
    listMyProperties(), listMyFeatureRequests().catch(() => []), getSetting('contacto_whatsapp').catch(() => ''),
    agency.approved ? listSearchRequests().catch(() => []) : [],
    getStats(30).catch(() => ({ _total: {} })),
  ]);
  const st = (id) => stats[id] || { view: 0, consultas: 0, whatsapp: 0, phone: 0, email: 0, share: 0 };
  const weekAgo = Date.now() - 7 * 86400000;
  const newSearches = searches.filter((r) => r.status === 'abierta' && new Date(r.created_at) > weekAgo).length;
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
        <button class="btn btn-ghost btn-sm" id="logout">Salir</button>
        <a class="btn btn-accent" href="#nueva">+ Publicar propiedad</a>
      </div>
    </div>
    ${panelTabs('props', { busq: newSearches })}
    ${agency.approved ? '' : `<div class="notice notice-warn"><b>Tu inmobiliaria está pendiente de aprobación.</b> Ya podés cargar tus propiedades; se van a ver en el portal apenas te aprobemos.${adminWa ? ` Si querés acelerar, <a href="${waLink(adminWa, `Hola! Soy ${agency.name} y me registré en el portal.`)}" target="_blank" rel="noopener">escribinos por WhatsApp</a>.` : ''}</div>`}
    ${props.length ? '<div class="notice" style="background:var(--sky);border:1px solid #ffd3c6">⭐ <b>Destacá tus avisos</b> para que aparezcan en la portada y primero en las búsquedas. Tocá “Destacar” en la propiedad que quieras.</div>' : ''}
    <div class="stats">
      <div class="stat"><b>${count('activa')}</b><span>Activas</span></div>
      <div class="stat"><b>${count('reservada')}</b><span>Reservadas</span></div>
      <div class="stat"><b>${fmtNum(stats._total.view || 0)}</b><span>Visitas (30 días)</span></div>
      <div class="stat"><b>${fmtNum(stats._total.consultas || 0)}</b><span>Consultas (30 días)</span></div>
    </div>
    ${props.length ? `
    <div class="field" style="max-width:320px"><input id="flt" type="search" placeholder="Buscar en mis propiedades" aria-label="Buscar en mis propiedades"></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th></th><th>Propiedad</th><th>Precio</th><th>Estado</th><th title="Últimos 30 días">Visitas · Consultas</th><th>Destacado</th><th></th></tr></thead>
        <tbody id="rows">
          ${props.map((p) => `
          <tr data-id="${esc(p.id)}" data-q="${esc((p.title + ' ' + (p.neighborhood || '') + ' ' + p.id).toLowerCase())}">
            <td><img class="thumb" src="${esc(photoOf(p))}" alt=""></td>
            <td><b>${esc(p.title)}</b><div class="muted" style="font-size:.82rem">${esc(OPERACIONES[p.operation])} · ${esc(TIPOS[p.type])} · Cód. ${esc(p.id)}</div></td>
            <td style="white-space:nowrap">${esc(fmtPrice(p))}</td>
            <td><select class="st" aria-label="Estado">${optionList(ESTADOS, p.status)}</select></td>
            <td style="white-space:nowrap" title="WhatsApp ${st(p.id).whatsapp} · Teléfono ${st(p.id).phone} · Mail ${st(p.id).email} · Compartida ${st(p.id).share} (30 días). Visitas totales: ${fmtNum(p.views || 0)}">
              ${fmtNum(st(p.id).view)} · <b>${fmtNum(st(p.id).consultas)}</b>
              <div class="muted" style="font-size:.75rem">${st(p.id).whatsapp} WhatsApp</div></td>
            <td class="feat-cell">${featCell(p)}</td>
            <td><div class="actions">
              <a class="btn btn-ghost btn-sm" href="${propUrl(p)}" target="_blank">Ver</a>
              <button class="btn btn-ghost btn-sm copy-link" type="button" title="Link con foto y precio para WhatsApp, Instagram o Facebook">Copiar link</button>
              <a class="btn btn-ghost btn-sm" href="#editar-${esc(p.id)}">Editar</a>
              <a class="btn btn-ghost btn-sm" href="#duplicar-${esc(p.id)}" title="Publicar otra parecida">Duplicar</a>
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
  $$('#rows .copy-link').forEach((b) => b.addEventListener('click', async () => {
    const url = shareUrl(b.closest('tr').dataset.id);
    try { await navigator.clipboard.writeText(url); toast('Link copiado: pegalo en WhatsApp o en tus redes'); } catch { prompt('Copiá el link:', url); }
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
// Pestañas del panel
// ---------------------------------------------------------------------
function panelTabs(active, counts = {}) {
  const t = [
    ['props', '#', 'Propiedades'],
    ['devs', '#emprendimientos', 'Emprendimientos'],
    ['busq', '#busquedas', `Búsquedas de clientes${counts.busq ? ` <span class="tab-count">${counts.busq}</span>` : ''}`],
    ['imp', '#importar', 'Importar'],
    ['datos', '#datos', 'Mi inmobiliaria'],
  ];
  return `<nav class="panel-tabs">${t.map(([k, href, l]) => `<a href="${href}" class="${k === active ? 'active' : ''}">${l}</a>`).join('')}</nav>`;
}

// ---------------------------------------------------------------------
// Herramientas compartidas por los formularios
// ---------------------------------------------------------------------

/** Grilla de fotos con subida múltiple, arrastrar y soltar, reordenar y quitar. */
function photoUploader(container, initial, onBusy) {
  const photos = [...(initial || [])];
  let uploading = 0;
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.hidden = true;
  container.after(input);
  const paint = () => {
    container.innerHTML = photos.map((src, i) => `
      <div class="photo-item"><img src="${esc(src)}" alt="Foto ${i + 1}">
        <div class="ph-tools">
          ${i > 0 ? `<button type="button" data-a="first" data-i="${i}" title="Usar de portada">★</button><button type="button" data-a="left" data-i="${i}" title="Mover antes">←</button>` : ''}
          ${i < photos.length - 1 ? `<button type="button" data-a="right" data-i="${i}" title="Mover después">→</button>` : ''}
          <button type="button" data-a="del" data-i="${i}" title="Quitar">×</button>
        </div></div>`).join('') +
      `<div class="photo-drop" role="button" tabindex="0">${uploading ? `Subiendo ${uploading} foto${uploading > 1 ? 's' : ''}…` : '<b>+ Agregar fotos</b><br><small>Elegí varias juntas, o arrastralas acá</small>'}</div>`;
    $$('[data-a]', container).forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.i);
      if (b.dataset.a === 'del') photos.splice(i, 1);
      else if (b.dataset.a === 'first') photos.unshift(...photos.splice(i, 1));
      else { const j = b.dataset.a === 'left' ? i - 1 : i + 1; [photos[i], photos[j]] = [photos[j], photos[i]]; }
      paint();
    }));
    const drop = $('.photo-drop', container);
    drop.addEventListener('click', () => input.click());
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('drag'); add(e.dataTransfer.files); });
  };
  async function add(list) {
    const files = [...list].filter((f) => f.type.startsWith('image/')).slice(0, 30 - photos.length - uploading);
    if (!files.length) return;
    uploading += files.length; onBusy?.(true); paint();
    // De a 3 en paralelo: más rápido sin saturar el celular
    // Se guardan en el mismo orden en que se eligieron, aunque terminen de subir desordenadas.
    const queue = files.map((f, i) => [f, i]);
    const done = new Array(files.length);
    const worker = async () => {
      while (queue.length) {
        const [f, i] = queue.shift();
        try { done[i] = await uploadPhoto(f); } catch (e) { toast(`No se pudo subir ${f.name}: ${e.message}`, 'err'); }
        uploading--; paint();
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    photos.push(...done.filter(Boolean));
    paint();
    onBusy?.(false);
  }
  input.addEventListener('change', () => { add(input.files); input.value = ''; });
  paint();
  return {
    get photos() { return photos; }, get busy() { return uploading > 0; },
    addUrls(urls) { photos.push(...urls.filter((u) => !photos.includes(u)).slice(0, 30 - photos.length)); paint(); },
  };
}

/** Mapa para marcar la ubicación, con búsqueda por dirección. */
function locationPicker(mapEl, start, onChange) {
  let marker = null; let map = null; let L = null;
  const set = (lat, lng, zoom) => {
    if (!map) return;
    const ll = [lat, lng];
    if (!marker) { marker = L.marker(ll, { draggable: true }).addTo(map); marker.on('dragend', () => { const p = marker.getLatLng(); onChange(+p.lat.toFixed(6), +p.lng.toFixed(6)); }); }
    else marker.setLatLng(ll);
    if (zoom) map.setView(ll, zoom);
    onChange(+lat.toFixed(6), +lng.toFixed(6));
  };
  loadLeaflet().then((Lf) => {
    L = Lf;
    map = baseMap(L, mapEl, start.lat && start.lng ? [start.lat, start.lng] : (BARRIOS[start.barrio] || MDP_CENTER), start.lat ? 16 : 13);
    if (start.lat && start.lng) set(start.lat, start.lng);
    map.on('click', (e) => set(e.latlng.lat, e.latlng.lng));
  }).catch(() => { mapEl.innerHTML = '<p class="muted" style="padding:12px">No se pudo cargar el mapa.</p>'; });
  return {
    set,
    centerOn(barrio) { const c = BARRIOS[barrio]; if (c && map && !marker) map.setView(c, 15); },
    async geocode(address, barrio) {
      const q = `${address}, ${barrio ? `${barrio}, ` : ''}Mar del Plata, Buenos Aires, Argentina`;
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
      const [hit] = await r.json();
      if (!hit) return false;
      set(Number(hit.lat), Number(hit.lon), 17);
      return true;
    },
  };
}

// Título automático: "Departamento 3 ambientes en Güemes"
function autoTitle({ type, rooms, neighborhood, covered, total, gatedName, sea }) {
  const t = TIPOS[type] || 'Propiedad';
  const size = rooms ? `${rooms} ${Number(rooms) === 1 ? 'ambiente' : 'ambientes'}` : (covered || total) ? `${covered || total} m²` : '';
  const extra = sea ? ' con vista al mar' : '';
  const where = gatedName ? ` en ${gatedName}` : neighborhood ? ` en ${neighborhood}` : ' en Mar del Plata';
  return `${t}${size ? ` ${size}` : ''}${extra}${where}`.slice(0, 140);
}

// ---------------------------------------------------------------------
// Alta / edición de propiedad (pensado para cargar rápido, también desde el celular)
// ---------------------------------------------------------------------
const DRAFT_KEY = 'lf_borrador_propiedad';

async function renderPropertyForm(agency, prop, copyFrom = null) {
  if (location.hash.startsWith('#editar-') && !prop) {
    app.innerHTML = '<div class="container section"><div class="empty"><h2>No encontramos esa propiedad</h2><a class="btn" href="#">Volver</a></div></div>';
    return;
  }
  // Borrador guardado si se cortó a mitad de camino (solo para propiedades nuevas)
  let draft = null;
  if (!prop && !copyFrom) { try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch { /* nada */ } }
  const base = { operation: 'venta', type: 'departamento', currency: 'USD', status: 'activa', show_address: true, photos: [], amenities: [] };
  const p = prop || (copyFrom ? { ...copyFrom, id: undefined, title: '', status: 'activa' } : (draft || base));
  const [devs, gated] = await Promise.all([listMyDevelopments().catch(() => []), listGatedCommunities().catch(() => [])]);
  let lat = p.lat; let lng = p.lng;
  const customTitle = !!prop && p.title && p.title !== autoTitle({ type: p.type, rooms: p.rooms, neighborhood: p.neighborhood, covered: p.covered_m2, total: p.total_m2, gatedName: p.gated_name, sea: p.sea_view });

  const num = (id, label, val, extra = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="number" inputmode="decimal" min="0" value="${val ?? ''}" ${extra}></div>`;
  const pill = (id, label, on) => `<label class="check"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${label}</label>`;

  app.innerHTML = `
  <div class="container" style="max-width:860px">
    <div class="dash-head">
      <h1 style="margin:0">${prop ? 'Editar propiedad' : copyFrom ? 'Publicar una copia' : 'Publicar propiedad'}</h1>
      <a class="btn btn-ghost btn-sm" href="#">← Volver</a>
    </div>
    ${draft && !prop ? '<div class="notice notice-ok">Recuperamos lo que estabas cargando. <a href="#" id="discard">Empezar de cero</a></div>' : ''}
    ${copyFrom ? '<div class="notice notice-ok">Copiamos todos los datos de la otra propiedad. Cambiá lo que sea distinto y publicá.</div>' : ''}
    <form class="panel" id="pf" novalidate>
      <div class="quick-hint">Solo lo marcado con * es obligatorio. El título se arma solo. Podés cargar el resto después.</div>
      ${prop ? '' : `<div class="import-link">
        <label for="imp-url">¿Ya la tenés publicada en tu web? Pegá el link y completamos todo, fotos incluidas</label>
        <div style="display:flex;gap:6px"><input id="imp-url" type="url" placeholder="https://www.tuinmobiliaria.com.ar/propiedad/..." inputmode="url">
        <button class="btn btn-sm" type="button" id="imp-go">Traer datos</button></div>
        <div id="imp-msg" class="muted" style="font-size:.85rem;margin-top:6px"></div>
      </div>`}

      <div class="form-section">
        <h3>1. Fotos</h3>
        <div class="photos-grid" id="photos"></div>
        <p class="muted" style="font-size:.85rem;margin:8px 0 0">Desde el celular podés sacarlas en el momento. La primera es la portada (★ para cambiarla).</p>
      </div>

      <div class="form-section">
        <h3>2. Qué es</h3>
        <div class="row">
          <div class="field"><label for="p-op">Operación *</label><select id="p-op">${optionList(OPERACIONES, p.operation)}</select></div>
          <div class="field"><label for="p-type">Tipo *</label><select id="p-type">${optionList(TIPOS, p.type)}</select></div>
        </div>
        <div class="row">
          <div class="field"><label for="p-cur">Moneda</label><select id="p-cur">${optionList({ USD: 'US$', ARS: '$' }, p.currency)}</select></div>
          ${num('p-price', 'Precio (vacío = consultar)', p.price)}
          <div class="field" id="period-wrap"><label for="p-period">Período</label><select id="p-period">${optionList(PERIODOS, p.period || 'mes')}</select></div>
        </div>
      </div>

      <div class="form-section">
        <h3>3. Dónde</h3>
        <div class="row">
          <div class="field"><label for="p-barrio">Barrio *</label><select id="p-barrio">${optionList(Object.keys(BARRIOS).sort(), p.neighborhood, 'Elegí el barrio')}</select></div>
          <div class="field"><label for="p-addr">Dirección</label>
            <div style="display:flex;gap:6px"><input id="p-addr" placeholder="Ej: Güemes 2950" value="${esc(p.address || '')}"><button class="btn btn-ghost btn-sm" type="button" id="geo" title="Ubicar en el mapa">${icon('pin')}</button></div></div>
        </div>
        <div class="checks" style="margin-bottom:10px">
          ${pill('p-showaddr', 'Mostrar la dirección exacta', p.show_address !== false)}
          ${pill('p-gated', 'Está en un barrio cerrado o country', p.gated)}
        </div>
        <div class="field" id="gated-wrap" ${p.gated ? '' : 'hidden'}>
          <label for="p-gatedname">Nombre del barrio cerrado</label>
          <input id="p-gatedname" list="gated-list" maxlength="80" placeholder="Escribí el nombre" value="${esc(p.gated_name || '')}">
          <datalist id="gated-list">${gated.map((g) => `<option value="${esc(g.name)}">`).join('')}</datalist>
        </div>
        <p class="muted" style="font-size:.85rem;margin:0 0 6px">Escribí la dirección y tocá ${icon('pin')} para ubicarla, o tocá el mapa.</p>
        <div id="pick-map"></div>
      </div>

      <div class="form-section">
        <h3>4. Cómo es</h3>
        <div class="row">
          ${num('p-rooms', 'Ambientes', p.rooms, 'step="1"')}
          ${num('p-bed', 'Dormitorios', p.bedrooms, 'step="1"')}
          ${num('p-bath', 'Baños', p.bathrooms, 'step="1"')}
          ${num('p-cov', 'm² cubiertos', p.covered_m2)}
        </div>
        <div class="checks" style="margin:2px 0 12px">
          ${pill('p-garage', 'Cochera', p.garage)}
          ${pill('p-credit', 'Apto crédito', p.credit_ok)}
          ${pill('p-pets', 'Acepta mascotas', p.pets_ok)}
          ${pill('p-sea', 'Vista al mar', p.sea_view)}
        </div>
        <label for="p-desc">Descripción</label>
        <textarea id="p-desc" maxlength="5000" placeholder="Contá cómo es: estado, orientación, luz, qué hay cerca…">${esc(p.description || '')}</textarea>
      </div>

      <details class="more" ${prop ? 'open' : ''}>
        <summary>Más datos (opcional)</summary>
        <div class="field" style="margin-top:10px"><label for="p-title">Título del aviso</label>
          <input id="p-title" maxlength="140" value="${esc(customTitle ? p.title : '')}" placeholder="">
          <small class="muted">Si lo dejás vacío se usa el sugerido.</small></div>
        <div class="row">
          <div class="field"><label for="p-status">Estado</label><select id="p-status">${optionList(ESTADOS, p.status)}</select></div>
          ${num('p-exp', 'Expensas ($ por mes)', p.expenses)}
          ${num('p-tot', 'm² totales', p.total_m2)}
          ${num('p-age', 'Antigüedad (años, 0 = a estrenar)', p.age, 'step="1"')}
        </div>
        ${devs.length ? `<div class="field"><label for="p-dev">Pertenece al emprendimiento</label><select id="p-dev">${optionList(Object.fromEntries(devs.map((d) => [d.id, d.name])), p.development_id || '', 'Ninguno')}</select></div>` : ''}
        <label>Comodidades</label>
        <div class="amen-checks">${AMENITIES.map((x) => `<label class="check"><input type="checkbox" class="p-amen" value="${esc(x)}" ${p.amenities?.includes(x) ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</div>
      </details>

      <div id="pf-msg"></div>
      <div class="form-actions">
        <a class="btn btn-ghost" href="#">Cancelar</a>
        <button class="btn btn-accent" id="pf-save" type="submit">${prop ? 'Guardar cambios' : 'Publicar'}</button>
      </div>
    </form>
  </div>`;

  $('#discard')?.addEventListener('click', (e) => { e.preventDefault(); try { localStorage.removeItem(DRAFT_KEY); } catch { /* nada */ } route(); });

  const uploader = photoUploader($('#photos'), p.photos, (busy) => { $('#pf-save').disabled = busy; if (!busy) saveDraft(); });

  // Traer datos desde el link de la propiedad en la web de la inmobiliaria
  const runImport = async () => {
    const url = $('#imp-url').value.trim();
    if (!/^https?:\/\//i.test(url)) { $('#imp-msg').textContent = 'Pegá el link completo (empieza con https://).'; return; }
    const b = $('#imp-go'); b.disabled = true; b.textContent = 'Leyendo…';
    $('#imp-msg').textContent = 'Leyendo la página y copiando las fotos. Puede tardar unos segundos…';
    try {
      const d = await importFromLink(url);
      const setv = (id, v) => { if (v != null && v !== '' && $(id)) $(id).value = v; };
      const setc = (id, v) => { if ($(id) && v) $(id).checked = true; };
      setv('#p-op', d.operation); setv('#p-type', d.type); setv('#p-cur', d.currency); setv('#p-price', d.price);
      setv('#p-barrio', d.neighborhood); setv('#p-addr', d.address);
      setv('#p-rooms', d.rooms); setv('#p-bed', d.bedrooms); setv('#p-bath', d.bathrooms); setv('#p-cov', d.covered_m2);
      setv('#p-tot', d.total_m2); setv('#p-exp', d.expenses); setv('#p-age', d.age); setv('#p-desc', d.description);
      setc('#p-garage', d.garage);
      if (d.photos?.length) uploader.addUrls(d.photos);
      syncOp(); refreshTitle(); saveDraft();
      const missing = [!d.neighborhood && 'el barrio', !d.photos?.length && 'las fotos', !d.price && 'el precio'].filter(Boolean);
      $('#imp-msg').innerHTML = `✓ Listo: traímos ${d.photos?.length || 0} fotos y los datos. Revisá que esté todo bien${missing.length ? ` y completá <b>${missing.join(', ')}</b>` : ''} antes de publicar.`;
    } catch (e) {
      $('#imp-msg').textContent = `No pudimos leer esa página: ${e.message}`;
    }
    b.disabled = false; b.textContent = 'Traer datos';
  };
  $('#imp-go')?.addEventListener('click', runImport);
  $('#imp-url')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runImport(); } });
  const picker = locationPicker($('#pick-map'), { lat, lng, barrio: p.neighborhood }, (a, b) => { lat = a; lng = b; saveDraft(); });

  const val = (id) => ($(id) ? $(id).value.trim() : '');
  const n = (id) => (val(id) === '' ? null : Number(val(id)));
  const suggested = () => autoTitle({ type: val('#p-type'), rooms: n('#p-rooms'), neighborhood: val('#p-barrio'), covered: n('#p-cov'), total: n('#p-tot'), gatedName: $('#p-gated').checked ? val('#p-gatedname') : '', sea: $('#p-sea').checked });

  const collect = () => {
    const op = val('#p-op');
    return {
      id: prop?.id,
      operation: op, type: val('#p-type'), status: val('#p-status') || 'activa',
      title: val('#p-title') || suggested(),
      currency: val('#p-cur'), price: n('#p-price'), period: op === 'venta' ? null : val('#p-period'), expenses: n('#p-exp'),
      neighborhood: val('#p-barrio'), address: val('#p-addr') || null, show_address: $('#p-showaddr').checked, lat, lng,
      gated: $('#p-gated').checked, gated_name: $('#p-gated').checked ? (val('#p-gatedname') || null) : null,
      development_id: $('#p-dev') ? (Number(val('#p-dev')) || null) : (p.development_id || null),
      rooms: n('#p-rooms'), bedrooms: n('#p-bed'), bathrooms: n('#p-bath'), age: n('#p-age'),
      covered_m2: n('#p-cov'), total_m2: n('#p-tot'),
      garage: $('#p-garage').checked, credit_ok: $('#p-credit').checked, pets_ok: $('#p-pets').checked, sea_view: $('#p-sea').checked,
      amenities: $$('.p-amen:checked').map((c) => c.value),
      description: val('#p-desc') || null,
      photos: uploader.photos,
    };
  };
  const saveDraft = () => { if (prop) return; try { localStorage.setItem(DRAFT_KEY, JSON.stringify(collect())); } catch { /* lleno o bloqueado */ } };
  const refreshTitle = () => { $('#p-title').placeholder = suggested(); };

  // Período solo para alquileres; moneda por defecto según operación
  const syncOp = () => {
    const op = $('#p-op').value;
    $('#period-wrap').hidden = op === 'venta';
    if (!prop && !$('#p-price').value) $('#p-cur').value = op === 'venta' ? 'USD' : 'ARS';
    if (op === 'temporario' && $('#p-period').value === 'mes' && !prop) $('#p-period').value = 'dia';
  };
  $('#p-op').addEventListener('change', syncOp);
  syncOp();
  // Dormitorios sugeridos según ambientes (si no los cargó)
  $('#p-rooms').addEventListener('change', () => { const r = n('#p-rooms'); if (r && !val('#p-bed')) $('#p-bed').value = Math.max(r - 1, 0) || ''; if (r && !val('#p-bath')) $('#p-bath').value = 1; });
  $('#p-gated').addEventListener('change', () => { $('#gated-wrap').hidden = !$('#p-gated').checked; });
  $('#p-barrio').addEventListener('change', () => picker.centerOn(val('#p-barrio')));
  $('#geo').addEventListener('click', async () => {
    if (!val('#p-addr')) { toast('Escribí la dirección primero', 'err'); return; }
    const b = $('#geo'); b.disabled = true;
    try { if (!(await picker.geocode(val('#p-addr'), val('#p-barrio')))) toast('No la encontramos. Marcala tocando el mapa.', 'err'); }
    catch { toast('No se pudo buscar la dirección. Marcala tocando el mapa.', 'err'); }
    b.disabled = false;
  });
  $('#p-addr').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#geo').click(); } });
  $('#pf').addEventListener('input', () => { refreshTitle(); saveDraft(); });
  $('#pf').addEventListener('change', () => { refreshTitle(); saveDraft(); });
  refreshTitle();

  // ---- guardar ----
  $('#pf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = (m) => { $('#pf-msg').innerHTML = `<div class="notice notice-err">${m}</div>`; $('#pf-msg').scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    if (!val('#p-barrio')) return err('Elegí el barrio.');
    if (uploader.busy) return err('Esperá a que terminen de subir las fotos.');
    const data = collect();
    if (!data.photos.length && !confirm('No cargaste fotos. Los avisos con fotos reciben muchas más consultas. ¿Publicar igual?')) return;
    // Si no marcó el mapa, usamos el centro del barrio como ubicación aproximada.
    if (!data.lat || !data.lng) { [data.lat, data.lng] = BARRIOS[data.neighborhood] || MDP_CENTER; data.show_address = false; }
    const b = $('#pf-save');
    btnBusy(b, true, 'Guardando…');
    try {
      await saveProperty(data);
      if (!prop) { try { localStorage.removeItem(DRAFT_KEY); } catch { /* nada */ } }
      toast(prop ? 'Cambios guardados' : '¡Propiedad publicada!');
      location.hash = '';
    } catch (ex) {
      err(esc(ex.message));
      btnBusy(b, false, prop ? 'Guardar cambios' : 'Publicar');
    }
  });
}

// ---------------------------------------------------------------------
// Emprendimientos de la inmobiliaria
// ---------------------------------------------------------------------
async function renderDevelopments(agency) {
  const devs = await listMyDevelopments();
  app.innerHTML = `
  <div class="container">
    <div class="dash-head"><h1 style="margin:0">${esc(agency.name)}</h1>
      <a class="btn btn-accent" href="#emprendimiento-nuevo">+ Publicar emprendimiento</a></div>
    ${panelTabs('devs')}
    <p class="muted">Un emprendimiento es una obra nueva o en pozo. Después podés colgarle unidades: al cargar una propiedad, en “Más datos” elegís a qué emprendimiento pertenece.</p>
    ${devs.length ? `<div class="table-wrap"><table>
      <thead><tr><th></th><th>Emprendimiento</th><th>Etapa</th><th>Estado</th><th>Visitas</th><th></th></tr></thead>
      <tbody>${devs.map((d) => `<tr data-id="${d.id}">
        <td><img class="thumb" src="${esc(d.photos?.[0] || photoOf({ type: 'departamento' }))}" alt=""></td>
        <td><b>${esc(d.name)}</b><div class="muted" style="font-size:.82rem">${esc(d.neighborhood || '')}${d.delivery ? ` · Entrega ${esc(d.delivery)}` : ''}</div></td>
        <td>${esc(ETAPAS[d.stage])}</td>
        <td>${esc({ activo: 'Activo', pausado: 'Pausado', vendido: 'Vendido' }[d.status])}</td>
        <td>${fmtNum(d.views || 0)}</td>
        <td><div class="actions">
          <a class="btn btn-ghost btn-sm" href="emprendimiento.html?id=${d.id}" target="_blank">Ver</a>
          <a class="btn btn-ghost btn-sm" href="#editar-emp-${d.id}">Editar</a>
          <button class="btn btn-danger btn-sm del" type="button">Borrar</button></div></td>
      </tr>`).join('')}</tbody></table></div>`
    : `<div class="empty"><h2>Todavía no publicaste emprendimientos</h2>
       <p class="muted">Si comercializás obras nuevas o en pozo, publicalas acá: aparecen en la sección Emprendimientos del portal.</p>
       <a class="btn btn-accent" href="#emprendimiento-nuevo">+ Publicar emprendimiento</a></div>`}
  </div>`;
  $$('.del').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('¿Borrar este emprendimiento? Las unidades cargadas quedan publicadas como propiedades sueltas.')) return;
    try { await deleteDevelopment(Number(b.closest('tr').dataset.id)); toast('Emprendimiento borrado'); route(); } catch (e) { toast(e.message, 'err'); }
  }));
}

async function renderDevelopmentForm(agency, dev) {
  if (location.hash.startsWith('#editar-emp-') && !dev) {
    app.innerHTML = '<div class="container section"><div class="empty"><h2>No encontramos ese emprendimiento</h2><a class="btn" href="#emprendimientos">Volver</a></div></div>';
    return;
  }
  const d = dev || { stage: 'en_construccion', currency: 'USD', status: 'activo', amenities: [], photos: [] };
  let lat = d.lat; let lng = d.lng;
  app.innerHTML = `
  <div class="container" style="max-width:860px">
    <div class="dash-head"><h1 style="margin:0">${dev ? 'Editar emprendimiento' : 'Publicar emprendimiento'}</h1>
      <a class="btn btn-ghost btn-sm" href="#emprendimientos">← Volver</a></div>
    <form class="panel" id="df" novalidate>
      <div class="form-section"><h3>Fotos y renders</h3><div class="photos-grid" id="d-photos"></div></div>
      <div class="form-section"><h3>Datos</h3>
        <div class="field"><label for="d-name">Nombre del emprendimiento *</label><input id="d-name" maxlength="120" value="${esc(d.name || '')}" placeholder="Ej: Edificio Costa Güemes"></div>
        <div class="row">
          <div class="field"><label for="d-stage">Etapa</label><select id="d-stage">${optionList(ETAPAS, d.stage)}</select></div>
          <div class="field"><label for="d-delivery">Entrega estimada</label><input id="d-delivery" maxlength="40" value="${esc(d.delivery || '')}" placeholder="Ej: Diciembre 2027"></div>
          <div class="field"><label for="d-status">Estado</label><select id="d-status">${optionList({ activo: 'Activo', pausado: 'Pausado', vendido: 'Vendido' }, d.status)}</select></div>
        </div>
        <div class="row">
          <div class="field"><label for="d-cur">Moneda</label><select id="d-cur">${optionList({ USD: 'US$', ARS: '$' }, d.currency)}</select></div>
          <div class="field"><label for="d-price">Precio desde</label><input id="d-price" type="number" min="0" inputmode="numeric" value="${d.price_from ?? ''}"></div>
          <div class="field"><label for="d-units">Unidades</label><input id="d-units" maxlength="120" value="${esc(d.units_summary || '')}" placeholder="Ej: Monoambientes, 2 y 3 ambientes"></div>
        </div>
        <label class="check" style="margin-bottom:12px"><input type="checkbox" id="d-fin" ${d.financing ? 'checked' : ''}> Tiene financiación</label>
        <label for="d-desc">Descripción</label>
        <textarea id="d-desc" maxlength="5000" placeholder="Ubicación, materiales, amenities, formas de pago…">${esc(d.description || '')}</textarea>
      </div>
      <div class="form-section"><h3>Dónde</h3>
        <div class="row">
          <div class="field"><label for="d-barrio">Barrio</label><select id="d-barrio">${optionList(Object.keys(BARRIOS).sort(), d.neighborhood, 'Elegí el barrio')}</select></div>
          <div class="field"><label for="d-addr">Dirección</label><div style="display:flex;gap:6px"><input id="d-addr" value="${esc(d.address || '')}"><button class="btn btn-ghost btn-sm" type="button" id="d-geo">${icon('pin')}</button></div></div>
        </div>
        <div id="pick-map"></div>
      </div>
      <details class="more"><summary>Amenities</summary>
        <div class="amen-checks" style="margin-top:10px">${AMENITIES.map((x) => `<label class="check"><input type="checkbox" class="d-amen" value="${esc(x)}" ${d.amenities?.includes(x) ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</div>
      </details>
      <div id="df-msg"></div>
      <div class="form-actions"><a class="btn btn-ghost" href="#emprendimientos">Cancelar</a>
        <button class="btn btn-accent" id="df-save" type="submit">${dev ? 'Guardar cambios' : 'Publicar'}</button></div>
    </form>
  </div>`;
  const uploader = photoUploader($('#d-photos'), d.photos, (busy) => { $('#df-save').disabled = busy; });
  const picker = locationPicker($('#pick-map'), { lat, lng, barrio: d.neighborhood }, (a, b) => { lat = a; lng = b; });
  $('#d-barrio').addEventListener('change', () => picker.centerOn($('#d-barrio').value));
  $('#d-geo').addEventListener('click', async () => {
    if (!$('#d-addr').value.trim()) return;
    try { if (!(await picker.geocode($('#d-addr').value.trim(), $('#d-barrio').value))) toast('No la encontramos. Marcala tocando el mapa.', 'err'); } catch { toast('No se pudo buscar la dirección.', 'err'); }
  });
  $('#df').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = (m) => { $('#df-msg').innerHTML = `<div class="notice notice-err">${m}</div>`; };
    const name = $('#d-name').value.trim();
    if (name.length < 2) return err('Escribí el nombre del emprendimiento.');
    if (uploader.busy) return err('Esperá a que terminen de subir las fotos.');
    if (!lat && $('#d-barrio').value) [lat, lng] = BARRIOS[$('#d-barrio').value];
    const b = $('#df-save'); btnBusy(b, true, 'Guardando…');
    try {
      await saveDevelopment({
        id: dev?.id, name, stage: $('#d-stage').value, status: $('#d-status').value,
        delivery: $('#d-delivery').value.trim() || null, currency: $('#d-cur').value,
        price_from: $('#d-price').value === '' ? null : Number($('#d-price').value),
        units_summary: $('#d-units').value.trim() || null, financing: $('#d-fin').checked,
        description: $('#d-desc').value.trim() || null,
        neighborhood: $('#d-barrio').value || null, address: $('#d-addr').value.trim() || null, lat: lat || null, lng: lng || null,
        amenities: $$('.d-amen:checked').map((c) => c.value), photos: uploader.photos,
      });
      toast(dev ? 'Cambios guardados' : '¡Emprendimiento publicado!');
      location.hash = '#emprendimientos';
    } catch (ex) { err(esc(ex.message)); btnBusy(b, false, 'Guardar'); }
  });
}

// ---------------------------------------------------------------------
// Búsquedas de clientes ("¿No encontrás lo que buscás?")
// ---------------------------------------------------------------------
async function renderSearches(agency) {
  if (!agency.approved) {
    app.innerHTML = `<div class="container">${panelTabs('busq')}<div class="empty"><h2>Disponible cuando tu inmobiliaria esté aprobada</h2>
      <p class="muted">Acá vas a ver lo que buscan las personas que no encontraron su propiedad en el portal.</p></div></div>`;
    return;
  }
  const list = (await listSearchRequests().catch(() => [])).filter((r) => r.status === 'abierta');
  const sym = (c) => (c === 'USD' ? 'US$' : '$');
  app.innerHTML = `
  <div class="container">
    <div class="dash-head"><h1 style="margin:0">${esc(agency.name)}</h1></div>
    ${panelTabs('busq')}
    <p class="muted">Personas que no encontraron lo que buscaban. Si tenés algo para ofrecerles, escribiles por WhatsApp.</p>
    ${list.length ? `<div class="grid">${list.map((r) => {
      const what = [r.type ? TIPOS[r.type] : 'Propiedad', r.rooms ? `${r.rooms}+ amb.` : '', OPERACIONES[r.operation] ? `en ${OPERACIONES[r.operation].toLowerCase()}` : ''].filter(Boolean).join(' ');
      const msg = `Hola ${r.name.split(' ')[0]}! Soy de ${agency.name}. Vi en Inmobiliarias MDP que buscás ${what.toLowerCase()}${r.neighborhoods?.length ? ` en ${r.neighborhoods.join(', ')}` : ''}. Tengo algo que te puede interesar:`;
      return `<div class="panel" style="margin:0">
        <div class="muted" style="font-size:.8rem">${esc(timeAgoShort(r.created_at))}</div>
        <h3 style="margin:4px 0 6px;font-size:1.05rem">${esc(what)}</h3>
        ${r.neighborhoods?.length ? `<div class="card-loc">${icon('pin')}${esc(r.neighborhoods.join(', '))}</div>` : ''}
        ${r.budget_max ? `<div style="font-weight:700;margin-top:4px">Hasta ${sym(r.currency)} ${fmtNum(r.budget_max)}</div>` : ''}
        ${r.message ? `<p style="margin:8px 0 0;font-size:.92rem">“${esc(r.message)}”</p>` : ''}
        <div style="margin-top:12px;font-size:.9rem"><b>${esc(r.name)}</b></div>
        <a class="btn btn-wa btn-sm" style="margin-top:8px" target="_blank" rel="noopener" href="${waLink(r.phone.replace(/\D/g, '').replace(/^0/, '').replace(/^(?!54)/, '549'), msg)}">${icon('wa')} Escribirle</a>
      </div>`;
    }).join('')}</div>` : '<div class="empty"><h2>No hay búsquedas por ahora</h2><p class="muted">Cuando alguien deje su búsqueda en el portal, aparece acá.</p></div>'}
  </div>`;
}

function timeAgoShort(iso) {
  const h = Math.floor((Date.now() - new Date(iso)) / 3600000);
  if (h < 1) return 'Hace menos de una hora';
  if (h < 24) return `Hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'Ayer' : `Hace ${d} días`;
}

// ---------------------------------------------------------------------
// Elegir contraseña nueva (después del mail de recuperación)
// ---------------------------------------------------------------------
function renderNewPassword() {
  app.innerHTML = `
  <div class="container"><div class="auth-box"><div class="panel">
    <h1 style="font-size:1.4rem">Elegí tu contraseña nueva</h1>
    <form id="np" novalidate>
      <div class="field"><label for="np1">Contraseña nueva</label><input id="np1" type="password" autocomplete="new-password" minlength="6"></div>
      <div class="field"><label for="np2">Repetila</label><input id="np2" type="password" autocomplete="new-password" minlength="6"></div>
      <div id="np-msg"></div>
      <button class="btn btn-block" id="np-btn" type="submit">Guardar contraseña</button>
    </form>
  </div></div></div>`;
  $('#np').addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = $('#np1').value; const b = $('#np2').value;
    const err = (m) => { $('#np-msg').innerHTML = `<div class="notice notice-err">${m}</div>`; };
    if (a.length < 6) return err('Tiene que tener al menos 6 caracteres.');
    if (a !== b) return err('Las dos contraseñas no coinciden.');
    const btn = $('#np-btn'); btnBusy(btn, true, 'Guardando…');
    try {
      await updatePassword(a);
      isRecovery = false;
      toast('Contraseña actualizada');
      goHome();
    } catch (ex) { err(esc(ex.message)); btnBusy(btn, false, 'Guardar contraseña'); }
  });
}

// ---------------------------------------------------------------------
// Importar propiedades de otros sistemas
// ---------------------------------------------------------------------
const CSV_COLS = ['operacion', 'tipo', 'barrio', 'direccion', 'precio', 'moneda', 'expensas', 'ambientes', 'dormitorios', 'banos', 'm2_cubiertos', 'm2_totales', 'cochera', 'titulo', 'descripcion', 'fotos'];

function parseCsv(text) {
  const first = text.split(/\r?\n/)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map((h) => h.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  return rows.filter((r) => r.some((c) => c.trim())).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

const nrm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const numAr = (v) => { const s = String(v || '').match(/[\d.,]+/)?.[0] || ''; const n = /^\d+\.\d{1,2}$/.test(s) ? Number(s) : Number(s.replace(/\./g, '').replace(',', '.')); return n > 0 ? n : null; };
function rowToProperty(r) {
  const op = /temporar/.test(nrm(r.operacion)) ? 'temporario' : /alquil/.test(nrm(r.operacion)) ? 'alquiler' : 'venta';
  const tt = nrm(r.tipo);
  const type = Object.keys(TIPOS).find((k) => tt.includes(k) || tt.includes(nrm(TIPOS[k]))) || (/depto|monoamb/.test(tt) ? 'departamento' : /lote/.test(tt) ? 'terreno' : 'casa');
  const barrio = Object.keys(BARRIOS).find((b) => nrm(b) === nrm(r.barrio)) || null;
  const rooms = numAr(r.ambientes);
  const cur = /\$|ars|peso/.test(nrm(r.moneda)) && !/us|dol/.test(nrm(r.moneda)) ? 'ARS' : /us|dol/.test(nrm(r.moneda)) ? 'USD' : (op === 'venta' ? 'USD' : 'ARS');
  const title = (r.titulo || autoTitle({ type, rooms, neighborhood: barrio })).slice(0, 140);
  return {
    operation: op, type, title: title.length >= 5 ? title : `${title} en Mar del Plata`,
    neighborhood: barrio, address: r.direccion || null, show_address: !!r.direccion,
    price: numAr(r.precio), currency: cur, period: op === 'venta' ? null : op === 'temporario' ? 'dia' : 'mes',
    expenses: numAr(r.expensas), rooms, bedrooms: numAr(r.dormitorios), bathrooms: numAr(r.banos),
    covered_m2: numAr(r.m2_cubiertos), total_m2: numAr(r.m2_totales),
    garage: /^(si|sí|s|1|x|true)$/i.test(String(r.cochera || '').trim()),
    description: r.descripcion || null,
    photos: String(r.fotos || '').split(/[\s,|]+/).filter((u) => /^https?:\/\//i.test(u)).slice(0, 30),
    lat: barrio ? BARRIOS[barrio][0] : MDP_CENTER[0], lng: barrio ? BARRIOS[barrio][1] : MDP_CENTER[1],
    status: 'activa',
  };
}

async function renderImport(agency) {
  const integ = await getMyIntegration().catch(() => null);
  app.innerHTML = `
  <div class="container" style="max-width:900px">
    <div class="dash-head"><h1 style="margin:0">${esc(agency.name)}</h1></div>
    ${panelTabs('imp')}
    <p class="muted">Traé las propiedades que ya tenés cargadas en otro lado, sin escribirlas de nuevo.</p>

    <div class="panel">
      <h2>🔗 Desde el link de tu web</h2>
      <p>Si tus propiedades están en tu página web (Inmobiliática, WordPress o cualquier otra), al <a href="#nueva">publicar una propiedad</a> pegá el link de esa propiedad arriba de todo y tocá <b>Traer datos</b>: completamos precio, ambientes, metros, descripción y copiamos las fotos.</p>
      <a class="btn" href="#nueva">Publicar desde un link</a>
    </div>

    <div class="panel">
      <h2>🔄 Conectar Tokko Broker</h2>
      ${integ ? `
        <div class="notice notice-ok">Conectado. Se actualiza solo todas las noches.<br>
          <small>Última actualización: ${integ.last_sync_at ? esc(new Date(integ.last_sync_at).toLocaleString('es-AR')) : '—'} · ${esc(integ.last_result || '')}</small></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" id="tk-now" type="button">Actualizar ahora</button>
          <button class="btn btn-danger" id="tk-off" type="button">Desconectar</button>
        </div>` : `
        <p>Si usás Tokko, conectalo una vez y todas tus propiedades se publican acá y se actualizan solas cada noche: precios, fotos y las que vendés o alquilás.</p>
        <ol class="muted" style="font-size:.92rem;padding-left:20px">
          <li>En Tokko entrá a <b>Mi empresa → Permisos → API</b> (o pedile la clave a soporte de Tokko).</li>
          <li>Copiá la <b>clave de API</b> y pegala acá.</li>
        </ol>
        <div style="display:flex;gap:6px;flex-wrap:wrap"><input id="tk-key" placeholder="Clave de API de Tokko" style="max-width:420px" autocomplete="off">
        <button class="btn btn-accent" id="tk-go" type="button">Conectar e importar</button></div>`}
      <div id="tk-msg" style="margin-top:10px"></div>
    </div>

    <div class="panel">
      <h2>📄 Desde una planilla (Excel o Google Sheets)</h2>
      <p>Para cargar muchas de una vez. Bajá el modelo, completalo (una fila por propiedad) y guardalo como <b>CSV</b>.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <a class="btn btn-ghost" id="csv-tpl" download="modelo-propiedades.csv">Bajar modelo</a>
        <label class="btn" style="margin:0;color:#fff">Subir planilla CSV<input type="file" id="csv-file" accept=".csv,text/csv" hidden></label>
      </div>
      <div id="csv-msg" style="margin-top:12px"></div>
    </div>
  </div>`;

  // Modelo de planilla
  const sample = ['venta;departamento;Güemes;Güemes 2950;135000;USD;80000;3;2;1;75;80;si;;Luminoso, al frente, con balcón.;https://ejemplo.com/foto1.jpg https://ejemplo.com/foto2.jpg',
    'alquiler;casa;Los Troncos;;900000;$;;4;3;2;140;300;si;Casa con jardín y pileta;Ideal familia.;'];
  const csv = `﻿${CSV_COLS.join(';')}\n${sample.join('\n')}\n`;
  $('#csv-tpl').href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));

  const tkMsg = (html, cls = 'ok') => { $('#tk-msg').innerHTML = `<div class="notice notice-${cls}">${html}</div>`; };
  const tkRun = async (key, btn) => {
    btn.disabled = true; const t = btn.textContent; btn.textContent = 'Importando… (puede tardar un minuto)';
    try {
      const r = await connectTokko(key);
      tkMsg(`✓ ${esc(r.result)}.`); setTimeout(route, 1800);
    } catch (e) { tkMsg(esc(e.message), 'err'); btn.disabled = false; btn.textContent = t; }
  };
  $('#tk-go')?.addEventListener('click', () => {
    const key = $('#tk-key').value.trim();
    if (key.length < 10) { tkMsg('Pegá la clave de API de Tokko.', 'err'); return; }
    tkRun(key, $('#tk-go'));
  });
  $('#tk-now')?.addEventListener('click', () => tkRun(integ.api_key, $('#tk-now')));
  $('#tk-off')?.addEventListener('click', async () => {
    if (!confirm('¿Desconectar Tokko? Las propiedades ya importadas quedan publicadas, pero no se van a actualizar más.')) return;
    try { await disconnectTokko(); toast('Tokko desconectado'); route(); } catch (e) { toast(e.message, 'err'); }
  });

  // Planilla
  $('#csv-file').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    let rows;
    try { rows = parseCsv(await f.text()).map(rowToProperty); } catch { $('#csv-msg').innerHTML = '<div class="notice notice-err">No pudimos leer el archivo. Guardalo como CSV.</div>'; return; }
    if (!rows.length) { $('#csv-msg').innerHTML = '<div class="notice notice-err">La planilla está vacía.</div>'; return; }
    const noBarrio = rows.filter((r) => !r.neighborhood).length;
    $('#csv-msg').innerHTML = `<div class="notice notice-warn">Encontramos <b>${rows.length}</b> propiedades${noBarrio ? `. ${noBarrio} no tienen un barrio reconocido: se publican igual y después podés corregirlas` : ''}.</div>
      <button class="btn btn-accent" id="csv-go" type="button">Publicar las ${rows.length}</button>`;
    $('#csv-go').addEventListener('click', async () => {
      const b = $('#csv-go'); b.disabled = true;
      let ok = 0; const errs = [];
      for (const [i, r] of rows.entries()) {
        b.textContent = `Publicando ${i + 1} de ${rows.length}…`;
        try { await saveProperty(r); ok++; } catch (ex) { errs.push(`Fila ${i + 2}: ${ex.message}`); }
      }
      $('#csv-msg').innerHTML = `<div class="notice ${errs.length ? 'notice-warn' : 'notice-ok'}">✓ Se publicaron ${ok} de ${rows.length}.${errs.length ? `<br><small>${errs.slice(0, 10).map(esc).join('<br>')}</small>` : ''}</div>
        <a class="btn" href="#">Ver mis propiedades</a>`;
    });
  });
}
