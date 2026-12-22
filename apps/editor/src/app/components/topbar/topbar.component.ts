import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

@Component({
  selector: 'app-topbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="topbar-shell">
      <!-- Row 1: Unified frameless titlebar with icon, menubar, drag region, panel toggles & circular window controls -->
      <div
        class="title-bar"
        data-tauri-drag-region
        (mousedown)="onDragRegionMouseDown($event)"
        (dblclick)="onTitlebarDoubleClick($event)"
      >
        <!-- Far left: App icon -->
        @if (hasActiveProject()) {
          <button
            type="button"
            class="brand-icon-btn"
            title="Pantalla de inicio"
            aria-label="Pantalla de inicio"
            (click)="goWelcome.emit()"
          >
            <img src="icon.svg" class="brand-icon" width="22" height="22" alt="" aria-hidden="true" />
          </button>
        } @else {
          <span class="brand-icon-static" aria-hidden="true">
            <img src="icon.svg" class="brand-icon" width="22" height="22" alt="" />
          </span>
        }

        <!-- Application menubar immediately after the icon -->
        <div
          #menubarEl
          class="menubar"
          role="menubar"
          aria-label="Menú principal"
        >
          <!-- ARCHIVO -->
          <button
            id="menu-trigger-file"
            type="button"
            class="menu-trigger"
            role="menuitem"
            aria-haspopup="menu"
            [attr.aria-expanded]="openMenuId() === 'menu-file'"
            popovertarget="menu-file"
            tabindex="0"
            style="anchor-name: --menu-file"
          >
            Archivo
          </button>
          <div
            id="menu-file"
            popover="auto"
            class="app-menu-popover"
            style="position-anchor: --menu-file"
          >
            <div focusgroup="menu nomemory" aria-labelledby="menu-trigger-file" class="menu-list">
              <button type="button" class="menu-item" (click)="runMenuAction('menu-file', onOpenNewProject)">
                <span class="menu-item-label">Nuevo proyecto…</span>
                <span class="menu-shortcut">Ctrl+Shift+N</span>
              </button>
              <button type="button" class="menu-item" (click)="runMenuAction('menu-file', onOpenProject)">
                <span class="menu-item-label">Abrir proyecto…</span>
                <span class="menu-shortcut">Ctrl+O</span>
              </button>
              <button
                type="button"
                class="menu-item"
                [attr.aria-disabled]="!hasActiveProject()"
                (click)="hasActiveProject() && runMenuAction('menu-file', onGoWelcome)"
              >
                <span class="menu-item-label">Pantalla de inicio</span>
                <span class="menu-shortcut"></span>
              </button>
              <hr class="menu-sep" />
              <button
                type="button"
                class="menu-item"
                [attr.aria-disabled]="!hasActiveProject()"
                (click)="hasActiveProject() && runMenuAction('menu-file', onSaveProject)"
              >
                <span class="menu-item-label">Guardar</span>
                <span class="menu-shortcut">Ctrl+S</span>
              </button>
              <button
                type="button"
                class="menu-item"
                [attr.aria-disabled]="!hasActiveProject()"
                (click)="hasActiveProject() && runMenuAction('menu-file', onSaveProjectAs)"
              >
                <span class="menu-item-label">Guardar como…</span>
                <span class="menu-shortcut">Ctrl+Shift+S</span>
              </button>
              <button
                type="button"
                class="menu-item"
                [attr.aria-disabled]="!hasActiveProject()"
                (click)="hasActiveProject() && runMenuAction('menu-file', onResetPose)"
              >
                <span class="menu-item-label">Reiniciar pose</span>
                <span class="menu-shortcut">R</span>
              </button>
              @if (isTauri) {
                <hr class="menu-sep" />
                <button type="button" class="menu-item danger" (click)="runMenuAction('menu-file', onCloseWindow)">
                  <span class="menu-item-label">Salir</span>
                  <span class="menu-shortcut">Ctrl+Q</span>
                </button>
              }
            </div>
          </div>

          <!-- EDITAR -->
          <button
            id="menu-trigger-edit"
            type="button"
            class="menu-trigger"
            role="menuitem"
            aria-haspopup="menu"
            [attr.aria-expanded]="openMenuId() === 'menu-edit'"
            popovertarget="menu-edit"
            tabindex="-1"
            style="anchor-name: --menu-edit"
          >
            Editar
          </button>
          <div
            id="menu-edit"
            popover="auto"
            class="app-menu-popover"
            style="position-anchor: --menu-edit"
          >
            <div focusgroup="menu nomemory" aria-labelledby="menu-trigger-edit" class="menu-list">
              <button
                type="button"
                class="menu-item"
                [attr.aria-disabled]="!hasActiveProject()"
                (click)="hasActiveProject() && runMenuAction('menu-edit', onResetPose)"
              >
                <span class="menu-item-label">Restablecer pose</span>
                <span class="menu-shortcut">R</span>
              </button>
              <button
                type="button"
                class="menu-item"
                [attr.aria-disabled]="!hasActiveProject()"
                (click)="hasActiveProject() && runMenuAction('menu-edit', onSelectRootBone)"
              >
                <span class="menu-item-label">Seleccionar hueso raíz</span>
                <span class="menu-shortcut"></span>
              </button>
              <button
                type="button"
                class="menu-item"
                [attr.aria-disabled]="!hasActiveProject() || !hasSelectedBone()"
                (click)="hasActiveProject() && hasSelectedBone() && runMenuAction('menu-edit', onClearSelection)"
              >
                <span class="menu-item-label">Deseleccionar hueso</span>
                <span class="menu-shortcut">Esc</span>
              </button>
            </div>
          </div>

          <!-- ANIMACIÓN -->
          <button
            id="menu-trigger-animation"
            type="button"
            class="menu-trigger"
            role="menuitem"
            aria-haspopup="menu"
            [attr.aria-expanded]="openMenuId() === 'menu-animation'"
            popovertarget="menu-animation"
            tabindex="-1"
            style="anchor-name: --menu-animation"
          >
            Animación
          </button>
          <div
            id="menu-animation"
            popover="auto"
            class="app-menu-popover"
            style="position-anchor: --menu-animation"
          >
            <div focusgroup="menu nomemory" aria-labelledby="menu-trigger-animation" class="menu-list">
              <button
                type="button"
                class="menu-item"
                role="menuitemradio"
                [attr.aria-disabled]="!hasActiveProject()"
                [attr.aria-checked]="workspaceMode() === 'setup'"
                (click)="hasActiveProject() && runMenuAction('menu-animation', onSetSetupMode)"
              >
                <span class="menu-check" aria-hidden="true">{{ workspaceMode() === 'setup' ? '✓' : '' }}</span>
                <span class="menu-item-label">Modo Setup</span>
                <span class="menu-shortcut">1</span>
              </button>
              <button
                type="button"
                class="menu-item"
                role="menuitemradio"
                [attr.aria-disabled]="!hasActiveProject()"
                [attr.aria-checked]="workspaceMode() === 'animate'"
                (click)="hasActiveProject() && runMenuAction('menu-animation', onSetAnimateMode)"
              >
                <span class="menu-check" aria-hidden="true">{{ workspaceMode() === 'animate' ? '✓' : '' }}</span>
                <span class="menu-item-label">Modo Animate</span>
                <span class="menu-shortcut">2</span>
              </button>
              <hr class="menu-sep" />
              <button
                type="button"
                class="menu-item"
                role="menuitemcheckbox"
                [attr.aria-disabled]="!hasActiveProject()"
                [attr.aria-checked]="idleDemo()"
                (click)="hasActiveProject() && runMenuAction('menu-animation', onToggleIdleDemo)"
              >
                <span class="menu-check" aria-hidden="true">{{ idleDemo() ? '✓' : '' }}</span>
                <span class="menu-item-label">Idle Breathing Demo</span>
                <span class="menu-shortcut"></span>
              </button>
            </div>
          </div>

          <!-- VER -->
          <button
            id="menu-trigger-view"
            type="button"
            class="menu-trigger"
            role="menuitem"
            aria-haspopup="menu"
            [attr.aria-expanded]="openMenuId() === 'menu-view'"
            popovertarget="menu-view"
            tabindex="-1"
            style="anchor-name: --menu-view"
          >
            Ver
          </button>
          <div
            id="menu-view"
            popover="auto"
            class="app-menu-popover"
            style="position-anchor: --menu-view"
          >
            <div focusgroup="menu nomemory" aria-labelledby="menu-trigger-view" class="menu-list">
              <button
                type="button"
                class="menu-item"
                role="menuitemcheckbox"
                [attr.aria-disabled]="!hasActiveProject()"
                [attr.aria-checked]="showBones()"
                (click)="hasActiveProject() && runMenuAction('menu-view', onToggleShowBones)"
              >
                <span class="menu-check" aria-hidden="true">{{ showBones() ? '✓' : '' }}</span>
                <span class="menu-item-label">Mostrar huesos</span>
              </button>
              <button
                type="button"
                class="menu-item"
                role="menuitemcheckbox"
                [attr.aria-disabled]="!hasActiveProject()"
                [attr.aria-checked]="showLabels()"
                (click)="hasActiveProject() && runMenuAction('menu-view', onToggleShowLabels)"
              >
                <span class="menu-check" aria-hidden="true">{{ showLabels() ? '✓' : '' }}</span>
                <span class="menu-item-label">Mostrar nombres</span>
              </button>
              <button
                type="button"
                class="menu-item"
                role="menuitemcheckbox"
                [attr.aria-disabled]="!hasActiveProject()"
                [attr.aria-checked]="pixelArtMode()"
                (click)="hasActiveProject() && runMenuAction('menu-view', onTogglePixelArtMode)"
              >
                <span class="menu-check" aria-hidden="true">{{ pixelArtMode() ? '✓' : '' }}</span>
                <span class="menu-item-label">Filtrado Pixel Art (Nearest)</span>
              </button>
              <hr class="menu-sep" />
              <button
                type="button"
                class="menu-item"
                [attr.aria-disabled]="!hasActiveProject()"
                (click)="hasActiveProject() && runMenuAction('menu-view', onFitView)"
              >
                <span class="menu-item-label">Encuadrar personaje</span>
                <span class="menu-shortcut">F</span>
              </button>
              <hr class="menu-sep" />
              <button
                type="button"
                class="menu-item"
                role="menuitemcheckbox"
                [attr.aria-disabled]="!hasActiveProject()"
                [attr.aria-checked]="showLeftPanel()"
                (click)="hasActiveProject() && runMenuAction('menu-view', onToggleLeftPanel)"
              >
                <span class="menu-check" aria-hidden="true">{{ showLeftPanel() ? '✓' : '' }}</span>
                <span class="menu-item-label">Panel de huesos</span>
              </button>
              <button
                type="button"
                class="menu-item"
                role="menuitemcheckbox"
                [attr.aria-disabled]="!hasActiveProject()"
                [attr.aria-checked]="showRightPanel()"
                (click)="hasActiveProject() && runMenuAction('menu-view', onToggleRightPanel)"
              >
                <span class="menu-check" aria-hidden="true">{{ showRightPanel() ? '✓' : '' }}</span>
                <span class="menu-item-label">Panel Inspector</span>
              </button>
              <button
                type="button"
                class="menu-item"
                role="menuitemcheckbox"
                [attr.aria-disabled]="!hasActiveProject()"
                [attr.aria-checked]="showDopesheet()"
                (click)="hasActiveProject() && runMenuAction('menu-view', onToggleDopesheet)"
              >
                <span class="menu-check" aria-hidden="true">{{ showDopesheet() ? '✓' : '' }}</span>
                <span class="menu-item-label">Panel Dopesheet</span>
              </button>
            </div>
          </div>

          <!-- AYUDA -->
          <button
            id="menu-trigger-help"
            type="button"
            class="menu-trigger"
            role="menuitem"
            aria-haspopup="menu"
            [attr.aria-expanded]="openMenuId() === 'menu-help'"
            popovertarget="menu-help"
            tabindex="-1"
            style="anchor-name: --menu-help"
          >
            Ayuda
          </button>
          <div
            id="menu-help"
            popover="auto"
            class="app-menu-popover"
            style="position-anchor: --menu-help"
          >
            <div focusgroup="menu nomemory" aria-labelledby="menu-trigger-help" class="menu-list">
              <button type="button" class="menu-item" (click)="runMenuAction('menu-help', onOpenHelpGuide)">
                <span class="menu-item-label">Guía de usuario</span>
                <span class="menu-shortcut">F1</span>
              </button>
              <button type="button" class="menu-item" (click)="runMenuAction('menu-help', onOpenShortcuts)">
                <span class="menu-item-label">Atajos de teclado</span>
                <span class="menu-shortcut">?</span>
              </button>
              <hr class="menu-sep" />
              <button type="button" class="menu-item" (click)="runMenuAction('menu-help', onOpenAbout)">
                <span class="menu-item-label">Acerca de Animatron</span>
                <span class="menu-shortcut"></span>
              </button>
            </div>
          </div>
        </div>

        <div class="window-drag-region" data-tauri-drag-region></div>

        @if (hasActiveProject()) {
          <!-- Centered active project identity -->
          <div class="header-section project-meta" data-tauri-drag-region>
            <input
              class="project-name-input"
              type="text"
              [value]="projectName()"
              aria-label="Nombre del proyecto"
              (change)="onRenameInput($event)"
            />
            @if (hasUnsavedChanges()) {
              <span
                class="unsaved-dot"
                title="Cambios sin guardar"
                role="status"
                aria-label="Cambios sin guardar"
              ></span>
            }
            <span class="milestone-badge" data-tauri-drag-region>{{ projectFps() }} FPS</span>
          </div>

          <div class="window-drag-region" data-tauri-drag-region></div>

          <!-- Right-side compact panel toggles (unified with Celari & Spritarium) -->
          <div class="header-section quick-utility-actions">
            <div class="opt-group" role="group" aria-label="Paneles">
              <button
                type="button"
                class="icon-btn"
                [attr.aria-pressed]="showLeftPanel()"
                title="Mostrar/ocultar panel de huesos"
                aria-label="Mostrar/ocultar panel de huesos"
                (click)="toggleLeftPanel.emit()"
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true">
                  <rect x="1.5" y="2.2" width="13" height="11.6" rx="1.8" />
                  <line x1="5.5" y1="2.2" x2="5.5" y2="13.8" />
                  @if (showLeftPanel()) {
                    <rect x="2.3" y="3" width="2.4" height="10" rx="0.6" fill="currentColor" stroke="none" opacity="0.7" />
                  }
                </svg>
              </button>
              <button
                type="button"
                class="icon-btn"
                [attr.aria-pressed]="showDopesheet()"
                title="Mostrar/ocultar Dopesheet"
                aria-label="Mostrar/ocultar Dopesheet"
                (click)="toggleDopesheet.emit()"
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true">
                  <rect x="1.5" y="2.2" width="13" height="11.6" rx="1.8" />
                  <line x1="1.5" y1="9.8" x2="14.5" y2="9.8" />
                  @if (showDopesheet()) {
                    <rect x="2.3" y="10.6" width="11.4" height="2.4" rx="0.6" fill="currentColor" stroke="none" opacity="0.7" />
                  }
                </svg>
              </button>
              <button
                type="button"
                class="icon-btn"
                [attr.aria-pressed]="showRightPanel()"
                title="Mostrar/ocultar panel Inspector"
                aria-label="Mostrar/ocultar panel Inspector"
                (click)="toggleRightPanel.emit()"
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true">
                  <rect x="1.5" y="2.2" width="13" height="11.6" rx="1.8" />
                  <line x1="10.5" y1="2.2" x2="10.5" y2="13.8" />
                  @if (showRightPanel()) {
                    <rect x="11.3" y="3" width="2.4" height="10" rx="0.6" fill="currentColor" stroke="none" opacity="0.7" />
                  }
                </svg>
              </button>
            </div>

            <span
              class="status-dot"
              [class.ready]="engineReady()"
              [title]="tauriHostStatus()"
              role="status"
              [attr.aria-label]="tauriHostStatus()"
            ></span>
          </div>
        }

        <!-- Circular window controls (Tauri frameless mode) -->
        @if (isTauri) {
          <span class="sep" role="separator" aria-orientation="vertical"></span>
          <div class="window-controls" aria-label="Controles de ventana">
            <button
              type="button"
              class="win-btn"
              title="Minimizar"
              aria-label="Minimizar ventana"
              (click)="onMinimizeWindow()"
            >
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <line x1="1" y1="6" x2="9" y2="6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
              </svg>
            </button>
            <button
              type="button"
              class="win-btn"
              [title]="isMaximized() ? 'Restaurar' : 'Maximizar'"
              [attr.aria-label]="isMaximized() ? 'Restaurar ventana' : 'Maximizar ventana'"
              (click)="onToggleMaximize()"
            >
              @if (isMaximized()) {
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <rect x="2.8" y="1" width="6.2" height="6.2" rx="1" fill="none" stroke="currentColor" stroke-width="1.25" />
                  <rect x="1" y="2.8" width="6.2" height="6.2" rx="1" fill="var(--win-btn-bg, #1b202d)" stroke="currentColor" stroke-width="1.25" />
                </svg>
              } @else {
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <rect x="1.2" y="1.2" width="7.6" height="7.6" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.3" />
                </svg>
              }
            </button>
            <button
              type="button"
              class="win-btn win-close"
              title="Cerrar"
              aria-label="Cerrar ventana"
              (click)="onCloseWindow()"
            >
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <line x1="1.6" y1="1.6" x2="8.4" y2="8.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
                <line x1="8.4" y1="1.6" x2="1.6" y2="8.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
              </svg>
            </button>
          </div>
        }
      </div>

      <!-- Row 2: Contextual options & viewport quick bar (only when editing a project) -->
      @if (hasActiveProject()) {
        <div
          #toolbarEl
          class="options-bar"
          role="toolbar"
          focusgroup="toolbar wrap"
          aria-label="Opciones del editor"
        >
          <div class="seg-mini" role="group" aria-label="Modo de trabajo">
            <button
              type="button"
              class="seg-mini-btn mode-setup"
              [attr.aria-pressed]="workspaceMode() === 'setup'"
              (click)="modeChange.emit('setup')"
            >
              Setup
            </button>
            <button
              type="button"
              class="seg-mini-btn mode-animate"
              [attr.aria-pressed]="workspaceMode() === 'animate'"
              (click)="modeChange.emit('animate')"
            >
              Animate
            </button>
          </div>

          <span class="sep" role="separator" aria-orientation="vertical"></span>

          <button
            type="button"
            class="toggle-chip"
            [class.cyan-chip]="idleDemo()"
            [attr.aria-pressed]="idleDemo()"
            (click)="toggleIdleDemo.emit()"
          >
            {{ idleDemo() ? '■ Pausar Idle Demo' : '▶ Idle Breathing Demo' }}
          </button>

          <button
            type="button"
            class="toggle-chip"
            (click)="resetPose.emit()"
          >
            Reset Pose
          </button>

          <div class="options-spacer" aria-hidden="true"></div>

          <div class="opt-group" role="group" aria-label="Visualización del viewport">
            <button
              type="button"
              class="toggle-chip compact-chip"
              [attr.aria-pressed]="showBones()"
              title="Mostrar/ocultar huesos"
              (click)="toggleShowBones.emit()"
            >
              Huesos
            </button>
            <button
              type="button"
              class="toggle-chip compact-chip"
              [attr.aria-pressed]="showLabels()"
              title="Mostrar/ocultar nombres de huesos"
              (click)="toggleShowLabels.emit()"
            >
              Nombres
            </button>
            <button
              type="button"
              class="toggle-chip compact-chip"
              [class.amber-chip]="pixelArtMode()"
              [attr.aria-pressed]="pixelArtMode()"
              title="Alternar filtrado Linear (HD) / Nearest (Pixel Art)"
              (click)="togglePixelArtMode.emit()"
            >
              {{ pixelArtMode() ? 'Nearest' : 'Linear' }}
            </button>
            <button
              type="button"
              class="toggle-chip compact-chip"
              title="Encuadrar personaje (F)"
              (click)="fitView.emit()"
            >
              Fit
            </button>
          </div>

          <span class="sep" role="separator" aria-orientation="vertical"></span>

          <span class="host-pill">{{ tauriHostStatus() }}</span>
        </div>
      }
    </header>
  `,
  styles: [`
    :host {
      display: block;
      flex-shrink: 0;
      z-index: 20;
    }

    /* ========== TWO-ROW TOP BAR (TITLEBAR + OPTIONS ROW) ========== */
    .topbar-shell {
      display: flex;
      flex-direction: column;
      background: var(--bg-panel);
      user-select: none;
    }

    .title-bar {
      block-size: 36px;
      display: flex;
      align-items: center;
      padding-inline: 8px 10px;
      gap: 6px;
      border-block-end: 1px solid var(--border-subtle);
      cursor: default;
    }

    .options-bar {
      block-size: 34px;
      display: flex;
      align-items: center;
      padding-inline: 8px 10px;
      gap: 6px;
      background: color-mix(in srgb, var(--bg-panel) 58%, var(--bg-app));
      border-block-end: 1px solid var(--border-subtle);
      overflow-x: auto;
      scrollbar-width: none;
    }

    .options-spacer {
      flex: 1 1 8px;
      min-inline-size: 8px;
    }

    .brand-icon-btn,
    .brand-icon-static {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-inline-size: 28px;
      min-block-size: 28px;
      padding: 2px;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      flex-shrink: 0;
    }

    .brand-icon-btn {
      cursor: pointer;
    }

    @media (hover: hover) {
      .brand-icon-btn:hover {
        background: var(--bg-surface);
        border-color: var(--border-subtle);
      }
    }

    .brand-icon {
      inline-size: 22px;
      block-size: 22px;
      border-radius: 5px;
      flex-shrink: 0;
      display: block;
    }

    .menubar {
      display: flex;
      align-items: center;
      gap: 1px;
      flex-shrink: 0;
    }

    .menu-trigger {
      min-block-size: 26px;
      padding-inline: 8px;
      border-radius: 4px;
      border: 1px solid transparent;
      background: transparent;
      color: #c9d1d9;
      font-size: 13px;
      font-weight: 450;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      cursor: pointer;
    }

    @media (hover: hover) {
      .menu-trigger:hover {
        background: var(--bg-surface);
        color: var(--text-primary);
      }
    }

    .menu-trigger[aria-expanded='true'] {
      background: var(--bg-surface-hover);
      border-color: var(--border-strong);
      color: var(--text-primary);
    }

    .menu-list {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .menu-item {
      width: 100%;
      min-height: 28px;
      padding: 4px 10px;
      border: 1px solid transparent;
      border-radius: 4px;
      background: transparent;
      color: var(--text-primary);
      font-size: 12.5px;
      display: flex;
      align-items: center;
      gap: 8px;
      text-align: left;
      cursor: pointer;
    }

    .menu-item-label {
      flex: 1;
      white-space: nowrap;
    }

    .menu-check {
      width: 14px;
      flex-shrink: 0;
      color: var(--accent-hover);
      font-size: 12px;
      font-weight: 700;
      text-align: center;
    }

    .menu-shortcut {
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--text-muted);
      margin-left: 16px;
      white-space: nowrap;
    }

    @media (hover: hover) {
      .menu-item:hover:not([aria-disabled='true']),
      .menu-item:focus-visible:not([aria-disabled='true']) {
        background: var(--bg-surface-hover);
        border-color: var(--border-strong);
      }

      .menu-item.danger:hover:not([aria-disabled='true']) {
        background: var(--danger-dim);
        border-color: rgba(239, 68, 68, 0.45);
        color: #fca5a5;
      }
    }

    .menu-item[aria-disabled='true'] {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .menu-sep {
      border: none;
      border-top: 1px solid var(--border-subtle);
      margin: 4px 6px;
    }

    .window-drag-region {
      flex: 1 1 24px;
      align-self: stretch;
      min-inline-size: 24px;
    }

    .header-section {
      display: flex;
      align-items: center;
      gap: 6px;
      min-inline-size: 0;
    }

    .project-meta {
      flex-shrink: 0;
    }

    .project-name-input {
      background: transparent;
      border: 1px solid transparent;
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 12.5px;
      font-weight: 500;
      inline-size: 132px;
      text-align: center;
      color: var(--text-primary);
    }

    @media (hover: hover) {
      .project-name-input:hover {
        border-color: var(--border-subtle);
        background: var(--bg-input);
      }
    }

    .project-name-input:focus {
      border-color: var(--accent-hover);
      background: var(--bg-input);
      text-align: left;
      outline: none;
    }

    .unsaved-dot {
      inline-size: 7px;
      block-size: 7px;
      border-radius: 999px;
      background: var(--amber);
      flex-shrink: 0;
    }

    .milestone-badge {
      display: inline-flex;
      align-items: center;
      font-family: var(--font-mono);
      font-size: 10.5px;
      font-weight: 600;
      color: var(--info);
      background: var(--info-dim);
      border: 1px solid var(--info-border);
      border-radius: 10px;
      padding: 1px 7px;
      white-space: nowrap;
    }

    .quick-utility-actions {
      flex-shrink: 0;
      gap: 8px;
    }

    .status-dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 999px;
      background: var(--amber);
      flex-shrink: 0;
    }

    .status-dot.ready {
      background: #34d399;
    }

    .host-pill {
      font-family: var(--font-mono);
      font-size: 10.5px;
      color: var(--text-secondary);
      white-space: nowrap;
      flex-shrink: 0;
    }

    /* Circular window controls */
    .window-controls {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .win-btn {
      --win-btn-bg: #1b202d;
      width: 24px;
      height: 24px;
      border-radius: 999px;
      border: none;
      background: var(--win-btn-bg);
      color: #a6b0c0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      cursor: pointer;
    }

    @media (prefers-reduced-motion: no-preference) {
      .win-btn,
      .brand-icon-btn,
      .icon-btn,
      .toggle-chip,
      .seg-mini-btn {
        transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
      }
    }

    @media (hover: hover) {
      .win-btn:hover {
        --win-btn-bg: #283042;
        background: #283042;
        color: var(--text-primary);
      }

      .win-btn:active {
        --win-btn-bg: #333b4e;
        background: #333b4e;
      }

      .win-btn.win-close:hover {
        background: #e5484d;
        color: #ffffff;
      }

      .win-btn.win-close:active {
        background: #c83238;
        color: #ffffff;
      }
    }

    .sep {
      display: inline-block;
      width: 0;
      height: 18px;
      border-inline-start: 1px solid var(--border-subtle);
      margin: 0 2px;
      flex-shrink: 0;
    }

    .opt-group {
      display: flex;
      align-items: center;
      gap: 3px;
      flex-shrink: 0;
    }

    .icon-btn {
      min-inline-size: 26px;
      min-block-size: 26px;
      border-radius: 5px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-secondary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      cursor: pointer;
    }

    @media (hover: hover) {
      .icon-btn:hover {
        background: var(--bg-surface-hover);
        border-color: var(--border-strong);
        color: var(--text-primary);
      }
    }

    .icon-btn[aria-pressed='true'] {
      background: var(--accent-dim);
      border-color: var(--accent-border);
      color: var(--accent-hover);
    }

    .toggle-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-block-size: 24px;
      padding: 0 8px;
      border-radius: 6px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-secondary);
      font-size: 11px;
      white-space: nowrap;
      flex-shrink: 0;
      cursor: pointer;
    }

    .toggle-chip.compact-chip {
      padding: 0 7px;
      background: transparent;
      border-color: transparent;
    }

    @media (hover: hover) {
      .toggle-chip:hover {
        background: var(--bg-surface-hover);
        border-color: var(--border-strong);
        color: var(--text-primary);
      }
    }

    .toggle-chip[aria-pressed='true'] {
      background: var(--accent-dim);
      border-color: var(--accent-border);
      color: var(--text-primary);
    }

    .toggle-chip.cyan-chip[aria-pressed='true'] {
      background: var(--info-dim);
      border-color: var(--info-border);
      color: var(--info);
    }

    .toggle-chip.amber-chip[aria-pressed='true'] {
      background: var(--amber-dim);
      border-color: var(--amber-border);
      color: var(--amber);
    }

    .seg-mini {
      display: inline-flex;
      align-items: center;
      padding: 2px;
      gap: 2px;
      background: var(--bg-input);
      border: 1px solid var(--border-subtle);
      border-radius: 6px;
      flex-shrink: 0;
    }

    .seg-mini-btn {
      height: 22px;
      padding: 0 9px;
      border-radius: 4px;
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 11px;
      font-weight: 500;
      white-space: nowrap;
      cursor: pointer;
    }

    @media (hover: hover) {
      .seg-mini-btn:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
    }

    .seg-mini-btn.mode-setup[aria-pressed='true'] {
      background: var(--accent);
      color: #ffffff;
      font-weight: 600;
    }

    .seg-mini-btn.mode-animate[aria-pressed='true'] {
      background: var(--amber);
      color: #0d1017;
      font-weight: 600;
    }

    @media (forced-colors: active) {
      .icon-btn[aria-pressed='true'],
      .toggle-chip[aria-pressed='true'],
      .seg-mini-btn[aria-pressed='true'],
      .menu-trigger[aria-expanded='true'] {
        background: Highlight;
        color: HighlightText;
        border-color: ButtonText;
      }
    }
  `],
})
export class TopbarComponent implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);

  readonly isTauri = isTauriRuntime();
  readonly isMaximized = signal(false);
  readonly openMenuId = signal<string | null>(null);

  // Inputs owned by App
  readonly hasActiveProject = input<boolean>(false);
  readonly projectName = input<string>('Animatron');
  readonly projectFps = input<number>(60);
  readonly hasUnsavedChanges = input<boolean>(false);
  readonly workspaceMode = input<'setup' | 'animate'>('setup');
  readonly idleDemo = input<boolean>(false);
  readonly showBones = input<boolean>(true);
  readonly showLabels = input<boolean>(false);
  readonly pixelArtMode = input<boolean>(false);
  readonly showLeftPanel = input<boolean>(true);
  readonly showRightPanel = input<boolean>(true);
  readonly showDopesheet = input<boolean>(false);
  readonly engineReady = input<boolean>(false);
  readonly tauriHostStatus = input<string>('Web Preview (sin host Tauri)');
  readonly hasSelectedBone = input<boolean>(false);

  // Outputs
  readonly openNewProject = output<void>();
  readonly openProject = output<void>();
  readonly goWelcome = output<void>();
  readonly saveProject = output<void>();
  readonly saveProjectAs = output<void>();
  readonly renameProject = output<string>();
  readonly modeChange = output<'setup' | 'animate'>();
  readonly toggleIdleDemo = output<void>();
  readonly resetPose = output<void>();
  readonly selectRootBone = output<void>();
  readonly clearSelection = output<void>();
  readonly toggleShowBones = output<void>();
  readonly toggleShowLabels = output<void>();
  readonly togglePixelArtMode = output<void>();
  readonly fitView = output<void>();
  readonly toggleLeftPanel = output<void>();
  readonly toggleRightPanel = output<void>();
  readonly toggleDopesheet = output<void>();
  readonly openHelpGuide = output<void>();
  readonly openShortcuts = output<void>();
  readonly openAbout = output<void>();

  private readonly menubarEl = viewChild<ElementRef<HTMLElement>>('menubarEl');
  private readonly toolbarEl = viewChild<ElementRef<HTMLElement>>('toolbarEl');

  private windowBlurred = false;

  constructor() {
    effect((onCleanup) => {
      const bar = this.toolbarEl()?.nativeElement;
      if (!bar) return;
      const cleanup = this.setupToolbarFocusgroupFallback(bar);
      onCleanup(() => cleanup?.());
    });
  }

  ngAfterViewInit(): void {
    this.setupMenubarBehavior();
    if (this.isTauri) {
      void this.initTauriWindowState();
    }
  }

  // Bound menu callbacks
  readonly onOpenNewProject = (): void => this.openNewProject.emit();
  readonly onOpenProject = (): void => this.openProject.emit();
  readonly onGoWelcome = (): void => this.goWelcome.emit();
  readonly onSaveProject = (): void => this.saveProject.emit();
  readonly onSaveProjectAs = (): void => this.saveProjectAs.emit();
  readonly onResetPose = (): void => this.resetPose.emit();
  readonly onSelectRootBone = (): void => this.selectRootBone.emit();
  readonly onClearSelection = (): void => this.clearSelection.emit();
  readonly onSetSetupMode = (): void => this.modeChange.emit('setup');
  readonly onSetAnimateMode = (): void => this.modeChange.emit('animate');
  readonly onToggleIdleDemo = (): void => this.toggleIdleDemo.emit();
  readonly onToggleShowBones = (): void => this.toggleShowBones.emit();
  readonly onToggleShowLabels = (): void => this.toggleShowLabels.emit();
  readonly onTogglePixelArtMode = (): void => this.togglePixelArtMode.emit();
  readonly onFitView = (): void => this.fitView.emit();
  readonly onToggleLeftPanel = (): void => this.toggleLeftPanel.emit();
  readonly onToggleRightPanel = (): void => this.toggleRightPanel.emit();
  readonly onToggleDopesheet = (): void => this.toggleDopesheet.emit();
  readonly onOpenHelpGuide = (): void => this.openHelpGuide.emit();
  readonly onOpenShortcuts = (): void => this.openShortcuts.emit();
  readonly onOpenAbout = (): void => this.openAbout.emit();

  onRenameInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.renameProject.emit(val);
  }

  runMenuAction(menuId: string, action: () => void | Promise<void>): void {
    this.closeMenuById(menuId);
    void action();
  }

  private closeMenuById(menuId: string): void {
    const el = document.getElementById(menuId) as HTMLElement | null;
    if (el && typeof el.hidePopover === 'function') {
      try {
        el.hidePopover();
      } catch {
        // Already closed
      }
    }
    if (this.openMenuId() === menuId) {
      this.openMenuId.set(null);
    }
  }

  // ========== Tauri Window Controls ==========
  private async initTauriWindowState(): Promise<void> {
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      this.isMaximized.set(await win.isMaximized());
      const unlisten = await win.onResized(async () => {
        this.isMaximized.set(await win.isMaximized());
      });
      this.destroyRef.onDestroy(() => unlisten());
    } catch {
      // Ignore outside Tauri
    }
  }

  isInteractiveTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest('button, input, select, textarea, a, [role="menuitem"], [popover]'),
    );
  }

  onDragRegionMouseDown(ev: MouseEvent): void {
    if (!this.isTauri || ev.button !== 0 || ev.detail >= 2) return;
    if (this.isInteractiveTarget(ev.target)) return;
    void import('@tauri-apps/api/window').then(({ getCurrentWindow }) =>
      getCurrentWindow().startDragging(),
    );
  }

  onTitlebarDoubleClick(ev: MouseEvent): void {
    if (this.isInteractiveTarget(ev.target)) return;
    this.onToggleMaximize();
  }

  onMinimizeWindow(): void {
    if (!this.isTauri) return;
    void import('@tauri-apps/api/window').then(({ getCurrentWindow }) =>
      getCurrentWindow().minimize(),
    );
  }

  onToggleMaximize(): void {
    if (!this.isTauri) return;
    void import('@tauri-apps/api/window').then(async ({ getCurrentWindow }) => {
      const win = getCurrentWindow();
      await win.toggleMaximize();
      this.isMaximized.set(await win.isMaximized());
    });
  }

  readonly onCloseWindow = (): void => {
    if (!this.isTauri) return;
    void import('@tauri-apps/api/window').then(({ getCurrentWindow }) =>
      getCurrentWindow().close(),
    );
  };

  // ========== Modern Web Guidance: Application Menubar & Fallbacks ==========
  private setupMenubarBehavior(): void {
    const bar = this.menubarEl()?.nativeElement;
    if (!bar) return;

    const ac = new AbortController();
    const { signal } = ac;
    this.destroyRef.onDestroy(() => ac.abort());

    const triggers = Array.from(
      bar.querySelectorAll<HTMLButtonElement>(':scope > button[popovertarget]'),
    );
    const menuFor = (trigger: HTMLButtonElement): HTMLElement | null => {
      const id = trigger.getAttribute('popovertarget');
      return id ? document.getElementById(id) : null;
    };
    const isMenuOpen = (menu: HTMLElement | null): boolean =>
      Boolean(menu && menu.matches(':popover-open'));

    const positionFallback = (trigger: HTMLButtonElement, menu: HTMLElement): void => {
      if (typeof CSS !== 'undefined' && CSS.supports('position-area', 'block-end')) return;
      const t = trigger.getBoundingClientRect();
      const m = menu.getBoundingClientRect();
      const below = t.bottom + 4 + m.height <= window.innerHeight;
      const top = below ? t.bottom + 4 : Math.max(4, t.top - m.height - 4);
      const left = Math.max(4, Math.min(t.left, window.innerWidth - m.width - 4));
      menu.style.top = `${top}px`;
      menu.style.left = `${left}px`;
    };

    const closeAllMenus = (): void => {
      for (const t of triggers) {
        const m = menuFor(t);
        if (m && isMenuOpen(m)) {
          try {
            m.hidePopover();
          } catch {
            // ignore
          }
        }
      }
      this.openMenuId.set(null);
    };

    const focusMenuItem = (menu: HTMLElement, which: 'first' | 'last'): void => {
      const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('button')).filter(
        (b) => !b.disabled && b.getAttribute('aria-disabled') !== 'true',
      );
      if (!items.length) return;
      const target = which === 'first' ? items[0] : items[items.length - 1];
      target.focus({ preventScroll: true });
    };

    const moveToTrigger = (from: HTMLButtonElement, delta: number): void => {
      const idx = triggers.indexOf(from);
      if (idx < 0) return;
      const next = triggers[(idx + delta + triggers.length) % triggers.length];
      for (const t of triggers) {
        t.tabIndex = t === next ? 0 : -1;
      }
      closeAllMenus();
      next.focus({ preventScroll: true });
      const nextMenu = menuFor(next);
      if (nextMenu && typeof nextMenu.showPopover === 'function') {
        try {
          nextMenu.showPopover();
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener(
      'blur',
      () => {
        this.windowBlurred = true;
      },
      { signal },
    );
    window.addEventListener(
      'focus',
      () => {
        setTimeout(() => {
          this.windowBlurred = false;
        }, 0);
      },
      { signal },
    );

    for (const trigger of triggers) {
      const menu = menuFor(trigger);
      if (!menu) continue;

      menu.addEventListener(
        'toggle',
        (ev: Event) => {
          const toggleEv = ev as ToggleEvent;
          if (toggleEv.newState === 'open') {
            this.openMenuId.set(menu.id);
            for (const t of triggers) {
              t.tabIndex = t === trigger ? 0 : -1;
            }
            positionFallback(trigger, menu);
          } else if (this.openMenuId() === menu.id) {
            this.openMenuId.set(null);
          }
        },
        { signal },
      );

      trigger.addEventListener(
        'pointerenter',
        () => {
          const currentlyOpen = this.openMenuId();
          if (currentlyOpen && currentlyOpen !== menu.id) {
            closeAllMenus();
            trigger.focus({ preventScroll: true });
            try {
              menu.showPopover();
            } catch {
              // ignore
            }
          }
        },
        { signal },
      );

      trigger.addEventListener(
        'keydown',
        (ev: KeyboardEvent) => {
          if (this.windowBlurred) return;
          if (ev.key === 'ArrowRight') {
            ev.preventDefault();
            moveToTrigger(trigger, 1);
          } else if (ev.key === 'ArrowLeft') {
            ev.preventDefault();
            moveToTrigger(trigger, -1);
          } else if (ev.key === 'ArrowDown' || ev.key === 'Home') {
            ev.preventDefault();
            if (!isMenuOpen(menu)) {
              try {
                menu.showPopover();
              } catch {
                // ignore
              }
            }
            focusMenuItem(menu, 'first');
          } else if (ev.key === 'End') {
            ev.preventDefault();
            if (!isMenuOpen(menu)) {
              try {
                menu.showPopover();
              } catch {
                // ignore
              }
            }
            focusMenuItem(menu, 'last');
          } else if (ev.key === 'Tab') {
            closeAllMenus();
          }
        },
        { signal },
      );

      const list = menu.querySelector<HTMLElement>('[focusgroup~="menu"]');
      if (list) {
        const nativeFocusgroup = 'focusGroup' in HTMLElement.prototype;
        if (!nativeFocusgroup) {
          list.setAttribute('role', 'menu');
          list.querySelectorAll<HTMLButtonElement>('button:not([role])').forEach((item) => {
            item.setAttribute('role', 'menuitem');
          });
        }

        list.addEventListener(
          'keydown',
          (ev: KeyboardEvent) => {
            if (ev.key === 'ArrowRight') {
              ev.preventDefault();
              moveToTrigger(trigger, 1);
              return;
            }
            if (ev.key === 'ArrowLeft') {
              ev.preventDefault();
              moveToTrigger(trigger, -1);
              return;
            }
            if (ev.key === 'Tab') {
              closeAllMenus();
              return;
            }
            if (!nativeFocusgroup && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) {
              const items = Array.from(list.querySelectorAll<HTMLButtonElement>('button')).filter(
                (item) => !item.disabled && item.getAttribute('aria-disabled') !== 'true',
              );
              const current = items.indexOf(document.activeElement as HTMLButtonElement);
              if (current < 0 || !items.length) return;
              const nextIdx =
                ev.key === 'Home'
                  ? 0
                  : ev.key === 'End'
                    ? items.length - 1
                    : (current + (ev.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
              ev.preventDefault();
              items[nextIdx].focus({ preventScroll: true });
            }
          },
          { signal },
        );
      }
    }
  }

  private setupToolbarFocusgroupFallback(bar: HTMLElement): (() => void) | undefined {
    if ('focusGroup' in HTMLElement.prototype) return undefined;

    const ac = new AbortController();
    const { signal } = ac;

    const getItems = (): HTMLElement[] =>
      Array.from(bar.querySelectorAll<HTMLElement>('button, input[type="range"]'));

    const syncTabindex = (active?: HTMLElement): void => {
      const items = getItems();
      const target = active && items.includes(active) ? active : items[0];
      for (const el of items) {
        el.tabIndex = el === target ? 0 : -1;
      }
    };

    syncTabindex();

    bar.addEventListener(
      'focusin',
      (ev: FocusEvent) => {
        const target = ev.target as HTMLElement | null;
        if (target && getItems().includes(target)) {
          syncTabindex(target);
        }
      },
      { signal },
    );

    bar.addEventListener(
      'keydown',
      (ev: KeyboardEvent) => {
        if ((ev.target as HTMLElement)?.tagName === 'INPUT') return;
        const items = getItems();
        const current = items.indexOf(document.activeElement as HTMLElement);
        if (current < 0 || !items.length) return;

        const rtl = getComputedStyle(bar).direction === 'rtl';
        let nextIdx = -1;
        if (ev.key === 'ArrowRight') nextIdx = (current + (rtl ? -1 : 1) + items.length) % items.length;
        else if (ev.key === 'ArrowLeft') nextIdx = (current + (rtl ? 1 : -1) + items.length) % items.length;
        else if (ev.key === 'Home') nextIdx = 0;
        else if (ev.key === 'End') nextIdx = items.length - 1;
        else return;

        ev.preventDefault();
        syncTabindex(items[nextIdx]);
        items[nextIdx].focus({ preventScroll: true });
      },
      { signal },
    );

    return () => ac.abort();
  }
}
