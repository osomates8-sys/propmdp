# Mails de Inmobiliarias MDP

Hay dos tipos de mails:

1. **Cuenta** (confirmar el mail al registrarse, cambiar la contraseña). Los manda Supabase.
2. **Alertas** ("entraron propiedades para tu búsqueda"). Los manda la función `alertas` todos los días a las 9.

## Opción A (sin dominio): una cuenta de Gmail del portal

1. Crear una cuenta de Gmail para el portal (ej: `inmobiliariasmdp@gmail.com`).
2. Activar la **verificación en dos pasos**: https://myaccount.google.com/signinoptions/twosv
3. Crear una **contraseña de aplicación**: https://myaccount.google.com/apppasswords → nombre "Portal" → copiar los 16 caracteres.
4. Supabase → **Authentication → Emails → SMTP Settings** → Enable custom SMTP:
   Host `smtp.gmail.com`, Port `465`, Username = el mail de Gmail, Password = la contraseña de aplicación,
   Sender email = el mismo mail de Gmail, Sender name `Inmobiliarias MDP`.
5. Supabase → **Edge Functions → Secrets**: `GMAIL_APP_PASSWORD` (la contraseña de aplicación). El mail del portal (`inmobiliariasmdp@gmail.com`) ya está en la función; `GMAIL_USER` solo hace falta si se cambia de cuenta.
6. Pegar las plantillas de más abajo.

Límite de Gmail: unos 500 mails por día. Cuando haya dominio propio, conviene pasar a la opción B.

## Opción B (con dominio): Resend

Gratis hasta 3.000 mails por mes y 100 por día.

## 1. Crear la cuenta de Resend (una sola vez)

1. Entrá a https://resend.com y creá una cuenta.
2. **Domains → Add Domain** → escribí `inmobiliariasmdp.com.ar`.
3. Resend te muestra 3 o 4 registros (TXT y MX). Cargalos en Cloudflare (o donde manejes el dominio), en **DNS → Add record**, tal cual aparecen. En unos minutos Resend marca el dominio como **Verified**.
4. **API Keys → Create API Key** → nombre "portal", permiso "Sending access". Copiá la clave (empieza con `re_`). Solo se muestra una vez.

## 2. Mails de cuenta (Supabase)

En Supabase → proyecto **propmdp** → **Authentication → Emails → SMTP Settings** → activar **Enable custom SMTP**:

| Campo | Valor |
|---|---|
| Sender email | `hola@inmobiliariasmdp.com.ar` |
| Sender name | `Inmobiliarias MDP` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | la clave `re_...` de Resend |

Después, en **Authentication → Rate Limits**, subí "Rate limit for sending emails" a 100 por hora.

### Plantillas (Authentication → Emails → Templates)

**Confirm signup** — Asunto: `Confirmá tu cuenta en Inmobiliarias MDP`

```html
<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#15171a">
  <p style="font-size:18px;font-weight:800">Inmobiliarias <span style="color:#ff4f2e">MDP</span></p>
  <h2>¡Bienvenido/a!</h2>
  <p>Para empezar a publicar las propiedades de tu inmobiliaria, confirmá tu mail:</p>
  <p><a href="{{ .ConfirmationURL }}" style="background:#ff4f2e;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700;display:inline-block">Confirmar mi mail</a></p>
  <p style="color:#6b6f76;font-size:13px">Si no creaste una cuenta, ignorá este mail.</p>
</div>
```

**Reset password** — Asunto: `Cambiá tu contraseña de Inmobiliarias MDP`

```html
<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#15171a">
  <p style="font-size:18px;font-weight:800">Inmobiliarias <span style="color:#ff4f2e">MDP</span></p>
  <h2>Elegí una contraseña nueva</h2>
  <p>Tocá el botón para elegir tu contraseña nueva:</p>
  <p><a href="{{ .ConfirmationURL }}" style="background:#ff4f2e;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700;display:inline-block">Cambiar contraseña</a></p>
  <p style="color:#6b6f76;font-size:13px">Si no lo pediste vos, ignorá este mail: tu contraseña sigue igual.</p>
</div>
```

**Change email address** — Asunto: `Confirmá tu mail nuevo`

```html
<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#15171a">
  <p style="font-size:18px;font-weight:800">Inmobiliarias <span style="color:#ff4f2e">MDP</span></p>
  <p>Confirmá que querés usar este mail en tu cuenta:</p>
  <p><a href="{{ .ConfirmationURL }}" style="background:#ff4f2e;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700;display:inline-block">Confirmar</a></p>
</div>
```

## 3. Alertas

En Supabase → **Edge Functions → Secrets** agregá:

| Nombre | Valor |
|---|---|
| `RESEND_API_KEY` | la clave `re_...` |
| `ALERT_FROM` | `Inmobiliarias MDP <alertas@inmobiliariasmdp.com.ar>` |
| `SITE_URL` | `https://inmobiliariasmdp.com.ar/` |

Listo: desde el día siguiente salen solas a las 9. Cada mail tiene un link para darse de baja.
