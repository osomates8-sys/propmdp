// "¿No encontrás lo que buscás?": la persona deja su búsqueda y la ven todas las inmobiliarias
import { OPERACIONES, TIPOS, BARRIOS } from '../catalog.js';
import { createSearchRequest } from '../data.js';
import { $, $$, esc, mountLayout, setMeta, optionList } from '../ui.js';

mountLayout();
setMeta('¿No encontrás lo que buscás?', 'Contanos qué propiedad buscás en Mar del Plata y las inmobiliarias te contactan.');
const u = new URLSearchParams(location.search);

$('#app').innerHTML = `
<section class="page-hero">
  <div class="container">
    <h1>¿No encontrás lo que buscás?</h1>
    <p>Contanos qué necesitás. Le llega a todas las inmobiliarias del portal y te escriben las que tengan algo para vos.</p>
  </div>
</section>
<div class="container" style="max-width:720px">
  <form class="panel" id="bf" novalidate style="margin-top:-24px;position:relative">
    <div class="row">
      <div class="field"><label for="b-op">Quiero *</label><select id="b-op">${optionList({ venta: 'Comprar', alquiler: 'Alquilar', temporario: 'Alquiler temporario' }, u.get('op') || 'venta')}</select></div>
      <div class="field"><label for="b-type">Tipo de propiedad</label><select id="b-type">${optionList(TIPOS, u.get('tipo') || '', 'Cualquiera')}</select></div>
      <div class="field"><label for="b-rooms">Ambientes (mínimo)</label><select id="b-rooms">${optionList({ 1: '1', 2: '2', 3: '3', 4: '4', 5: '5 o más' }, '', 'Indistinto')}</select></div>
    </div>
    <div class="field">
      <label>Barrios que te interesan (hasta 10)</label>
      <div class="amen-checks" id="b-barrios">${Object.keys(BARRIOS).sort().map((b) => `<label class="check"><input type="checkbox" value="${esc(b)}" ${b === u.get('barrio') ? 'checked' : ''}> ${esc(b)}</label>`).join('')}</div>
    </div>
    <div class="row">
      <div class="field"><label for="b-cur">Moneda</label><select id="b-cur">${optionList({ USD: 'Dólares (US$)', ARS: 'Pesos ($)' }, 'USD')}</select></div>
      <div class="field"><label for="b-budget">Presupuesto máximo</label><input id="b-budget" type="number" min="0" inputmode="numeric" placeholder="Opcional"></div>
    </div>
    <div class="field"><label for="b-msg">Contanos más</label><textarea id="b-msg" maxlength="1000" placeholder="Ej: con patio, que acepte mascotas, cerca de un colegio, para mudarme en marzo…"></textarea></div>
    <h3 style="font-size:1rem;margin:18px 0 10px;padding-top:14px;border-top:1px solid var(--line)">Tus datos</h3>
    <div class="row">
      <div class="field"><label for="b-name">Nombre *</label><input id="b-name" autocomplete="name" maxlength="80"></div>
      <div class="field"><label for="b-phone">WhatsApp *</label><input id="b-phone" inputmode="tel" autocomplete="tel" placeholder="223 555-1234" maxlength="20"></div>
      <div class="field"><label for="b-email">Mail</label><input id="b-email" type="email" autocomplete="email" maxlength="120" placeholder="Opcional"></div>
    </div>
    <input type="text" id="b-web" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
    <p class="muted" style="font-size:.85rem">Tus datos se comparten solo con las inmobiliarias registradas en el portal, para que te contacten por esta búsqueda.</p>
    <div id="b-msgbox"></div>
    <button class="btn btn-accent btn-block" id="b-send" type="submit">Enviar mi búsqueda</button>
  </form>
</div>`;

$$('#b-barrios input').forEach((c) => c.addEventListener('change', () => {
  if ($$('#b-barrios input:checked').length > 10) { c.checked = false; }
}));
$('#b-op').addEventListener('change', () => { $('#b-cur').value = $('#b-op').value === 'venta' ? 'USD' : 'ARS'; });

$('#bf').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = (m) => { $('#b-msgbox').innerHTML = `<div class="notice notice-err">${m}</div>`; };
  if ($('#b-web').value) return; // bot
  const name = $('#b-name').value.trim();
  const phone = $('#b-phone').value.replace(/[^\d+]/g, '');
  if (name.length < 2) return err('Escribí tu nombre.');
  if (phone.replace(/\D/g, '').length < 8) return err('Escribí un WhatsApp válido, con característica.');
  const budget = Number($('#b-budget').value) || null;
  const data = {
    name, phone,
    email: $('#b-email').value.trim() || null,
    operation: $('#b-op').value,
    type: $('#b-type').value || null,
    rooms: Number($('#b-rooms').value) || null,
    neighborhoods: $$('#b-barrios input:checked').map((c) => c.value),
    budget_max: budget,
    currency: budget ? $('#b-cur').value : null,
    message: $('#b-msg').value.trim() || null,
  };
  const b = $('#b-send');
  b.disabled = true; b.textContent = 'Enviando…';
  try {
    await createSearchRequest(data);
    $('#bf').innerHTML = `<div style="text-align:center;padding:20px 0">
      <h2>¡Listo, ${esc(name.split(' ')[0])}!</h2>
      <p class="muted">Tu búsqueda ya les llegó a las inmobiliarias. Las que tengan algo para ${esc(OPERACIONES[data.operation].toLowerCase())} te van a escribir al ${esc(phone)}.</p>
      <a class="btn" href="buscar.html?op=${esc(data.operation)}">Mientras tanto, ver propiedades</a></div>`;
  } catch (ex) {
    err(esc(ex.message)); b.disabled = false; b.textContent = 'Enviar mi búsqueda';
  }
});
