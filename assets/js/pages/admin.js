// Administración del portal (solo para vos): invitar inmobiliarias,
// aprobar las que se registran solas y destacar propiedades.
import { CONFIG } from '../config.js';
import { OPERACIONES, ESTADOS } from '../catalog.js';
import {
  DEMO, currentUser, isAdmin, adminListAgencies, adminSetApproved, adminListProperties, adminSetFeatured,
  adminListInvitations, adminCreateInvitation, adminDeleteInvitation,
} from '../data.js';
import { $, $$, esc, mountLayout, fmtPrice, fmtNum, toast, setMeta, waLink, propUrl } from '../ui.js';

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
      <button role="tab" data-t="inv" aria-selected="true">Invitaciones</button>
      <button role="tab" data-t="ags" aria-selected="false">Inmobiliarias</button>
      <button role="tab" data-t="props" aria-selected="false">Propiedades</button>
    </div>
    <div id="tab"></div>
  </div>`;
  const tabs = { inv: renderInvites, ags: renderAgencies, props: renderProps };
  $$('[role=tab]').forEach((t) => t.addEventListener('click', () => {
    $$('[role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    tabs[t.dataset.t]();
  }));
  renderInvites();
}

const panelUrl = () => new URL('panel.html', location.href).href;
const inviteUrl = (code) => `${panelUrl()}?invitacion=${encodeURIComponent(code)}`;
const inviteMsg = (inv) => `Hola${inv.agency_name ? ` ${inv.agency_name}` : ''}! Te invito a publicar tus propiedades gratis en ${CONFIG.siteName}, el portal de todas las inmobiliarias de Mar del Plata. Creá tu cuenta desde este link y empezá a cargar:\n${inviteUrl(inv.code)}`;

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
  paint().catch((e) => toast(e.message, 'err'));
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
          </div></td>
        </tr>`).join('') || '<tr><td colspan="5" class="muted">Todavía no hay inmobiliarias registradas.</td></tr>'}</tbody>
    </table></div>`;
  $$('#tab .tog').forEach((b) => b.addEventListener('click', async () => {
    const on = b.dataset.v === '1';
    if (!on && !confirm('Al suspenderla, sus propiedades dejan de verse en el portal. ¿Seguir?')) return;
    try { await adminSetApproved(b.closest('tr').dataset.id, on); toast(on ? 'Inmobiliaria aprobada' : 'Inmobiliaria suspendida'); renderAgencies(); } catch (e) { toast(e.message, 'err'); }
  }));
}

async function renderProps() {
  $('#tab').innerHTML = '<div class="spinner"></div>';
  const props = await adminListProperties();
  $('#tab').innerHTML = `
    <p class="muted">Las propiedades las carga cada inmobiliaria. Desde acá solo podés destacarlas (aparecen primero y en la portada).</p>
    <div class="field" style="max-width:320px"><input id="pq" type="search" placeholder="Buscar por título, barrio o inmobiliaria"></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Propiedad</th><th>Inmobiliaria</th><th>Precio</th><th>Estado</th><th>Visitas</th><th>Destacada</th></tr></thead>
      <tbody id="prows">${props.map((p) => `
        <tr data-id="${esc(p.id)}" data-q="${esc(`${p.title} ${p.neighborhood || ''} ${p.agency?.name || ''}`.toLowerCase())}">
          <td><a href="${propUrl(p)}" target="_blank">${esc(p.title)}</a><div class="muted" style="font-size:.8rem">${esc(OPERACIONES[p.operation])} · Cód. ${esc(p.id)}</div></td>
          <td>${esc(p.agency?.name || '')}</td>
          <td style="white-space:nowrap">${esc(fmtPrice(p))}</td>
          <td>${esc(ESTADOS[p.status])}</td>
          <td>${fmtNum(p.views || 0)}</td>
          <td><input type="checkbox" class="feat" ${p.featured ? 'checked' : ''} aria-label="Destacada" style="width:20px;height:20px;min-height:0"></td>
        </tr>`).join('') || '<tr><td colspan="6" class="muted">Todavía no hay propiedades.</td></tr>'}</tbody>
    </table></div>`;
  $('#pq').addEventListener('input', (e) => { const q = e.target.value.toLowerCase(); $$('#prows tr').forEach((tr) => { tr.hidden = q && !tr.dataset.q?.includes(q); }); });
  $$('#prows .feat').forEach((c) => c.addEventListener('change', async () => {
    try { await adminSetFeatured(Number(c.closest('tr').dataset.id), c.checked); toast(c.checked ? 'Destacada' : 'Ya no está destacada'); } catch (e) { toast(e.message, 'err'); c.checked = !c.checked; }
  }));
}
