// Configuración general del portal.
// Mientras supabaseUrl / supabaseAnonKey estén vacíos, el sitio funciona en
// MODO DEMO con propiedades de ejemplo (y el panel guarda en el navegador).
export const CONFIG = {
  siteName: 'Inmobiliarias MDP',
  tagline: 'Todas las inmobiliarias de Mar del Plata en un solo lugar',

  // Supabase → Project Settings → API
  supabaseUrl: 'https://avmugxxdgiiwkcpgflgz.supabase.co',
  // Clave pública (anon): es segura en el navegador, la seguridad la dan las reglas RLS.
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF2bXVneHhkZ2lpd2tjcGdmbGd6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MDMyMDUsImV4cCI6MjExMTM3OTIwNX0.UxZwEo4me8Q3LHRXxwNMP5ZA37B2Lxe1dC2mttBukUA',

  // Mail público del portal (opcional, se muestra en el pie de página).
  // El WhatsApp del administrador NO va acá: está en la base de datos y
  // solo lo ven las inmobiliarias registradas (admin.html → Precios y pago).
  contactEmail: 'inmobiliariasmdp@gmail.com',

  pageSize: 12,
};
