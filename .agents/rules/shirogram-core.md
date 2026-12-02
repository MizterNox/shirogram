---
trigger: always_on
description: Reglas permanentes de arquitectura, diseño, seguridad, anonimato y flujo de trabajo para SHIROGRAM (Shirogane Academy).
---

# Reglas del proyecto · SHIROGRAM 🎐

## 1. Identidad, Idioma y Roadmap
- **Contexto IC:** Toda la actividad social representa personajes y acontecimientos *In-Character* (IC) de **Shirogane Academy 🎐**. La interfaz y los textos visibles para el usuario deben estar siempre en **español**.
- **Roadmap obligatorio:** Consulta `docs/ROADMAP.md` antes de planificar o implementar cambios.
- **Actualización de porcentajes:** Cada vez que se complete un punto del roadmap, **actualiza automáticamente el porcentaje de la fase y el avance global** en `docs/ROADMAP.md`.
- **Entrega al cliente:** Al terminar y validar una fase con el usuario, entrega un resumen claro del **alcance realizado** listo para compartir con el cliente y regístralo en `docs/ROADMAP.md`.

## 2. Stack Tecnológico (flexible ante fallos)
- **Stack base:** React 19, Vite 7, TypeScript (`strict: true`), Tailwind CSS v4, Lucide React, React Router 7, Supabase (PostgreSQL, Auth OAuth Google/Discord, RLS, Realtime, Edge Functions) y Cloudflare (Pages, R2, Workers/Wrangler).
- **Flexibilidad controlada:** Evita dependencias innecesarias, pero **se permite proponer o adoptar una herramienta/librería alternativa si alguna del stack actual provoca un fallo, bloqueo técnico o limitación real**, explicando brevemente el motivo antes de cambiarla.

## 3. Paleta de Colores, Iconografía SVG y Diseño Evolutivo
- **Paleta base (dinámica con gradientes, tonos y sombras):**
  - Blanco y superficies: `#FFFFFF` (incluyendo transparencias con `backdrop-filter`)
  - Fondo: `#F8FAFC` (con velos radiales celeste/lavanda suaves)
  - Celeste: gama `#F0F9FF`, `#E0F2FE`, `#BAE6FD`
  - Azul: gama `#3B82F6`, `#2563EB`, `#1E3A8A`
  - Lavanda: gama `#F5F3FF`, `#EDE9FE`, `#C4B5FD`, `#8B5CF6`
- **Iconografía SVG obligatoria:** Usa siempre **iconos SVG** (`lucide-react` o componentes SVG propios como `<ShiroMark />`) en toda la interfaz; **no uses emojis** en textos visibles, botones, insignias ni encabezados.
- **Diseño en mejora continua:** El diseño visual y la UX **están abiertos a mejoras progresivas** manteniendo estética minimalista, juvenil y elegante inspirada en Instagram, con identidad propia de Shirogane Academy.
- **Requisitos de interfaz:** Menú lateral en escritorio + navegación inferior en móvil, contraste legible, navegación por teclado (`focus-visible`), `aria-label` accesibles y **4 estados obligatorios** en cada vista (carga, error, vacío y operación en curso).

## 4. Invariantes de Seguridad y Anonimato (Intocables)
- **RLS obligatorio:** Activa Row-Level Security en toda tabla nueva (pública o privada) y aplica mínimo privilegio (`revoke all` + `grant` explícito por columna/función).
- **Autorización en servidor:** Ocultar botones no es autorización. Ningún cliente puede autoasignarse `role`, `is_verified` ni `is_featured`. Toda acción privilegiada valida `is_staff()` y `is_ready()` en backend.
- **Control de sanciones:** Respeta siempre `is_muted()` (bloquea escritura/interacciones/subidas) e `is_suspended()` (bloquea lectura y escritura social) en políticas RLS y RPCs.
- **Anonimato absoluto en confesiones:** Los usuarios normales jamás deben poder inferir la identidad del autor de una confesión anónima vía `posts`, `mentions`, `activity`, consultas, URLs de R2 ni eventos Realtime. Solo staff puede consultarla vía `public.staff_author()`.
- **Secretos:** Nunca expongas `SUPABASE_SERVICE_ROLE_KEY` ni credenciales de R2 o Resend en variables `VITE_`, frontend ni commits.

## 5. Calidad, Pruebas y Commits
- Toda migración SQL va en `supabase/migrations/`, se sincroniza en `supabase/schema.sql` y agrega pruebas de seguridad en `scripts/test-database.mjs`.
- Antes de cerrar cambios ejecuta y verifica: `npm test`, `npm run test:database` y `npm run build`.
- Redacta todos los **commits en español** con mensajes claros y concisos.
- Distingue siempre entre **código implementado**, **pruebas locales ejecutadas** y **validación en entorno hospedado**.
