import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ProjectSessionService } from '../../core/services/project-session.service';
import {
  type RecentProjectEntry,
  RecentProjectsService,
} from '../../core/services/recent-projects.service';
import { WelcomeScreenComponent } from './welcome-screen.component';

describe('WelcomeScreenComponent', () => {
  let entriesSignal = signal<RecentProjectEntry[]>([]);
  let removeEntrySpy: (key: string) => void;
  let clearAllSpy: () => void;
  let openRecentResult: { ok: boolean; error?: string };

  beforeEach(async () => {
    entriesSignal = signal<RecentProjectEntry[]>([]);
    removeEntrySpy = () => undefined;
    clearAllSpy = () => entriesSignal.set([]);
    openRecentResult = { ok: true };

    await TestBed.configureTestingModule({
      imports: [WelcomeScreenComponent],
      providers: [
        {
          provide: RecentProjectsService,
          useValue: {
            entries: entriesSignal,
            formatDirectory: (p: string) => p.replace(/\/[^/]+$/, ''),
            removeEntry: (key: string) => {
              removeEntrySpy(key);
              entriesSignal.update((list) => list.filter((e) => e.key !== key));
            },
            clearAll: () => clearAllSpy(),
          },
        },
        {
          provide: ProjectSessionService,
          useValue: {
            openProjectViaDialog: async () => ({ ok: false, cancelled: true }),
            openRecentProject: async () => openRecentResult,
          },
        },
      ],
    }).compileComponents();
  });

  it('shows empty recents state and emits start actions', () => {
    const fixture = TestBed.createComponent(WelcomeScreenComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Animatron');
    expect(el.textContent).toContain('Todavía no hay proyectos recientes.');
    expect(el.textContent).toContain('.animproj');

    let newCount = 0;
    let demoCount = 0;
    comp.openNewProject.subscribe(() => newCount++);
    comp.openDemo.subscribe(() => demoCount++);

    const buttons = Array.from(el.querySelectorAll('button.start-action')) as HTMLButtonElement[];
    buttons[0].click();
    buttons[2].click();
    expect(newCount).toBe(1);
    expect(demoCount).toBe(1);
  });

  it('renders recent projects and surfaces errors when opening fails', async () => {
    entriesSignal.set([
      {
        key: '/home/u/hero.animproj',
        projectId: 'p1',
        name: 'Hero',
        filePath: '/home/u/hero.animproj',
        fps: 60,
        boneCount: 12,
        lastOpenedAt: Date.now(),
        hasLocalSnapshot: true,
      },
      {
        key: 'local:p2',
        projectId: 'p2',
        name: 'Draft',
        fps: 24,
        boneCount: 1,
        lastOpenedAt: Date.now() - 1000,
        hasLocalSnapshot: true,
      },
    ]);

    const fixture = TestBed.createComponent(WelcomeScreenComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Hero');
    expect(el.textContent).toContain('60 FPS · 12 huesos');
    expect(el.textContent).toContain('Draft');
    expect(el.textContent).toContain('Borrador local');
    expect(el.textContent).toContain('24 FPS · 1 hueso');

    openRecentResult = { ok: false, error: 'Archivo no encontrado' };
    const firstItem = el.querySelector('button.recent-item-btn') as HTMLButtonElement;
    firstItem.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el.textContent).toContain('Archivo no encontrado');
  });
});
