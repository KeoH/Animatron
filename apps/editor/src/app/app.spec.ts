import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { ProjectSessionService } from './core/services/project-session.service';
import { WasmEngineService, type EditorProjection } from './core/wasm-engine.service';

describe('App', () => {
  let hasActiveProject = signal(false);
  let projectName = signal('Sin título');
  let projectFps = signal(60);
  let hasUnsavedChanges = signal(false);

  beforeEach(async () => {
    localStorage.clear();
    hasActiveProject = signal(false);
    projectName = signal('Sin título');
    projectFps = signal(60);
    hasUnsavedChanges = signal(false);

    const proj = signal<EditorProjection>({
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

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        {
          provide: WasmEngineService,
          useValue: {
            ready: signal(false),
            error: signal<string | null>(null),
            projection: proj,
            selectedBoneData: computed(() => null),
            init: async () => undefined,
            selectBone: () => undefined,
            hoverBone: () => undefined,
            pickBone: () => null,
            setBoneTransform: () => undefined,
            setBoneInherit: () => undefined,
            stepIdleDemo: () => undefined,
            resetPose: () => undefined,
            loadEmptyProject: () => undefined,
            loadStarterRig: () => undefined,
            loadDemoProject: () => undefined,
            exportSkeletonJson: () => '{"name":"Test","bones":[],"slots":[],"regions":{}}',
            loadSkeletonJson: () => true,
            getRenderView: () => null,
          },
        },
        {
          provide: ProjectSessionService,
          useValue: {
            hasActiveProject,
            projectName,
            projectFps,
            hasUnsavedChanges,
            createNewProject: async (name: string, fps: number) => {
              projectName.set(name);
              projectFps.set(fps);
              hasActiveProject.set(true);
            },
            openDemoProject: async () => {
              projectName.set('DemoHero');
              projectFps.set(60);
              hasActiveProject.set(true);
            },
            openProjectViaDialog: async () => ({ ok: false, cancelled: true }),
            openRecentProject: async () => ({ ok: true }),
            saveCurrentProject: async () => true,
            renameProject: (name: string) => projectName.set(name),
            markDirty: () => hasUnsavedChanges.set(true),
            closeToWelcome: () => hasActiveProject.set(false),
          },
        },
      ],
    }).compileComponents();
  });

  it('should boot into the Welcome Screen instead of loading the demo project', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('app-welcome-screen')).toBeTruthy();
    expect(compiled.querySelector('app-webgl2-viewport')).toBeNull();
    expect(compiled.querySelector('.options-bar')).toBeNull();
    expect(compiled.textContent).toContain('Nuevo proyecto…');
    expect(compiled.textContent).toContain('Proyectos recientes');
    expect(compiled.textContent).toContain('Abrir proyecto de ejemplo');
  });

  it('should enter the editor when opening the demo project and return to Welcome via the brand icon', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    const demoBtn = Array.from(compiled.querySelectorAll('button.start-action')).find((b) =>
      b.textContent?.includes('Abrir proyecto de ejemplo'),
    ) as HTMLButtonElement | undefined;
    expect(demoBtn).toBeTruthy();
    demoBtn?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.querySelector('app-welcome-screen')).toBeNull();
    expect(compiled.querySelector('app-webgl2-viewport')).toBeTruthy();
    expect(compiled.querySelector('header')?.textContent).toContain('Setup');
    expect(compiled.querySelector('header')?.textContent).toContain('Animate');

    const homeBtn = compiled.querySelector(
      'button[aria-label="Pantalla de inicio"]',
    ) as HTMLButtonElement | null;
    expect(homeBtn).toBeTruthy();
    homeBtn?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('app-welcome-screen')).toBeTruthy();
  });

  it('should switch to Animate mode and show the Dopesheet panel', () => {
    hasActiveProject.set(true);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.textContent).not.toContain('Dopesheet / Graph Editor');

    const animateBtn = Array.from(compiled.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Animate',
    );
    expect(animateBtn).toBeTruthy();
    animateBtn?.click();
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Dopesheet / Graph Editor');
  });

  it('should toggle left and right panels from the topbar controls', () => {
    hasActiveProject.set(true);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelectorAll('aside').length).toBe(2);

    const toggleLeft = compiled.querySelector(
      'button[aria-label="Mostrar/ocultar panel de huesos"]',
    ) as HTMLButtonElement | null;
    const toggleRight = compiled.querySelector(
      'button[aria-label="Mostrar/ocultar panel Inspector"]',
    ) as HTMLButtonElement | null;

    toggleLeft?.click();
    fixture.detectChanges();
    expect(compiled.querySelectorAll('aside').length).toBe(1);

    toggleRight?.click();
    fixture.detectChanges();
    expect(compiled.querySelectorAll('aside').length).toBe(0);
  });
});
