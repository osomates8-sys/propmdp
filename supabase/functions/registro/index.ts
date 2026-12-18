// Registro con invitación: crea la cuenta ya confirmada (sin mail de confirmación),
// porque el link de invitación ya prueba que es la inmobiliaria invitada.
//   POST { code, email, password }
import { createClient } from "jsr:@supabase/supabase-js@2";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Usá POST." }, 405);
  let body: { code?: string; email?: string; password?: string } = {};
  try { body = await req.json(); } catch { /* vacío */ }
  const code = String(body.code || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!code) return json({ error: "Falta la invitación." }, 400);
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 120) return json({ error: "Revisá el mail." }, 400);
  if (password.length < 6) return json({ error: "La contraseña tiene que tener al menos 6 caracteres." }, 400);

  // La invitación tiene que existir, no estar usada y no estar reservada por otro mail
  const { data: claimed, error: cErr } = await admin.rpc("claim_invitation", { p_code: code, p_email: email });
  if (cErr) return json({ error: "No pudimos validar la invitación." }, 500);
  if (!claimed) return json({ error: "Esta invitación ya fue usada o no es válida. Pedile un link nuevo al portal." }, 400);

  const { error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { invitacion: code },
  });
  if (error) {
    await admin.rpc("unclaim_invitation", { p_code: code });
    if (/already|registered|exists/i.test(error.message)) return json({ error: "Ese mail ya tiene una cuenta. Ingresá con tu contraseña." }, 400);
    return json({ error: "No pudimos crear la cuenta. Probá de nuevo." }, 500);
  }
  return json({ ok: true });
});
