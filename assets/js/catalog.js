// Listas fijas del portal: operaciones, tipos, barrios y amenities.

export const OPERACIONES = {
  venta: 'Venta',
  alquiler: 'Alquiler',
  temporario: 'Temporario',
};

export const TIPOS = {
  departamento: 'Departamento',
  casa: 'Casa',
  ph: 'PH',
  duplex: 'Dúplex',
  local: 'Local',
  oficina: 'Oficina',
  terreno: 'Terreno',
  cochera: 'Cochera',
  galpon: 'Galpón / Depósito',
  quinta: 'Quinta / Chacra',
  fondo: 'Fondo de comercio',
};

export const TIPOS_PLURAL = {
  departamento: 'departamentos', casa: 'casas', ph: 'PH', duplex: 'dúplex', local: 'locales',
  oficina: 'oficinas', terreno: 'terrenos', cochera: 'cocheras', galpon: 'galpones y depósitos',
  quinta: 'quintas y chacras', fondo: 'fondos de comercio',
};

export const PERIODOS = { mes: 'por mes', quincena: 'por quincena', semana: 'por semana', dia: 'por día' };

export const ESTADOS = {
  activa: 'Activa',
  reservada: 'Reservada',
  vendida: 'Vendida',
  alquilada: 'Alquilada',
  pausada: 'Pausada',
};

// Barrios de Mar del Plata y zona, con coordenadas aproximadas del centro.
export const BARRIOS = {
  'Centro': [-38.0010, -57.5490],
  'Plaza Mitre': [-38.0035, -57.5520],
  'La Perla': [-37.9895, -57.5495],
  'Chauvín': [-38.0085, -57.5560],
  'Güemes': [-38.0140, -57.5470],
  'Los Troncos': [-38.0220, -57.5450],
  'Playa Grande': [-38.0265, -57.5345],
  'Stella Maris': [-38.0110, -57.5400],
  'Varese': [-38.0180, -57.5335],
  'Plaza Colón': [-38.0050, -57.5420],
  'San Carlos': [-37.9985, -57.5660],
  'San José': [-38.0090, -57.5690],
  'Don Bosco': [-38.0050, -57.5800],
  'Parque Luro': [-37.9860, -57.5700],
  'Constitución': [-37.9720, -57.5560],
  'Caisamar': [-37.9560, -57.5510],
  'Parque Camet': [-37.9320, -57.5400],
  'Puerto': [-38.0420, -57.5420],
  'Punta Mogotes': [-38.0700, -57.5470],
  'Alfar': [-38.0880, -57.5560],
  'Bosque Peralta Ramos': [-38.0730, -57.5780],
  'Faro Norte': [-38.0780, -57.5440],
  'Playa Serena': [-38.1050, -57.5640],
  'Sierra de los Padres': [-37.9470, -57.7800],
  'Batán': [-38.0080, -57.7090],
};

export const MDP_CENTER = [-38.0055, -57.5426];

export const AMENITIES = [
  'Balcón', 'Terraza', 'Patio', 'Jardín', 'Parrilla', 'Pileta', 'Quincho',
  'Laundry', 'Gimnasio', 'SUM', 'Ascensor', 'Portero', 'Seguridad 24 hs',
  'Calefacción central', 'Losa radiante', 'Aire acondicionado', 'Amoblado',
  'Baulera', 'Cochera cubierta', 'Apto profesional', 'Apto comercial',
];

export const ETAPAS = {
  en_pozo: 'En pozo',
  en_construccion: 'En construcción',
  terminado: 'Terminado',
};
