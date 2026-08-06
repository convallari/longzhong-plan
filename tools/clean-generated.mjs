import { lstat, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APPLY = process.argv.includes('--apply');
const STATIC_TARGETS = ['coverage', 'dist', 'test-results', 'playwright-report', '.cache'];

function assertInsideRoot(target) {
  const resolved = path.resolve(target);
  const prefix = `${ROOT}${path.sep}`;
  if (!resolved.startsWith(prefix)) {
    throw new Error(`Refusing target outside repository: ${resolved}`);
  }
  return resolved;
}

async function childDistTargets(group) {
  const groupPath = path.join(ROOT, group);
  try {
    const entries = await readdir(groupPath, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(groupPath, entry.name, 'dist'));
  } catch {
    return [];
  }
}

async function existingSafeTargets() {
  const nested = [...(await childDistTargets('apps')), ...(await childDistTargets('packages'))];
  const candidates = [...STATIC_TARGETS.map((item) => path.join(ROOT, item)), ...nested];
  const safe = [];

  for (const candidate of candidates) {
    const target = assertInsideRoot(candidate);
    try {
      const stats = await lstat(target);
      if (stats.isSymbolicLink()) {
        throw new Error(`Refusing symbolic link cleanup target: ${target}`);
      }
      if (stats.isDirectory()) {
        safe.push(target);
      }
    } catch (error) {
      if (error instanceof Error && !('code' in error && error.code === 'ENOENT')) {
        throw error;
      }
    }
  }
  return safe;
}

async function main() {
  const targets = await existingSafeTargets();
  if (targets.length === 0) {
    console.log('No generated directories are currently eligible for cleanup.');
    return;
  }

  console.log(`${APPLY ? 'Cleaning' : 'Cleanup preview'}:\n${targets.join('\n')}`);
  if (!APPLY) {
    console.log('No files were removed. Run npm run clean:generated to apply this whitelist.');
    return;
  }

  for (const target of targets) {
    await rm(target, { recursive: true, force: true });
  }
  console.log(`Removed ${targets.length} generated directories.`);
}

await main();
