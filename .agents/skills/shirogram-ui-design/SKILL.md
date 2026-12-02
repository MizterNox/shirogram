---
name: shirogram-ui-design
description: Guía de interfaz, paleta oficial y mejoras progresivas de diseño UX/UI para SHIROGRAM (Shirogane Academy). Úsala al crear o rediseñar pantallas, componentes o estilos.
---

# Diseño y Evolución UX/UI · SHIROGRAM 🎐

## Paleta base y uso dinámico (gradientes, tonos y sombras)
La identidad parte de cinco familias cromáticas base, **no limitadas a colores sólidos planos**: se deben combinar con **gradientes suaves, variaciones tonales (claro/medio/profundo), transparencias y sombras con tinte azul/lavanda** manteniendo siempre contraste legible:

- **Blanco y superficies (`#FFFFFF`, `rgba(255,255,255,0.88)`):** tarjetas, barra lateral y superficies translúcidas con `backdrop-filter`.
- **Fondo y lienzo (`#F8FAFC` con velos radiales suaves):** lienzo principal con sutiles destellos celeste/lavanda sin recargar la lectura.
- **Celeste (gama `#F0F9FF`, `#E0F2FE`, `#BAE6FD`, `#7DD3FC`):** gradientes suaves en estados activos, fondos de carga, pills secundarias y brillos de enfoque.
- **Azul (gama `#3B82F6`, `#2563EB`, `#1D4ED8`, `#1E3A8A`):** gradientes direccionales en acciones primarias, marca, encabezados y sombras coloreadas (`rgba(37, 99, 235, 0.22)`).
- **Lavanda (gama `#F5F3FF`, `#EDE9FE`, `#C4B5FD`, `#8B5CF6`, `#7C3AED`):** acentos, anillos de historias, confesiones anónimas, `@menciones`, insignias y estados de foco.

## Principios para futuras mejoras de diseño
- **Identidad:** Minimalista, juvenil y elegante inspirada en Instagram, con identidad propia de Shirogane Academy mediante el emblema SVG `<ShiroMark />` y detalles discretos sin recargar la interfaz.
- **Iconografía SVG (cero emojis):** Usa siempre iconos SVG (`lucide-react` o `<ShiroMark />`) en lugar de emojis en toda la UI.
- **Profundidad y acabado:** Preferir gradientes sutiles, bordes translúcidos, sombras multicapa con tinte de marca y variaciones tonales del mismo color frente a bloques planos, cuidando el rendimiento y el contraste.
- **Responsive obligatorio:**
  - Escritorio: menú lateral fijo (`.sidebar`) + columna principal centrada.
  - Móvil: cabecera compacta + barra de navegación inferior (`.mobile-nav`) sin desbordamiento horizontal (`390×844` mínimo verificado).
- **Accesibilidad:** Contraste legible, `focus-visible` claro en lavanda (`#8B5CF6`), etiquetas `aria-label` en botones de icono y roles semánticos (`role="status"`, `role="tablist"`).
- **4 estados en toda pantalla o lista:** Carga (`<Loading />`), error (`<ErrorBox />`), vacío (`<Empty />`) y operación en curso (`disabled={busy}`).
