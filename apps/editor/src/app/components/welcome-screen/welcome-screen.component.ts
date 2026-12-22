import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { ProjectSessionService } from '../../core/services/project-session.service';
import {
  type RecentProjectEntry,
  RecentProjectsService,
} from '../../core/services/recent-projects.service';

const DEFAULT_VISIBLE_RECENTS = 10;

@Component({
  selector: 'app-welcome-screen',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="welcome-host studio-scroll">
      <div class="welcome-container">
        <header class="welcome-header">
          <img
            src="icon.svg"
            class="welcome-logo"
            width="40"
            height="40"
            alt=""
            aria-hidden="true"
          />
          <div class="welcome-heading-group">
            <h1 class="welcome-title">Animatron</h1>
            <p class="welcome-subtitle">Editor de animación esquelética 2D para videojuegos</p>
          </div>
        </header>

        <div class="welcome-grid">
          <!-- Left column: Start actions (VS Code / Spritarium style) -->
          <section class="welcome-col" aria-labelledby="welcome-start-heading">
            <h2 id="welcome-start-heading" class="section-heading">Iniciar</h2>
            <ul class="action-list" role="list">
              <li>
                <button
                  type="button"
                  class="start-action"
                  (click)="openNewProject.emit()"
                >
                  <svg
                    class="action-icon"
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="12" y1="18" x2="12" y2="12" />
                    <line x1="9" y1="15" x2="15" y2="15" />
                  </svg>
                  <span>Nuevo proyecto…</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  class="start-action"
                  [attr.aria-disabled]="opening()"
                  (click)="onOpenProject()"
                >
                  <svg
                    class="action-icon"
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  </svg>
                  <span>Abrir proyecto…</span>
                </button>
              </li>
              <li class="action-divider-item">
                <button
                  type="button"
                  class="start-action secondary"
                  (click)="onOpenDemo()"
                >
                  <svg
                    class="action-icon"
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z" />
                  </svg>
                  <span>Abrir proyecto de ejemplo</span>
                </button>
              </li>
            </ul>
          </section>

          <!-- Right column: Recent projects list -->
          <section class="welcome-col recent-col" aria-labelledby="welcome-recent-heading">
            <div class="recent-header">
              <h2 id="welcome-recent-heading" class="section-heading">Proyectos recientes</h2>
              @if (entries().length > 0) {
                <button
                  type="button"
                  class="clear-btn"
                  title="Limpiar lista"
                  (click)="onClearRecents()"
                >
                  Limpiar
                </button>
              }
            </div>

            @if (errorState(); as err) {
              <div class="error-banner" role="alert">
                <p class="error-text">{{ err.message }}</p>
                <div class="error-actions">
                  @if (err.entryKey) {
                    <button
                      type="button"
                      class="error-action-btn"
                      (click)="removeFailedEntry(err.entryKey)"
                    >
                      Quitar de recientes
                    </button>
                  }
                  <button
                    type="button"
                    class="error-dismiss-btn"
                    aria-label="Cerrar error"
                    (click)="errorState.set(null)"
                  >
                    ✕
                  </button>
                </div>
              </div>
            }

            @if (entries().length === 0) {
              <div class="empty-recents">
                <p class="empty-primary">Todavía no hay proyectos recientes.</p>
                <p class="empty-hint">
                  Crea un proyecto nuevo o abre un archivo <code>.animproj</code> o
                  <code>.animatron.json</code> para empezar.
                </p>
              </div>
            } @else {
              <ul class="recent-list" role="list">
                @for (entry of visibleEntries(); track entry.key) {
                  <li class="recent-row">
                    <button
                      type="button"
                      class="recent-item-btn"
                      [title]="buildTooltip(entry)"
                      [attr.aria-disabled]="opening()"
                      (click)="onOpenRecent(entry)"
                    >
                      <span class="recent-name">{{ entry.name }}</span>
                      <span class="recent-path">{{ formatLocation(entry) }}</span>
                      <span class="recent-dims">
                        {{ entry.fps }} FPS · {{ entry.boneCount }}
                        {{ entry.boneCount === 1 ? 'hueso' : 'huesos' }}
                      </span>
                    </button>
                    <button
                      type="button"
                      class="recent-remove-btn"
                      [attr.aria-label]="'Quitar de recientes: ' + entry.name"
                      title="Quitar de recientes"
                      (click)="onRemoveEntry(entry.key)"
                    >
                      ×
                    </button>
                  </li>
                }
              </ul>

              @if (entries().length > defaultLimit) {
                <button
                  type="button"
                  class="more-btn"
                  (click)="showAll.update(v => !v)"
                >
                  @if (showAll()) {
                    Mostrar menos
                  } @else {
                    Más… ({{ entries().length - defaultLimit }})
                  }
                </button>
              }
            }
          </section>
        </div>
      </div>
    </main>
  `,
  styles: [`
    :host {
      display: flex;
      flex: 1 1 auto;
      min-block-size: 0;
      min-inline-size: 0;
      background: var(--bg-app);
    }

    .welcome-host {
      flex: 1 1 auto;
      min-block-size: 0;
      inline-size: 100%;
      overflow-y: auto;
      scrollbar-gutter: stable;
      overscroll-behavior: contain;
      display: flex;
      justify-content: center;
      align-items: safe flex-start;
      padding-block: clamp(2.5rem, 9dvh, 6.5rem) 3rem;
      padding-inline: clamp(1.5rem, 6vw, 4rem);
      container: welcome / inline-size;
    }

    .welcome-container {
      inline-size: 100%;
      max-inline-size: 880px;
      display: flex;
      flex-direction: column;
      gap: 2rem;
    }

    .welcome-header {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .welcome-logo {
      display: block;
      inline-size: 40px;
      block-size: 40px;
      border-radius: 10px;
      flex-shrink: 0;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
    }

    .welcome-heading-group {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-inline-size: 0;
    }

    .welcome-title {
      margin: 0;
      font-size: clamp(1.65rem, 3cqi, 2.05rem);
      font-weight: 500;
      letter-spacing: -0.02em;
      color: var(--text-primary);
      line-height: 1.15;
    }

    .welcome-subtitle {
      margin: 0;
      font-size: 0.9rem;
      color: var(--text-secondary);
    }

    .welcome-grid {
      display: grid;
      grid-template-columns: minmax(210px, 270px) minmax(0, 1fr);
      gap: clamp(2rem, 6cqi, 4.75rem);
      align-items: start;
    }

    @container welcome (inline-size < 640px) {
      .welcome-grid {
        grid-template-columns: minmax(0, 1fr);
        gap: 2rem;
      }
    }

    .welcome-col {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      min-inline-size: 0;
    }

    .section-heading {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 500;
      color: var(--text-primary);
      letter-spacing: -0.01em;
    }

    /* ========== LEFT COLUMN: START ACTIONS ========== */
    .action-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .action-divider-item {
      margin-block-start: 10px;
      padding-block-start: 10px;
      border-block-start: 1px solid var(--border-subtle);
    }

    .start-action {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-block-size: 32px;
      padding-block: 4px;
      padding-inline: 8px;
      margin-inline-start: -8px;
      border: 1px solid transparent;
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--info);
      font-size: 13.5px;
      font-weight: 450;
      text-align: start;
      cursor: pointer;
    }

    .start-action.secondary {
      color: var(--text-secondary);
      font-size: 13px;
    }

    .action-icon {
      flex-shrink: 0;
      opacity: 0.92;
    }

    @media (hover: hover) {
      .start-action:hover {
        background: var(--bg-surface);
        color: #67e8f9;
      }

      .start-action.secondary:hover {
        background: var(--bg-surface);
        color: var(--text-primary);
      }
    }

    .start-action:focus-visible {
      outline: 2px solid var(--accent-hover);
      outline-offset: 2px;
    }

    .start-action[aria-disabled='true'],
    .recent-item-btn[aria-disabled='true'] {
      opacity: 0.55;
      cursor: progress;
    }

    /* ========== RIGHT COLUMN: RECENT PROJECTS ========== */
    .recent-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }

    .clear-btn {
      min-block-size: 24px;
      padding: 2px 8px;
      border: 1px solid transparent;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--text-muted);
      font-size: 12px;
      cursor: pointer;
    }

    @media (hover: hover) {
      .clear-btn:hover {
        color: var(--text-secondary);
        background: var(--bg-surface);
      }
    }

    .error-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 12px;
      border-radius: var(--radius-md);
      background: var(--danger-dim);
      border: 1px solid rgba(239, 68, 68, 0.35);
      color: #fecaca;
      font-size: 12.5px;
    }

    .error-text {
      margin: 0;
      line-height: 1.4;
    }

    .error-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .error-action-btn {
      min-block-size: 26px;
      padding: 0 9px;
      border-radius: var(--radius-sm);
      border: 1px solid rgba(252, 165, 165, 0.35);
      background: rgba(15, 23, 42, 0.45);
      color: #fecaca;
      font-size: 12px;
      white-space: nowrap;
      cursor: pointer;
    }

    .error-dismiss-btn {
      min-inline-size: 24px;
      min-block-size: 24px;
      padding: 0;
      border: none;
      border-radius: var(--radius-sm);
      background: transparent;
      color: #fecaca;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    @media (hover: hover) {
      .error-action-btn:hover,
      .error-dismiss-btn:hover {
        background: rgba(239, 68, 68, 0.28);
      }
    }

    .empty-recents {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-block: 6px;
    }

    .empty-primary {
      margin: 0;
      color: var(--text-secondary);
      font-size: 13.5px;
    }

    .empty-hint {
      margin: 0;
      color: var(--text-muted);
      font-size: 12.5px;
      line-height: 1.5;
    }

    .empty-hint code {
      font-family: var(--font-mono);
      font-size: 11.5px;
      padding: 1px 5px;
      border-radius: var(--radius-sm);
      background: var(--bg-surface);
      color: var(--text-secondary);
    }

    .recent-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .recent-row {
      display: flex;
      align-items: center;
      gap: 4px;
      border-radius: var(--radius-md);
      margin-inline-start: -8px;
      padding-inline-end: 4px;
    }

    @media (hover: hover) {
      .recent-row:hover {
        background: var(--bg-surface);
      }
    }

    .recent-item-btn {
      flex: 1 1 auto;
      min-inline-size: 0;
      min-block-size: 30px;
      padding-block: 4px;
      padding-inline: 8px;
      border: none;
      border-radius: var(--radius-md);
      background: transparent;
      display: flex;
      align-items: baseline;
      gap: 12px;
      text-align: start;
      cursor: pointer;
    }

    .recent-name {
      color: var(--info);
      font-size: 13.5px;
      font-weight: 450;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-inline-size: 46%;
      flex-shrink: 0;
    }

    @media (hover: hover) {
      .recent-item-btn:hover .recent-name {
        color: #67e8f9;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
    }

    .recent-path {
      flex: 1 1 auto;
      min-inline-size: 0;
      color: var(--text-secondary);
      font-size: 12.5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .recent-dims {
      flex-shrink: 0;
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--text-muted);
      white-space: nowrap;
    }

    .recent-remove-btn {
      flex-shrink: 0;
      min-inline-size: 24px;
      min-block-size: 24px;
      padding: 0;
      border: none;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--text-muted);
      font-size: 16px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      cursor: pointer;
    }

    .recent-row:hover .recent-remove-btn,
    .recent-row:focus-within .recent-remove-btn,
    .recent-remove-btn:focus-visible {
      opacity: 1;
    }

    @media (hover: none) {
      .recent-remove-btn {
        opacity: 0.8;
      }
    }

    @media (hover: hover) {
      .recent-remove-btn:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
    }

    .more-btn {
      align-self: flex-start;
      min-block-size: 28px;
      margin-block-start: 4px;
      margin-inline-start: -8px;
      padding: 2px 8px;
      border: none;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--info);
      font-size: 13px;
      cursor: pointer;
    }

    @media (hover: hover) {
      .more-btn:hover {
        color: #67e8f9;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
    }

    @media (prefers-reduced-motion: no-preference) {
      .start-action,
      .recent-row,
      .recent-remove-btn,
      .clear-btn {
        transition: background-color 110ms ease, color 110ms ease, opacity 110ms ease;
      }
    }
  `],
})
export class WelcomeScreenComponent {
  private readonly projectSession = inject(ProjectSessionService);
  private readonly recentProjects = inject(RecentProjectsService);

  readonly openNewProject = output<void>();
  readonly openDemo = output<void>();

  readonly defaultLimit = DEFAULT_VISIBLE_RECENTS;
  readonly entries = this.recentProjects.entries;
  readonly showAll = signal(false);
  readonly opening = signal(false);
  readonly errorState = signal<{ message: string; entryKey?: string } | null>(null);

  readonly visibleEntries = computed(() => {
    const all = this.entries();
    return this.showAll() ? all : all.slice(0, this.defaultLimit);
  });

  formatLocation(entry: RecentProjectEntry): string {
    if (entry.filePath) {
      return this.recentProjects.formatDirectory(entry.filePath);
    }
    return 'Borrador local';
  }

  buildTooltip(entry: RecentProjectEntry): string {
    const meta = `${entry.fps} FPS · ${entry.boneCount} ${entry.boneCount === 1 ? 'hueso' : 'huesos'}`;
    if (entry.filePath) {
      return `${entry.name} (${meta})\n${entry.filePath}`;
    }
    return `${entry.name} (${meta}) — guardado localmente en la app`;
  }

  async onOpenProject(): Promise<void> {
    if (this.opening()) return;
    this.errorState.set(null);
    this.opening.set(true);
    try {
      const res = await this.projectSession.openProjectViaDialog();
      if (!res.ok && !res.cancelled && res.error) {
        this.errorState.set({ message: res.error });
      }
    } finally {
      this.opening.set(false);
    }
  }

  onOpenDemo(): void {
    this.errorState.set(null);
    this.openDemo.emit();
  }

  async onOpenRecent(entry: RecentProjectEntry): Promise<void> {
    if (this.opening()) return;
    this.errorState.set(null);
    this.opening.set(true);
    try {
      const res = await this.projectSession.openRecentProject(entry);
      if (!res.ok) {
        this.errorState.set({
          message: res.error ?? `No se pudo abrir "${entry.name}".`,
          entryKey: entry.key,
        });
      }
    } finally {
      this.opening.set(false);
    }
  }

  onRemoveEntry(key: string): void {
    this.recentProjects.removeEntry(key);
    if (this.errorState()?.entryKey === key) {
      this.errorState.set(null);
    }
  }

  removeFailedEntry(key: string): void {
    this.recentProjects.removeEntry(key);
    this.errorState.set(null);
  }

  onClearRecents(): void {
    this.recentProjects.clearAll();
    this.errorState.set(null);
    this.showAll.set(false);
  }
}
