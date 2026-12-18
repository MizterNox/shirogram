# Cierre de Producción · SHIROGRAM

Lista breve para activar los dos controles opcionales de apertura pública cuando dispongas de tu dominio propio y clave de Resend.

## 1. Activar alertas por correo de incidencias (Resend)

La cola privada (`private.incident_digests`), los tickets de un solo uso y la Edge Function `incident-mail` ya están desplegados en Supabase (`hfizymxlkyanxuhezpta`). Para activar los envíos reales:

```bash
supabase secrets set --project-ref hfizymxlkyanxuhezpta \
  RESEND_API_KEY="re_TU_CLAVE_AQUI" \
  INCIDENT_MAIL_ENABLED="true" \
  INCIDENT_MAIL_FROM="SHIROGRAM <incidencias@tu-dominio.com>" \
  INCIDENT_MAIL_TO="tu-correo-admin@tu-dominio.com"
```

Luego entra en **Panel Staff → Incidencias** y pulsa **Probar correo Resend** para verificar la entrega.

## 2. Dominio propio para medios en Cloudflare R2

Cuando cuentes con dominio propio (por ejemplo `media.shirogram.app`):

1. En **Cloudflare R2 → bucket `shirogram` → Settings → Custom Domains**, vincula tu subdominio `media.tu-dominio.com`.
2. Actualiza la regla CORS del bucket con `config/r2-cors.json` usando tu dominio final de Pages.
3. Actualiza el secreto `R2_PUBLIC_URL` en la Edge Function `media`:
   ```bash
   supabase secrets set --project-ref hfizymxlkyanxuhezpta \
     R2_PUBLIC_URL="https://media.tu-dominio.com"
   ```
4. En **Supabase → Authentication → URL Configuration**, añade `https://tu-dominio.com` en **Site URL** y `https://tu-dominio.com/auth/callback` en **Redirect URLs**.
5. Si usas Google OAuth, cambia la pantalla de consentimiento en Google Cloud de *Testing* a *In production* para abrir el registro a toda la comunidad.
