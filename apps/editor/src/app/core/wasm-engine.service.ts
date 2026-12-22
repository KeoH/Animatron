import { Injectable, computed, signal } from '@angular/core';
import initWasm, { EditorSession, type InitOutput } from '@animatron/wasm-bridge';

export type InheritMode =
  | 'normal'
  | 'onlyTranslation'
  | 'noRotationOrReflection'
  | 'noScale'
  | 'noScaleOrReflection';

export type BlendMode = 'normal' | 'additive' | 'multiply';

export const INHERIT_MODE_OPTIONS: ReadonlyArray<{ value: InheritMode; code: number; label: string }> = [
  { value: 'normal', code: 0, label: 'Normal (TRS + Flip)' },
  { value: 'onlyTranslation', code: 1, label: 'OnlyTranslation' },
  { value: 'noRotationOrReflection', code: 2, label: 'NoRotationOrReflection' },
  { value: 'noScale', code: 3, label: 'NoScale (sin deformar)' },
  { value: 'noScaleOrReflection', code: 4, label: 'NoScaleOrReflection' },
];

export interface BoneProjection {
  index: number;
  name: string;
  parent: number | null;
  depth: number;
  length: number;
  inherit: InheritMode;
  color: [number, number, number, number];
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
}

export interface SlotProjection {
  index: number;
  name: string;
  boneName: string;
  blendMode: BlendMode;
  attachment: string | null;
}

export interface EditorProjection {
  mode: 'setup' | 'animate';
  selectedBone: number | null;
  hoveredBone: number | null;
  bones: BoneProjection[];
  drawOrder: SlotProjection[];
  vertexCount: number;
  triangleCount: number;
  drawCalls: number;
  floatsPerVertex: number;
  floatsPerBoneOverlay: number;
}

export interface ZeroCopyRenderView {
  vertices: Float32Array;
  indices: Uint16Array;
  batches: Uint32Array;
  bonesOverlay: Float32Array;
}

@Injectable({ providedIn: 'root' })
export class WasmEngineService {
  private wasmOutput: InitOutput | null = null;
  private session: EditorSession | null = null;

  readonly ready = signal(false);
  readonly error = signal<string | null>(null);
  readonly projection = signal<EditorProjection>({
    mode: 'setup',
    selectedBone: null,
    hoveredBone: null,
    bones: [],
    drawOrder: [],
    vertexCount: 0,
    triangleCount: 0,
    drawCalls: 0,
    floatsPerVertex: 8,
    floatsPerBoneOverlay: 10,
  });

  readonly selectedBoneData = computed<BoneProjection | null>(() => {
    const p = this.projection();
    if (p.selectedBone === null) return null;
    return p.bones[p.selectedBone] ?? null;
  });

  async init(): Promise<void> {
    if (this.ready()) return;
    try {
      this.wasmOutput = await initWasm({
        module_or_path: '/wasm/animatron_editor_core_bg.wasm',
      });
      this.session = new EditorSession();
      this.syncProjection();
      this.ready.set(true);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
    }
  }

  selectBone(index: number | null): void {
    if (!this.session) return;
    this.session.select_bone(index ?? -1);
    this.syncProjection();
  }

  hoverBone(index: number | null): void {
    if (!this.session) return;
    this.session.hover_bone(index ?? -1);
  }

  pickBone(worldX: number, worldY: number, tolerance: number): number | null {
    if (!this.session) return null;
    const hit = this.session.pick_bone(worldX, worldY, tolerance);
    return hit >= 0 ? hit : null;
  }

  setBoneTransform(
    index: number,
    x: number,
    y: number,
    rotation: number,
    scaleX: number,
    scaleY: number,
  ): void {
    if (!this.session) return;
    this.session.set_bone_transform(index, x, y, rotation, scaleX, scaleY);
    this.syncProjection();
  }

  setBoneInherit(index: number, inheritCode: number): void {
    if (!this.session) return;
    this.session.set_bone_inherit(index, inheritCode);
    this.syncProjection();
  }

  stepIdleDemo(timeSec: number): void {
    if (!this.session) return;
    this.session.step_idle_demo(timeSec);
    this.syncProjection();
  }

  resetPose(): void {
    if (!this.session) return;
    this.session.reset_pose();
    this.syncProjection();
  }

  loadEmptyProject(name: string): void {
    if (!this.session) return;
    this.session.load_empty_project(name);
    this.syncProjection();
  }

  loadStarterRig(name: string): void {
    if (!this.session) return;
    this.session.load_starter_rig(name);
    this.syncProjection();
  }

  loadDemoProject(): void {
    if (!this.session) return;
    this.session.load_demo_project();
    this.syncProjection();
  }

  exportSkeletonJson(): string | null {
    if (!this.session) return null;
    return this.session.export_skeleton_json();
  }

  loadSkeletonJson(json: string): boolean {
    if (!this.session) return false;
    try {
      this.session.load_skeleton_json(json);
      this.syncProjection();
      return true;
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
      return false;
    }
  }

  /**
   * Vistas Zero-Copy directamente sobre la memoria lineal de WebAssembly.
   */
  getRenderView(): ZeroCopyRenderView | null {
    if (!this.wasmOutput || !this.session) return null;
    const buffer = this.wasmOutput.memory.buffer;
    return {
      vertices: new Float32Array(buffer, this.session.vertices_ptr(), this.session.vertices_len()),
      indices: new Uint16Array(buffer, this.session.indices_ptr(), this.session.indices_len()),
      batches: new Uint32Array(buffer, this.session.batches_ptr(), this.session.batches_len()),
      bonesOverlay: new Float32Array(
        buffer,
        this.session.bones_overlay_ptr(),
        this.session.bones_overlay_len(),
      ),
    };
  }

  private syncProjection(): void {
    if (!this.session) return;
    const raw = this.session.projection_json();
    this.projection.set(JSON.parse(raw) as EditorProjection);
  }
}
