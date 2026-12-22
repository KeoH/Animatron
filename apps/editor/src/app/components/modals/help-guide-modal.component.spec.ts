import { TestBed } from '@angular/core/testing';
import { HelpGuideModalComponent } from './help-guide-modal.component';

describe('HelpGuideModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HelpGuideModalComponent],
    }).compileComponents();
  });

  it('renders all 8 topics and starts on topic 01', () => {
    const fixture = TestBed.createComponent(HelpGuideModalComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(comp.sections().length).toBe(8);
    const navButtons = el.querySelectorAll('.help-sidebar .nav-item');
    expect(navButtons.length).toBe(8);
    expect(el.querySelector('.topic-title')?.textContent?.trim()).toBe('Primeros Pasos y Proyectos');
  });

  it('opens on a requested topic and navigates sequentially with next/prev', () => {
    const fixture = TestBed.createComponent(HelpGuideModalComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.open('transform-inheritance');
    fixture.detectChanges();
    expect(comp.activeSectionId()).toBe('transform-inheritance');
    expect(fixture.nativeElement.querySelector('.topic-title')?.textContent).toContain(
      'Herencia de Transformación',
    );

    comp.goToNext();
    expect(comp.activeSectionId()).toBe('slots-draw-order');

    comp.goToPrev();
    expect(comp.activeSectionId()).toBe('transform-inheritance');

    comp.close();
  });

  it('filters topics with accent-insensitive search, opens a section, and handles empty results', () => {
    const fixture = TestBed.createComponent(HelpGuideModalComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.searchQuery.set('animacion');
    fixture.detectChanges();
    expect(comp.isSearching()).toBe(true);
    expect(comp.filteredResults().length).toBeGreaterThan(0);
    expect(comp.totalSearchMatches()).toBeGreaterThan(0);

    comp.searchQuery.set('NoScale');
    fixture.detectChanges();
    expect(comp.filteredResults().some((r) => r.section.id === 'transform-inheritance')).toBe(true);

    comp.openSectionFromSearch('transform-inheritance');
    fixture.detectChanges();
    expect(comp.isSearching()).toBe(false);
    expect(comp.activeSectionId()).toBe('transform-inheritance');

    comp.searchQuery.set('zzz-no-existe-123');
    fixture.detectChanges();
    expect(comp.filteredResults().length).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('Sin resultados para');

    comp.clearSearch();
    fixture.detectChanges();
    expect(comp.isSearching()).toBe(false);
  });
});
