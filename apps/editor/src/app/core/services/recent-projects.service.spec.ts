import {
  RecentProjectsService,
  buildRecentEntryKey,
  formatRecentDirectory,
} from './recent-projects.service';
import type { AnimatronProjectPayload } from './project-file.service';

describe('RecentProjectsService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const makePayload = (id: string, name: string, fps = 60): AnimatronProjectPayload => ({
    format: 'animatron-project',
    version: 1,
    id,
    name,
    fps,
    createdAt: 1000,
    updatedAt: 2000,
    skeleton: { name, bones: [{ name: 'root' }], slots: [], regions: {} },
  });

  it('formats directories with ~ shorthand for POSIX home paths', () => {
    expect(formatRecentDirectory('/home/keoh/Proyectos/rigs/hero.animproj', '/home/keoh')).toBe(
      '~/Proyectos/rigs',
    );
    expect(formatRecentDirectory('/home/alice/art/knight.animproj')).toBe('~/art');
    expect(formatRecentDirectory('/opt/shared/boss.animproj')).toBe('/opt/shared');
  });

  it('builds unique entry keys preferring filePath over local draft key', () => {
    expect(buildRecentEntryKey('abc', '/tmp/hero.animproj')).toBe('/tmp/hero.animproj');
    expect(buildRecentEntryKey('abc', null)).toBe('local:abc');
    expect(buildRecentEntryKey('abc', '   ')).toBe('local:abc');
  });

  it('records, deduplicates on disk save, removes, and clears recent entries', async () => {
    const service = new RecentProjectsService();
    const payload = makePayload('id-1', 'Slime', 30);
    const json = JSON.stringify(payload);

    await service.recordProject(payload, json, 1, null);
    expect(service.entries().length).toBe(1);
    expect(service.entries()[0].key).toBe('local:id-1');
    expect(service.hasEntry('id-1')).toBe(true);

    // Saving the same project to disk deduplicates the old local entry
    await service.recordProject(payload, json, 4, '/home/keoh/rigs/slime.animproj');
    expect(service.entries().length).toBe(1);
    expect(service.entries()[0].key).toBe('/home/keoh/rigs/slime.animproj');
    expect(service.entries()[0].boneCount).toBe(4);

    service.removeEntry('/home/keoh/rigs/slime.animproj');
    expect(service.entries().length).toBe(0);

    await service.recordProject(payload, json, 2, null);
    expect(service.entries().length).toBe(1);
    service.clearAll();
    expect(service.entries().length).toBe(0);
  });
});
