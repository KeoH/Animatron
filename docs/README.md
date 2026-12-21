# Animatron — Documentación y Catálogo Funcional

Sitio de documentación construido con **Astro + Starlight** que recopila la especificación funcional, comparativa con **Spine 2D** y **Spriter**, arquitectura y hoja de ruta por fases para **Animatron**.

## Comandos Rápidos

Ejecuta estos comandos desde el directorio `docs/`:

| Comando | Acción |
| :--- | :--- |
| `pnpm install` | Instala las dependencias |
| `pnpm dev` | Inicia el servidor de desarrollo local en `http://localhost:4321` |
| `pnpm build` | Compila el sitio estático e indexa la búsqueda (Pagefind) en `./dist/` |
| `pnpm preview` | Previsualiza la compilación de producción localmente |

## Estructura del Catálogo (`src/content/docs/`)

- `vision/` — Comparativa técnica Spine vs Spriter y Hoja de Ruta incremental (`MVP`, `Fase 2`, `Fase 3 / Pro`).
- `rigging/` — Jerarquía de huesos, modos de herencia, Slots/Attachments, Mallas 2D (Pesos + FFD), IK, Constraints y Físicas en tiempo real.
- `animacion/` — Dopesheet, Graph Editor Bézier, Onion Skinning, Blending multicapa, Eventos y Etiquetas de estado.
- `assets/` — Skins combinables (*Mix-and-Match*), *Character Maps*, *Tint Black*, importadores PSD/Aseprite y Texture Packer integrado.
- `editor/` — Viewport GPU, herramientas de posado directo, sincronización de Audio con *waveform* y referencias visuales.
- `exportacion/` — Formatos JSON (Git-friendly) y Binario, Spritesheets/Vídeo, CLI headless y arquitectura de Runtimes para motores (`animatron-core`).
