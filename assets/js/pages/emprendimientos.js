// Emprendimientos y obras nuevas
import { ETAPAS, BARRIOS } from '../catalog.js';
import { listDevelopments } from '../data.js';
import { $, $$, devCard, skeletonCards, mountLayout, setMeta, optionList } from '../ui.js';

mountLayout('emprendimientos');
setMeta('Emprendimientos y obras nuevas en Mar del Plata', 'Departamentos en pozo, en construcción y a estrenar en Mar del Plata.');

$('#app').innerHTML = `
<section class="page-hero">
  <div class="container">
    <h1>Emprendimientos y obras nuevas</h1>
    <p>Departamentos en pozo, en construcción y a estrenar, directo de las inmobiliarias de la ciudad.</p>
    <div class="seg" id="stages">
      <button type="button" data-v="">Todos</button>
      ${Object.entries(ETAPAS).map(([k, v]) => `<button type="button" data-v="${k}">${v}</button>`).join('')}
    </div>
  </div>
</section>
<div class="container section">
  <div class="section-head">
    <h2 id="count" style="font-size:1.2rem">Emprendimientos</h2>
    <select id="barrio" style="max-width:240px" aria-label="Barrio">${optionList(Object.keys(BARRIOS).sort(), '', 'Todos los barrios')}</select>
  </div>
  <div class="grid" id="list">${skeletonCards(3)}</div>
</div>`;

let stage = new URLSearchParams(location.search).get('etapa') || '';
async function load() {
  $$('#stages button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === stage)));
  $('#list').innerHTML = skeletonCards(3);
  try {
    const items = await listDevelopments({ stage: stage || undefined, barrio: $('#barrio').value || undefined });
    $('#count').textContent = `${items.length} ${items.length === 1 ? 'emprendimiento' : 'emprendimientos'}`;
    $('#list').innerHTML = items.map(devCard).join('') || `<div class="empty" style="grid-column:1/-1">
      <h2>Todavía no hay emprendimientos publicados</h2>
      <p class="muted">¿Sos inmobiliaria o desarrolladora? Publicá tu emprendimiento gratis.</p>
      <a class="btn btn-accent" href="panel.html#emprendimiento-nuevo">Publicar un emprendimiento</a></div>`;
  } catch {
    $('#list').innerHTML = '<div class="empty" style="grid-column:1/-1"><p class="muted">No pudimos cargar los emprendimientos.</p></div>';
  }
}
$$('#stages button').forEach((b) => b.addEventListener('click', () => { stage = b.dataset.v; load(); }));
$('#barrio').addEventListener('change', load);
load();
