import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = resolve(root, 'share');
const commit = execFileSync('git', ['rev-parse', 'main'], { cwd: root, encoding: 'utf8' }).trim();
const shortCommit = commit.slice(0, 8);
const output = join(outputRoot, `longzhong-main-${shortCommit}`);
const archive = join(root, '.share-main.tar');

const include = [
  'apps',
  'packages',
  'config',
  'README.md',
  'AGENTS.md',
  '.gitattributes',
  '.gitignore',
  '.npmrc',
  '.nvmrc',
  'eslint.config.mjs',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vitest.config.ts',
  'wrangler.jsonc',
  'docs/product',
  'docs/architecture',
  'docs/design',
  'docs/development/GIT_WORKFLOW.md',
  'docs/development/DEVELOPMENT_FLOW.md',
  'docs/development/PLAYER_FIRST_EXPERIENCE_REVIEW.md',
  'docs/development/PARALLEL_TASKS_AND_WORKTREES.md',
  'docs/qa',
  'docs/collaboration',
  'docs/maintenance',
  'docs/learning/LESSONS.md',
  'tools/check-boundaries.mjs',
  'tools/check-cleanliness.mjs',
  'tools/check-governance.mjs',
  'tools/run-campaign-live.ts',
  'tools/run-ai-gateway.ts',
  'tools/local-ai-config.ts',
  'tools/local-gateway-log.ts',
];

rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
const archivePath = archive.replaceAll('\\', '/');
execFileSync('git', ['archive', '--format=tar', `main`, ...include, '-o', archivePath], {
  cwd: root,
  stdio: 'inherit',
});
execFileSync('tar', ['-xf', archive, '-C', output], { cwd: root, stdio: 'inherit' });
rmSync(archive, { force: true });

// git archive may preserve a top-level directory only when invoked with a prefix;
// copy its contents up if that happens on the host tar implementation.
const nested = join(output, 'apps');
if (!existsSync(nested)) throw new Error('分享包为空：未找到 apps/');
writeFileSync(
  join(output, 'SHARE_MANIFEST.txt'),
  [
    `source: main @ ${commit}`,
    `generated: ${new Date().toISOString()}`,
    'excluded: tests/, materials/, docs/work/, docs/review/, docs/presentation/, local and generated files',
    '',
  ].join('\n'),
);
console.log(`分享包已生成：${output}`);
