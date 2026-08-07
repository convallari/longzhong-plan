import { describe, expect, it } from 'vitest';

import {
  findClaimConflicts,
  isPathCovered,
  normalizeScope,
  scopesOverlap,
  type TaskRecord,
} from '../../tools/task-coordinator';

function task(overrides: Partial<TaskRecord>): TaskRecord {
  return {
    schemaVersion: 1,
    id: 'task-default',
    objective: '测试任务',
    mode: 'write',
    scope: ['apps/game-web'],
    status: 'active',
    worktree: 'C:/repo',
    branch: 'feat/test',
    baseCommit: 'abc123',
    startedAt: '2026-08-07T00:00:00.000Z',
    updatedAt: '2026-08-07T00:00:00.000Z',
    ...overrides,
  };
}

describe('task coordinator scope rules', () => {
  it('normalizes Windows paths into repository-relative paths', () => {
    expect(normalizeScope('.\\docs\\review\\')).toBe('docs/review');
  });

  it('detects directory containment without confusing similar names', () => {
    expect(scopesOverlap('docs/review', 'docs/review/file.md')).toBe(true);
    expect(scopesOverlap('docs/review', 'docs/reviewer')).toBe(false);
  });

  it('checks whether current changes are covered by the claimed scope', () => {
    expect(isPathCovered('apps/game-web/src/main.ts', ['apps/game-web'])).toBe(true);
    expect(isPathCovered('docs/product/SOURCE_OF_TRUTH.md', ['apps/game-web'])).toBe(false);
  });

  it('blocks overlapping write scopes even across separate worktrees', () => {
    const candidate = task({ id: 'task-new', worktree: 'C:/repo-wt/new' });
    const existing = task({ id: 'task-old', scope: ['apps/game-web/src'] });
    expect(findClaimConflicts(candidate, [existing])).toEqual([
      expect.objectContaining({ taskId: 'task-old', kind: 'scope-overlap' }),
    ]);
  });

  it('blocks disjoint writes in the same worktree by default', () => {
    const candidate = task({ id: 'task-new', scope: ['docs/review'] });
    const existing = task({ id: 'task-old', scope: ['apps/game-web'] });
    expect(findClaimConflicts(candidate, [existing])).toEqual([
      expect.objectContaining({ taskId: 'task-old', kind: 'shared-worktree' }),
    ]);
  });

  it('allows disjoint scopes in separate worktrees and ignores read-only tasks', () => {
    const candidate = task({
      id: 'task-new',
      scope: ['docs/review'],
      worktree: 'C:/repo-wt/new',
    });
    const writer = task({ id: 'task-writer', scope: ['apps/game-web'] });
    const reader = task({ id: 'task-reader', mode: 'read', scope: ['docs/review'] });
    expect(findClaimConflicts(candidate, [writer, reader])).toEqual([]);
  });
});
