import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_PATH = path.join(ROOT, 'config', 'quality-gates.json');
const SOURCE_ROOTS = ['apps', 'packages'];
const SOURCE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx']);

function normalize(filePath) {
  return filePath.split(path.sep).join('/');
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries
      .filter((entry) => entry.name !== 'node_modules' && entry.name !== 'dist')
      .map(async (entry) => {
        const fullPath = path.join(directory, entry.name);
        return entry.isDirectory() ? walk(fullPath) : [fullPath];
      }),
  );
  return nested.flat();
}

function findImportSpecifiers(source) {
  const matches = source.matchAll(/(?:from\s+|import\s*\()['"]([^'"]+)['"]/g);
  return [...matches].map((match) => match[1]);
}

function resolveTarget(filePath, specifier) {
  if (!specifier.startsWith('.')) {
    return specifier;
  }
  return normalize(path.resolve(path.dirname(filePath), specifier));
}

function checkImports(relativePath, filePath, source, config) {
  const errors = [];
  for (const specifier of findImportSpecifiers(source)) {
    const target = resolveTarget(filePath, specifier);
    const blocked = config.forbiddenProductionImports.some((item) => target.includes(item));

    if (relativePath.startsWith('apps/game-web/') && blocked) {
      errors.push(`${relativePath}: production UI imports forbidden target '${specifier}'`);
    }
    if (relativePath.startsWith('packages/') && target.includes('/apps/')) {
      errors.push(`${relativePath}: package layer must not import an app '${specifier}'`);
    }
    if (relativePath.startsWith('packages/') && target.includes('/tests/')) {
      errors.push(`${relativePath}: package layer must not import tests '${specifier}'`);
    }
  }
  return errors;
}

function checkEnvironmentAccess(relativePath, source, config) {
  const allowedRoot = `${config.environmentAccessRoot}/`;
  const readsEnvironment = /\bprocess\.env\b|\bimport\.meta\.env\b/.test(source);

  if (readsEnvironment && !relativePath.startsWith(allowedRoot)) {
    return [`${relativePath}: environment variables may only be read in ${allowedRoot}`];
  }
  return [];
}

function checkDeterminism(relativePath, source, config) {
  const deterministic = config.deterministicLayers.some((layer) =>
    relativePath.startsWith(`${layer}/`),
  );
  if (!deterministic) {
    return [];
  }

  const checks = [
    [/\bDate\.now\s*\(/, 'direct Date.now()'],
    [/\bMath\.random\s*\(/, 'direct Math.random()'],
    [/\bfetch\s*\(/, 'network fetch()'],
    [/\bwindow\b|\bdocument\b/, 'browser globals'],
    [/\blocalStorage\b|\bindexedDB\b/, 'browser storage'],
  ];
  return checks
    .filter(([pattern]) => pattern.test(source))
    .map(([, label]) => `${relativePath}: deterministic layer uses ${label}`);
}

function checkPlayerTextSafety(relativePath, source) {
  if (!relativePath.startsWith('apps/game-web/')) {
    return [];
  }
  if (/\.innerHTML\s*=|\bdangerouslySetInnerHTML\b/.test(source)) {
    return [`${relativePath}: player UI must render untrusted text without HTML injection APIs`];
  }
  return [];
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const roots = SOURCE_ROOTS.map((root) => path.join(ROOT, root));
  const files = (await Promise.all(roots.map(walk)))
    .flat()
    .filter((filePath) => SOURCE_EXTENSIONS.has(path.extname(filePath)));
  const errors = [];

  for (const filePath of files) {
    const relativePath = normalize(path.relative(ROOT, filePath));
    const source = await readFile(filePath, 'utf8');
    errors.push(...checkImports(relativePath, filePath, source, config));
    errors.push(...checkEnvironmentAccess(relativePath, source, config));
    errors.push(...checkDeterminism(relativePath, source, config));
    errors.push(...checkPlayerTextSafety(relativePath, source));
  }

  if (errors.length > 0) {
    console.error(`Architecture boundary check failed:\n${errors.join('\n')}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Architecture boundary check passed for ${files.length} source files.`);
}

await main();
