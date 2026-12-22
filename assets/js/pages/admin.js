// Administración del portal (solo para vos): invitar inmobiliarias,
// aprobar las que se registran solas y destacar propiedades.
import { CONFIG } from '../config.js';
import { OPERACIONES, ESTADOS } from '../catalog.js';
import {
  DEMO, currentUser, isAdmin, adminListAgencies, adminSetApproved, adminListProperties, adminSetFeatured,
  adminListInvitations, adminCreateInvitation, adminDeleteInvitation,
  adminListFeatureRequests, adminDecideFeature, listPlans, adminSavePlan, adminDeletePlan, getSetting, adminSetSetting, isFeatured,
  listSearchRequests, adminCloseSearchRequest, getStats, countAlerts, adminResetAgencyPassword,
} from '../data.js';
import { TIPOS } from '../catalog.js';
import { $, $$, esc, mountLayout, fmtPrice, fmtNum, toast, setMeta, waLink, propUrl, fmtDate, modal } from '../ui.js';

mountLayout();
setMeta('Administración');
const app = $('#app');

const user = await currentUser().catch(() => null);
if (!user || !(await isAdmin().catch(() => false))) {
  app.innerHTML = `<div class="container section"><div class="empty">
    <h1>Solo para administradores</h1>
    <p class="muted">${user ? 'Tu usuario no es administrador del portal.' : 'Ingresá primero desde el panel con tu usuario de administrador.'}</p>
    <a class="btn" href="panel.html">Ir al panel</a></div></div>`;
} else {
  app.innerHTML = `
  <div class="container">
    <div class="dash-head"><h1 style="margin:0">Administración del portal</h1></div>
    ${DEMO ? '<div class="notice notice-warn">Modo demostración: los cambios quedan solo en este navegador.</div>' : ''}
    <div class="tabs" role="tablist">
      <button role="tab" data-t="dest" aria-selected="true">Destacados <span class="tab-count" id="pend-count" hidden></span></button>
      <button role="tab" data-t="inv" aria-selected="false">Invitaciones</button>
      <button role="tab" data-t="ags" aria-selected="false">Inmobiliarias</button>
      <button role="tab" data-t="props" aria-selected="false">Propiedades</button>
      <button role="tab" data-t="busq" aria-selected="false">Búsquedas</button>
      <button role="tab" data-t="precios" aria-selected="false">Precios y pago</button>
    </div>
    <div id="tab"></div>
  </div>`;
  const tabs = { dest: renderFeatured, inv: renderInvites, ags: renderAgencies, props: renderProps, precios: renderPrices, busq: renderSearches };
  let wanted = 'dest'; let running = false;
  const show = async (name) => {
    wanted = name;
    if (running) return;
    running = true;
    // Si mientras cargaba se tocó otra pestaña, se vuelve a dibujar la última.
    for (let cur = wanted; ; cur = wanted) {
      try { await tabs[cur](); } catch (e) { toast(e.message, 'err'); }
      if (wanted === cur) break;
    }
    running = false;
  };
  $$('[role=tab]').forEach((t) => t.addEventListener('click', () => {
    $$('[role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    show(t.dataset.t);
  }));
  show('dest');
}

const panelUrl = () => new URL('panel.html', location.href).href;
const inviteUrl = (code) => `${panelUrl()}?invitacion=${encodeURIComponent(code)}`;
const inviteMsg = (inv) => [
  `¡Hola${inv.agency_name ? ` ${inv.agency_name}` : ''}! 👋`,
  '',
  `Te invito a sumarte a *${CONFIG.siteName}* (inmobiliariasmdp.com.ar), el nuevo portal con todas las propiedades de Mar del Plata.`,
  '',
  '✅ Publicás *gratis*',
  '✅ Los interesados te escriben directo a tu WhatsApp',
  '✅ Si ya tenés las propiedades en tu web, pegás el link y se cargan solas (con fotos)',
  '✅ Ves cuántas visitas y consultas tiene cada aviso',
  '',
  'Este es tu link de invitación (es personal, sirve para una sola cuenta):',
  inviteUrl(inv.code),
  '',
  'Creás tu usuario en 1 minuto y ya podés empezar a publicar. Cualquier duda, escribime por acá.',
].join('\n');

async function renderInvites() {
  $('#tab').innerHTML = `
    <div class="panel">
      <h2>Invitar una inmobiliaria</h2>
      <p class="muted">Generá un link y mandáselo. Cuando la inmobiliaria se registra con ese link queda aprobada y puede publicar sus propiedades al instante.</p>
      <form id="inv-form" class="row" style="align-items:end">
        <div class="field" style="margin:0"><label for="inv-name">Nombre de la inmobiliaria</label><input id="inv-name" placeholder="Opcional"></div>
        <div class="field" style="margin:0"><label for="inv-contact">WhatsApp o contacto</label><input id="inv-contact" placeholder="Opcional, para tu control"></div>
        <button class="btn btn-accent" type="submit">Generar invitación</button>
      </form>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Inmobiliaria</th><th>Contacto</th><th>Estado</th><th>Link</th><th></th></tr></thead>
      <tbody id="inv-rows"><tr><td colspan="5"><div class="spinner"></div></td></tr></tbody>
    </table></div>`;

  const paint = async () => {
    const list = await adminListInvitations();
    $('#inv-rows').innerHTML = list.map((i) => {
      const wa = /\d{8,}/.test(String(i.contact || '').replace(/\D/g, '')) ? waLink(String(i.contact).replace(/\D/g, '').replace(/^0?/, '').replace(/^(?!54)/, '549'), inviteMsg(i)) : `https://wa.me/?text=${encodeURIComponent(inviteMsg(i))}`;
      return `<tr data-code="${esc(i.code)}">
        <td>${esc(i.agency_name || '—')}</td>
        <td>${esc(i.contact || '')}</td>
        <td>${i.used_at ? `<span class="status-pill st-activa">Aceptada</span>${i.agency?.name ? `<div class="muted" style="font-size:.8rem">${esc(i.agency.name)}</div>` : ''}` : '<span class="status-pill st-reservada">Pendiente</span>'}</td>
        <td><div class="actions">${i.used_at ? '' : `<button class="btn btn-ghost btn-sm copy" type="button">Copiar link</button><a class="btn btn-wa btn-sm" href="${wa}" target="_blank" rel="noopener">Enviar por WhatsApp</a>`}</div></td>
        <td>${i.used_at ? '' : '<button class="btn btn-danger btn-sm del" type="button">Anular</button>'}</td>
      </tr>`;
    }).join('') || '<tr><td colspan="5" class="muted">Todavía no generaste invitaciones.</td></tr>';
    $$('#inv-rows .copy').forEach((b) => b.addEventListener('click', async () => {
      const url = inviteUrl(b.closest('tr').dataset.code);
      try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch { prompt('Copiá el link:', url); }
    }));
    $$('#inv-rows .del').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('¿Anular esta invitación? El link deja de funcionar.')) return;
      await adminDeleteInvitation(b.closest('tr').dataset.code); paint();
    }));
  };
  $('#inv-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await adminCreateInvitation($('#inv-name').value.trim() || null, $('#inv-contact').value.trim() || null);
      $('#inv-form').reset(); toast('Invitación creada'); paint();
    } catch (err) { toast(err.message, 'err'); }
  });
  await paint().catch((e) => toast(e.message, 'err'));
}

async function renderAgencies() {
  $('#tab').innerHTML = '<div class="spinner"></div>';
  const ags = await adminListAgencies();
  const pend = ags.filter((a) => !a.approved).length;
  $('#tab').innerHTML = `
    ${pend ? `<div class="notice notice-warn">Hay ${pend} inmobiliaria${pend > 1 ? 's' : ''} esperando aprobación.</div>` : ''}
    <div class="table-wrap"><table>
      <thead><tr><th>Inmobiliaria</th><th>Contacto</th><th>Matrícula</th><th>Estado</th><th></th></tr></thead>
      <tbody>${ags.map((a) => `
        <tr data-id="${esc(a.id)}">
          <td><b>${esc(a.name)}</b><div class="muted" style="font-size:.8rem">${esc(a.address || '')}</div></td>
          <td style="font-size:.88rem">${a.whatsapp ? `<a href="${waLink(a.whatsapp, '')}" target="_blank" rel="noopener">${esc(a.whatsapp)}</a>` : ''}<div>${esc(a.email || '')}</div></td>
          <td>${esc(a.license || '—')}</td>
          <td>${a.approved ? '<span class="status-pill st-activa">Aprobada</span>' : '<span class="status-pill st-pausada">Pendiente</span>'}</td>
          <td><div class="actions">
            <a class="btn btn-ghost btn-sm" href="inmobiliaria.html?slug=${encodeURIComponent(a.slug)}" target="_blank">Ver</a>
            <button class="btn btn-sm ${a.approved ? 'btn-danger' : ''} tog" type="button" data-v="${a.approved ? '0' : '1'}">${a.approved ? 'Suspender' : 'Aprobar'}</button>
            <button class="btn btn-ghost btn-sm pw" type="button" data-wa="${esc(a.whatsapp || '')}" data-name="${esc(a.name)}" title="Si se olvidó la contraseña">Nueva contraseña</button>
          </div></td>
        </tr>`).join('') || '<tr><td colspan="5" class="muted">Todavía no hay inmobiliarias registradas.</td></tr>'}</tbody>
    </table></div>`;
  $$('#tab .pw').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(`¿Darle una contraseña nueva a ${b.dataset.name}? La anterior deja de funcionar.`)) return;
    b.disabled = true;
    try {
      const r = await adminResetAgencyPassword(b.closest('tr').dataset.id);
      const login = new URL('panel.html', location.href).href;
      const msg = `Hola ${b.dataset.name}! Te generamos una contraseña nueva para el panel de Inmobiliarias MDP.\nMail: ${r.email}\nContraseña: ${r.password}\nEntrá en ${login}`;
      const { el, close } = modal(`<h2>Contraseña nueva</h2>
        <p>Para <b>${esc(b.dataset.name)}</b> (${esc(r.email)}):</p>
        <p style="font-size:1.6rem;font-weight:800;letter-spacing:.06em;background:var(--bg);padding:12px;border-radius:10px;text-align:center">${esc(r.password)}</p>
        ${b.dataset.wa ? `<a class="btn btn-wa btn-block" target="_blank" rel="noopener" href="${waLink(b.dataset.wa, msg)}">Mandársela por WhatsApp</a>` : ''}
        <button class="btn btn-ghost btn-block" type="button" id="pw-ok" style="margin-top:8px">Listo</button>`);
      el.querySelector('#pw-ok').addEventListener('click', close);
    } catch (e) { toast(e.message, 'err'); }
    b.disabled = false;
  }));
  $$('#tab .tog').forEach((b) => b.addEventListener('click', async () => {
    const on = b.dataset.v === '1';
    if (!on && !confirm('Al suspenderla, sus propiedades dejan de verse en el portal. ¿Seguir?')) return;
    try { await adminSetApproved(b.closest('tr').dataset.id, on); toast(on ? 'Inmobiliaria aprobada' : 'Inmobiliaria suspendida'); renderAgencies(); } catch (e) { toast(e.message, 'err'); }
  }));
}

async function renderProps() {
  $('#tab').innerHTML = '<div class="spinner"></div>';
  const [props, stats] = await Promise.all([adminListProperties(), getStats(30).catch(() => ({ _total: {} }))]);
  $('#tab').innerHTML = `
    <div class="stats">
      <div class="stat"><b>${fmtNum(stats._total.view || 0)}</b><span>Visitas a avisos (30 días)</span></div>
      <div class="stat"><b>${fmtNum(stats._total.consultas || 0)}</b><span>Consultas a inmobiliarias (30 días)</span></div>
      <div class="stat"><b>${fmtNum(stats._total.whatsapp || 0)}</b><span>Por WhatsApp</span></div>
    </div>
    <p class="muted">Las propiedades las carga cada inmobiliaria. Desde acá podés destacarlas sin cargo y sin vencimiento (por ejemplo, para regalarle un destacado a una inmobiliaria nueva). Los destacados pagos se manejan en la pestaña Destacados.</p>
    <div class="field" style="max-width:320px"><input id="pq" type="search" placeholder="Buscar por título, barrio o inmobiliaria"></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Propiedad</th><th>Inmobiliaria</th><th>Precio</th><th>Estado</th><th title="Últimos 30 días">Visitas · Consultas</th><th>Destacada</th></tr></thead>
      <tbody id="prows">${props.map((p) => `
        <tr data-id="${esc(p.id)}" data-q="${esc(`${p.title} ${p.neighborhood || ''} ${p.agency?.name || ''}`.toLowerCase())}">
          <td><a href="${propUrl(p)}" target="_blank">${esc(p.title)}</a><div class="muted" style="font-size:.8rem">${esc(OPERACIONES[p.operation])} · Cód. ${esc(p.id)}</div></td>
          <td>${esc(p.agency?.name || '')}</td>
          <td style="white-space:nowrap">${esc(fmtPrice(p))}</td>
          <td>${esc(ESTADOS[p.status])}</td>
          <td>${fmtNum(stats[p.id]?.view || 0)} · <b>${fmtNum(stats[p.id]?.consultas || 0)}</b></td>
          <td style="white-space:nowrap"><input type="checkbox" class="feat" ${isFeatured(p) ? 'checked' : ''} aria-label="Destacada" style="width:20px;height:20px;min-height:0;vertical-align:middle">${isFeatured(p) && p.featured_until ? ` <small class="muted">hasta ${fmtDate(p.featured_until)}</small>` : ''}</td>
        </tr>`).join('') || '<tr><td colspan="6" class="muted">Todavía no hay propiedades.</td></tr>'}</tbody>
    </table></div>`;
  $('#pq').addEventListener('input', (e) => { const q = e.target.value.toLowerCase(); $$('#prows tr').forEach((tr) => { tr.hidden = q && !tr.dataset.q?.includes(q); }); });
  $$('#prows .feat').forEach((c) => c.addEventListener('change', async () => {
    try { await adminSetFeatured(Number(c.closest('tr').dataset.id), c.checked); toast(c.checked ? 'Destacada' : 'Ya no está destacada'); } catch (e) { toast(e.message, 'err'); c.checked = !c.checked; }
  }));
}

// ---------------------------------------------------------------------
// Destacados: pedidos para cobrar y aprobar
// ---------------------------------------------------------------------
const ST = { pendiente: 'st-reservada', aprobado: 'st-activa', rechazado: 'st-pausada', cancelado: 'st-vendida' };

async function renderFeatured() {
  $('#tab').innerHTML = '<div class="spinner"></div>';
  const reqs = await adminListFeatureRequests();
  const pend = reqs.filter((r) => r.status === 'pendiente');
  const pc = $('#pend-count');
  if (pc) { pc.hidden = !pend.length; pc.textContent = pend.length; }
  const now = new Date();
  const active = reqs.filter((r) => r.status === 'aprobado' && r.ends_at && new Date(r.ends_at) > now);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const cobradoMes = reqs.filter((r) => r.status === 'aprobado' && r.decided_at && new Date(r.decided_at) >= monthStart).reduce((a, r) => a + Number(r.price), 0);
  const payMsg = (r) => `Hola ${r.agency?.name || ''}! Recibimos tu pedido para destacar "${r.property?.title || ''}" por ${r.days} días. El valor es $ ${fmtNum(r.price)}. Te paso los datos para el pago:`;

  $('#tab').innerHTML = `
    <div class="stats">
      <div class="stat"><b>${pend.length}</b><span>Pedidos por cobrar</span></div>
      <div class="stat"><b>${active.length}</b><span>Destacados activos</span></div>
      <div class="stat"><b>$ ${fmtNum(cobradoMes)}</b><span>Aprobado este mes</span></div>
    </div>
    <h2 style="font-size:1.1rem">Pedidos pendientes</h2>
    <p class="muted" style="margin-top:-6px">Escribile a la inmobiliaria para cobrar. Cuando te pague, tocá <b>Aprobar</b> y el destacado arranca en ese momento.</p>
    <div class="table-wrap" style="margin-bottom:24px"><table>
      <thead><tr><th>Fecha</th><th>Propiedad</th><th>Inmobiliaria</th><th>Plan</th><th></th></tr></thead>
      <tbody>${pend.map((r) => `
        <tr data-id="${r.id}">
          <td>${fmtDate(r.created_at)}</td>
          <td>${r.property ? `<a href="${propUrl(r.property)}" target="_blank">${esc(r.property.title)}</a>` : '—'}</td>
          <td>${esc(r.agency?.name || '')}</td>
          <td style="white-space:nowrap"><b>${r.days} días</b><br>$ ${fmtNum(r.price)}</td>
          <td><div class="actions">
            ${r.agency?.whatsapp ? `<a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="${waLink(r.agency.whatsapp, payMsg(r))}">Cobrar por WhatsApp</a>` : ''}
            <button class="btn btn-sm ok" type="button">Aprobar (ya pagó)</button>
            <button class="btn btn-danger btn-sm no" type="button">Rechazar</button>
          </div></td>
        </tr>`).join('') || '<tr><td colspan="5" class="muted">No hay pedidos pendientes.</td></tr>'}</tbody>
    </table></div>

    <h2 style="font-size:1.1rem">Historial</h2>
    <div class="table-wrap"><table>
      <thead><tr><th>Pedido</th><th>Propiedad</th><th>Inmobiliaria</th><th>Plan</th><th>Estado</th><th>Vence</th></tr></thead>
      <tbody>${reqs.filter((r) => r.status !== 'pendiente').slice(0, 100).map((r) => `
        <tr>
          <td>${fmtDate(r.created_at)}</td>
          <td>${esc(r.property?.title || '—')}</td>
          <td>${esc(r.agency?.name || '')}</td>
          <td style="white-space:nowrap">${r.days} días · $ ${fmtNum(r.price)}</td>
          <td><span class="status-pill ${ST[r.status]}">${esc(r.status)}</span></td>
          <td>${r.ends_at ? fmtDate(r.ends_at) : '—'}</td>
        </tr>`).join('') || '<tr><td colspan="6" class="muted">Todavía no hay movimientos.</td></tr>'}</tbody>
    </table></div>`;

  $$('#tab .ok').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('¿Confirmás que la inmobiliaria pagó? El destacado empieza ahora.')) return;
    try { await adminDecideFeature(Number(b.closest('tr').dataset.id), true); toast('Destacado activado'); renderFeatured(); } catch (e) { toast(e.message, 'err'); }
  }));
  $$('#tab .no').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('¿Rechazar este pedido?')) return;
    try { await adminDecideFeature(Number(b.closest('tr').dataset.id), false); toast('Pedido rechazado'); renderFeatured(); } catch (e) { toast(e.message, 'err'); }
  }));
}

// ---------------------------------------------------------------------
// Precios de los destacados e instrucciones de pago (editables)
// ---------------------------------------------------------------------
async function renderPrices() {
  $('#tab').innerHTML = '<div class="spinner"></div>';
  const [plans, pay, wa] = await Promise.all([listPlans(true), getSetting('pago_instrucciones'), getSetting('contacto_whatsapp')]);
  $('#tab').innerHTML = `
    <div class="panel">
      <h2>Precios de los destacados</h2>
      <p class="muted">Las inmobiliarias ven solo los planes activos. Si cambiás un precio, los pedidos que ya estaban hechos mantienen el precio de ese momento. Si ponés precio 0, el destacado es gratis.</p>
      <div id="plans">${plans.map((pl) => `
        <div class="plan-row" data-id="${pl.id}">
          <div><label>Días</label><input type="number" min="1" max="365" class="pd" value="${pl.days}"></div>
          <div><label>Precio ($)</label><input type="number" min="0" step="500" class="pp" value="${Number(pl.price)}"></div>
          <label class="check" style="margin-top:22px"><input type="checkbox" class="pa" ${pl.active ? 'checked' : ''}> Activo</label>
          <button class="btn btn-danger btn-sm pdel" type="button" style="margin-top:22px">Borrar</button>
        </div>`).join('')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
        <button class="btn" id="save-plans" type="button">Guardar precios</button>
        <button class="btn btn-ghost" id="add-plan" type="button">+ Agregar plan</button>
      </div>
    </div>
    <div class="panel">
      <h2>Cómo se paga</h2>
      <p class="muted">Este texto lo ve la inmobiliaria cuando pide un destacado. Poné tu alias o CBU, link de Mercado Pago o lo que prefieras.</p>
      <textarea id="pay" maxlength="1000">${esc(pay || '')}</textarea>
      <button class="btn" id="save-pay" type="button" style="margin-top:10px">Guardar</button>
    </div>
    <div class="panel">
      <h2>Tu WhatsApp</h2>
      <p class="muted">Solo lo ven las inmobiliarias registradas (para avisarte de un pago o pedirte la aprobación). No aparece en la parte pública del portal.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><input id="wa" inputmode="tel" style="max-width:260px" value="${esc(wa ? String(wa).replace(/^549/, '') : '')}" placeholder="223 555-1234">
      <button class="btn" id="save-wa" type="button">Guardar</button></div>
    </div>`;

  $('#add-plan').addEventListener('click', async () => {
    const days = Number(prompt('¿Cuántos días dura el nuevo plan?', '60'));
    if (!days || days < 1) return;
    const price = Number(prompt('¿Precio en pesos?', '40000'));
    if (Number.isNaN(price) || price < 0) return;
    try { await adminSavePlan({ days, price }); toast('Plan agregado'); renderPrices(); } catch (e) { toast(e.message, 'err'); }
  });
  $('#save-plans').addEventListener('click', async () => {
    try {
      for (const row of $$('#plans .plan-row')) {
        const days = Number($('.pd', row).value); const price = Number($('.pp', row).value);
        if (!days || days < 1 || Number.isNaN(price) || price < 0) throw new Error('Revisá los días y precios.');
        await adminSavePlan({ id: Number(row.dataset.id), days, price, active: $('.pa', row).checked });
      }
      toast('Precios guardados');
    } catch (e) { toast(e.message, 'err'); }
  });
  $$('#plans .pdel').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('¿Borrar este plan?')) return;
    try { await adminDeletePlan(Number(b.closest('.plan-row').dataset.id)); renderPrices(); } catch (e) { toast(e.message, 'err'); }
  }));
  $('#save-wa').addEventListener('click', async () => {
    let n = $('#wa').value.replace(/\D/g, '').replace(/^0/, '').replace(/^54/, '').replace(/^9/, '');
    n = n.replace(/^(\d{2,4})15/, '$1');
    if (n.length < 8) { toast('Revisá el número', 'err'); return; }
    try { await adminSetSetting('contacto_whatsapp', `549${n}`); toast('WhatsApp guardado'); } catch (e) { toast(e.message, 'err'); }
  });
  $('#save-pay').addEventListener('click', async () => {
    try { await adminSetSetting('pago_instrucciones', $('#pay').value.trim()); toast('Guardado'); } catch (e) { toast(e.message, 'err'); }
  });
}

// ---------------------------------------------------------------------
// Búsquedas que dejó la gente ("¿No encontrás lo que buscás?")
// ---------------------------------------------------------------------
async function renderSearches() {
  $('#tab').innerHTML = '<div class="spinner"></div>';
  const [list, alerts] = await Promise.all([listSearchRequests(), countAlerts().catch(() => null)]);
  const sym = (c) => (c === 'USD' ? 'US$' : '$');
  $('#tab').innerHTML = `
    ${alerts != null ? `<div class="stats"><div class="stat"><b>${fmtNum(alerts)}</b><span>Alertas por mail activas</span></div></div>` : ''}
    <p class="muted">Las ven todas las inmobiliarias aprobadas en su panel. Cerrá las que ya no sirvan (spam o resueltas) para que no les aparezcan más.</p>
    <div class="table-wrap"><table>
      <thead><tr><th>Fecha</th><th>Busca</th><th>Barrios</th><th>Presupuesto</th><th>Contacto</th><th>Estado</th><th></th></tr></thead>
      <tbody>${list.map((r) => `<tr data-id="${r.id}">
        <td>${fmtDate(r.created_at)}</td>
        <td>${esc([r.type ? TIPOS[r.type] : 'Propiedad', r.rooms ? `${r.rooms}+ amb.` : '', r.operation].filter(Boolean).join(' · '))}${r.message ? `<div class="muted" style="font-size:.82rem">“${esc(r.message.slice(0, 120))}”</div>` : ''}</td>
        <td style="font-size:.88rem">${esc((r.neighborhoods || []).join(', ') || '—')}</td>
        <td>${r.budget_max ? `${sym(r.currency)} ${fmtNum(r.budget_max)}` : '—'}</td>
        <td style="font-size:.88rem">${esc(r.name)}<br>${esc(r.phone)}${r.email ? `<br>${esc(r.email)}` : ''}</td>
        <td><span class="status-pill ${r.status === 'abierta' ? 'st-activa' : 'st-vendida'}">${esc(r.status)}</span></td>
        <td>${r.status === 'abierta' ? '<button class="btn btn-ghost btn-sm close" type="button">Cerrar</button>' : ''}</td>
      </tr>`).join('') || '<tr><td colspan="7" class="muted">Todavía nadie dejó una búsqueda.</td></tr>'}</tbody>
    </table></div>`;
  $$('#tab .close').forEach((b) => b.addEventListener('click', async () => {
    try { await adminCloseSearchRequest(Number(b.closest('tr').dataset.id)); renderSearches(); } catch (e) { toast(e.message, 'err'); }
  }));
}
