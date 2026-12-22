import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { WasmEngineService, type EditorProjection } from './core/wasm-engine.service';

describe('App', () => {
  beforeEach(async () => {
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
            getRenderView: () => null,
          },
        },
      ],
    }).compileComponents();
  });

  it('should create the Animatron shell', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the unified topbar with app icon, menubar, and Setup/Animate switcher', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    const icon = compiled.querySelector('app-topbar img.brand-icon') as HTMLImageElement | null;
    expect(icon).toBeTruthy();
    expect(icon?.getAttribute('src')).toBe('icon.svg');

    const headerText = compiled.querySelector('header')?.textContent ?? '';
    expect(headerText).toContain('Animatron');
    expect(headerText).toContain('Archivo');
    expect(headerText).toContain('Editar');
    expect(headerText).toContain('Animación');
    expect(headerText).toContain('Ver');
    expect(headerText).toContain('Ayuda');
    expect(headerText).toContain('Setup');
    expect(headerText).toContain('Animate');
  });

  it('should switch to Animate mode and show the Dopesheet panel', () => {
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
