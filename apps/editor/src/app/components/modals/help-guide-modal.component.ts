import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  signal,
  viewChild,
} from '@angular/core';

export type HelpIconName =
  | 'rocket'
  | 'layout'
  | 'viewport'
  | 'bones'
  | 'inherit'
  | 'layers'
  | 'timeline'
  | 'file';

export interface HelpShortcutItem {
  keys: string;
  label: string;
}

export interface HelpFeatureCard {
  title: string;
  summary: string;
  details: string[];
  shortcuts?: HelpShortcutItem[];
}

export interface HelpSection {
  id: string;
  number: string;
  title: string;
  shortTitle: string;
  icon: HelpIconName;
  intro: string;
  cards: HelpFeatureCard[];
  workflowTitle: string;
  workflowSteps: string[];
  tips: string[];
}

interface FilteredSectionResult {
  section: HelpSection;
  cards: HelpFeatureCard[];
  matchesIntroOrWorkflow: boolean;
  matchCount: number;
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const HELP_SECTIONS: readonly HelpSection[] = [
  {
    id: 'getting-started',
    number: '01',
    title: 'Primeros Pasos y Proyectos',
    shortTitle: 'Primeros Pasos',
    icon: 'rocket',
    intro:
      'Animatron es un estudio de animación esquelética 2D orientado a videojuegos. Al abrir la aplicación aparece la pantalla de inicio para crear un proyecto nuevo, reabrir borradores o archivos recientes, abrir un .animproj existente o explorar el rig de ejemplo DemoHero.',
    cards: [
      {
        title: 'Pantalla de inicio y plantillas',
        summary: 'Empieza limpio con un esqueleto vacío o un rig básico sin cargar la demo automáticamente.',
        details: [
          'Esqueleto vacío crea un único hueso root en el origen (0, 0) listo para construir tu personaje desde cero.',
          'Rig básico añade una jerarquía inicial de 4 huesos (root → pelvis → torso → head) con head configurado en modo NoScale.',
          'Desde el menú o la tarjeta secundaria puedes abrir en cualquier momento el proyecto de ejemplo DemoHero (12 huesos y 13 slots).',
        ],
        shortcuts: [
          { keys: 'Ctrl + Shift + N', label: 'Nuevo proyecto' },
          { keys: 'Ctrl + O', label: 'Abrir proyecto' },
        ],
      },
      {
        title: 'Proyectos recientes y persistencia local',
        summary: 'Reabre rápidamente proyectos de disco o borradores locales con metadatos visibles.',
        details: [
          'La lista de Proyectos recientes se guarda en localStorage (hasta 25 entradas) y conserva una copia JSON en IndexedDB para borradores sin archivo en disco.',
          'Las rutas en Linux/macOS se abrevian con ~ y muestran FPS y número de huesos a la derecha.',
          'Al guardar un borrador local en disco, Animatron deduplica automáticamente la entrada anterior y asocia la nueva ruta.',
        ],
      },
      {
        title: 'Guardado seguro y velocidad de fotogramas (FPS)',
        summary: 'Control total sobre archivos .animproj y la tasa de fotogramas de tu proyecto.',
        details: [
          'Al crear un proyecto puedes elegir entre presets de 24 FPS (Tradicional), 30 FPS (Estándar) o 60 FPS (Fluido), o escribir cualquier valor entre 12 y 120 FPS.',
          'En escritorio (Tauri v2), Guardar y Abrir utilizan diálogos nativos del sistema y lectura/escritura directa en disco.',
          'En modo web, Guardar descarga un archivo .animproj y Abrir utiliza el selector del navegador.',
        ],
        shortcuts: [
          { keys: 'Ctrl + S', label: 'Guardar proyecto' },
          { keys: 'Ctrl + Shift + S', label: 'Guardar como…' },
        ],
      },
    ],
    workflowTitle: 'Flujo recomendado para crear tu primer personaje',
    workflowSteps: [
      'Pulsa Nuevo proyecto… (Ctrl+Shift+N), elige un nombre, selecciona 60 FPS y escoge Rig básico.',
      'Inspecciona la jerarquía en el panel izquierdo y prueba a ajustar la posición o rotación del torso.',
      'Guarda pronto con Ctrl+S para anclar la ruta del archivo .animproj en tu lista de recientes.',
    ],
    tips: [
      'Pulsa el icono de Animatron en la esquina superior izquierda (o Archivo → Pantalla de inicio) para volver a la pantalla de inicio en cualquier momento.',
      'Los cambios no guardados se indican con un punto ámbar junto al nombre del proyecto en la barra superior.',
    ],
  },
  {
    id: 'workspace-panels',
    number: '02',
    title: 'Espacio de Trabajo y Paneles',
    shortTitle: 'Espacio de Trabajo',
    icon: 'layout',
    intro:
      'Animatron comparte una interfaz oscura de alta densidad y barra de título sin bordes unificada con Spritarium y Celari. Todos los paneles laterales y el Dopesheet pueden ocultarse o redimensionarse para priorizar el área de trabajo.',
    cards: [
      {
        title: 'Barra superior unificada y menubar',
        summary: 'Acceso rápido a menús nativos, nombre editable del proyecto y controles de ventana.',
        details: [
          'La primera fila agrupa el icono de inicio, los menús Archivo, Editar, Animación, Ver y Ayuda, la región arrastrable con nombre editable y los botones circulares de ventana (en Tauri).',
          'Los menús soportan navegación completa por teclado (flechas izquierda/derecha, arriba/abajo, Inicio/Fin y Escape) y cambio inmediato al pasar el puntero con un menú abierto.',
          'En la pantalla de inicio la segunda fila contextual y los toggles de paneles permanecen ocultos para una vista limpia.',
        ],
        shortcuts: [
          { keys: 'F1', label: 'Abrir Guía de usuario' },
          { keys: '?', label: 'Atajos de teclado' },
          { keys: 'Ctrl + Q', label: 'Salir (escritorio)' },
        ],
      },
      {
        title: 'Paneles redimensionables y plegables',
        summary: 'Adapta el espacio entre el árbol de huesos, el viewport WebGL2 y el Inspector.',
        details: [
          'Arrastra los divisores verticales para ajustar el ancho del panel izquierdo (180–420 px) o del Inspector derecho (200–420 px).',
          'Activa o desactiva el panel de huesos, el Dopesheet inferior y el Inspector desde los tres botones situados a la derecha de la barra superior o desde el menú Ver.',
        ],
      },
      {
        title: 'Barra de opciones contextual',
        summary: 'Controles inmediatos de modo, demostración y visualización del viewport.',
        details: [
          'El selector Setup / Animate cambia el modo de trabajo y abre automáticamente el panel Dopesheet al entrar en Animate.',
          'Incluye accesos directos a Idle Breathing Demo, Reset Pose, Huesos, Nombres, Linear/Nearest y Fit.',
          'En el extremo derecho se muestra el estado del entorno activo (Tauri v2 o Web Preview).',
        ],
      },
    ],
    workflowTitle: 'Cómo maximizar el viewport en pantallas compactas',
    workflowSteps: [
      'Usa los toggles de la derecha en la barra superior para ocultar el Inspector o el panel de huesos.',
      'Mantén visibles solo Huesos y Nombres desde la barra contextual mientras encuadras con Fit (F).',
      'Vuelve a abrir el Dopesheet cuando quieras alternar a modo Animate.',
    ],
    tips: [
      'Puedes hacer doble clic en la zona vacía de la barra de título para maximizar o restaurar la ventana de escritorio.',
      'El nombre del proyecto se edita directamente haciendo clic sobre él en el centro de la barra superior.',
    ],
  },
  {
    id: 'viewport-camera',
    number: '03',
    title: 'Viewport WebGL2 y Cámara',
    shortTitle: 'Viewport WebGL2',
    icon: 'viewport',
    intro:
      'El viewport combina renderizado acelerado por WebGL2 con una capa vectorial HiDPI en Canvas2D para dibujar la rejilla, los ejes y los huesos. Toda la geometría se lee directamente desde la memoria lineal de WebAssembly (Zero-Copy) sin serializar IPC por fotograma.',
    cards: [
      {
        title: 'Sistema de coordenadas cartesiano Y-Up',
        summary: 'Consistente con Spine y motores modernos como Unity o Godot 3D.',
        details: [
          'El origen (0, 0) se sitúa en los pies del personaje: +X apunta a la derecha y +Y apunta hacia arriba.',
          'Las rotaciones se expresan en grados en sentido antihorario (CCW), haciendo que los arcos y saltos sean intuitivos.',
          'El eje horizontal X (suelo, Y = 0) se dibuja en rojo sutil y el eje vertical Y (X = 0) en verde sutil.',
        ],
      },
      {
        title: 'Navegación de cámara (Pan, Zoom y Fit)',
        summary: 'Control fluido sobre el lienzo sin perder la herramienta o selección actual.',
        details: [
          'Rueda del ratón: hace zoom centrado en la posición exacta del cursor.',
          'Arrastre con botón central o manteniendo Espacio + clic izquierdo: desplaza (pan) la cámara libremente.',
          'Fit (tecla F): restablece el encuadre y el zoom ideal para volver a centrar el personaje.',
        ],
        shortcuts: [
          { keys: 'Espacio / Central', label: 'Pan viewport' },
          { keys: 'Rueda', label: 'Zoom al cursor' },
          { keys: 'F', label: 'Encuadrar personaje' },
        ],
      },
      {
        title: 'Opciones visuales y métricas en tiempo real',
        summary: 'Supervisa el rendimiento y la legibilidad de tu rig en vivo.',
        details: [
          'Alterna la visibilidad de huesos y sus nombres sobre el personaje tanto desde el HUD flotante del viewport como desde la barra superior o el menú Ver.',
          'Cambia entre filtrado Linear (HD) y Nearest (Pixel Art) para adaptar el renderizado al estilo de tus assets.',
          'El HUD inferior derecho muestra en vivo el conteo de huesos, triángulos, draw calls y FPS.',
        ],
      },
    ],
    workflowTitle: 'Inspeccionar un rig complejo sin ruido visual',
    workflowSteps: [
      'Pulsa F para encuadrar el personaje completo.',
      'Activa Nombres si necesitas identificar huesos solapados en zonas como hombros o manos.',
      'Oculta Huesos temporalmente para revisar únicamente las regiones renderizadas y sus modos de mezcla.',
    ],
    tips: [
      'En el demo DemoHero verás cómo 13 slots se agrupan en solo 2 draw calls gracias al batching automático por BlendMode.',
      'El picking de huesos ajusta automáticamente su tolerancia según el nivel de zoom para facilitar la selección tanto de cerca como de lejos.',
    ],
  },
  {
    id: 'skeleton-bones',
    number: '04',
    title: 'Esqueleto y Jerarquía de Huesos',
    shortTitle: 'Esqueleto y Huesos',
    icon: 'bones',
    intro:
      'Los esqueletos de Animatron se organizan como árboles estrictamente topológicos de huesos padre-hijo. Al mover, rotar o escalar un hueso, todas sus transformaciones se propagan hacia sus hijos en una sola pasada de matrices 2×3.',
    cards: [
      {
        title: 'Árbol jerárquico y selección',
        summary: 'Navega visualmente por la indentación y el código de color de cada rama.',
        details: [
          'El panel izquierdo lista los huesos en orden topológico (cada padre aparece siempre antes que sus hijos), mostrando badges ámbar cuando un hueso usa una herencia distinta de Normal.',
          'En DemoHero el eje central (root, pelvis, torso, head) usa ámbar, el lado izquierdo cian y el derecho rosa.',
          'Haz clic en un hueso del árbol o directamente sobre su cuña en el viewport para inspeccionarlo.',
        ],
        shortcuts: [
          { keys: 'Esc', label: 'Deseleccionar hueso' },
          { keys: 'R', label: 'Restablecer pose' },
        ],
      },
      {
        title: 'Edición local TRS en el Inspector',
        summary: 'Ajusta traslación, rotación y escala en espacio local del hueso seleccionado.',
        details: [
          'Posición X / Y: desplazamiento relativo respecto al origen del hueso padre.',
          'Rotación (CCW): control deslizante de -180° a +180° con precisión de 0.5°.',
          'Escala X / Y: deformación local para efectos de squash & stretch o volteo.',
        ],
      },
      {
        title: 'Huesos de longitud cero y raíz',
        summary: 'Anclas y nodos raíz claramente diferenciados en el viewport.',
        details: [
          'Los huesos con longitud 0 (como root) se representan con una cruceta circular para distinguirlos de los segmentos óseos con cuña direccional.',
          'Puedes volver a seleccionar el hueso raíz rápidamente desde Editar → Seleccionar hueso raíz.',
        ],
      },
    ],
    workflowTitle: 'Probar transformaciones encadenadas',
    workflowSteps: [
      'Abre DemoHero o un proyecto con Rig básico.',
      'Selecciona pelvis o torso y ajusta Rotación (CCW) con el deslizador para ver cómo siguen el movimiento sus huesos hijos.',
      'Pulsa R o Reset Pose para devolver todos los huesos a su pose de configuración.',
    ],
    tips: [
      'Cualquier modificación en el Inspector pausa automáticamente la demo de respiración para evitar que sobrescriba tu ajuste.',
      'Al guardar un proyecto (.animproj), las transformaciones locales actuales se almacenan como pose base (setup) para preservar tus cambios.',
    ],
  },
  {
    id: 'transform-inheritance',
    number: '05',
    title: 'Herencia de Transformación',
    shortTitle: 'Herencia (InheritMode)',
    icon: 'inherit',
    intro:
      'Cada hueso define qué componentes de la transformación de su padre hereda mediante uno de los 5 modos InheritMode. Esto permite animaciones expresivas (como squash-and-stretch en el torso) sin deformar ni girar elementos que deben mantenerse rígidos.',
    cards: [
      {
        title: 'Normal y OnlyTranslation',
        summary: 'Herencia completa o seguimiento puro de posición.',
        details: [
          'Normal (TRS + Flip): hereda posición, rotación, escala y reflexión del padre. Es el comportamiento estándar para extremidades.',
          'OnlyTranslation: sigue únicamente la posición mundial del padre ignorando su rotación y escala. Ideal para auras, sombras o indicadores de interfaz.',
        ],
      },
      {
        title: 'NoRotationOrReflection',
        summary: 'Escala y traslación sin giro ni inversión.',
        details: [
          'El hueso acompaña el desplazamiento y estiramiento del padre, pero mantiene su propia orientación global fija.',
          'Útil para capas, partículas ancladas o accesorios que deben responder siempre a la gravedad.',
        ],
      },
      {
        title: 'NoScale y NoScaleOrReflection',
        summary: 'Protege cabezas, armas o escudos frente al squash & stretch.',
        details: [
          'NoScale: hereda posición y rotación, pero ignora el escalado no uniforme del padre para que una cabeza o espada nunca se aplaste al respirar.',
          'NoScaleOrReflection: además evita heredar inversiones (escala negativa), preservando asimetrías como emblemas o parches.',
        ],
      },
    ],
    workflowTitle: 'Comprobar NoScale en vivo con DemoHero',
    workflowSteps: [
      'Abre DemoHero y activa Idle Breathing Demo si está pausada.',
      'Observa cómo torso aplica squash & stretch mientras head conserva sus proporciones gracias a NoScale.',
      'Selecciona head en el árbol izquierdo y cambia Herencia de Transformación a Normal para ver la diferencia al instante.',
    ],
    tips: [
      'Los huesos con modos distintos de Normal muestran una etiqueta ámbar en el árbol izquierdo para identificarlos de un vistazo.',
      'La lógica de matrices con herencia reside íntegramente en el crate puro animatron-core, garantizando paridad exacta con futuros runtimes.',
    ],
  },
  {
    id: 'slots-draw-order',
    number: '06',
    title: 'Slots, Draw Order y Blend Modes',
    shortTitle: 'Slots y Draw Order',
    icon: 'layers',
    intro:
      'Animatron desacopla la lógica del movimiento (Huesos) de la representación visual mediante la cadena Hueso → Slot → Attachment. Un mismo hueso puede sostener múltiples slots ordenados en profundidad y agrupados automáticamente por modo de mezcla.',
    cards: [
      {
        title: 'Cadena Hueso → Slot → Region Attachment',
        summary: 'Arquitectura flexible para intercambiar armas, ropa y expresiones.',
        details: [
          'Un hueso controla la transformación en el espacio.',
          'Un slot se vincula a un hueso y define color/opacidad, modo de mezcla y qué attachment está visible.',
          'El Region Attachment aporta las dimensiones, coordenadas UV y offset local de la pieza gráfica.',
        ],
      },
      {
        title: 'Pestaña Draw Order',
        summary: 'Control explícito del orden de pintado de atrás hacia delante.',
        details: [
          'Abre la pestaña Draw Order en el panel izquierdo para ver los slots ordenados exactamente como se envían a WebGL2.',
          'Los primeros slots se renderizan detrás (ej. brazo/pierna izquierda) y los últimos delante (ej. espada y su brillo).',
        ],
      },
      {
        title: 'Batching automático por BlendMode',
        summary: 'Menos draw calls manteniendo efectos de luz y sombra.',
        details: [
          'Animatron soporta tres modos: Normal, Additive (resplandores/energía) y Multiply (sombras).',
          'Los slots consecutivos que comparten el mismo BlendMode se fusionan automáticamente en un único lote (batch) de índices.',
        ],
      },
    ],
    workflowTitle: 'Verificar el batching en el HUD del viewport',
    workflowSteps: [
      'En DemoHero cambia a la pestaña Draw Order en el panel izquierdo.',
      'Identifica los 12 slots en modo Normal seguidos de sword_glow en modo Additive (badge cian).',
      'Comprueba en el HUD inferior derecho que toda la escena se dibuja en solo 2 Draw Calls.',
    ],
    tips: [
      'Agrupar slots con modo Additive al final o contiguos minimiza cambios de estado en WebGL2 y mejora el rendimiento en móvil y web.',
    ],
  },
  {
    id: 'setup-animate',
    number: '07',
    title: 'Modos Setup, Animate y Línea de Tiempo',
    shortTitle: 'Setup y Animate',
    icon: 'timeline',
    intro:
      'Como en Spine, Animatron separa estrictamente la pose estructural de configuración (Setup) de las poses dinámicas (Animate), evitando contaminar el rig al probar animaciones.',
    cards: [
      {
        title: 'Modo Setup vs Modo Animate',
        summary: 'Cambia de contexto con un clic o con las teclas numéricas 1 y 2.',
        details: [
          'Setup (1, acento índigo): orientado a definir jerarquías, offsets base, longitudes y modos de herencia.',
          'Animate (2, acento ámbar): despliega automáticamente el panel inferior Dopesheet / Graph Editor para trabajar en secuencias de animación.',
        ],
        shortcuts: [
          { keys: '1', label: 'Modo Setup' },
          { keys: '2', label: 'Modo Animate' },
        ],
      },
      {
        title: 'Idle Breathing Demo',
        summary: 'Animación procedural integrada para validar rigs y herencia.',
        details: [
          'Simula respiración suave en pelvis y torso (con squash & stretch), ligero cabeceo en head y balanceo en brazos.',
          'Puedes pausarla o reanudarla desde el menú Animación o la barra de opciones contextual.',
        ],
      },
      {
        title: 'Panel Dopesheet / Graph Editor (M4–M5)',
        summary: 'Contenedor preparado para la línea de tiempo híbrida DOM + Canvas2D.',
        details: [
          'Se acopla en la parte inferior y puede ocultarse en cualquier momento con su toggle superior o desde Ver → Panel Dopesheet.',
          'En los próximos hitos incorporará claves por canal, interpolación Stepped/Linear/Bézier, auto-key y Onion Skinning.',
        ],
      },
    ],
    workflowTitle: 'Alternar entre configuración y prueba de movimiento',
    workflowSteps: [
      'Pulsa 1 para configurar las transformaciones base de tu esqueleto.',
      'Pulsa 2 para pasar a Animate y abrir el espacio del Dopesheet.',
      'En DemoHero alterna Idle Breathing Demo para inspeccionar el comportamiento dinámico del rig.',
    ],
    tips: [
      'Mantener siempre el hábito de editar proporciones en Setup y poses en Animate evitará saltos inesperados cuando se añadan clips de animación.',
    ],
  },
  {
    id: 'files-shortcuts-roadmap',
    number: '08',
    title: 'Formato .animproj, Atajos y Hoja de Ruta',
    shortTitle: 'Archivos y Roadmap',
    icon: 'file',
    intro:
      'Consulta la estructura determinista de los archivos de proyecto, un resumen rápido de atajos y la evolución planificada de Animatron dentro de la suite creativa junto a Spritarium y Celari.',
    cards: [
      {
        title: 'Formato de proyecto .animproj',
        summary: 'JSON limpio y legible pensado para control de versiones con Git.',
        details: [
          'Cada archivo almacena format ("animatron-project"), version (1), id, name, fps, marcas de tiempo y el objeto skeleton (bones, slots, regions).',
          'Al abrir un archivo, Animatron valida estrictamente el formato, el orden topológico de parents y el rango de bone_index de cada slot antes de cargarlo en WASM.',
        ],
      },
      {
        title: 'Hoja de ruta en 3 fases',
        summary: 'Construcción incremental con una base compartida entre editor y runtimes.',
        details: [
          'Fase 1 — MVP (Cutout 2D): jerarquía de huesos/slots/sprites, Dopesheet con curvas Bézier, Undo/Redo transaccional, exportación JSON y primer runtime.',
          'Fase 2 — Producción: mallas deformables 2D (pesos y FFD), IK de 1 y 2 huesos, Graph Editor, skins Mix-and-Match, empaquetador de Texture Atlas y exportación binaria.',
          'Fase 3 — Pro: físicas en tiempo real (inercia, péndulo, viento), path constraints, clipping masks, sub-entidades, audio con waveform y exportación de vídeo.',
        ],
      },
      {
        title: 'Resumen de atajos esenciales',
        summary: 'Todos los atajos clave en un solo lugar.',
        details: [
          'Funcionan de forma global salvo cuando estás escribiendo en un campo de texto o hay un diálogo modal abierto.',
        ],
        shortcuts: [
          { keys: 'Ctrl + Shift + N', label: 'Nuevo' },
          { keys: 'Ctrl + O', label: 'Abrir' },
          { keys: 'Ctrl + S', label: 'Guardar' },
          { keys: '1 / 2', label: 'Setup / Animate' },
          { keys: 'R', label: 'Reset Pose' },
          { keys: 'F', label: 'Fit' },
          { keys: 'Esc', label: 'Deseleccionar' },
          { keys: 'F1 / ?', label: 'Guía / Atajos' },
        ],
      },
    ],
    workflowTitle: 'Mantener proyectos seguros en Git',
    workflowSteps: [
      'Guarda tu proyecto con extensión .animproj dentro de la carpeta de assets de tu juego.',
      'Revisa los diffs directamente en Git: el JSON formateado permite inspeccionar cambios en huesos y FPS con claridad.',
      'Combina los sprites creados en Spritarium o vectores de Celari dentro de tu flujo de trabajo.',
    ],
    tips: [
      'El mismo diseño de barra superior, iconos squircle y empaquetado Linux (.deb, .rpm, .AppImage) está compartido entre Animatron, Spritarium y Celari.',
    ],
  },
];

@Component({
  selector: 'app-help-guide-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialogEl
      class="studio-dialog help-dialog"
      closedby="any"
      aria-labelledby="help-guide-title"
      (pointerdown)="onBackdropPointerDown($event)"
      (pointerup)="onBackdropPointerUp($event)"
    >
      <header class="dlg-header">
        <div class="header-title-wrap">
          <span class="guide-badge">MANUAL</span>
          <h1 id="help-guide-title" class="dlg-title">Guía de Usuario — Animatron Studio</h1>
          <span class="shortcut-pill">F1</span>
        </div>

        <div class="header-actions">
          <div class="search-box">
            <input
              type="search"
              class="search-input"
              placeholder="Buscar huesos, atajos, flujos…"
              aria-label="Buscar en la guía de usuario"
              [value]="searchQuery()"
              (input)="onSearchInput($event)"
            />
            @if (searchQuery().trim()) {
              <button
                type="button"
                class="search-clear"
                aria-label="Limpiar búsqueda"
                (click)="clearSearch()"
              >
                ✕
              </button>
            }
          </div>

          <button
            type="button"
            class="close-btn"
            aria-label="Cerrar guía de usuario"
            (click)="close()"
          >
            ✕
          </button>
        </div>
      </header>

      <div class="help-layout">
        <nav class="help-sidebar studio-scroll" aria-label="Temas de la guía">
          @if (isSearching()) {
            <div class="sidebar-search-meta">
              <span>{{ totalSearchMatches() }} coincidencias en {{ filteredResults().length }} temas</span>
              <button type="button" class="link-btn" (click)="clearSearch()">Ver todo</button>
            </div>
          }

          @for (item of sidebarItems(); track item.section.id) {
            <button
              type="button"
              class="nav-item"
              [class.active]="!isSearching() && activeSectionId() === item.section.id"
              [class.dimmed]="isSearching() && item.matchCount === 0"
              [disabled]="isSearching() && item.matchCount === 0"
              (click)="selectSection(item.section.id)"
            >
              <span class="nav-num">{{ item.section.number }}</span>
              <span class="nav-icon" aria-hidden="true">
                @switch (item.section.icon) {
                  @case ('rocket') {
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c4 3 6 7 6 12l-3 3H9l-3-3c0-5 2-9 6-12z"/><circle cx="12" cy="10" r="1.5"/><path d="M9 17l-2 4 3-1m5-3l2 4-3-1"/></svg>
                  }
                  @case ('layout') {
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
                  }
                  @case ('viewport') {
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="3" y1="12" x2="21" y2="12"/></svg>
                  }
                  @case ('bones') {
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 18 10 9 19 5 15 14"/><circle cx="6" cy="18" r="2"/></svg>
                  }
                  @case ('inherit') {
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.5 8.5L15.5 15.5"/><path d="M6 9v6a3 3 0 0 0 3 3h6"/></svg>
                  }
                  @case ('layers') {
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
                  }
                  @case ('timeline') {
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>
                  }
                  @default {
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  }
                }
              </span>
              <span class="nav-label">{{ item.section.shortTitle }}</span>
              @if (isSearching() && item.matchCount > 0) {
                <span class="match-badge">{{ item.matchCount }}</span>
              }
            </button>
          }
        </nav>

        <main #contentEl class="help-content studio-scroll">
          @if (isSearching()) {
            @if (filteredResults().length === 0) {
              <div class="empty-search">
                <p class="empty-title">Sin resultados para «{{ searchQuery().trim() }}»</p>
                <p class="empty-desc">
                  Prueba con términos como <code>huesos</code>, <code>NoScale</code>,
                  <code>WebGL2</code>, <code>draw order</code>, <code>.animproj</code>,
                  <code>dopesheet</code> o <code>atajos</code>.
                </p>
                <button type="button" class="btn-secondary" (click)="clearSearch()">
                  Restablecer búsqueda
                </button>
              </div>
            } @else {
              <div class="search-results-stack">
                @for (res of filteredResults(); track res.section.id) {
                  <section class="search-section-block">
                    <div class="search-section-head">
                      <span class="section-num-pill">{{ res.section.number }}</span>
                      <h2>{{ res.section.title }}</h2>
                      <button
                        type="button"
                        class="link-btn open-full-btn"
                        (click)="openSectionFromSearch(res.section.id)"
                      >
                        Abrir tema completo →
                      </button>
                    </div>

                    @if (res.matchesIntroOrWorkflow && res.cards.length === 0) {
                      <p class="section-intro">{{ res.section.intro }}</p>
                    }

                    <div class="cards-grid">
                      @for (card of res.cards; track card.title) {
                        <article class="feature-card">
                          <h3>{{ card.title }}</h3>
                          <p class="card-summary">{{ card.summary }}</p>
                          <ul class="card-list">
                            @for (detail of card.details; track detail) {
                              <li>{{ detail }}</li>
                            }
                          </ul>
                          @if (card.shortcuts && card.shortcuts.length > 0) {
                            <div class="card-shortcuts">
                              @for (sc of card.shortcuts; track sc.keys) {
                                <span class="sc-chip">
                                  <kbd>{{ sc.keys }}</kbd>
                                  <span>{{ sc.label }}</span>
                                </span>
                              }
                            </div>
                          }
                        </article>
                      }
                    </div>
                  </section>
                }
              </div>
            }
          } @else {
            @let sec = activeSection();
            <article class="topic-view">
              <div class="topic-hero">
                <div class="topic-kicker">
                  <span class="section-num-pill">Tema {{ sec.number }} de {{ sections().length }}</span>
                </div>
                <h2 class="topic-title">{{ sec.title }}</h2>
                <p class="section-intro">{{ sec.intro }}</p>
              </div>

              <div class="cards-grid">
                @for (card of sec.cards; track $index) {
                  <section class="feature-card">
                    <h3>{{ card.title }}</h3>
                    <p class="card-summary">{{ card.summary }}</p>
                    <ul class="card-list">
                      @for (detail of card.details; track $index) {
                        <li>{{ detail }}</li>
                      }
                    </ul>
                    @if (card.shortcuts && card.shortcuts.length > 0) {
                      <div class="card-shortcuts">
                        @for (sc of card.shortcuts; track $index) {
                          <span class="sc-chip">
                            <kbd>{{ sc.keys }}</kbd>
                            <span>{{ sc.label }}</span>
                          </span>
                        }
                      </div>
                    }
                  </section>
                }
              </div>

              <section class="workflow-box">
                <div class="box-label">FLUJO PRÁCTICO</div>
                <h3>{{ sec.workflowTitle }}</h3>
                <ol class="workflow-steps">
                  @for (step of sec.workflowSteps; track $index) {
                    <li>{{ step }}</li>
                  }
                </ol>
              </section>

              <section class="tips-box">
                <div class="box-label tips-label">CONSEJOS PRO</div>
                <ul class="tips-list">
                  @for (tip of sec.tips; track $index) {
                    <li>{{ tip }}</li>
                  }
                </ul>
              </section>
            </article>
          }
        </main>
      </div>

      <footer class="dlg-footer">
        <div class="footer-hint">
          <span>
            <kbd>Esc</kbd> para cerrar · <kbd>F1</kbd> para abrir esta guía
          </span>
        </div>

        <div class="footer-controls">
          @if (!isSearching()) {
            <button
              type="button"
              class="btn-secondary"
              [disabled]="!prevSection()"
              (click)="goToPrev()"
            >
              ← Anterior
            </button>
            <button
              type="button"
              class="btn-secondary"
              [disabled]="!nextSection()"
              (click)="goToNext()"
            >
              Siguiente →
            </button>
          }
          <button type="button" class="btn-close-footer" (click)="close()">
            Cerrar
          </button>
        </div>
      </footer>
    </dialog>
  `,
  styles: [`
    .help-dialog {
      max-width: min(94vw, 980px);
      height: min(88vh, 740px);
      overflow: hidden;
    }

    .dlg-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-bottom: 1px solid var(--border-subtle);
      background: var(--bg-panel);
      flex-shrink: 0;
    }

    .header-title-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .guide-badge {
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--accent-dim);
      border: 1px solid var(--accent-border);
      color: var(--accent-hover);
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.05em;
      flex-shrink: 0;
    }

    .dlg-title {
      margin: 0;
      font-size: 14.5px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--text-primary);
    }

    .shortcut-pill {
      font-family: var(--font-mono);
      font-size: 10.5px;
      padding: 1px 6px;
      border-radius: 4px;
      background: var(--bg-surface);
      border: 1px solid var(--border-strong);
      color: var(--text-secondary);
      flex-shrink: 0;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .search-box {
      position: relative;
      display: flex;
      align-items: center;
    }

    .search-input {
      width: 240px;
      height: 30px;
      padding: 0 28px 0 10px;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-strong);
      background: var(--bg-input);
      color: var(--text-primary);
      font-size: 12px;
    }

    .search-input::placeholder {
      color: var(--text-muted);
    }

    .search-input:focus {
      border-color: var(--accent-hover);
      outline: none;
    }

    .search-clear {
      position: absolute;
      right: 5px;
      width: 20px;
      height: 20px;
      border: none;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--text-secondary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      cursor: pointer;
    }

    .search-clear:hover {
      background: var(--bg-surface-hover);
      color: var(--text-primary);
    }

    .close-btn {
      width: 28px;
      height: 28px;
      border-radius: var(--radius-sm);
      border: none;
      background: transparent;
      color: var(--text-secondary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .close-btn:hover {
      background: var(--bg-surface-hover);
      color: var(--text-primary);
    }

    .help-layout {
      display: grid;
      grid-template-columns: 246px 1fr;
      flex: 1;
      min-height: 0;
      overflow: hidden;
      background: var(--bg-app);
    }

    .help-sidebar {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 12px 10px;
      border-right: 1px solid var(--border-subtle);
      background: var(--bg-panel);
      overflow-y: auto;
    }

    .sidebar-search-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 6px 8px;
      margin-bottom: 4px;
      border-radius: var(--radius-md);
      background: var(--info-dim);
      border: 1px solid var(--info-border);
      font-size: 11px;
      color: var(--info);
    }

    .nav-item {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      padding: 8px 9px;
      border-radius: var(--radius-md);
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-secondary);
      text-align: left;
      font-size: 12.5px;
      cursor: pointer;
      transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;
    }

    .nav-item:hover:not(:disabled) {
      background: var(--bg-surface);
      color: var(--text-primary);
    }

    .nav-item.active {
      background: var(--accent-dim);
      border-color: var(--accent-border);
      color: var(--text-primary);
      font-weight: 600;
    }

    .nav-item.dimmed {
      opacity: 0.35;
      cursor: default;
    }

    .nav-num {
      font-family: var(--font-mono);
      font-size: 10.5px;
      color: var(--text-muted);
      width: 18px;
      flex-shrink: 0;
    }

    .nav-item.active .nav-num {
      color: var(--accent-hover);
    }

    .nav-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      opacity: 0.85;
    }

    .nav-label {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .match-badge {
      font-family: var(--font-mono);
      font-size: 10.5px;
      padding: 1px 6px;
      border-radius: 10px;
      background: var(--accent-dim);
      color: var(--accent-hover);
      border: 1px solid var(--accent-border);
    }

    .help-content {
      padding: 20px 24px 28px;
      overflow-y: auto;
      user-select: text;
    }

    .topic-view {
      display: flex;
      flex-direction: column;
      gap: 18px;
      max-width: 680px;
    }

    .topic-hero {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--border-subtle);
    }

    .topic-kicker {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .section-num-pill {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 10px;
      background: var(--bg-surface);
      border: 1px solid var(--border-strong);
      color: var(--accent-hover);
    }

    .topic-title {
      margin: 0;
      font-size: 19px;
      font-weight: 700;
      color: var(--text-primary);
      letter-spacing: -0.01em;
    }

    .section-intro {
      margin: 0;
      font-size: 13px;
      line-height: 1.55;
      color: var(--text-secondary);
    }

    .cards-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 12px;
    }

    .feature-card {
      padding: 14px 16px;
      border-radius: var(--radius-md);
      background: var(--bg-panel);
      border: 1px solid var(--border-subtle);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .feature-card h3 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .card-summary {
      margin: 0;
      font-size: 12.5px;
      color: var(--info);
    }

    .card-list {
      margin: 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      color: var(--text-secondary);
      font-size: 12.5px;
      line-height: 1.5;
    }

    .card-shortcuts {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding-top: 4px;
    }

    .sc-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 8px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      font-size: 11.5px;
      color: var(--text-secondary);
    }

    kbd {
      font-family: var(--font-mono);
      font-size: 11px;
      padding: 1px 5px;
      border-radius: 4px;
      background: var(--bg-app);
      border: 1px solid var(--border-strong);
      color: var(--text-primary);
    }

    .workflow-box,
    .tips-box {
      padding: 14px 16px;
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .workflow-box {
      background: var(--info-dim);
      border: 1px solid var(--info-border);
    }

    .tips-box {
      background: var(--amber-dim);
      border: 1px solid rgba(245, 158, 11, 0.36);
    }

    .box-label {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--info);
    }

    .tips-label {
      color: var(--amber);
    }

    .workflow-box h3 {
      margin: 0;
      font-size: 13.5px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .workflow-steps,
    .tips-list {
      margin: 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12.5px;
      line-height: 1.5;
      color: var(--text-primary);
    }

    .search-results-stack {
      display: flex;
      flex-direction: column;
      gap: 20px;
      max-width: 680px;
    }

    .search-section-block {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .search-section-head {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-bottom: 6px;
      border-bottom: 1px solid var(--border-subtle);
    }

    .search-section-head h2 {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
      color: var(--text-primary);
      flex: 1;
    }

    .link-btn {
      border: none;
      background: transparent;
      color: var(--accent-hover);
      font-size: 11.5px;
      font-weight: 500;
      padding: 2px 4px;
      border-radius: var(--radius-sm);
      cursor: pointer;
    }

    .link-btn:hover {
      background: var(--accent-dim);
    }

    .open-full-btn {
      flex-shrink: 0;
    }

    .empty-search {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 10px;
      padding: 48px 20px;
    }

    .empty-title {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .empty-desc {
      margin: 0;
      max-width: 460px;
      font-size: 12.5px;
      line-height: 1.55;
      color: var(--text-secondary);
    }

    .empty-desc code {
      font-family: var(--font-mono);
      font-size: 11.5px;
      padding: 1px 5px;
      border-radius: 4px;
      background: var(--bg-surface);
      color: var(--accent-hover);
    }

    .dlg-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 16px;
      border-top: 1px solid var(--border-subtle);
      background: var(--bg-panel);
      flex-shrink: 0;
    }

    .footer-hint {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      color: var(--text-secondary);
    }

    .footer-controls {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .btn-secondary,
    .btn-close-footer {
      height: 30px;
      padding: 0 12px;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-strong);
      background: var(--bg-surface);
      color: var(--text-primary);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }

    .btn-secondary:hover:not(:disabled),
    .btn-close-footer:hover {
      background: var(--bg-surface-hover);
    }

    .btn-secondary:disabled {
      opacity: 0.4;
      cursor: default;
    }

    .btn-close-footer {
      border-color: var(--accent-border);
      background: var(--accent-dim);
      color: var(--accent-hover);
    }

    .btn-close-footer:hover {
      background: rgba(99, 102, 241, 0.28);
    }

    @media (max-width: 720px) {
      .dlg-header {
        flex-wrap: wrap;
      }

      .search-input {
        width: 180px;
      }

      .help-layout {
        grid-template-columns: 1fr;
        grid-template-rows: auto 1fr;
      }

      .help-sidebar {
        flex-direction: row;
        overflow-x: auto;
        overflow-y: hidden;
        border-right: none;
        border-bottom: 1px solid var(--border-subtle);
        padding: 8px 10px;
      }

      .nav-item {
        width: auto;
        flex-shrink: 0;
      }

      .footer-hint {
        display: none;
      }
    }
  `],
})
export class HelpGuideModalComponent {
  private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialogEl');
  private readonly contentRef = viewChild<ElementRef<HTMLElement>>('contentEl');

  readonly sections = signal<readonly HelpSection[]>(HELP_SECTIONS);
  readonly activeSectionId = signal<string>(HELP_SECTIONS[0].id);
  readonly searchQuery = signal<string>('');

  private pressedOutside = false;

  readonly isSearching = computed(() => this.searchQuery().trim().length > 0);

  readonly activeSectionIndex = computed(() => {
    const id = this.activeSectionId();
    const list = this.sections();
    const idx = list.findIndex((section) => section.id === id);
    return idx >= 0 ? idx : 0;
  });

  readonly activeSection = computed(() => this.sections()[this.activeSectionIndex()]);

  readonly prevSection = computed<HelpSection | null>(() => {
    const idx = this.activeSectionIndex();
    return idx > 0 ? this.sections()[idx - 1] : null;
  });

  readonly nextSection = computed<HelpSection | null>(() => {
    const idx = this.activeSectionIndex();
    const list = this.sections();
    return idx < list.length - 1 ? list[idx + 1] : null;
  });

  private readonly searchEvaluation = computed<FilteredSectionResult[]>(() => {
    const list = this.sections();
    const tokens = normalizeSearchText(this.searchQuery())
      .split(/\s+/)
      .filter((token) => token.length > 0);

    if (tokens.length === 0) {
      return list.map((section) => ({
        section,
        cards: section.cards,
        matchesIntroOrWorkflow: true,
        matchCount: section.cards.length,
      }));
    }

    const matchesTokens = (text: string): boolean => {
      const normalized = normalizeSearchText(text);
      return tokens.every((token) => normalized.includes(token));
    };

    return list.map((section) => {
      const sectionMetaText = [
        section.title,
        section.shortTitle,
        section.intro,
        section.workflowTitle,
        ...section.workflowSteps,
        ...section.tips,
      ].join(' ');
      const matchesIntroOrWorkflow = matchesTokens(sectionMetaText);

      const matchingCards = section.cards.filter((card) => {
        const cardText = [
          section.title,
          card.title,
          card.summary,
          ...card.details,
          ...(card.shortcuts?.map((sc) => `${sc.keys} ${sc.label}`) ?? []),
        ].join(' ');
        return matchesTokens(cardText);
      });

      const cardsToShow =
        matchingCards.length > 0 ? matchingCards : matchesIntroOrWorkflow ? section.cards : [];
      const matchCount =
        matchingCards.length > 0 ? matchingCards.length : matchesIntroOrWorkflow ? 1 : 0;

      return {
        section,
        cards: cardsToShow,
        matchesIntroOrWorkflow,
        matchCount,
      };
    });
  });

  readonly sidebarItems = computed(() => this.searchEvaluation());

  readonly filteredResults = computed(() =>
    this.searchEvaluation().filter((entry) => entry.matchCount > 0),
  );

  readonly totalSearchMatches = computed(() =>
    this.filteredResults().reduce((sum, entry) => sum + entry.matchCount, 0),
  );

  open(initialSectionId?: string): void {
    if (initialSectionId) {
      const exists = this.sections().some((section) => section.id === initialSectionId);
      if (exists) {
        this.activeSectionId.set(initialSectionId);
        this.searchQuery.set('');
      }
    }
    const dlg = this.dialogRef().nativeElement;
    if (!dlg.open && typeof dlg.showModal === 'function') {
      dlg.showModal();
    }
    this.scrollContentToTop();
  }

  close(): void {
    const dlg = this.dialogRef().nativeElement;
    if (dlg.open && typeof dlg.close === 'function') {
      dlg.close();
    }
  }

  selectSection(sectionId: string): void {
    this.activeSectionId.set(sectionId);
    if (this.isSearching()) {
      this.searchQuery.set('');
    }
    this.scrollContentToTop();
  }

  openSectionFromSearch(sectionId: string): void {
    this.activeSectionId.set(sectionId);
    this.searchQuery.set('');
    this.scrollContentToTop();
  }

  goToPrev(): void {
    const prev = this.prevSection();
    if (prev) {
      this.selectSection(prev.id);
    }
  }

  goToNext(): void {
    const next = this.nextSection();
    if (next) {
      this.selectSection(next.id);
    }
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.searchQuery.set(target?.value ?? '');
    this.scrollContentToTop();
  }

  clearSearch(): void {
    this.searchQuery.set('');
    this.scrollContentToTop();
  }

  onBackdropPointerDown(e: PointerEvent): void {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const d = this.dialogRef().nativeElement;
    const r = d.getBoundingClientRect();
    this.pressedOutside =
      e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  }

  onBackdropPointerUp(e: PointerEvent): void {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const d = this.dialogRef().nativeElement;
    const r = d.getBoundingClientRect();
    const outside =
      e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (this.pressedOutside && outside) {
      this.close();
    }
    this.pressedOutside = false;
  }

  private scrollContentToTop(): void {
    const el = this.contentRef()?.nativeElement;
    if (el) {
      el.scrollTop = 0;
    }
  }
}
