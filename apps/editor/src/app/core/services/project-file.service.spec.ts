import {
  ProjectFileService,
  sanitizeProjectFilename,
  type AnimatronProjectPayload,
} from './project-file.service';

describe('ProjectFileService', () => {
  const service = new ProjectFileService();

  const samplePayload: AnimatronProjectPayload = {
    format: 'animatron-project',
    version: 1,
    id: 'proj-1',
    name: 'Hero Rig',
    fps: 60,
    createdAt: 1000,
    updatedAt: 2000,
    skeleton: {
      name: 'Hero Rig',
      bones: [{ name: 'root', parent: null, length: 0 }],
      slots: [],
      regions: {},
    },
  };

  it('serializes and deserializes a valid Animatron project', () => {
    const json = service.serializeProject(samplePayload);
    const parsed = service.deserializeProject(json);
    expect(parsed.format).toBe('animatron-project');
    expect(parsed.version).toBe(1);
    expect(parsed.name).toBe('Hero Rig');
    expect(parsed.fps).toBe(60);
    expect(parsed.skeleton.bones.length).toBe(1);
  });

  it('clamps out-of-range FPS values', () => {
    const low = service.deserializeProject(JSON.stringify({ ...samplePayload, fps: 4 }));
    const high = service.deserializeProject(JSON.stringify({ ...samplePayload, fps: 240 }));
    expect(low.fps).toBe(12);
    expect(high.fps).toBe(120);
  });

  it('rejects invalid format, unsupported version, missing name, or missing bones', () => {
    expect(() => service.deserializeProject(JSON.stringify({ ...samplePayload, format: 'other' }))).toThrow();
    expect(() => service.deserializeProject(JSON.stringify({ ...samplePayload, version: 99 }))).toThrow();
    expect(() => service.deserializeProject(JSON.stringify({ ...samplePayload, name: '   ' }))).toThrow();
    expect(() =>
      service.deserializeProject(JSON.stringify({ ...samplePayload, skeleton: { bones: 'bad' } })),
    ).toThrow();
  });

  it('sanitizes project filenames safely', () => {
    expect(sanitizeProjectFilename('  Hero: "Run" / v1?  ')).toBe('Hero_Run_v1');
    expect(sanitizeProjectFilename('   ')).toBe('untitled');
  });
});
