---
name: shirogram-ui-design
description: Guía de interfaz, paleta oficial y mejoras progresivas de diseño UX/UI para SHIROGRAM (Shirogane Academy). Úsala al crear o rediseñar pantallas, componentes o estilos.
---

# Diseño y Evolución UX/UI · SHIROGRAM 🎐

## Paleta oficial (mantener)
- **Blanco:** `#FFFFFF` (tarjetas, barra lateral, superficies limpias)
- **Fondo:** `#F8FAFC` (lienzo principal)
- **Celeste:** `#BAE6FD` y `#E0F2FE` (destacados suaves, estados activos, pills secundarias)
- **Azul:** `#1E3A8A` y `#2563EB` (marca, encabezados, enlaces y acciones primarias)
- **Lavanda:** `#C4B5FD` y `#8B5CF6` (insignias, etiquetas de club/pandilla, `@menciones`, estados de foco)

## Principios para futuras mejoras de diseño
- **Identidad:** Minimalista, juvenil y elegante inspirada en Instagram, con identidad propia de Shirogane Academy y guiños discretos `🎐` sin recargar la interfaz.
- **Evolución abierta:** Puedes proponer mejoras visuales (microinteracciones, espaciado, jerarquía tipográfica, tarjetas más limpias, transiciones suaves) siempre respetando la paleta oficial y el rendimiento.
- **Responsive obligatorio:**
  - Escritorio: menú lateral fijo (`.sidebar`) + columna principal centrada.
  - Móvil: cabecera compacta + barra de navegación inferior (`.mobile-nav`) sin desbordamiento horizontal (`390×844` mínimo verificado).
- **Accesibilidad:** Contraste legible, `focus-visible` claro en lavanda (`#8B5CF6`), etiquetas `aria-label` en botones de icono y roles semánticos (`role="status"`, `role="tablist"`).
- **4 estados en toda pantalla o lista:** Carga (`<Loading />`), error (`<ErrorBox />`), vacío (`<Empty />`) y operación en curso (`disabled={busy}`).
