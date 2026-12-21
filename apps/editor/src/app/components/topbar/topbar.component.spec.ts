import { TestBed } from '@angular/core/testing';
import { TopbarComponent } from './topbar.component';

describe('TopbarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TopbarComponent],
    }).compileComponents();
  });

  it('renders all 5 application menubar triggers', () => {
    const fixture = TestBed.createComponent(TopbarComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const triggers = Array.from(el.querySelectorAll('[role="menubar"] > button[popovertarget]'));
    expect(triggers.map((t) => t.textContent?.trim())).toEqual([
      'Archivo',
      'Editar',
      'Animación',
      'Ver',
      'Ayuda',
    ]);
  });

  it('emits outputs when options bar and menu actions are triggered', () => {
    const fixture = TestBed.createComponent(TopbarComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    let mode: 'setup' | 'animate' | null = null;
    let resetCount = 0;
    let bonesCount = 0;
    let aboutCount = 0;

    comp.modeChange.subscribe((m) => (mode = m));
    comp.resetPose.subscribe(() => resetCount++);
    comp.toggleShowBones.subscribe(() => bonesCount++);
    comp.openAbout.subscribe(() => aboutCount++);

    comp.runMenuAction('menu-animation', comp.onSetAnimateMode);
    expect(mode).toBe('animate');

    comp.runMenuAction('menu-edit', comp.onResetPose);
    expect(resetCount).toBe(1);

    comp.runMenuAction('menu-view', comp.onToggleShowBones);
    expect(bonesCount).toBe(1);

    comp.runMenuAction('menu-help', comp.onOpenAbout);
    expect(aboutCount).toBe(1);
  });

  it('detects interactive targets accurately for window drag guarding', () => {
    const fixture = TestBed.createComponent(TopbarComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const btn = el.querySelector('button.brand-icon-btn');
    const dragRegion = el.querySelector('.window-drag-region');
    expect(comp.isInteractiveTarget(btn)).toBe(true);
    expect(comp.isInteractiveTarget(dragRegion)).toBe(false);
    expect(comp.isInteractiveTarget(null)).toBe(false);
  });

  it('does not throw when handling titlebar mouse and double-click events outside Tauri', () => {
    const fixture = TestBed.createComponent(TopbarComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    const dragEv = new MouseEvent('mousedown', { button: 0, detail: 1 });
    const dblEv = new MouseEvent('dblclick');
    expect(() => comp.onDragRegionMouseDown(dragEv)).not.toThrow();
    expect(() => comp.onTitlebarDoubleClick(dblEv)).not.toThrow();
    expect(() => comp.onMinimizeWindow()).not.toThrow();
    expect(() => comp.onToggleMaximize()).not.toThrow();
    expect(() => comp.onCloseWindow()).not.toThrow();
  });
});
