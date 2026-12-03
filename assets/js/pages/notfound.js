import { $, mountLayout, setMeta } from '../ui.js';

// Links para compartir de publicaciones recién cargadas (todavía sin su página de vista previa)
const m = location.pathname.match(/\/(p|e)\/(\d+)(\.html)?\/?$/);
if (m) location.replace(`${m[1] === 'p' ? 'propiedad' : 'emprendimiento'}.html?id=${m[2]}`);

mountLayout();
setMeta('Página no encontrada');
$('#app').innerHTML = `<div class="container section"><div class="empty">
  <h1>No encontramos esta página</h1>
  <p class="muted">Puede que el link esté mal escrito o que el aviso ya no exista.</p>
  <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
    <a class="btn" href="index.html">Ir al inicio</a>
    <a class="btn btn-ghost" href="buscar.html">Buscar propiedades</a>
  </div></div></div>`;
