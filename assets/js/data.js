// Capa de datos: habla con Supabase o, en modo demo, con datos locales.
import { CONFIG } from './config.js';
import { DEMO_AGENCIES, DEMO_PROPERTIES } from './demo-data.js';

export const DEMO = !CONFIG.supabaseUrl || !CONFIG.supabaseAnonKey;
const PUBLIC_STATUSES = ['activa', 'reservada'];
const AGENCY_FIELDS = 'id,name,slug,logo_url,whatsapp,phone,email,address,license,website,description';
const SELECT = `*, agency:agencies(${AGENCY_FIELDS})`;

let _sb = null;
async function sb() {
  if (!_sb) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    _sb = createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);
  }
  return _sb;
}
// Devuelve los datos o lanza el error. Con withCount devuelve { data, count }.
function check({ data, error, count }, withCount = false) {
  if (error) throw new Error(error.message);
  return withCount ? { data, count } : data;
}

// ---------------------------------------------------------------------
// Modo demo: datos de ejemplo + lo que cargues desde el panel (localStorage)
// ---------------------------------------------------------------------
const LS_KEY = 'lf_demo_v1';
function demoState() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(LS_KEY)); } catch { /* sin storage */ }
  return s || { user: null, agency: null, props: [], overrides: {}, nextId: 50001 };
}
function demoSave(s) { try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* sin storage */ } }
function demoAgencies() {
  const s = demoState();
  return s.agency ? [...DEMO_AGENCIES, s.agency] : DEMO_AGENCIES;
}
function demoProps() {
  const s = demoState();
  const base = DEMO_PROPERTIES.map((p) => ({ ...p, ...(s.overrides[p.id] || {}) }));
  const ags = demoAgencies();
  return [...s.props, ...base].map((p) => ({ ...p, agency: ags.find((a) => a.id === p.agency_id) || null }));
}
const demoPublic = () => demoProps().filter((p) => PUBLIC_STATUSES.includes(p.status) && p.agency?.approved);

function matches(p, f) {
  if (f.op && p.operation !== f.op) return false;
  if (f.tipo && p.type !== f.tipo) return false;
  if (f.barrio && p.neighborhood !== f.barrio) return false;
  if (f.agencia && p.agency_id !== f.agencia) return false;
  if (f.pmin || f.pmax) {
    if (p.currency !== (f.moneda || 'USD') || p.price == null) return false;
    if (f.pmin && p.price < f.pmin) return false;
    if (f.pmax && p.price > f.pmax) return false;
  }
  if (f.amb && (f.amb >= 5 ? !(p.rooms >= 5) : p.rooms !== f.amb)) return false;
  if (f.dorm && !(p.bedrooms >= f.dorm)) return false;
  if (f.banos && !(p.bathrooms >= f.banos)) return false;
  if (f.cochera && !p.garage) return false;
  if (f.credito && !p.credit_ok) return false;
  if (f.mascotas && !p.pets_ok) return false;
  if (f.mar && !p.sea_view) return false;
  if (f.cerrado && !p.gated) return false;
  if (f.cerradoNombre && p.gated_name !== f.cerradoNombre) return false;
  if (f.q) {
    const t = norm(f.q);
    const hay = norm([p.title, p.description, p.address, p.neighborhood, p.agency?.name].join(' '));
    if (!t.split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function sorter(orden) {
  switch (orden) {
    case 'precio_asc': return (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity);
    case 'precio_desc': return (a, b) => (b.price ?? -1) - (a.price ?? -1);
    case 'm2': return (a, b) => (b.covered_m2 || b.total_m2 || 0) - (a.covered_m2 || a.total_m2 || 0);
    case 'recientes': return (a, b) => b.created_at.localeCompare(a.created_at);
    default: return (a, b) => (b.featured - a.featured) || b.created_at.localeCompare(a.created_at);
  }
}

// ---------------------------------------------------------------------
// Público
// ---------------------------------------------------------------------

/** Busca propiedades. Devuelve { items, total }. */
export async function searchProperties(f = {}) {
  const size = f.size || CONFIG.pageSize;
  const page = Math.max(1, f.page || 1);
  if (DEMO) {
    const all = demoPublic().filter((p) => matches(p, f)).sort(sorter(f.orden));
    return { items: all.slice((page - 1) * size, page * size), total: all.length, all };
  }
  const c = await sb();
  let q = c.from('properties').select(SELECT, { count: 'exact' }).in('status', PUBLIC_STATUSES);
  if (f.op) q = q.eq('operation', f.op);
  if (f.tipo) q = q.eq('type', f.tipo);
  if (f.barrio) q = q.eq('neighborhood', f.barrio);
  if (f.agencia) q = q.eq('agency_id', f.agencia);
  if (f.pmin || f.pmax) {
    q = q.eq('currency', f.moneda || 'USD');
    if (f.pmin) q = q.gte('price', f.pmin);
    if (f.pmax) q = q.lte('price', f.pmax);
  }
  if (f.amb) q = f.amb >= 5 ? q.gte('rooms', 5) : q.eq('rooms', f.amb);
  if (f.dorm) q = q.gte('bedrooms', f.dorm);
  if (f.banos) q = q.gte('bathrooms', f.banos);
  if (f.cochera) q = q.eq('garage', true);
  if (f.credito) q = q.eq('credit_ok', true);
  if (f.mascotas) q = q.eq('pets_ok', true);
  if (f.mar) q = q.eq('sea_view', true);
  if (f.cerrado) q = q.eq('gated', true);
  if (f.cerradoNombre) q = q.eq('gated_name', f.cerradoNombre);
  if (f.q) {
    const t = f.q.replace(/[%,()*]/g, ' ').trim();
    if (t) q = q.or(`title.ilike.%${t}%,description.ilike.%${t}%,address.ilike.%${t}%`);
  }
  if (f.orden === 'precio_asc') q = q.order('price', { ascending: true, nullsFirst: false });
  else if (f.orden === 'precio_desc') q = q.order('price', { ascending: false, nullsFirst: false });
  else if (f.orden === 'm2') q = q.order('covered_m2', { ascending: false, nullsFirst: false });
  else if (f.orden === 'recientes') q = q.order('created_at', { ascending: false });
  else q = q.order('featured', { ascending: false }).order('created_at', { ascending: false });
  q = q.range((page - 1) * size, page * size - 1);
  const { data, count } = check(await q, true);
  return { items: data, total: count ?? data.length };
}

/** Puntos para el mapa de resultados (sin paginar, campos mínimos). */
export async function searchMapPoints(f = {}) {
  if (DEMO) return searchProperties({ ...f, size: 1000, page: 1 }).then((r) => r.all);
  const { items } = await searchProperties({ ...f, size: 500, page: 1 });
  return items;
}

export const isFeatured = (p) => !!p.featured && (!p.featured_until || new Date(p.featured_until) > new Date());

export async function getFeatured(limit = 8) {
  if (DEMO) return demoPublic().filter(isFeatured).sort(sorter()).slice(0, limit);
  const c = await sb();
  return check(await c.from('properties').select(SELECT).in('status', PUBLIC_STATUSES)
    .eq('featured', true).or(`featured_until.is.null,featured_until.gt.${new Date().toISOString()}`)
    .order('featured_until', { ascending: false, nullsFirst: true }).limit(limit));
}

export async function getLatest(limit = 8) {
  if (DEMO) return demoPublic().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
  const c = await sb();
  return check(await c.from('properties').select(SELECT).in('status', PUBLIC_STATUSES)
    .order('created_at', { ascending: false }).limit(limit));
}

export async function getProperty(id) {
  if (DEMO) return demoProps().find((p) => String(p.id) === String(id)) || null;
  const c = await sb();
  return check(await c.from('properties').select(SELECT).eq('id', id).maybeSingle());
}

export async function getSimilar(p, limit = 4) {
  const { items } = await searchProperties({ op: p.operation, tipo: p.type, size: limit + 6 });
  const same = items.filter((x) => x.id !== p.id);
  same.sort((a, b) => (b.neighborhood === p.neighborhood) - (a.neighborhood === p.neighborhood));
  return same.slice(0, limit);
}

export async function addView(id) { return trackEvent(id, 'view'); }

/** Registra una visita o una consulta (whatsapp, phone, email, share). No es crítico. */
export async function trackEvent(id, kind) {
  if (DEMO) return;
  try { const c = await sb(); await c.rpc('track_event', { pid: Number(id), p_kind: kind }); } catch { /* no crítico */ }
}

/**
 * Estadísticas de los últimos `days` días, por propiedad:
 * { [id]: { view, whatsapp, phone, email, share, consultas } } y totales en `_total`.
 * Las inmobiliarias solo ven las suyas; el administrador, todas.
 */
export async function getStats(days = 30) {
  const empty = () => ({ view: 0, whatsapp: 0, phone: 0, email: 0, share: 0, consultas: 0 });
  const out = { _total: empty() };
  if (DEMO) return out;
  const c = await sb();
  const since = new Date(Date.now() - days * 86400000).toISOString();
  for (let from = 0; ; from += 1000) {
    const rows = check(await c.from('property_events').select('property_id,kind').gte('created_at', since).range(from, from + 999));
    rows.forEach((r) => {
      const s = (out[r.property_id] ||= empty());
      s[r.kind]++; out._total[r.kind]++;
      if (['whatsapp', 'phone', 'email'].includes(r.kind)) { s.consultas++; out._total.consultas++; }
    });
    if (rows.length < 1000 || from > 50000) break;
  }
  return out;
}

/** Inmobiliarias aprobadas, con cantidad de propiedades publicadas. */
export async function listAgencies() {
  if (DEMO) {
    const props = demoPublic();
    return demoAgencies().filter((a) => a.approved)
      .map((a) => ({ ...a, count: props.filter((p) => p.agency_id === a.id).length }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  const c = await sb();
  const ags = check(await c.from('agencies').select(AGENCY_FIELDS).eq('approved', true).order('name'));
  const rows = check(await c.from('properties').select('agency_id').in('status', PUBLIC_STATUSES));
  const counts = {};
  rows.forEach((r) => { counts[r.agency_id] = (counts[r.agency_id] || 0) + 1; });
  return ags.map((a) => ({ ...a, count: counts[a.id] || 0 }));
}

export async function getAgencyBySlug(slug) {
  if (DEMO) return demoAgencies().find((a) => a.slug === slug) || null;
  const c = await sb();
  return check(await c.from('agencies').select(AGENCY_FIELDS).eq('slug', slug).maybeSingle());
}

// ---------------------------------------------------------------------
// Cuenta
// ---------------------------------------------------------------------

export async function currentUser() {
  if (DEMO) return demoState().user;
  const c = await sb();
  const { data } = await c.auth.getSession();
  return data.session?.user || null;
}

export async function signIn(email, password) {
  if (DEMO) {
    const s = demoState(); s.user = { id: 'demo-user', email }; demoSave(s); return s.user;
  }
  const c = await sb();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(traducirError(error.message));
  return data.user;
}

export async function signUp(email, password, invitation = null) {
  if (DEMO) return signIn(email, password);
  const c = await sb();
  // Con invitación: la cuenta se crea ya confirmada (sin esperar ningún mail) y entra directo.
  if (invitation) {
    const { data, error } = await c.functions.invoke('registro', { body: { code: invitation, email, password } });
    let msg = data?.error || null;
    if (error) { try { msg = (await error.context.json()).error || error.message; } catch { msg = error.message; } }
    if (msg) throw new Error(msg);
    const user = await signIn(email, password);
    return { user, needsConfirmation: false };
  }
  // La invitación viaja guardada en la cuenta y en el link de confirmación,
  // así no se pierde si el mail se abre en otro navegador o en el celular.
  const back = location.origin + location.pathname + (invitation ? `?invitacion=${encodeURIComponent(invitation)}` : '');
  const { data, error } = await c.auth.signUp({
    email, password,
    options: { emailRedirectTo: back, data: invitation ? { invitacion: invitation } : {} },
  });
  if (error) throw new Error(traducirError(error.message));
  return { user: data.user, needsConfirmation: !data.session };
}

export async function resetPassword(email) {
  if (DEMO) return;
  const c = await sb();
  const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) throw new Error(traducirError(error.message));
}

export async function updatePassword(password) {
  if (DEMO) return;
  const c = await sb();
  const { error } = await c.auth.updateUser({ password });
  if (error) throw new Error(traducirError(error.message));
}

export async function signOut() {
  if (DEMO) { const s = demoState(); s.user = null; demoSave(s); return; }
  const c = await sb();
  await c.auth.signOut();
}

function traducirError(m) {
  if (/invalid login/i.test(m)) return 'Mail o contraseña incorrectos.';
  if (/already registered/i.test(m)) return 'Ese mail ya tiene una cuenta. Iniciá sesión.';
  if (/password should be/i.test(m)) return 'La contraseña tiene que tener al menos 6 caracteres.';
  if (/email not confirmed/i.test(m)) return 'Todavía no confirmaste tu mail. Revisá tu casilla (y spam).';
  return m;
}

// ---------------------------------------------------------------------
// Panel de inmobiliaria
// ---------------------------------------------------------------------

export function slugify(s) {
  return norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'inmobiliaria';
}

export async function getMyAgency() {
  const user = await currentUser();
  if (!user) return null;
  if (DEMO) return demoState().agency;
  const c = await sb();
  return check(await c.from('agencies').select('*').eq('owner', user.id).maybeSingle());
}

export async function saveMyAgency(fields) {
  const user = await currentUser();
  if (!user) throw new Error('Tenés que iniciar sesión.');
  if (DEMO) {
    const s = demoState();
    // En demo se aprueba sola para que puedas ver tus avisos publicados.
    s.agency = { ...(s.agency || { id: 'demo-agency', created_at: new Date().toISOString() }), ...fields, approved: true, slug: s.agency?.slug || slugify(fields.name) };
    demoSave(s);
    return s.agency;
  }
  const c = await sb();
  const existing = await getMyAgency();
  if (existing) {
    return check(await c.from('agencies').update(fields).eq('id', existing.id).select().single());
  }
  let slug = slugify(fields.name);
  for (let i = 0; i < 5; i++) {
    const res = await c.from('agencies').insert({ ...fields, slug, owner: user.id }).select().single();
    if (!res.error) return res.data;
    if (!/duplicate|unique/i.test(res.error.message)) throw new Error(res.error.message);
    slug = `${slugify(fields.name)}-${Math.floor(Math.random() * 900 + 100)}`;
  }
  throw new Error('No se pudo crear la inmobiliaria. Probá con otro nombre.');
}

export async function listMyProperties() {
  const ag = await getMyAgency();
  if (!ag) return [];
  if (DEMO) return demoProps().filter((p) => p.agency_id === ag.id);
  const c = await sb();
  return check(await c.from('properties').select('*').eq('agency_id', ag.id).order('created_at', { ascending: false }));
}

export async function getMyProperty(id) {
  const all = await listMyProperties();
  return all.find((p) => String(p.id) === String(id)) || null;
}

export async function saveProperty(p) {
  const ag = await getMyAgency();
  if (!ag) throw new Error('Primero completá los datos de tu inmobiliaria.');
  const row = { ...p };
  delete row.agency; delete row.views; delete row.featured; delete row.created_at; delete row.updated_at;
  if (DEMO) {
    const s = demoState();
    if (row.id) {
      const i = s.props.findIndex((x) => x.id === row.id);
      if (i >= 0) s.props[i] = { ...s.props[i], ...row };
    } else {
      row.id = s.nextId++;
      s.props.unshift({ ...row, agency_id: ag.id, featured: false, views: 0, created_at: new Date().toISOString() });
    }
    demoSave(s);
    return row;
  }
  const c = await sb();
  if (row.id) {
    const id = row.id; delete row.id; delete row.agency_id;
    const before = check(await c.from('properties').select('photos').eq('id', id).maybeSingle());
    const saved = check(await c.from('properties').update(row).eq('id', id).select().single());
    removeUnusedPhotos((before?.photos || []).filter((u) => !(row.photos || []).includes(u)));
    return saved;
  }
  delete row.id;
  return check(await c.from('properties').insert({ ...row, agency_id: ag.id }).select().single());
}

export async function setPropertyStatus(id, status) {
  if (DEMO) {
    const s = demoState();
    const p = s.props.find((x) => x.id === id);
    if (p) p.status = status; else s.overrides[id] = { ...(s.overrides[id] || {}), status };
    demoSave(s); return;
  }
  const c = await sb();
  check(await c.from('properties').update({ status }).eq('id', id));
}

export async function deleteProperty(id) {
  if (DEMO) {
    const s = demoState(); s.props = s.props.filter((x) => x.id !== id); demoSave(s); return;
  }
  const c = await sb();
  const before = check(await c.from('properties').select('photos').eq('id', id).maybeSingle());
  check(await c.from('properties').delete().eq('id', id));
  removeUnusedPhotos(before?.photos);
}

/**
 * Borra del almacenamiento las fotos que ya no usa ningún aviso ni emprendimiento
 * (una propiedad duplicada comparte fotos con la original, por eso se revisa antes).
 * No es crítico: si falla, solo queda una foto sin usar.
 */
async function removeUnusedPhotos(urls) {
  if (DEMO || !urls?.length) return;
  try {
    const c = await sb();
    const marker = '/object/public/fotos/';
    const unused = [];
    for (const url of new Set(urls)) {
      if (!url.includes(marker)) continue;
      const [p1, d1] = await Promise.all([
        c.from('properties').select('id', { count: 'exact', head: true }).contains('photos', [url]),
        c.from('developments').select('id', { count: 'exact', head: true }).contains('photos', [url]),
      ]);
      if (!p1.error && !d1.error && !p1.count && !d1.count) unused.push(url.split(marker)[1]);
    }
    if (unused.length) await c.storage.from('fotos').remove(unused);
  } catch { /* no crítico */ }
}

/** Achica la foto en el navegador (máx. 1600 px, WebP) antes de subirla. */
export async function compressImage(file, max = 1600, quality = 0.82) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res) => canvas.toBlob((b) => res(b), 'image/webp', quality));
}

export async function uploadPhoto(file) {
  const blob = await compressImage(file);
  if (DEMO) {
    // En demo la foto queda guardada dentro del navegador (achicada).
    const small = await compressImage(file, 900, 0.7);
    return new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(small); });
  }
  const ag = await getMyAgency();
  const c = await sb();
  const path = `${ag.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const { error } = await c.storage.from('fotos').upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return c.storage.from('fotos').getPublicUrl(path).data.publicUrl;
}

// ---------------------------------------------------------------------
// Administración del portal
// ---------------------------------------------------------------------

export async function isAdmin() {
  const user = await currentUser();
  if (!user) return false;
  if (DEMO) return true;
  const c = await sb();
  const { data } = await c.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  return !!data;
}

export async function adminListAgencies() {
  if (DEMO) return demoAgencies();
  const c = await sb();
  return check(await c.from('agencies').select('*').order('approved').order('created_at', { ascending: false }));
}

export async function adminSetApproved(id, approved) {
  if (DEMO) return;
  const c = await sb();
  check(await c.from('agencies').update({ approved }).eq('id', id));
}

export async function adminListProperties() {
  if (DEMO) return demoProps();
  const c = await sb();
  return check(await c.from('properties').select('id,title,operation,type,price,currency,status,featured,featured_until,views,neighborhood,created_at,agency:agencies(name)')
    .order('created_at', { ascending: false }).limit(1000));
}

export async function adminSetFeatured(id, featured) {
  if (DEMO) {
    const s = demoState();
    const p = s.props.find((x) => x.id === id);
    if (p) p.featured = featured; else s.overrides[id] = { ...(s.overrides[id] || {}), featured };
    demoSave(s); return;
  }
  const c = await sb();
  // Destacado manual del administrador: sin vencimiento.
  check(await c.from('properties').update({ featured, featured_until: null }).eq('id', id));
}

// ---------------------------------------------------------------------
// Invitaciones
// ---------------------------------------------------------------------

/** Devuelve { agency_name, valid } o null si el código no existe. */
export async function checkInvitation(code) {
  if (!code) return null;
  if (DEMO) {
    const inv = (demoState().invites || []).find((i) => i.code === code);
    return inv ? { agency_name: inv.agency_name, valid: !inv.used_at } : null;
  }
  const c = await sb();
  const { data, error } = await c.rpc('check_invitation', { p_code: code });
  if (error) return null;
  return data?.[0] || null;
}

/** Canjea la invitación para la inmobiliaria del usuario actual (la aprueba). */
export async function redeemInvitation(code) {
  if (DEMO) {
    const s = demoState();
    const inv = (s.invites || []).find((i) => i.code === code && !i.used_at);
    if (inv) { inv.used_at = new Date().toISOString(); demoSave(s); }
    return !!inv;
  }
  const c = await sb();
  const { data, error } = await c.rpc('redeem_invitation', { p_code: code });
  if (error) throw new Error(error.message);
  return !!data;
}

export async function adminListInvitations() {
  if (DEMO) return [...(demoState().invites || [])].reverse();
  const c = await sb();
  return check(await c.from('invitations').select('*, agency:agencies(name)').order('created_at', { ascending: false }));
}

export async function adminCreateInvitation(agency_name, contact) {
  if (DEMO) {
    const s = demoState();
    const inv = { code: Math.random().toString(36).slice(2, 10), agency_name, contact, created_at: new Date().toISOString(), used_at: null };
    s.invites = [...(s.invites || []), inv]; demoSave(s); return inv;
  }
  const c = await sb();
  return check(await c.from('invitations').insert({ agency_name, contact }).select().single());
}

export async function adminDeleteInvitation(code) {
  if (DEMO) { const s = demoState(); s.invites = (s.invites || []).filter((i) => i.code !== code); demoSave(s); return; }
  const c = await sb();
  check(await c.from('invitations').delete().eq('code', code));
}

// ---------------------------------------------------------------------
// Destacados pagos
// ---------------------------------------------------------------------
const DEMO_PLANS = [{ id: 1, days: 7, price: 9000, active: true }, { id: 2, days: 15, price: 15000, active: true }, { id: 3, days: 30, price: 25000, active: true }];

export async function listPlans(all = false) {
  if (DEMO) { const s = demoState(); return (s.plans || DEMO_PLANS).filter((x) => all || x.active).sort((a, b) => a.days - b.days); }
  const c = await sb();
  let q = c.from('feature_plans').select('*').order('days');
  if (!all) q = q.eq('active', true);
  return check(await q);
}

export async function adminSavePlan(plan) {
  if (DEMO) {
    const s = demoState(); s.plans = s.plans || [...DEMO_PLANS];
    if (plan.id) s.plans = s.plans.map((x) => (x.id === plan.id ? { ...x, ...plan } : x));
    else s.plans.push({ ...plan, id: Date.now(), active: true });
    demoSave(s); return;
  }
  const c = await sb();
  if (plan.id) { const { id, ...rest } = plan; check(await c.from('feature_plans').update(rest).eq('id', id)); }
  else check(await c.from('feature_plans').insert({ days: plan.days, price: plan.price }));
}

export async function adminDeletePlan(id) {
  if (DEMO) { const s = demoState(); s.plans = (s.plans || [...DEMO_PLANS]).filter((x) => x.id !== id); demoSave(s); return; }
  const c = await sb();
  check(await c.from('feature_plans').delete().eq('id', id));
}

export async function getSetting(key) {
  if (DEMO) {
    const v = (demoState().settings || {})[key];
    if (v !== undefined) return v;
    return key === 'pago_instrucciones' ? 'Te vamos a escribir por WhatsApp con los datos para el pago. Cuando se acredite, el destacado se activa.' : '';
  }
  const c = await sb();
  const row = check(await c.from('settings').select('value').eq('key', key).maybeSingle());
  return row?.value ?? '';
}

export async function adminSetSetting(key, value) {
  if (DEMO) { const s = demoState(); s.settings = { ...(s.settings || {}), [key]: value }; demoSave(s); return; }
  const c = await sb();
  check(await c.from('settings').upsert({ key, value }));
}

export async function requestFeature(propertyId, planId) {
  if (DEMO) {
    const s = demoState(); const plan = (s.plans || DEMO_PLANS).find((x) => x.id === planId);
    s.requests = s.requests || [];
    if (s.requests.some((r) => r.property_id === propertyId && r.status === 'pendiente')) throw new Error('Ya hay un pedido pendiente para esta propiedad.');
    s.requests.unshift({ id: Date.now(), property_id: propertyId, agency_id: s.agency?.id, days: plan.days, price: plan.price, status: 'pendiente', created_at: new Date().toISOString() });
    demoSave(s); return;
  }
  const c = await sb();
  const { error } = await c.rpc('request_feature', { p_property: propertyId, p_plan: planId });
  if (error) throw new Error(error.message);
}

export async function cancelFeatureRequest(id) {
  if (DEMO) { const s = demoState(); (s.requests || []).forEach((r) => { if (r.id === id && r.status === 'pendiente') r.status = 'cancelado'; }); demoSave(s); return; }
  const c = await sb();
  const { error } = await c.rpc('cancel_feature_request', { p_request: id });
  if (error) throw new Error(error.message);
}

export async function listMyFeatureRequests() {
  if (DEMO) return demoState().requests || [];
  const ag = await getMyAgency(); if (!ag) return [];
  const c = await sb();
  return check(await c.from('feature_requests').select('*').eq('agency_id', ag.id).order('created_at', { ascending: false }).limit(200));
}

export async function adminListFeatureRequests() {
  if (DEMO) {
    const props = demoProps();
    return (demoState().requests || []).map((r) => {
      const p = props.find((x) => x.id === r.property_id);
      return { ...r, property: p ? { id: p.id, title: p.title } : null, agency: p?.agency || null };
    });
  }
  const c = await sb();
  return check(await c.from('feature_requests')
    .select('*, property:properties(id,title,featured,featured_until), agency:agencies(name,whatsapp)')
    .order('created_at', { ascending: false }).limit(300));
}

export async function adminDecideFeature(id, approve) {
  if (DEMO) {
    const s = demoState(); const r = (s.requests || []).find((x) => x.id === id);
    if (r && r.status === 'pendiente') {
      r.status = approve ? 'aprobado' : 'rechazado';
      if (approve) {
        const until = new Date(Date.now() + r.days * 86400000).toISOString(); r.ends_at = until;
        const own = s.props.find((x) => x.id === r.property_id);
        if (own) { own.featured = true; own.featured_until = until; } else s.overrides[r.property_id] = { ...(s.overrides[r.property_id] || {}), featured: true, featured_until: until };
      }
    }
    demoSave(s); return;
  }
  const c = await sb();
  const { error } = await c.rpc('decide_feature_request', { p_request: id, p_approve: approve });
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------
// Barrios cerrados
// ---------------------------------------------------------------------

/** Nombres de barrios cerrados con propiedades publicadas, y cuántas tiene cada uno. */
export async function listGatedCommunities() {
  let rows;
  if (DEMO) rows = demoPublic().filter((p) => p.gated);
  else {
    const c = await sb();
    rows = check(await c.from('properties').select('gated_name').eq('gated', true).in('status', PUBLIC_STATUSES));
  }
  const counts = {};
  rows.forEach((r) => { const n = (r.gated_name || '').trim(); if (n) counts[n] = (counts[n] || 0) + 1; });
  return Object.entries(counts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------
// Emprendimientos
// ---------------------------------------------------------------------
const DEV_SELECT = `*, agency:agencies(${AGENCY_FIELDS})`;

export async function listDevelopments({ stage, barrio, limit = 60 } = {}) {
  if (DEMO) {
    const ags = demoAgencies();
    return (demoState().devs || []).filter((d) => d.status !== 'pausado')
      .filter((d) => (!stage || d.stage === stage) && (!barrio || d.neighborhood === barrio))
      .map((d) => ({ ...d, agency: ags.find((a) => a.id === d.agency_id) }));
  }
  const c = await sb();
  let q = c.from('developments').select(DEV_SELECT).in('status', ['activo', 'vendido']);
  if (stage) q = q.eq('stage', stage);
  if (barrio) q = q.eq('neighborhood', barrio);
  return check(await q.order('featured', { ascending: false }).order('created_at', { ascending: false }).limit(limit));
}

export async function getDevelopment(id) {
  if (DEMO) { const d = (demoState().devs || []).find((x) => String(x.id) === String(id)); return d ? { ...d, agency: demoAgencies().find((a) => a.id === d.agency_id) } : null; }
  const c = await sb();
  return check(await c.from('developments').select(DEV_SELECT).eq('id', id).maybeSingle());
}

export async function getDevelopmentUnits(id) {
  if (DEMO) return demoPublic().filter((p) => String(p.development_id) === String(id));
  const c = await sb();
  return check(await c.from('properties').select(SELECT).eq('development_id', id).in('status', PUBLIC_STATUSES).order('price'));
}

export async function addDevelopmentView(id) {
  if (DEMO) return;
  try { const c = await sb(); await c.rpc('increment_development_views', { pid: Number(id) }); } catch { /* no crítico */ }
}

export async function listMyDevelopments() {
  const ag = await getMyAgency();
  if (!ag) return [];
  if (DEMO) return (demoState().devs || []).filter((d) => d.agency_id === ag.id);
  const c = await sb();
  return check(await c.from('developments').select('*').eq('agency_id', ag.id).order('created_at', { ascending: false }));
}

export async function saveDevelopment(d) {
  const ag = await getMyAgency();
  if (!ag) throw new Error('Primero completá los datos de tu inmobiliaria.');
  const row = { ...d };
  delete row.agency; delete row.views; delete row.featured; delete row.created_at; delete row.updated_at;
  if (DEMO) {
    const s = demoState(); s.devs = s.devs || [];
    if (row.id) s.devs = s.devs.map((x) => (x.id === row.id ? { ...x, ...row } : x));
    else { row.id = s.nextId++; s.devs.unshift({ ...row, agency_id: ag.id, status: row.status || 'activo', created_at: new Date().toISOString() }); }
    demoSave(s); return row;
  }
  const c = await sb();
  if (row.id) {
    const id = row.id; delete row.id; delete row.agency_id;
    const before = check(await c.from('developments').select('photos').eq('id', id).maybeSingle());
    const saved = check(await c.from('developments').update(row).eq('id', id).select().single());
    removeUnusedPhotos((before?.photos || []).filter((u) => !(row.photos || []).includes(u)));
    return saved;
  }
  delete row.id;
  return check(await c.from('developments').insert({ ...row, agency_id: ag.id }).select().single());
}

export async function deleteDevelopment(id) {
  if (DEMO) { const s = demoState(); s.devs = (s.devs || []).filter((x) => x.id !== id); demoSave(s); return; }
  const c = await sb();
  const before = check(await c.from('developments').select('photos').eq('id', id).maybeSingle());
  check(await c.from('developments').delete().eq('id', id));
  removeUnusedPhotos(before?.photos);
}

// ---------------------------------------------------------------------
// "¿No encontrás lo que buscás?"
// ---------------------------------------------------------------------
export async function createSearchRequest(r) {
  if (DEMO) { const s = demoState(); s.searches = [{ ...r, id: Date.now(), created_at: new Date().toISOString(), status: 'abierta' }, ...(s.searches || [])]; demoSave(s); return; }
  const c = await sb();
  const { error } = await c.from('search_requests').insert(r);
  if (error) throw new Error(/check/i.test(error.message) ? 'Revisá los datos que cargaste.' : error.message);
}

export async function listSearchRequests() {
  if (DEMO) return demoState().searches || [];
  const c = await sb();
  return check(await c.from('search_requests').select('*').order('created_at', { ascending: false }).limit(300));
}

export async function adminCloseSearchRequest(id) {
  if (DEMO) return;
  const c = await sb();
  check(await c.from('search_requests').update({ status: 'cerrada' }).eq('id', id));
}

/** Varias propiedades públicas por id (para favoritos). */
export async function getPropertiesByIds(ids) {
  const clean = [...new Set(ids.map(Number).filter(Boolean))].slice(0, 200);
  if (!clean.length) return [];
  if (DEMO) return demoPublic().filter((p) => clean.includes(Number(p.id)));
  const c = await sb();
  return check(await c.from('properties').select(SELECT).in('id', clean).in('status', PUBLIC_STATUSES));
}

/** Crea una alerta por mail con los filtros de la búsqueda actual. */
export async function createAlert(email, filters, label) {
  if (DEMO) return;
  const c = await sb();
  const { error } = await c.from('search_alerts').insert({ email, filters, label });
  if (error) throw new Error(/muchas alertas/.test(error.message) ? 'Ya tenés muchas alertas activas con ese mail.' : /check/i.test(error.message) ? 'Revisá el mail.' : error.message);
}

export async function countAlerts() {
  if (DEMO) return 0;
  const c = await sb();
  const { count, error } = await c.from('search_alerts').select('id', { count: 'exact', head: true }).eq('active', true);
  if (error) throw new Error(error.message);
  return count;
}

// ---------------------------------------------------------------------
// Importar de otros sistemas (función "importar" en Supabase)
// ---------------------------------------------------------------------
async function callImport(body) {
  if (DEMO) throw new Error('No disponible en modo demostración.');
  const c = await sb();
  const { data, error } = await c.functions.invoke('importar', { body });
  if (error) {
    let msg = error.message;
    try { msg = (await error.context.json()).error || msg; } catch { /* sin detalle */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}
export const importFromLink = (url) => callImport({ mode: 'link', url }).then((r) => r.data);
export const connectTokko = (key) => callImport({ mode: 'tokko', key });
export const disconnectTokko = () => callImport({ mode: 'tokko-off' });

export async function getMyIntegration() {
  if (DEMO) return null;
  const ag = await getMyAgency(); if (!ag) return null;
  const c = await sb();
  return check(await c.from('agency_integrations').select('provider,active,last_sync_at,last_result,api_key').eq('agency_id', ag.id).eq('provider', 'tokko').maybeSingle());
}

/** El administrador le genera una contraseña nueva a una inmobiliaria. Devuelve { email, password }. */
export async function adminResetAgencyPassword(agencyId) {
  if (DEMO) return { email: 'demo@ejemplo.com', password: 'demo1234' };
  const c = await sb();
  const { data, error } = await c.functions.invoke('admin-clave', { body: { agency_id: agencyId } });
  let msg = data?.error || null;
  if (error) { try { msg = (await error.context.json()).error || error.message; } catch { msg = error.message; } }
  if (msg) throw new Error(msg);
  return data;
}

export function resetDemo() { try { localStorage.removeItem(LS_KEY); } catch { /* nada */ } }
