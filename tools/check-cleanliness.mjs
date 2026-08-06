import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MATERIAL_EXTENSIONS = new Set([
  '.docx',
  '.pptx',
  '.pdf',
  '.psd',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.gif',
  '.wav',
  '.mp3',
  '.ogg',
  '.flac',
  '.mp4',
  '.webm',
  '.zip',
  '.tmp',
]);

function isLooseMaterial(entry) {
  if (!entry.isFile()) {
    return false;
  }
  return (
    entry.name.startsWith('~$') ||
    entry.name.startsWith('~WRL') ||
    MATERIAL_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
  );
}

async function main() {
  const entries = await readdir(ROOT, { withFileTypes: true });
  const looseMaterials = entries.filter(isLooseMaterial).map((entry) => entry.name);

  if (looseMaterials.length > 0) {
    console.error(
      `Repository cleanliness check failed. Move source materials into materials/ or close the producing application:\n${looseMaterials.join('\n')}`,
    );
    process.exitCode = 1;
    return;
  }

  console.log('Repository cleanliness check passed: no loose source or Office temp files.');
}

await main();
