// Configuración general del portal.
// Mientras supabaseUrl / supabaseAnonKey estén vacíos, el sitio funciona en
// MODO DEMO con propiedades de ejemplo (y el panel guarda en el navegador).
export const CONFIG = {
  siteName: 'La Feliz Propiedades',
  tagline: 'Todas las inmobiliarias de Mar del Plata en un solo lugar',

  // Supabase → Project Settings → API
  supabaseUrl: '',
  supabaseAnonKey: '',

  // Contacto del portal (pie de página y "publicá tu inmobiliaria")
  contactWhatsapp: '',   // ej: 5492235551234
  contactEmail: '',      // ej: hola@tudominio.com.ar

  pageSize: 12,
};
