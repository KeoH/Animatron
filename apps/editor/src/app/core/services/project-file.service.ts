import { Injectable } from '@angular/core';

export type ProjectTemplate = 'empty' | 'starter';

export interface AnimatronProjectPayload {
  format: 'animatron-project';
  version: 1;
  id: string;
  name: string;
  fps: number;
  createdAt: number;
  updatedAt: number;
  skeleton: {
    name?: string;
    bones: unknown[];
    slots?: unknown[];
    regions?: Record<string, unknown>;
  };
}

export interface SaveProjectResult {
  saved: boolean;
  filePath?: string;
}

export interface OpenedProjectResult {
  project: AnimatronProjectPayload;
  filePath?: string;
}

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function createProjectId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeProjectFilename(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'untitled';
}

function clampFps(value: number): number {
  if (!Number.isFinite(value)) return 60;
  return Math.max(12, Math.min(120, Math.round(value)));
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

@Injectable({ providedIn: 'root' })
export class ProjectFileService {
  serializeProject(payload: AnimatronProjectPayload): string {
    return JSON.stringify(payload, null, 2);
  }

  deserializeProject(raw: string): AnimatronProjectPayload {
    const parsed = JSON.parse(raw) as Partial<AnimatronProjectPayload>;
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('El archivo no contiene un proyecto válido de Animatron.');
    }
    if (parsed.format !== 'animatron-project') {
      throw new Error('El archivo no es un proyecto válido de Animatron.');
    }
    if (parsed.version !== 1) {
      throw new Error(`Versión de proyecto no soportada: ${String(parsed.version)}.`);
    }
    if (typeof parsed.name !== 'string' || !parsed.name.trim()) {
      throw new Error('El proyecto no tiene un nombre válido.');
    }
    if (typeof parsed.fps !== 'number' || !Number.isFinite(parsed.fps)) {
      throw new Error('El proyecto no tiene una tasa de FPS válida.');
    }
    if (
      !parsed.skeleton ||
      typeof parsed.skeleton !== 'object' ||
      !Array.isArray(parsed.skeleton.bones)
    ) {
      throw new Error('El proyecto no contiene datos de esqueleto válidos.');
    }

    const now = Date.now();
    return {
      format: 'animatron-project',
      version: 1,
      id: typeof parsed.id === 'string' && parsed.id.trim() ? parsed.id : createProjectId(),
      name: parsed.name.trim(),
      fps: clampFps(parsed.fps),
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : now,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : now,
      skeleton: parsed.skeleton,
    };
  }

  async saveProjectFile(
    payload: AnimatronProjectPayload,
    options?: { existingPath?: string | null; saveAs?: boolean },
  ): Promise<SaveProjectResult> {
    const json = this.serializeProject(payload);
    const defaultName = `${sanitizeProjectFilename(payload.name)}.animproj`;

    if (isTauriRuntime()) {
      if (!options?.saveAs && options?.existingPath) {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('write_project_file', { path: options.existingPath, content: json });
        return { saved: true, filePath: options.existingPath };
      }

      const { save } = await import('@tauri-apps/plugin-dialog');
      const { writeTextFile } = await import('@tauri-apps/plugin-fs');
      const path = await save({
        defaultPath: options?.existingPath || defaultName,
        filters: [{ name: 'Proyecto Animatron', extensions: ['animproj', 'json'] }],
      });
      if (!path) return { saved: false };
      await writeTextFile(path, json);
      return { saved: true, filePath: path };
    }

    triggerBrowserDownload(new Blob([json], { type: 'application/json' }), defaultName);
    return { saved: true };
  }

  async openProjectFile(): Promise<OpenedProjectResult | null> {
    if (isTauriRuntime()) {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const { readTextFile } = await import('@tauri-apps/plugin-fs');
      const selected = await open({
        multiple: false,
        filters: [{ name: 'Proyecto Animatron', extensions: ['animproj', 'json'] }],
      });
      if (!selected || Array.isArray(selected)) return null;
      const content = await readTextFile(selected);
      return {
        project: this.deserializeProject(content),
        filePath: selected,
      };
    }

    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.animproj,.json,application/json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        try {
          const text = await file.text();
          resolve({ project: this.deserializeProject(text) });
        } catch (err) {
          reject(err);
        }
      };
      input.oncancel = () => resolve(null);
      input.click();
    });
  }

  async openProjectFromPath(filePath: string): Promise<AnimatronProjectPayload> {
    if (!isTauriRuntime()) {
      throw new Error(
        'La lectura directa desde disco solo está disponible en la aplicación de escritorio.',
      );
    }
    const { invoke } = await import('@tauri-apps/api/core');
    const content = await invoke<string>('read_project_file', { path: filePath });
    return this.deserializeProject(content);
  }
}
