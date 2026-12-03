# Inmobiliarias MDP

Portal de **todas las inmobiliarias de Mar del Plata**, donde **cada inmobiliaria publica y administra sus propias propiedades**, y la gente busca casas, departamentos, PH, locales y terrenos en venta, alquiler y alquiler temporario.

Es un sitio estático (HTML + JavaScript, sin compilar) que usa **Supabase** como base de datos, para los usuarios y para las fotos. Se puede publicar gratis en **GitHub Pages** o **Vercel**.

## Cómo funciona

| Quién | Qué hace | Página |
|---|---|---|
| La gente que busca | Filtra por operación, tipo, barrio, precio (US$ o $), ambientes, dormitorios, baños, cochera, apto crédito, mascotas y vista al mar. Ve los resultados en lista o en mapa, abre la ficha con fotos y le escribe por WhatsApp a la inmobiliaria. | `index.html`, `buscar.html`, `propiedad.html` |
| Cada inmobiliaria | Crea su cuenta, carga sus datos (WhatsApp, matrícula, logo) y publica, edita, marca como reservada/vendida/alquilada o borra **sus** propiedades. Ve las visitas de cada aviso. | `panel.html` |
| Vos (administrador) | Generás **invitaciones** para las inmobiliarias y se las mandás por WhatsApp, aprobás a las que se registran solas, suspendés y destacás propiedades. **No cargás propiedades de nadie.** | `admin.html` |

### Invitaciones
1. En `admin.html` → *Invitaciones* ponés el nombre de la inmobiliaria y tocás **Generar invitación**.
2. Le mandás el link (`panel.html?invitacion=…`) con el botón de WhatsApp.
3. La inmobiliaria crea su cuenta desde ese link y **queda aprobada al instante**, lista para publicar.

Si una inmobiliaria se registra sin invitación, puede cargar sus propiedades, pero no se ven en el portal hasta que la apruebes.

### Secciones
- **Barrios cerrados** (`barrios-cerrados.html`): propiedades marcadas como “en barrio cerrado o country”, agrupadas por nombre del barrio.
- **Emprendimientos** (`emprendimientos.html`, `emprendimiento.html`): obras en pozo, en construcción o terminadas, con sus unidades disponibles.
- **¿No encontrás lo que buscás?** (`busco.html`): la persona deja qué busca y su WhatsApp; lo ven todas las inmobiliarias aprobadas en su panel (“Búsquedas de clientes”).

### Carga rápida de propiedades
Solo son obligatorios operación, tipo y barrio. El título se arma solo, los dormitorios se sugieren según los ambientes, la dirección se ubica en el mapa con un botón, las fotos se suben varias a la vez (y se achican solas), lo que se está cargando queda guardado si se corta, y cualquier aviso se puede **duplicar** para publicar otro parecido.

### Destacados pagos
Publicar es gratis. Si una inmobiliaria quiere más visibilidad, toca **Destacar** en su panel y elige un plan (por ejemplo 7, 15 o 30 días). El pedido te llega a `admin.html → Destacados`: le cobrás (botón de WhatsApp con el mensaje listo) y, cuando paga, tocás **Aprobar**. El aviso aparece en la portada y primero en las búsquedas con la etiqueta ⭐ Destacada, y **vence solo** al terminar el plan. Los precios y el texto de “cómo se paga” se editan en `admin.html → Precios y pago`.

### Para clientes
- **Favoritos** (♥) sin registrarse, en `favoritos.html`, con botón para mandar la lista por WhatsApp.
- **Alertas por mail**: en el buscador, "Avisame cuando entre algo así". Salen todos los días a las 9 (función `alertas`). Se activan al configurar Resend: ver `supabase/MAILS.md`.
- **Vista previa al compartir**: cada propiedad tiene un link `p/ID.html` (y cada emprendimiento `e/ID.html`) que en WhatsApp, Instagram y Facebook muestra foto, precio y título. Las genera GitHub Actions cada 30 minutos (`.github/workflows/compartir.yml`).

### Para inmobiliarias
- **Estadística de consultas**: visitas y clics en WhatsApp, teléfono, mail y compartir de cada aviso (últimos 30 días).
- **Importar** (`panel.html#importar`): desde el link de la propiedad en su web (lee los datos y copia las fotos), desde **Tokko Broker** con su clave de API (se actualiza sola cada noche) o desde una **planilla CSV**.

### Seguridad
La base de datos tiene reglas por fila (RLS): cada inmobiliaria solo puede tocar sus propias propiedades y fotos, no puede aprobarse ni destacarse sola, y el público solo ve avisos activos o reservados de inmobiliarias aprobadas.

## Modo demostración
Mientras `assets/js/config.js` no tenga los datos de Supabase, el sitio funciona con **inmobiliarias y propiedades inventadas** para que puedas probarlo. En el panel podés entrar con cualquier mail, y lo que cargues queda guardado solo en tu navegador. Al conectar Supabase el portal arranca vacío y se llena con lo que publiquen las inmobiliarias.

## Puesta en marcha

1. **Crear el proyecto en Supabase** (plan gratis) en https://supabase.com.
2. **Crear las tablas:** en *SQL Editor* pegá todo `supabase/schema.sql` y tocá *Run*. Después hacé lo mismo con `supabase/destacados.sql` `supabase/secciones.sql` y `supabase/extras.sql` (y desplegá las funciones de `supabase/functions/`).
3. **Conectar el sitio:** en *Project Settings → API* copiá la *Project URL* y la *anon public key* en `assets/js/config.js` (`supabaseUrl` y `supabaseAnonKey`). Completá también `contactWhatsapp` y `contactEmail`.
4. **Configurar el mail de registro:** en *Authentication → URL Configuration* poné la dirección del sitio publicado como *Site URL*.
5. **Hacerte administrador:** registrate en `panel.html` y después corré en el SQL Editor:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'TU-MAIL@ejemplo.com';
   ```
6. **Publicar:** en GitHub → *Settings → Pages* elegí la rama `main` y la carpeta raíz. Si tenés dominio propio, agregalo ahí.

## Archivos

```
index.html            Portada con buscador, destacadas y últimos ingresos
buscar.html           Resultados con filtros, orden, paginado y vista de mapa
propiedad.html        Ficha: galería, características, mapa, WhatsApp, similares
inmobiliarias.html    Listado de inmobiliarias
inmobiliaria.html     Página pública de cada inmobiliaria con sus propiedades
panel.html            Panel de cada inmobiliaria
admin.html            Administración del portal
assets/js/config.js   Configuración (nombre, Supabase, contacto)
assets/js/catalog.js  Tipos, operaciones, barrios y comodidades
assets/js/data.js     Acceso a datos (Supabase o demo)
assets/js/ui.js       Encabezado, pie, tarjetas y utilidades
supabase/schema.sql   Tablas, seguridad, fotos e invitaciones
```

## Próximas ideas
- Formulario de consulta que quede guardado (además de WhatsApp) y aviso por mail a la inmobiliaria.
- Favoritos y alertas de búsqueda para la gente que busca.
- Planes pagos para inmobiliarias (más destacados, estadísticas).
- Generador de flyers para redes con QR a la ficha.
- Importar propiedades desde Tokko Broker u otros CRMs.
