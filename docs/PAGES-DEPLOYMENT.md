# Fase de despliegue en Cloudflare Pages

## Preparación validada

- Build de producción y TypeScript aprobados.
- Node 24 fijado en .node-version.
- La comprobación prebuild exige URL Supabase HTTPS y clave pública publishable/anon. Rechaza claves secretas.
- CI recibe únicamente la URL y la clave pública del frontend. Ningún secreto R2, OAuth o service_role se incluye en Pages ni en los artefactos del navegador.

## Configuración de Pages

Repositorio: MizterNox/shirogram. Rama: main. Framework: React (Vite). Comando: npm run build. Salida: dist. Node: 24.

Variables de compilación: VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (clave pública).

## Validación tras publicar

- Comprobar HTTPS y carga de assets.
- Abrir rutas profundas directamente: /publish y /u/mizternox.
- Fijar Site URL y callback exacto del frontend en Supabase.
- Añadir el dominio de Pages a ALLOWED_ORIGINS en Edge Function y a CORS de R2.
- Añadir el origen de Pages en la aplicación OAuth de Google si corresponde.
- Probar acceso y subida desde el dominio definitivo.

Estado: preparación local aprobada; proyecto Pages y URL de producción todavía pendientes.
