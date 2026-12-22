import { Injectable, inject, signal } from '@angular/core';
import { WasmEngineService } from '../wasm-engine.service';
import {
  type AnimatronProjectPayload,
  type ProjectTemplate,
  ProjectFileService,
  createProjectId,
} from './project-file.service';
import { type RecentProjectEntry, RecentProjectsService } from './recent-projects.service';

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

@Injectable({ providedIn: 'root' })
export class ProjectSessionService {
  private readonly engine = inject(WasmEngineService);
  private readonly projectFile = inject(ProjectFileService);
  private readonly recentProjects = inject(RecentProjectsService);

  readonly hasActiveProject = signal(false);
  readonly projectId = signal('');
  readonly projectName = signal('Sin título');
  readonly projectFps = signal(60);
  readonly filePath = signal<string | null>(null);
  readonly hasUnsavedChanges = signal(false);
  readonly isDemoProject = signal(false);
  readonly createdAt = signal(0);

  async createNewProject(name: string, fps: number, template: ProjectTemplate): Promise<void> {
    await this.engine.init();

    const cleanName = name.trim() || 'Personaje_01';
    const cleanFps = Math.max(12, Math.min(120, Math.round(Number.isFinite(fps) ? fps : 60)));
    const id = createProjectId();
    const now = Date.now();

    if (template === 'starter') {
      this.engine.loadStarterRig(cleanName);
    } else {
      this.engine.loadEmptyProject(cleanName);
    }

    this.projectId.set(id);
    this.projectName.set(cleanName);
    this.projectFps.set(cleanFps);
    this.filePath.set(null);
    this.createdAt.set(now);
    this.isDemoProject.set(false);
    this.hasUnsavedChanges.set(false);
    this.hasActiveProject.set(true);

    const payload = this.buildPayload(now);
    if (payload) {
      const serialized = this.projectFile.serializeProject(payload);
      await this.recentProjects.recordProject(
        payload,
        serialized,
        this.engine.projection().bones.length,
        null,
      );
    }
  }

  async openDemoProject(): Promise<void> {
    await this.engine.init();
    this.engine.loadDemoProject();

    this.projectId.set(createProjectId());
    this.projectName.set('DemoHero');
    this.projectFps.set(60);
    this.filePath.set(null);
    this.createdAt.set(Date.now());
    this.isDemoProject.set(true);
    this.hasUnsavedChanges.set(false);
    this.hasActiveProject.set(true);
  }

  async openProjectViaDialog(): Promise<{ ok: boolean; cancelled?: boolean; error?: string }> {
    try {
      const result = await this.projectFile.openProjectFile();
      if (!result) {
        return { ok: false, cancelled: true };
      }
      return await this.activateLoadedProject(result.project, result.filePath ?? null);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'No se pudo abrir el archivo seleccionado.',
      };
    }
  }

  async openRecentProject(entry: RecentProjectEntry): Promise<{ ok: boolean; error?: string }> {
    let payload: AnimatronProjectPayload | null = null;
    let resolvedPath: string | null = entry.filePath ?? null;

    if (entry.filePath && isTauriRuntime()) {
      try {
        payload = await this.projectFile.openProjectFromPath(entry.filePath);
      } catch (diskErr) {
        const snapshot = await this.recentProjects.loadSnapshot(entry.key);
        if (snapshot) {
          try {
            payload = this.projectFile.deserializeProject(snapshot);
          } catch {
            return {
              ok: false,
              error: diskErr instanceof Error ? diskErr.message : 'No se pudo leer el proyecto.',
            };
          }
        } else {
          return {
            ok: false,
            error:
              diskErr instanceof Error
                ? diskErr.message
                : `No se pudo abrir "${entry.name}" desde disco.`,
          };
        }
      }
    } else {
      const snapshot = await this.recentProjects.loadSnapshot(entry.key);
      if (!snapshot) {
        return {
          ok: false,
          error: `No se encontró una copia local guardada de "${entry.name}".`,
        };
      }
      try {
        payload = this.projectFile.deserializeProject(snapshot);
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : `El borrador "${entry.name}" está dañado.`,
        };
      }
    }

    return this.activateLoadedProject(payload, resolvedPath);
  }

  async saveCurrentProject(saveAs = false): Promise<boolean> {
    if (!this.hasActiveProject()) return false;
    const payload = this.buildPayload(Date.now());
    if (!payload) return false;

    const result = await this.projectFile.saveProjectFile(payload, {
      existingPath: this.filePath(),
      saveAs,
    });
    if (!result.saved) return false;

    const nextPath = result.filePath ?? this.filePath();
    this.filePath.set(nextPath);
    this.isDemoProject.set(false);
    this.hasUnsavedChanges.set(false);

    const serialized = this.projectFile.serializeProject(payload);
    await this.recentProjects.recordProject(
      payload,
      serialized,
      this.engine.projection().bones.length,
      nextPath,
    );
    return true;
  }

  renameProject(name: string): void {
    const clean = name.trim();
    if (!clean || clean === this.projectName()) return;
    this.projectName.set(clean);
    this.hasUnsavedChanges.set(true);

    if (!this.isDemoProject() && this.recentProjects.hasEntry(this.projectId(), this.filePath())) {
      const payload = this.buildPayload(Date.now());
      if (payload) {
        void this.recentProjects.recordProject(
          payload,
          this.projectFile.serializeProject(payload),
          this.engine.projection().bones.length,
          this.filePath(),
        );
      }
    }
  }

  markDirty(): void {
    if (this.hasActiveProject()) {
      this.hasUnsavedChanges.set(true);
    }
  }

  closeToWelcome(): void {
    this.hasActiveProject.set(false);
    this.isDemoProject.set(false);
  }

  private async activateLoadedProject(
    payload: AnimatronProjectPayload,
    filePath: string | null,
  ): Promise<{ ok: boolean; error?: string }> {
    await this.engine.init();

    const loaded = this.engine.loadSkeletonJson(JSON.stringify(payload.skeleton));
    if (!loaded) {
      return {
        ok: false,
        error: this.engine.error() ?? 'El esqueleto del proyecto no es válido.',
      };
    }

    this.projectId.set(payload.id);
    this.projectName.set(payload.name);
    this.projectFps.set(payload.fps);
    this.filePath.set(filePath);
    this.createdAt.set(payload.createdAt);
    this.isDemoProject.set(false);
    this.hasUnsavedChanges.set(false);
    this.hasActiveProject.set(true);

    const serialized = this.projectFile.serializeProject(payload);
    await this.recentProjects.recordProject(
      payload,
      serialized,
      this.engine.projection().bones.length,
      filePath,
    );
    return { ok: true };
  }

  private buildPayload(updatedAt: number): AnimatronProjectPayload | null {
    const rawSkeleton = this.engine.exportSkeletonJson();
    if (!rawSkeleton) return null;
    try {
      const skeleton = JSON.parse(rawSkeleton) as AnimatronProjectPayload['skeleton'];
      if (!skeleton || !Array.isArray(skeleton.bones)) return null;
      return {
        format: 'animatron-project',
        version: 1,
        id: this.projectId() || createProjectId(),
        name: this.projectName(),
        fps: this.projectFps(),
        createdAt: this.createdAt() || updatedAt,
        updatedAt,
        skeleton: {
          ...skeleton,
          name: this.projectName(),
        },
      };
    } catch {
      return null;
    }
  }
}
