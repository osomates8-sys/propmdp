// Alertas por mail: cada mañana manda a cada persona las propiedades nuevas que
// coinciden con su búsqueda. También atiende el link "darme de baja".
//
//   GET  ?baja=<token>                → desactiva la alerta
//   POST (header x-cron-secret)       → procesa y envía (lo llama pg_cron)
//
// Para enviar necesita el secreto RESEND_API_KEY (cuenta gratis en resend.com) y,
// opcionalmente, ALERT_FROM (ej: "Inmobiliarias MDP <alertas@inmobiliariasmdp.com.ar>")
// y SITE_URL (ej: "https://inmobiliariasmdp.com.ar/").
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = (Deno.env.get("SITE_URL") || "https://osomates8-sys.github.io/propmdp/").replace(/\/?$/, "/");
const FROM = Deno.env.get("ALERT_FROM") || "Inmobiliarias MDP <onboarding@resend.dev>";
const RESEND = Deno.env.get("RESEND_API_KEY") || "";

const TIPOS: Record<string, string> = { departamento: "Departamento", casa: "Casa", ph: "PH", duplex: "Dúplex", local: "Local", oficina: "Oficina", terreno: "Terreno", cochera: "Cochera", galpon: "Galpón", quinta: "Quinta", fondo: "Fondo de comercio" };
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const nf = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const money = (v: number | null, cur: string) => (v == null ? "Consultar" : `${cur === "USD" ? "US$" : "$"} ${nf.format(v)}`);
const text = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

// deno-lint-ignore no-explicit-any
function matching(f: any, since: string) {
  let q = sb.from("properties")
    .select("id,title,price,currency,period,neighborhood,rooms,covered_m2,photos,operation,type,agency:agencies!inner(name,approved)")
    .in("status", ["activa", "reservada"]).eq("agency.approved", true).gt("created_at", since);
  if (f.op) q = q.eq("operation", f.op);
  if (f.tipo) q = q.eq("type", f.tipo);
  if (f.barrio) q = q.eq("neighborhood", f.barrio);
  if (f.pmin || f.pmax) {
    q = q.eq("currency", f.moneda || "USD");
    if (f.pmin) q = q.gte("price", f.pmin);
    if (f.pmax) q = q.lte("price", f.pmax);
  }
  if (f.amb) q = f.amb >= 5 ? q.gte("rooms", 5) : q.eq("rooms", f.amb);
  if (f.dorm) q = q.gte("bedrooms", f.dorm);
  if (f.banos) q = q.gte("bathrooms", f.banos);
  if (f.cochera) q = q.eq("garage", true);
  if (f.credito) q = q.eq("credit_ok", true);
  if (f.mascotas) q = q.eq("pets_ok", true);
  if (f.mar) q = q.eq("sea_view", true);
  if (f.cerrado) q = q.eq("gated", true);
  return q.order("created_at", { ascending: false }).limit(12);
}

// deno-lint-ignore no-explicit-any
function emailHtml(alert: any, props: any[]) {
  const params = new URLSearchParams(Object.entries(alert.filters || {}).map(([k, v]) => [k, v === true ? "1" : String(v)]));
  const items = props.map((p) => `
    <tr><td style="padding:12px 0;border-bottom:1px solid #eee">
      <a href="${SITE}p/${p.id}.html" style="text-decoration:none;color:#15171a">
        ${p.photos?.[0] ? `<img src="${esc(p.photos[0])}" width="560" style="width:100%;max-width:560px;border-radius:10px;display:block;margin-bottom:8px" alt="">` : ""}
        <div style="font-size:20px;font-weight:800">${esc(money(p.price, p.currency))}</div>
        <div style="font-size:16px;font-weight:600;margin:2px 0">${esc(p.title)}</div>
        <div style="color:#6b6f76;font-size:14px">${esc([TIPOS[p.type], p.rooms ? `${p.rooms} amb.` : "", p.neighborhood, p.agency?.name].filter(Boolean).join(" · "))}</div>
      </a></td></tr>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#fafaf7;font-family:Arial,Helvetica,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
  <table width="100%" style="max-width:600px;background:#fff;border-radius:14px;padding:24px" cellpadding="0" cellspacing="0">
    <tr><td style="font-size:18px;font-weight:800;color:#15171a">Inmobiliarias <span style="color:#ff4f2e">MDP</span></td></tr>
    <tr><td style="padding:16px 0 4px;font-size:22px;font-weight:800;color:#15171a">${props.length === 1 ? "Entró una propiedad" : `Entraron ${props.length} propiedades`} para tu búsqueda</td></tr>
    <tr><td style="color:#6b6f76;font-size:14px;padding-bottom:8px">${esc(alert.label || "Tu alerta")}</td></tr>
    ${items}
    <tr><td style="padding:18px 0"><a href="${SITE}buscar.html?${params}" style="background:#ff4f2e;color:#fff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:700;display:inline-block">Ver todas las propiedades</a></td></tr>
    <tr><td style="color:#9a9da3;font-size:12px;padding-top:8px">Recibís este mail porque creaste una alerta en Inmobiliarias MDP.
      <a href="${Deno.env.get("SUPABASE_URL")}/functions/v1/alertas?baja=${alert.token}" style="color:#9a9da3">Darme de baja</a></td></tr>
  </table></td></tr></table></body></html>`;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // Baja con un clic
  const baja = url.searchParams.get("baja");
  if (req.method === "GET" && baja) {
    if (!/^[0-9a-f-]{36}$/i.test(baja)) return text("Link inválido.", 400);
    await sb.from("search_alerts").update({ active: false }).eq("token", baja);
    return text("Listo, ya no vas a recibir esta alerta de Inmobiliarias MDP.");
  }

  // Envío programado
  if (req.method !== "POST") return text("Inmobiliarias MDP · alertas");
  const { data: ok } = await sb.rpc("alert_cron_secret_ok", { p: req.headers.get("x-cron-secret") || "" });
  if (!ok) return text("No autorizado.", 401);
  if (!RESEND) return text("Falta configurar el proveedor de correo (RESEND_API_KEY). No se envió nada.", 503);

  const { data: alerts, error } = await sb.from("search_alerts").select("*").eq("active", true).limit(2000);
  if (error) return text(error.message, 500);
  let sent = 0; let failed = 0;
  for (const a of alerts || []) {
    const { data: props } = await matching(a.filters || {}, a.last_sent_at);
    if (!props?.length) continue;
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM, to: [a.email],
        subject: props.length === 1 ? `Nueva propiedad: ${props[0].title}` : `${props.length} propiedades nuevas para tu búsqueda`,
        html: emailHtml(a, props),
        headers: { "List-Unsubscribe": `<${Deno.env.get("SUPABASE_URL")}/functions/v1/alertas?baja=${a.token}>` },
      }),
    });
    if (r.ok) {
      sent++;
      await sb.from("search_alerts").update({ last_sent_at: new Date().toISOString(), sent_count: (a.sent_count || 0) + 1 }).eq("id", a.id);
    } else failed++;
  }
  return text(`Alertas: ${alerts?.length || 0} activas, ${sent} mails enviados, ${failed} con error.`);
});
