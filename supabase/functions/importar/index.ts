// Importación de propiedades desde otros sistemas.
//
//   POST { mode: "link",  url }       → lee la ficha de una propiedad en la web de la
//                                       inmobiliaria y devuelve los datos + fotos copiadas
//   POST { mode: "tokko", key }       → guarda la clave de Tokko Broker e importa todo
//   POST { mode: "tokko-sync" }       → (con x-cron-secret) actualiza todas las conexiones
import { createClient } from "jsr:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const BARRIOS = ["Centro", "Plaza Mitre", "La Perla", "Chauvín", "Güemes", "Los Troncos", "Playa Grande", "Stella Maris", "Varese", "Plaza Colón", "San Carlos", "San José", "Don Bosco", "Parque Luro", "Constitución", "Caisamar", "Parque Camet", "Puerto", "Punta Mogotes", "Alfar", "Bosque Peralta Ramos", "Faro Norte", "Playa Serena", "Sierra de los Padres", "Batán"];
const norm = (s: unknown) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const barrioOf = (s: unknown) => { const n = norm(s); if (!n) return null; return BARRIOS.find((b) => n === norm(b) || n.includes(norm(b))) || null; };
// Acepta "70.00" o 70 (formato de las API) y "1.250.000" o "32,5" (formato argentino)
const num = (v: unknown) => {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) && v > 0 ? v : null;
  const s = String(v).trim().match(/[\d.,]+/)?.[0] ?? "";
  const n = /^\d+\.\d{1,2}$/.test(s) ? Number(s) : Number(s.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const int = (v: unknown) => { const n = num(v); return n == null ? null : Math.round(n); };

function typeOf(s: unknown): string {
  const t = norm(s);
  if (/depto|departamento|monoambiente/.test(t)) return "departamento";
  if (/\bph\b/.test(t)) return "ph";
  if (/duplex|triplex/.test(t)) return "duplex";
  if (/terreno|lote/.test(t)) return "terreno";
  if (/local/.test(t)) return "local";
  if (/oficina|consultorio/.test(t)) return "oficina";
  if (/cochera|garage/.test(t)) return "cochera";
  if (/galpon|deposito|nave/.test(t)) return "galpon";
  if (/quinta|chacra|campo/.test(t)) return "quinta";
  if (/fondo de comercio/.test(t)) return "fondo";
  return "casa";
}
function opOf(s: unknown): string {
  const t = norm(s);
  if (/temporar|temporal|temporada/.test(t)) return "temporario";
  if (/alquiler|alquila|renta/.test(t)) return "alquiler";
  return "venta";
}
const TIPO_TXT: Record<string, string> = { departamento: "Departamento", casa: "Casa", ph: "PH", duplex: "Dúplex", local: "Local", oficina: "Oficina", terreno: "Terreno", cochera: "Cochera", galpon: "Galpón", quinta: "Quinta", fondo: "Fondo de comercio" };
function autoTitle(type: string, rooms: number | null, barrio: string | null) {
  return `${TIPO_TXT[type] || "Propiedad"}${rooms ? ` ${rooms} ${rooms === 1 ? "ambiente" : "ambientes"}` : ""} en ${barrio || "Mar del Plata"}`;
}
const fitTitle = (t: string) => (t.length < 5 ? `${t} — Mar del Plata` : t).slice(0, 140);

async function agencyFor(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  const userClient = createClient(URL_, ANON, { global: { headers: { Authorization: auth } } });
  const { data } = await userClient.auth.getUser();
  if (!data.user) throw new Error("Tenés que iniciar sesión.");
  const { data: ag } = await admin.from("agencies").select("id,name").eq("owner", data.user.id).maybeSingle();
  if (!ag) throw new Error("Primero completá los datos de tu inmobiliaria.");
  return ag;
}

// ---------------------------------------------------------------------
// Leer una ficha desde un link
// ---------------------------------------------------------------------
function decode(s: string) {
  return s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&aacute;/g, "á").replace(/&eacute;/g, "é").replace(/&iacute;/g, "í").replace(/&oacute;/g, "ó").replace(/&uacute;/g, "ú").replace(/&ntilde;/g, "ñ");
}
const meta = (html: string, prop: string) => {
  const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, "i"))
    || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "i"));
  return m ? decode(m[1]).trim() : "";
};
function priceOf(s: string) {
  const m = s.match(/(U\$S|US\$|USD|u\$s|U\$D|\$)\s*([\d.]{3,}(?:,\d+)?)/i);
  if (!m) return { price: null, currency: null };
  return { price: num(m[2]), currency: m[1] === "$" ? "ARS" : "USD" };
}

// Solo sitios públicos: nada de direcciones internas ni IP sueltas
function publicUrl(raw: string) {
  const u = new URL(raw);
  if (!/^https?:$/.test(u.protocol)) throw new Error("El link tiene que empezar con http o https.");
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || /^[\d.]+$/.test(h) || h.includes(":") || /(^|\.)(localhost|local|internal|supabase\.co|supabase\.in)$/.test(h)) {
    throw new Error("Ese link no es de una página pública.");
  }
  return u;
}

async function readLink(url: string) {
  const u = publicUrl(url);
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 15000);
  const r = await fetch(u, { signal: ctrl.signal, headers: { "User-Agent": "Mozilla/5.0 (compatible; InmobiliariasMDP/1.0)", "Accept-Language": "es-AR,es" } });
  clearTimeout(t);
  if (!r.ok) throw new Error(`La página respondió con error ${r.status}.`);
  const html = (await r.text()).slice(0, 2_000_000);

  // Datos estructurados (si la web los tiene)
  // deno-lint-ignore no-explicit-any
  let ld: any = {};
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1]);
      for (const x of [j, ...(Array.isArray(j) ? j : []), ...(j["@graph"] || [])]) {
        if (x && (x.offers || x.numberOfRooms || x.floorSize || /Residence|House|Apartment|RealEstate|Product|Accommodation/i.test(String(x["@type"])))) ld = { ...ld, ...x };
      }
    } catch { /* ignorar */ }
  }

  const textHtml = html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|tr|h\d|section|article|dd|dt|span)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ");
  const text = decode(textHtml).split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
  const label = (...names: string[]) => {
    for (const n of names) {
      const m = text.match(new RegExp(`^(?:${n})\\s*:\\s*(.+)$`, "im"));
      if (m && m[1].length < 120) return m[1].trim();
    }
    return "";
  };

  const ogTitle = meta(html, "og:title") || (html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "");
  const ogDesc = meta(html, "og:description") || meta(html, "description");
  const head = `${ogTitle} ${text.split("\n").slice(0, 80).join(" ")}`;

  const type = typeOf(label("Tipo de Propiedad", "Tipo de inmueble", "Tipo") || ld["@type"] || ogTitle);
  const operation = opOf(label("Tipo de Operaci[oó]n", "Operaci[oó]n") || ogTitle);
  let { price, currency } = priceOf(label("Valor", "Precio") || (ld.offers?.price ? `${ld.offers.priceCurrency === "ARS" ? "$" : "USD"} ${ld.offers.price}` : "") || ogTitle || head);
  if (ld.offers?.price && !price) { price = num(ld.offers.price); currency = ld.offers.priceCurrency === "ARS" ? "ARS" : "USD"; }
  const expenses = num(label("Expensas", "Exp\\.") || (head.match(/Exp\.?\s*\$\s*([\d.]+)/i)?.[1] ?? ""));
  const rooms = int(label("Ambientes", "Cant\\. ambientes") || ld.numberOfRooms || (head.match(/(\d+)\s*amb/i)?.[1] ?? ""));
  const bedrooms = int(label("Dormitorios", "Habitaciones"));
  const bathrooms = int(label("Ba[ñn]os"));
  const covered = num(label("Superficie Cubierta", "Sup\\. Cubierta", "Sup\\. cub\\.?") || ld.floorSize?.value);
  const total = num(label("Superficie Total", "Sup\\. Total", "Superficie del terreno"));
  const age = int(label("Antig[uü]edad"));
  const address = label("Direcci[oó]n Aprox\\.", "Direcci[oó]n", "Ubicaci[oó]n") || ld.address?.streetAddress || "";
  const neighborhood = barrioOf(label("Barrio", "Zona") || ld.address?.addressLocality) || barrioOf(ogTitle);
  const cochTxt = label("Cocheras?", "Garage");
  const garage = !!cochTxt && !/^(no|0|sin)\b/i.test(cochTxt);

  // Descripción: el bloque que sigue a "Descripción", o la del encabezado
  let description = "";
  const dm = text.match(/Descripci[oó]n[^\n]*\n([\s\S]{20,3000}?)(?:\n(?:Detalle|Caracter[ií]sticas|Ubicaci[oó]n|Contact)|$)/i);
  description = (dm ? dm[1] : (ld.description || ogDesc || "")).trim().slice(0, 4000);

  // Fotos: las de la propiedad (si el link trae un número, las que lo contienen)
  const idInUrl = url.match(/[_/-](\d{4,})[_/.-]/)?.[1];
  const imgs = [...new Set([...html.matchAll(/https?:\/\/[^"'\s()<>]+?\.(?:jpe?g|png|webp)(?:\?[^"'\s()<>]*)?/gi)].map((m) => decode(m[0])))];
  let photos = imgs.filter((s) => !/logo|icon|favicon|sprite|banner|colegio|avatar|whatsapp|placeholder/i.test(s));
  if (idInUrl && photos.some((s) => s.includes(idInUrl))) photos = photos.filter((s) => s.includes(idInUrl));
  // Si hay versiones chicas y grandes de la misma foto, quedarse con la grande
  const byName = new Map<string, string>();
  for (const s of photos) {
    const key = s.split("/").pop()!.split("?")[0];
    const prev = byName.get(key);
    if (!prev || (/\/(medium|thumb|small|chica|mini)\//i.test(prev) && !/\/(medium|thumb|small|chica|mini)\//i.test(s))) byName.set(key, s);
  }
  photos = [...byName.values()];
  const og = meta(html, "og:image");
  if (!photos.length && og) photos = [og];
  photos = photos.slice(0, 20);

  return {
    operation, type, price, currency: currency || (operation === "venta" ? "USD" : "ARS"), expenses,
    rooms, bedrooms, bathrooms, covered_m2: covered, total_m2: total, age, garage,
    address: address.slice(0, 120) || null, neighborhood,
    description: description || null,
    title: null as string | null,
    photos,
  };
}

async function copyPhotos(agencyId: string, urls: string[]) {
  const out: string[] = [];
  await Promise.all(urls.map(async (src, i) => {
    try {
      publicUrl(src);
      const r = await fetch(src, { headers: { "User-Agent": "Mozilla/5.0 (compatible; InmobiliariasMDP/1.0)" } });
      const type = r.headers.get("content-type") || "";
      if (!r.ok || !/image\/(jpeg|png|webp)/.test(type)) return;
      const buf = new Uint8Array(await r.arrayBuffer());
      if (buf.byteLength > 5 * 1024 * 1024 || buf.byteLength < 3000) return;
      const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
      const path = `${agencyId}/imp-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error } = await admin.storage.from("fotos").upload(path, buf, { contentType: type.split(";")[0], cacheControl: "31536000" });
      if (!error) out[i] = admin.storage.from("fotos").getPublicUrl(path).data.publicUrl;
    } catch { /* foto que no se pudo copiar */ }
  }));
  return out.filter(Boolean);
}

// ---------------------------------------------------------------------
// Tokko Broker
// ---------------------------------------------------------------------
// deno-lint-ignore no-explicit-any
async function tokkoAll(key: string): Promise<any[]> {
  // deno-lint-ignore no-explicit-any
  const out: any[] = [];
  for (let offset = 0; offset < 3000; offset += 50) {
    const r = await fetch(`https://www.tokkobroker.com/api/v1/property/?key=${encodeURIComponent(key)}&format=json&lang=es_ar&limit=50&offset=${offset}`);
    if (r.status === 401 || r.status === 403) throw new Error("Tokko rechazó la clave. Revisá que esté bien copiada.");
    if (!r.ok) throw new Error(`Tokko respondió con error ${r.status}.`);
    const j = await r.json();
    const objs = j.objects || [];
    out.push(...objs);
    if (objs.length < 50 || !j.meta?.next) break;
  }
  return out;
}

// deno-lint-ignore no-explicit-any
function tokkoRows(p: any, agencyId: string) {
  const type = typeOf(p.type?.name || p.type?.code);
  const neighborhood = barrioOf(p.location?.name) || barrioOf(p.location?.full_location) || null;
  const photos = (p.photos || []).filter((f: any) => !f.is_blueprint).sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))
    .map((f: any) => f.image || f.original).filter(Boolean).slice(0, 30);
  const lat = num(p.geo_lat) ? Number(p.geo_lat) : null; const lng = num(p.geo_long) ? Number(p.geo_long) : null;
  const rooms = int(p.room_amount);
  const ops = (p.operations || []).length ? p.operations : [{ operation_type: "Venta", prices: [] }];
  // deno-lint-ignore no-explicit-any
  return ops.map((o: any) => {
    const operation = opOf(o.operation_type);
    const pr = (o.prices || [])[0] || {};
    const period = operation === "venta" ? null : operation === "temporario" ? "dia" : "mes";
    return {
      agency_id: agencyId, source: "tokko", external_id: `${p.id}-${operation}`,
      operation, type,
      title: fitTitle(String(p.publication_title || autoTitle(type, rooms, neighborhood))),
      description: String(p.rich_description || p.description || "").replace(/<[^>]+>/g, "").slice(0, 5000) || null,
      price: p.web_price === false ? null : num(pr.price), currency: pr.currency === "ARS" ? "ARS" : "USD", period,
      expenses: num(p.expenses),
      neighborhood, address: p.fake_address || p.address || null, show_address: !!p.address && !p.fake_address,
      lat: lat && lat < -30 && lat > -45 ? lat : null, lng: lng && lng < -50 && lng > -70 ? lng : null,
      rooms, bedrooms: int(p.suite_amount), bathrooms: int(p.bathroom_amount),
      covered_m2: num(p.roofed_surface), total_m2: num(p.total_surface || p.surface), age: int(p.age),
      garage: (int(p.parking_lot_amount) || 0) > 0,
      photos, status: "activa",
    };
  });
}

async function tokkoSync(agencyId: string, key: string) {
  const props = await tokkoAll(key);
  const rows = props.flatMap((p) => tokkoRows(p, agencyId));
  for (let i = 0; i < rows.length; i += 50) {
    const { error } = await admin.from("properties").upsert(rows.slice(i, i + 50), { onConflict: "agency_id,source,external_id" });
    if (error) throw new Error(error.message);
  }
  // Las que ya no están en Tokko se pausan (no se borran)
  const keep = new Set(rows.map((r) => r.external_id));
  const { data: existing } = await admin.from("properties").select("id,external_id").eq("agency_id", agencyId).eq("source", "tokko").in("status", ["activa", "reservada"]);
  const gone = (existing || []).filter((e) => !keep.has(e.external_id)).map((e) => e.id);
  if (gone.length) await admin.from("properties").update({ status: "pausada" }).in("id", gone);
  const result = `${rows.length} publicaciones importadas${gone.length ? `, ${gone.length} pausadas porque ya no están en Tokko` : ""}`;
  await admin.from("agency_integrations").update({ last_sync_at: new Date().toISOString(), last_result: result }).eq("agency_id", agencyId).eq("provider", "tokko");
  return { imported: rows.length, paused: gone.length, result };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Usá POST." }, 405);
  // deno-lint-ignore no-explicit-any
  let body: any = {};
  try { body = await req.json(); } catch { /* vacío */ }
  try {
    if (body.mode === "tokko-sync") {
      const { data: ok } = await admin.rpc("import_cron_secret_ok", { p: req.headers.get("x-cron-secret") || "" });
      if (!ok) return json({ error: "No autorizado." }, 401);
      const { data: list } = await admin.from("agency_integrations").select("agency_id,api_key").eq("provider", "tokko").eq("active", true);
      const results = [];
      for (const it of list || []) {
        try { results.push((await tokkoSync(it.agency_id, it.api_key)).result); }
        catch (e) {
          const msg = `Error: ${(e as Error).message}`;
          results.push(msg);
          await admin.from("agency_integrations").update({ last_sync_at: new Date().toISOString(), last_result: msg }).eq("agency_id", it.agency_id).eq("provider", "tokko");
        }
      }
      return json({ ok: true, results });
    }

    const ag = await agencyFor(req);
    if (body.mode === "link") {
      if (!body.url || String(body.url).length > 1000) return json({ error: "Pegá el link de la propiedad." }, 400);
      const data = await readLink(String(body.url).trim());
      data.photos = await copyPhotos(ag.id, data.photos);
      return json({ ok: true, data });
    }
    if (body.mode === "tokko") {
      const key = String(body.key || "").trim();
      if (key.length < 10) return json({ error: "Pegá la clave de API de Tokko." }, 400);
      const res = await tokkoSync(ag.id, key); // si la clave no sirve, falla antes de guardarla
      await admin.from("agency_integrations").upsert({ agency_id: ag.id, provider: "tokko", api_key: key, active: true, last_sync_at: new Date().toISOString(), last_result: res.result });
      return json({ ok: true, ...res });
    }
    if (body.mode === "tokko-off") {
      await admin.from("agency_integrations").delete().eq("agency_id", ag.id).eq("provider", "tokko");
      return json({ ok: true });
    }
    return json({ error: "Modo desconocido." }, 400);
  } catch (e) {
    return json({ error: (e as Error).message || "Error inesperado." }, 400);
  }
});
