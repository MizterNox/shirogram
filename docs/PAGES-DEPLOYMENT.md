# Despliegue en Cloudflare Pages: validado

Sitio: https://shirogram.pages.dev
Repositorio: MizterNox/shirogram. Rama: main. Framework: React (Vite). Build: npm run build. Salida: dist. Node: 24.

## Fase 1: preparación — aprobada

Build y TypeScript aprobados. Node 24 fijado. Prebuild comprueba las variables públicas y rechaza secretos de servidor. Tres pruebas de configuración aprobadas. GitHub Actions aprobado en el commit 181dec03384279c7eaffb9515734296d8d6e164b.

## Fase 2: publicación — aprobada

Cloudflare confirmó despliegue exitoso. GitHub conectado al repositorio privado; los nuevos commits en main activan builds. Pages solo recibe VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (publishable) y NODE_VERSION. Los secretos R2/OAuth permanecen en Supabase.

## Fase 3: integración pública — aprobada

- Página HTTPS y recursos cargados.
- Rutas /publish y /u/mizternox abiertas directamente sin 404.
- Site URL fijada a https://shirogram.pages.dev.
- Callback exacto de producción y callbacks locales guardados en Supabase.
- Google OAuth completado y sesión devuelta al feed de Pages.
- Dominio Pages guardado en ALLOWED_ORIGINS de Edge Functions y en CORS R2. CORS comprobado después de recargar el panel.
- Imagen técnica subida desde Pages, verificada por Edge Function y servida desde R2 como JPEG. Se comprobó complete=true y dimensiones 16×16 en el navegador.
- Publicación visible en Inicio y Perfil. Retirada al finalizar; objeto marcado para limpieza.

## Pendiente antes del lanzamiento

Fotos complejas y límites CPU/memoria; prueba de carga; lifecycle staging/ de respaldo; dominio de imágenes de producción y revisión de audiencia Google fuera de testers. r2.dev se mantiene como endpoint de prueba con limitación de tráfico. Google, Discord, dos cuentas, normas oficiales, recorridos sociales y moderación están validados; véase TWO-ACCOUNT-VALIDATION.md. Limpieza programada comprobada en CLEANUP-VALIDATION.md.
