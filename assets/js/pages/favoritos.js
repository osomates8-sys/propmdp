// Mis favoritos: las propiedades que la persona guardó con el corazón
import { getPropertiesByIds } from '../data.js';
import { $, card, skeletonCards, mountLayout, setMeta, getFavs, waLink, icon, shareUrl } from '../ui.js';

mountLayout('favoritos');
setMeta('Mis favoritos');

$('#app').innerHTML = `
<section class="page-hero">
  <div class="container">
    <h1>Mis favoritos</h1>
    <p>Las propiedades que guardaste con el ${icon('heart')}. Quedan guardadas en este dispositivo.</p>
  </div>
</section>
<div class="container section">
  <div class="section-head">
    <h2 id="count" style="font-size:1.2rem">Propiedades guardadas</h2>
    <a class="btn btn-wa btn-sm" id="share" target="_blank" rel="noopener" hidden>${icon('wa')} Mandar mi lista por WhatsApp</a>
  </div>
  <div class="grid" id="list">${skeletonCards(3)}</div>
</div>`;

async function load() {
  const ids = getFavs();
  if (!ids.length) {
    $('#count').textContent = 'Todavía no guardaste propiedades';
    $('#share').hidden = true;
    $('#list').innerHTML = `<div class="empty" style="grid-column:1/-1"><h2>Tocá el ${icon('heart')} en las propiedades que te gusten</h2>
      <p class="muted">Así las tenés juntas para compararlas o mandárselas a alguien.</p><a class="btn" href="buscar.html">Buscar propiedades</a></div>`;
    return;
  }
  try {
    const items = await getPropertiesByIds(ids);
    // En el orden en que se guardaron (la última primero)
    items.sort((a, b) => ids.indexOf(String(a.id)) - ids.indexOf(String(b.id)));
    const gone = ids.length - items.length;
    $('#count').textContent = `${items.length} ${items.length === 1 ? 'propiedad guardada' : 'propiedades guardadas'}`;
    $('#list').innerHTML = items.map(card).join('') +
      (gone ? `<p class="muted" style="grid-column:1/-1">${gone === 1 ? 'Una propiedad que guardaste ya no está publicada' : `${gone} propiedades que guardaste ya no están publicadas`} (se vendieron, alquilaron o se pausaron).</p>` : '');
    const msg = `Mirá estas propiedades de Mar del Plata:\n${items.slice(0, 10).map((p) => `• ${p.title}: ${shareUrl(p.id)}`).join('\n')}`;
    $('#share').href = waLink('', msg);
    $('#share').hidden = !items.length;
  } catch {
    $('#list').innerHTML = '<div class="empty" style="grid-column:1/-1"><p class="muted">No pudimos cargar tus favoritos.</p></div>';
  }
}
// Si quita un corazón desde esta página, se actualiza la lista
document.addEventListener('favs-changed', load);
load();
