// Datos de ejemplo para el MODO DEMO. Inmobiliarias y propiedades ficticias.
import { BARRIOS, AMENITIES } from './catalog.js';

export const DEMO_AGENCIES = [
  { id: 'a1', slug: 'costa-atlantica', name: 'Costa Atlántica Propiedades', whatsapp: '5492230000001', address: 'Av. Colón 2100', license: 'Mat. 0001', description: 'Más de 20 años en el mercado marplatense. Especialistas en departamentos frente al mar.' },
  { id: 'a2', slug: 'faro-norte', name: 'Faro Norte Inmobiliaria', whatsapp: '5492230000002', address: 'Av. Constitución 5400', license: 'Mat. 0002', description: 'Casas y terrenos en la zona norte de la ciudad.' },
  { id: 'a3', slug: 'bahia-bienes-raices', name: 'Bahía Bienes Raíces', whatsapp: '5492230000003', address: 'Güemes 2900', license: 'Mat. 0003', description: 'Atención personalizada en Güemes, Los Troncos y Playa Grande.' },
  { id: 'a4', slug: 'rambla-negocios', name: 'Rambla Negocios Inmobiliarios', whatsapp: '5492230000004', address: 'San Martín 2500', license: 'Mat. 0004', description: 'Locales, oficinas y fondos de comercio en el centro.' },
  { id: 'a5', slug: 'sierra-y-mar', name: 'Sierra & Mar', whatsapp: '5492230000005', address: 'Ruta 226 km 16', license: 'Mat. 0005', description: 'Quintas, chacras y casas en Sierra de los Padres.' },
  { id: 'a6', slug: 'brisa-inmobiliaria', name: 'Brisa Inmobiliaria', whatsapp: '5492230000006', address: 'Av. Juan B. Justo 1200', license: 'Mat. 0006', description: 'Alquileres anuales y temporarios en toda la ciudad.' },
  { id: 'a7', slug: 'torreon-propiedades', name: 'Torreón Propiedades', whatsapp: '5492230000007', address: 'Bv. Marítimo 2200', license: 'Mat. 0007', description: 'Departamentos con vista al mar y emprendimientos.' },
  { id: 'a8', slug: 'puerto-propiedades', name: 'Puerto Propiedades', whatsapp: '5492230000008', address: '12 de Octubre 3300', license: 'Mat. 0008', description: 'Zona sur, Puerto y Punta Mogotes.' },
].map((a) => ({ ...a, approved: true, logo_url: null, email: null, created_at: '2026-01-01T00:00:00Z' }));

// Generador pseudoaleatorio con semilla: los datos son siempre los mismos.
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rng(2026);
const pick = (arr) => arr[Math.floor(r() * arr.length)];
const between = (a, b) => a + r() * (b - a);
const round = (n, step) => Math.round(n / step) * step;

const CALLES = ['Güemes', 'Alem', 'Olavarría', 'Rivadavia', 'Córdoba', 'Santiago del Estero', 'La Rioja', 'Brown',
  'Falucho', 'Moreno', 'Belgrano', 'Gascón', 'Alvarado', 'Rawson', 'Libertad', 'Independencia', 'Jujuy',
  'Castelli', 'Saavedra', 'Bolívar', 'Almafuerte', 'Matheu', 'Garay', 'Colón', 'Luro'];

const ZONA_POR_TIPO = {
  departamento: ['Centro', 'Plaza Mitre', 'La Perla', 'Chauvín', 'Güemes', 'Playa Grande', 'Stella Maris', 'Varese', 'Plaza Colón', 'Punta Mogotes', 'San José'],
  casa: ['Los Troncos', 'San Carlos', 'Parque Luro', 'Constitución', 'Caisamar', 'Bosque Peralta Ramos', 'Alfar', 'Sierra de los Padres', 'Don Bosco', 'Faro Norte', 'Parque Camet'],
  ph: ['San José', 'Don Bosco', 'Chauvín', 'Güemes', 'San Carlos', 'La Perla', 'Puerto'],
  duplex: ['Constitución', 'Caisamar', 'Punta Mogotes', 'Faro Norte', 'Parque Luro'],
  local: ['Centro', 'Güemes', 'Plaza Mitre', 'Puerto', 'Constitución'],
  oficina: ['Centro', 'Plaza Mitre', 'Plaza Colón'],
  terreno: ['Bosque Peralta Ramos', 'Alfar', 'Sierra de los Padres', 'Playa Serena', 'Parque Camet', 'Faro Norte'],
  cochera: ['Centro', 'La Perla', 'Plaza Colón', 'Güemes'],
  quinta: ['Sierra de los Padres', 'Batán'],
};

const PLAN = [
  ...Array(26).fill('departamento'), ...Array(12).fill('casa'), ...Array(6).fill('ph'),
  ...Array(3).fill('duplex'), ...Array(4).fill('local'), ...Array(2).fill('oficina'),
  ...Array(4).fill('terreno'), ...Array(2).fill('cochera'), ...Array(2).fill('quinta'),
];

function build(i, type) {
  // operación según tipo
  let operation = 'venta';
  const x = r();
  if (['departamento', 'ph', 'casa', 'duplex'].includes(type)) operation = x < 0.5 ? 'venta' : x < 0.82 ? 'alquiler' : 'temporario';
  if (['local', 'oficina', 'cochera'].includes(type)) operation = x < 0.5 ? 'venta' : 'alquiler';
  if (type === 'quinta') operation = x < 0.6 ? 'venta' : 'temporario';

  const neighborhood = pick(ZONA_POR_TIPO[type]);
  const [blat, blng] = BARRIOS[neighborhood];
  const lat = +(blat + between(-0.004, 0.004)).toFixed(5);
  const lng = +(blng + between(-0.004, 0.004)).toFixed(5);

  let rooms = null, bedrooms = null, bathrooms = null, covered = null, total = null;
  if (type === 'departamento') { rooms = pick([1, 2, 2, 2, 3, 3, 4]); covered = round(rooms * between(17, 26) + 8, 1); }
  if (type === 'ph') { rooms = pick([2, 3, 3, 4]); covered = round(rooms * between(20, 28) + 10, 1); total = round(covered * between(1.2, 1.7), 1); }
  if (type === 'casa' || type === 'duplex') { rooms = pick([3, 4, 4, 5, 6]); covered = round(rooms * between(24, 38), 1); total = round(covered * between(1.6, 3.5), 1); }
  if (type === 'quinta') { rooms = pick([4, 5, 6]); covered = round(between(120, 260), 1); total = round(between(2500, 10000), 50); }
  if (type === 'local' || type === 'oficina') { covered = round(between(25, 180), 1); bathrooms = 1; }
  if (type === 'terreno') { total = round(between(300, 1200), 10); }
  if (type === 'cochera') { covered = round(between(11, 15), 1); }
  if (rooms) { bedrooms = Math.max(rooms === 1 ? 0 : rooms - 1, 0); bathrooms = rooms >= 4 ? pick([2, 2, 3]) : 1; }

  const seaView = ['departamento'].includes(type) && ['La Perla', 'Playa Grande', 'Varese', 'Stella Maris', 'Chauvín', 'Punta Mogotes'].includes(neighborhood) && r() < 0.45;
  const garage = ['casa', 'duplex', 'quinta'].includes(type) ? r() < 0.75 : type === 'departamento' ? r() < 0.3 : false;

  // precio
  let price, currency = 'USD', period = null, expenses = null;
  const m2 = covered || total || 50;
  if (operation === 'venta') {
    const usdM2 = { departamento: 1500, ph: 1150, casa: 1050, duplex: 1100, local: 1600, oficina: 1300, quinta: 900, cochera: 1300 }[type] || 1200;
    price = type === 'terreno' ? round(total * between(70, 190), 1000) : round(m2 * usdM2 * between(0.8, 1.35) * (seaView ? 1.25 : 1), 1000);
    if (type === 'departamento') expenses = round(between(45000, 160000), 1000);
  } else if (operation === 'alquiler') {
    currency = 'ARS'; period = 'mes';
    price = round(m2 * between(9000, 15000) * (seaView ? 1.2 : 1), 10000);
    if (type === 'departamento') expenses = round(between(45000, 160000), 1000);
  } else {
    currency = 'ARS'; period = pick(['dia', 'dia', 'quincena']);
    const daily = round(between(35000, 70000) * (rooms || 3) / 2 * (seaView ? 1.3 : 1), 1000);
    price = period === 'dia' ? daily : round(daily * 12, 10000);
  }

  const amenities = AMENITIES.filter(() => r() < 0.16).slice(0, 6);
  const credit_ok = operation === 'venta' && ['departamento', 'casa', 'ph', 'duplex'].includes(type) && r() < 0.45;
  const pets_ok = operation !== 'venta' && r() < 0.4;

  const tipoTxt = { departamento: 'Departamento', casa: 'Casa', ph: 'PH', duplex: 'Dúplex', local: 'Local', oficina: 'Oficina', terreno: 'Lote', cochera: 'Cochera', quinta: 'Quinta' }[type];
  const extra = seaView ? 'con vista al mar' : pick(['luminoso', 'a estrenar', 'reciclado', 'al frente', 'con patio', 'impecable', 'a metros del mar', 'excelente ubicación']);
  const title = rooms
    ? `${tipoTxt} ${rooms} ${rooms === 1 ? 'ambiente' : 'ambientes'} ${extra} en ${neighborhood}`
    : `${tipoTxt} ${m2} m² ${extra} en ${neighborhood}`;

  const description = [
    `${tipoTxt} ${extra} ubicado en ${neighborhood}, Mar del Plata.`,
    rooms ? `Cuenta con ${rooms} ambientes${bedrooms ? `, ${bedrooms} dormitorio${bedrooms > 1 ? 's' : ''}` : ''} y ${bathrooms} baño${bathrooms > 1 ? 's' : ''}.` : '',
    covered ? `Superficie cubierta de ${covered} m²${total ? ` sobre un total de ${total} m²` : ''}.` : total ? `Superficie total de ${total} m².` : '',
    garage ? 'Con cochera.' : '',
    amenities.length ? `Comodidades: ${amenities.join(', ').toLowerCase()}.` : '',
    pick(['Cerca de comercios, escuelas y transporte público.', 'Zona tranquila y residencial.', 'Ideal inversión para renta.', 'Excelente estado de conservación.', 'Muy buena luz natural durante todo el día.']),
    credit_ok ? 'Apto crédito hipotecario.' : '',
  ].filter(Boolean).join(' ');

  const agency = DEMO_AGENCIES[(i * 7 + Math.floor(r() * 3)) % DEMO_AGENCIES.length];
  const daysAgo = Math.floor(between(0, 90));

  return {
    id: 1001 + i,
    agency_id: agency.id,
    operation, type, title, description,
    price, currency, period, expenses,
    neighborhood,
    address: `${pick(CALLES)} ${Math.floor(between(1, 40)) * 100 + Math.floor(between(0, 99))}`,
    show_address: r() < 0.7,
    lat, lng,
    rooms, bedrooms, bathrooms,
    covered_m2: covered, total_m2: total,
    age: type === 'terreno' ? null : Math.floor(between(0, 45)),
    garage, credit_ok, pets_ok, sea_view: seaView,
    amenities,
    photos: [],
    status: r() < 0.08 ? 'reservada' : 'activa',
    featured: r() < 0.16,
    views: Math.floor(between(15, 900)),
    created_at: new Date(Date.UTC(2026, 10, 27) - daysAgo * 86400000 - Math.floor(r() * 86400000)).toISOString(),
  };
}

export const DEMO_PROPERTIES = PLAN.map((t, i) => build(i, t));
