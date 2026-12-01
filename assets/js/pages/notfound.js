import { $, mountLayout, setMeta } from '../ui.js';

mountLayout();
setMeta('Página no encontrada');
$('#app').innerHTML = `<div class="container section"><div class="empty">
  <h1>No encontramos esta página</h1>
  <p class="muted">Puede que el link esté mal escrito o que el aviso ya no exista.</p>
  <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
    <a class="btn" href="index.html">Ir al inicio</a>
    <a class="btn btn-ghost" href="buscar.html">Buscar propiedades</a>
  </div></div></div>`;
