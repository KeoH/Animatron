import { Component, DestroyRef, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { invoke } from '@tauri-apps/api/core';
import { TopbarComponent, isTauriRuntime } from './components/topbar/topbar.component';
import {
  INHERIT_MODE_OPTIONS,
  WasmEngineService,
  type BoneProjection,
} from './core/wasm-engine.service';
import { Webgl2ViewportComponent } from './viewport/webgl2-viewport.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [TopbarComponent, Webgl2ViewportComponent],
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly engine = inject(WasmEngineService);
  protected readonly inheritOptions = INHERIT_MODE_OPTIONS;
  private readonly destroyRef = inject(DestroyRef);

  private readonly viewportRef = viewChild(Webgl2ViewportComponent);
  private readonly shortcutsDialogRef = viewChild<ElementRef<HTMLDialogElement>>('shortcutsDialog');
  private readonly aboutDialogRef = viewChild<ElementRef<HTMLDialogElement>>('aboutDialog');

  protected readonly workspaceMode = signal<'setup' | 'animate'>('setup');
  protected readonly leftTab = signal<'bones' | 'drawOrder'>('bones');
  protected readonly idleDemo = signal(true);
  protected readonly showBones = signal(true);
  protected readonly showLabels = signal(false);
  protected readonly pixelArtMode = signal(false);
  protected readonly showLeftPanel = signal(true);
  protected readonly showRightPanel = signal(true);
  protected readonly showDopesheet = signal(false);
  protected readonly leftWidth = signal(245);
  protected readonly rightWidth = signal(270);
  protected readonly tauriHostStatus = signal<string>('Web Preview (sin host Tauri)');

  private dragSide: 'left' | 'right' | null = null;

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    const isTyping =
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement ||
      Boolean(target?.isContentEditable);

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'q') {
      if (isTauriRuntime()) {
        event.preventDefault();
        void import('@tauri-apps/api/window').then(({ getCurrentWindow }) =>
          getCurrentWindow().close(),
        );
      }
      return;
    }

    if (isTyping) return;

    if (event.key === '1') {
      this.setMode('setup');
    } else if (event.key === '2') {
      this.setMode('animate');
    } else if (event.key === 'Escape') {
      this.engine.selectBone(null);
    } else if (event.key === 'r' || event.key === 'R') {
      this.resetPose();
    } else if (event.key === '?') {
      event.preventDefault();
      this.openShortcuts();
    }
  };

  async ngOnInit(): Promise<void> {
    window.addEventListener('keydown', this.onKeyDown);
    this.destroyRef.onDestroy(() => window.removeEventListener('keydown', this.onKeyDown));

    await this.engine.init();

    if (isTauriRuntime()) {
      try {
        const info = await invoke<string>('host_info');
        const parsed = JSON.parse(info) as { name: string; schemaVersion: string };
        this.tauriHostStatus.set(`Tauri v2 • v${parsed.schemaVersion}`);
      } catch {
        this.tauriHostStatus.set('Tauri v2 conectado');
      }
    }
  }

  protected setMode(mode: 'setup' | 'animate'): void {
    this.workspaceMode.set(mode);
    if (mode === 'animate') {
      this.showDopesheet.set(true);
    }
  }

  protected toggleIdleDemo(): void {
    this.idleDemo.update((v) => !v);
  }

  protected resetPose(): void {
    this.idleDemo.set(false);
    this.engine.resetPose();
  }

  protected selectRootBone(): void {
    const first = this.engine.projection().bones[0];
    if (first) {
      this.engine.selectBone(first.index);
    }
  }

  protected clearSelection(): void {
    this.engine.selectBone(null);
  }

  protected fitView(): void {
    this.viewportRef()?.fitView();
  }

  protected openShortcuts(): void {
    const dialog = this.shortcutsDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  protected openAbout(): void {
    const dialog = this.aboutDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  protected closeDialog(dialog: HTMLDialogElement): void {
    if (dialog.open) {
      dialog.close();
    }
  }

  protected onDialogBackdropClick(event: MouseEvent, dialog: HTMLDialogElement): void {
    if (event.target === dialog) {
      this.closeDialog(dialog);
    }
  }

  protected updateBoneField(
    bone: BoneProjection,
    field: 'x' | 'y' | 'rotation' | 'scaleX' | 'scaleY',
    event: Event,
  ): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (Number.isNaN(val)) return;
    this.idleDemo.set(false);
    this.engine.setBoneTransform(
      bone.index,
      field === 'x' ? val : bone.x,
      field === 'y' ? val : bone.y,
      field === 'rotation' ? val : bone.rotation,
      field === 'scaleX' ? val : bone.scaleX,
      field === 'scaleY' ? val : bone.scaleY,
    );
  }

  protected updateBoneInherit(bone: BoneProjection, event: Event): void {
    const code = Number((event.target as HTMLSelectElement).value);
    this.engine.setBoneInherit(bone.index, code);
  }

  protected inheritCodeOf(bone: BoneProjection): number {
    return this.inheritOptions.find((o) => o.value === bone.inherit)?.code ?? 0;
  }

  protected boneDotColor(color: [number, number, number, number]): string {
    return `rgb(${Math.round(color[0] * 255)}, ${Math.round(color[1] * 255)}, ${Math.round(color[2] * 255)})`;
  }

  protected startResize(side: 'left' | 'right', event: PointerEvent): void {
    event.preventDefault();
    this.dragSide = side;
    const onMove = (e: PointerEvent) => {
      if (this.dragSide === 'left') {
        this.leftWidth.set(Math.min(420, Math.max(180, e.clientX)));
      } else if (this.dragSide === 'right') {
        this.rightWidth.set(Math.min(420, Math.max(200, window.innerWidth - e.clientX)));
      }
    };
    const onUp = () => {
      this.dragSide = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }
}
