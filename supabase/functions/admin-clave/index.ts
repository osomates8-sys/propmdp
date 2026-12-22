// El administrador le da una contraseña nueva a una inmobiliaria (por si se la olvidó),
// sin depender de mails. Devuelve la contraseña para mandársela por WhatsApp.
//   POST { agency_id }  (solo administradores)
import { createClient } from "jsr:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Contraseña fácil de dictar: sin letras que se confunden (l, 1, O, 0)
function newPassword() {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Usá POST." }, 405);
  const userClient = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: u } = await userClient.auth.getUser();
  if (!u.user) return json({ error: "Tenés que iniciar sesión." }, 401);
  const { data: isAdmin } = await admin.from("admins").select("user_id").eq("user_id", u.user.id).maybeSingle();
  if (!isAdmin) return json({ error: "Solo el administrador del portal." }, 403);

  let body: { agency_id?: string } = {};
  try { body = await req.json(); } catch { /* vacío */ }
  const { data: ag } = await admin.from("agencies").select("owner,name").eq("id", String(body.agency_id || "")).maybeSingle();
  if (!ag) return json({ error: "No encontramos esa inmobiliaria." }, 404);
  if (ag.owner === u.user.id) return json({ error: "Esta es tu propia cuenta." }, 400);

  const password = newPassword();
  const { data: target, error } = await admin.auth.admin.updateUserById(ag.owner, { password });
  if (error) return json({ error: "No se pudo cambiar la contraseña." }, 500);
  return json({ ok: true, email: target.user?.email, password });
});
