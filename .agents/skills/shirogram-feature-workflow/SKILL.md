---
name: shirogram-feature-workflow
description: Procedimiento paso a paso para implementar bloques y fases del roadmap de SHIROGRAM (Fase 2, Fase 3 Stories/Direct, Fase 4 News/Anuario), actualizar porcentajes y redactar el alcance para el cliente.
---

# Flujo de Implementación por Fases · SHIROGRAM

Usa esta skill cada vez que vayas a construir una nueva función o avanzar en una fase de `docs/ROADMAP.md`.

## Pasos obligatorios

1. **Leer el estado actual:** Abre `docs/ROADMAP.md` y confirma qué fase y subtareas están pendientes.
2. **Diseño técnico breve:**
   - Define tablas/columnas/índices/RLS necesarios (carga también la skill `shirogram-db-security`).
   - Si involucra imágenes/archivos, revisa la skill `shirogram-media-r2`.
   - Si involucra mejoras visuales/UX, revisa la skill `shirogram-ui-design`.
   - Si alguna herramienta del stack actual provoca un fallo o bloqueo, propón una alternativa justificada antes de continuar.
3. **Implementación:**
   - Crea la migración SQL en `supabase/migrations/<timestamp>_<nombre>.sql` y sincronízala en `supabase/schema.sql`.
   - Implementa la lógica de dominio en `src/lib/domain.ts` y la UI en `src/pages.tsx` / `src/components/` con los 4 estados (carga, error, vacío, en curso).
4. **Pruebas y compilación:**
   - Agrega pruebas unitarias en `src/lib/*.node-test.ts`.
   - Agrega pruebas de seguridad/RLS en `scripts/test-database.mjs` (PGlite).
   - Ejecuta `npm test`, `npm run test:database` y `npm run build`.
5. **Actualizar porcentajes en `docs/ROADMAP.md`:**
   - Marca los ítems completados con `[x]`.
   - Recalcula y actualiza el **% de la fase** y el **% de avance global** en la tabla superior.
6. **Validación y entrega al cliente:**
   - Presenta al usuario lo implementado (distinguiendo local vs. hospedado) y espera su validación.
   - Una vez validada la fase, redacta el bloque **Alcance realizado** en lenguaje claro para el cliente y guárdalo en `docs/ROADMAP.md`.
   - Realiza los commits correspondientes en español.
