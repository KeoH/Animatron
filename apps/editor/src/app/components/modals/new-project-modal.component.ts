import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  output,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { ProjectTemplate } from '../../core/services/project-file.service';
import { ProjectSessionService } from '../../core/services/project-session.service';

interface FpsPreset {
  fps: number;
  label: string;
  hint: string;
}

interface TemplateOption {
  id: ProjectTemplate;
  title: string;
  desc: string;
}

@Component({
  selector: 'app-new-project-modal',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialogEl
      class="studio-dialog"
      closedby="any"
      aria-labelledby="new-project-title"
      (pointerdown)="onBackdropPointerDown($event)"
      (pointerup)="onBackdropPointerUp($event)"
    >
      <header class="dlg-header">
        <h1 id="new-project-title" class="dlg-title">Nuevo proyecto</h1>
        <form method="dialog">
          <button type="submit" class="close-btn" aria-label="Cerrar">✕</button>
        </form>
      </header>

      <div class="dlg-body">
        <label class="field">
          <span>Nombre del proyecto</span>
          <input
            type="text"
            [(ngModel)]="name"
            placeholder="Personaje_01"
            autofocus
            (keydown.enter)="create()"
          />
        </label>

        <div class="block">
          <span class="block-label">Velocidad de fotogramas (FPS)</span>
          <div class="fps-row">
            @for (p of fpsPresets; track p.fps) {
              <button
                type="button"
                class="preset-btn"
                [class.active]="fps === p.fps"
                (click)="fps = p.fps"
              >
                <span class="mono">{{ p.label }}</span>
                <small>{{ p.hint }}</small>
              </button>
            }
          </div>
          <input
            type="number"
            class="fps-input"
            min="12"
            max="120"
            [(ngModel)]="fps"
            aria-label="FPS personalizado"
          />
        </div>

        <div class="block">
          <span class="block-label">Plantilla inicial</span>
          <div class="template-grid">
            @for (tpl of templates; track tpl.id) {
              <button
                type="button"
                class="template-card"
                [class.active]="template === tpl.id"
                (click)="template = tpl.id"
              >
                <span class="template-title">{{ tpl.title }}</span>
                <small class="template-desc">{{ tpl.desc }}</small>
              </button>
            }
          </div>
        </div>
      </div>

      <footer class="dlg-footer">
        <form method="dialog">
          <button type="submit" class="btn-secondary">Cancelar</button>
        </form>
        <button type="button" class="btn-primary" (click)="create()">Crear</button>
      </footer>
    </dialog>
  `,
  styles: [`
    .dlg-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 18px;
      border-bottom: 1px solid var(--border-subtle);
    }

    .dlg-title {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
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

    .dlg-body {
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .field,
    .block {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12px;
      color: var(--text-secondary);
    }

    .block-label {
      font-size: 12px;
      color: var(--text-secondary);
    }

    .field input,
    .fps-input {
      height: 34px;
      padding: 0 10px;
      background: var(--bg-input);
      border: 1px solid var(--border-strong);
      border-radius: var(--radius-md);
      color: var(--text-primary);
      font-size: 13px;
    }

    .fps-input {
      font-family: var(--font-mono);
    }

    .fps-row {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }

    .preset-btn {
      padding: 8px 6px;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--text-primary);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      cursor: pointer;
    }

    .preset-btn small {
      font-size: 10.5px;
      color: var(--text-muted);
    }

    .preset-btn.active {
      border-color: var(--accent-hover);
      background: var(--accent-dim);
      color: var(--text-primary);
    }

    .template-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }

    .template-card {
      padding: 10px 12px;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 3px;
      text-align: left;
      cursor: pointer;
    }

    .template-title {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .template-desc {
      font-size: 11px;
      color: var(--text-muted);
    }

    .template-card.active {
      border-color: var(--accent-hover);
      background: var(--accent-dim);
    }

    .dlg-footer {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
      padding: 12px 18px;
      border-top: 1px solid var(--border-subtle);
      background: var(--bg-surface);
    }

    .btn-secondary,
    .btn-primary {
      height: 32px;
      padding: 0 14px;
      border-radius: var(--radius-md);
      font-size: 12px;
      font-weight: 600;
      border: 1px solid transparent;
      cursor: pointer;
    }

    .btn-secondary {
      background: var(--bg-panel);
      border-color: var(--border-strong);
      color: var(--text-secondary);
    }

    .btn-primary {
      background: var(--accent);
      color: #ffffff;
    }

    .btn-primary:hover {
      background: var(--accent-hover);
    }

    .mono {
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 600;
    }
  `],
})
export class NewProjectModalComponent {
  private readonly projectSession = inject(ProjectSessionService);
  private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialogEl');
  private pressedOutside = false;

  readonly projectCreated = output<void>();

  name = 'Personaje_01';
  fps = 60;
  template: ProjectTemplate = 'empty';

  readonly fpsPresets: readonly FpsPreset[] = [
    { fps: 24, label: '24 FPS', hint: 'Tradicional' },
    { fps: 30, label: '30 FPS', hint: 'Estándar' },
    { fps: 60, label: '60 FPS', hint: 'Fluido' },
  ];

  readonly templates: readonly TemplateOption[] = [
    {
      id: 'empty',
      title: 'Esqueleto vacío',
      desc: 'Solo hueso raíz en (0, 0)',
    },
    {
      id: 'starter',
      title: 'Rig básico',
      desc: 'Raíz, pelvis, torso y cabeza',
    },
  ];

  open(): void {
    this.dialogRef().nativeElement.showModal();
  }

  async create(): Promise<void> {
    const cleanFps = Math.max(12, Math.min(120, Math.round(Number(this.fps) || 60)));
    await this.projectSession.createNewProject(this.name, cleanFps, this.template);
    this.projectCreated.emit();
    this.dialogRef().nativeElement.close();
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
      d.close();
    }
    this.pressedOutside = false;
  }
}
