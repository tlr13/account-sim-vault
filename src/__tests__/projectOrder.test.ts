import { describe, expect, it } from 'vitest';
import {
  normalizeProjectRecord,
  normalizeSocialRecord,
  reorderById,
  reorderProjectList,
  syncProjectIdPlatform,
  type ProjectItem,
  type ProjectPlatform,
} from '../types/models';

const makeProject = (
  id: string,
  name: string,
  platform: ProjectPlatform = 'antigravity'
): ProjectItem => ({
  id,
  name,
  email: `${id}@gmail.com`,
  accountId: '',
  platform,
  notes: '',
  updatedAt: '2026-11-25T00:00:00.000Z',
});

describe('reorderProjectList & project platform helpers', () => {
  const base = [
    makeProject('p1', 'Bikin Web', 'antigravity'),
    makeProject('p2', 'Project Tracker', 'antigravity'),
    makeProject('p3', 'Lamar Kerja', 'antigravity'),
    makeProject('p4', 'Freelance', 'antigravity'),
  ];

  it('moves a row down after a target row', () => {
    const next = reorderProjectList(base, 'p1', 'p3', 'after');
    expect(next.map((p) => p.id)).toEqual(['p2', 'p3', 'p1', 'p4']);
  });

  it('moves a row up before a target row', () => {
    const next = reorderProjectList(base, 'p4', 'p1', 'before');
    expect(next.map((p) => p.id)).toEqual(['p4', 'p1', 'p2', 'p3']);
  });

  it('returns the same reference when dropping into an unchanged position', () => {
    expect(reorderProjectList(base, 'p1', 'p2', 'before')).toBe(base);
    expect(reorderProjectList(base, 'p2', 'p1', 'after')).toBe(base);
    expect(reorderProjectList(base, 'p2', 'p2', 'before')).toBe(base);
  });

  it('preserves projects in the other tab when reordering within one platform tab', () => {
    const mixed = [
      makeProject('prj_ag_1', 'AG 1', 'antigravity'),
      makeProject('prj_claude_1', 'Claude 1', 'claude'),
      makeProject('prj_ag_2', 'AG 2', 'antigravity'),
      makeProject('prj_claude_2', 'Claude 2', 'claude'),
    ];
    const next = reorderProjectList(mixed, 'prj_claude_2', 'prj_claude_1', 'before');
    expect(next.filter((p) => p.platform === 'claude').map((p) => p.id)).toEqual([
      'prj_claude_2',
      'prj_claude_1',
    ]);
    expect(next.filter((p) => p.platform === 'antigravity').map((p) => p.id)).toEqual([
      'prj_ag_1',
      'prj_ag_2',
    ]);
  });

  it('resolves project platform from explicit field or prj_claude_ id prefix fallback', () => {
    expect(normalizeProjectRecord({ id: 'prj_legacy123', name: 'Old AG' }).platform).toBe(
      'antigravity'
    );
    expect(normalizeProjectRecord({ id: 'prj_claude_abc99', name: 'Claude App' }).platform).toBe(
      'claude'
    );
    expect(
      normalizeProjectRecord({ id: 'prj_row_5', name: 'From Sheet', platform: 'claude' }).platform
    ).toBe('claude');
  });

  it('updates id prefix cleanly when moving a project between Antigravity and Claude', () => {
    expect(syncProjectIdPlatform('prj_12345', 'claude')).toBe('prj_claude_12345');
    expect(syncProjectIdPlatform('prj_claude_12345', 'antigravity')).toBe('prj_ag_12345');
    expect(syncProjectIdPlatform('prj_ag_12345', 'claude')).toBe('prj_claude_12345');
  });

  it('normalizes multi-platform social accounts and reorders cleanly', () => {
    const s1 = normalizeSocialRecord({
      id: 'soc_1',
      platform: 'Instagram, YouTube, TikTok, Facebook Page, X / Twitter',
      username: 'imungclip',
    });
    const s2 = normalizeSocialRecord({ id: 'soc_2', platform: 'TikTok', username: '@dua' });
    expect(s1.platforms).toEqual([
      'Instagram',
      'YouTube',
      'TikTok',
      'Facebook Page',
      'X / Twitter',
    ]);
    expect(s1.platform).toBe('Instagram, YouTube, TikTok, Facebook Page, X / Twitter');
    expect(s1.username).toBe('imungclip');
    const reordered = reorderById([s1, s2], 'soc_2', 'soc_1', 'before');
    expect(reordered.map((s) => s.id)).toEqual(['soc_2', 'soc_1']);
  });
});
