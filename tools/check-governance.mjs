import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED_FILES = [
  '.gitattributes',
  '.github/workflows/quality.yml',
  '.github/PULL_REQUEST_TEMPLATE.md',
  'AGENTS.md',
  'materials/README.md',
  'docs/product/SOURCE_OF_TRUTH.md',
  'docs/architecture/ARCHITECTURE.md',
  'docs/architecture/INTERFACES.md',
  'docs/architecture/decisions/ADR-0005-greenfield-ui-and-asset-contract.md',
  'docs/architecture/decisions/ADR-0006-structured-npc-memory-and-continuity.md',
  'docs/design/UI_FOUNDATION.md',
  'docs/design/NPC_MEMORY_AND_CONTINUITY.md',
  'docs/art/ASSET_BRIEF_STANDARD.md',
  'docs/art/ASSET_REQUEST_TEMPLATE.md',
  'docs/art/ASSET_REGISTER.md',
  'docs/qa/TEST_STRATEGY.md',
  'docs/qa/DEFINITION_OF_DONE.md',
  'docs/collaboration/HUMAN_AI_WORKING_AGREEMENT.md',
  'docs/collaboration/TASK_BRIEF_TEMPLATE.md',
  'docs/collaboration/DECISION_LOG.md',
  'docs/review/README.md',
  'docs/review/SUPERVISOR_DESIGN_REVIEW.md',
  'docs/review/隆中对_监督者设计审阅稿.docx',
  'docs/development/GIT_WORKFLOW.md',
  'docs/development/DEVELOPMENT_FLOW.md',
  'docs/development/PARALLEL_TASKS_AND_WORKTREES.md',
  'docs/development/PROJECT_EXECUTION_ROADMAP.md',
  'docs/development/TOOLING_ROADMAP.md',
  'docs/maintenance/CLEANUP_POLICY.md',
  'docs/learning/LESSONS.md',
  'apps/game-web/AGENTS.md',
  'apps/dev-studio/AGENTS.md',
  'apps/ai-gateway/AGENTS.md',
];

async function findMissingFiles() {
  const checks = await Promise.all(
    REQUIRED_FILES.map(async (relativePath) => {
      try {
        await access(path.join(ROOT, relativePath));
        return null;
      } catch {
        return relativePath;
      }
    }),
  );
  return checks.filter((item) => item !== null);
}

async function checkRequiredScripts() {
  const packageJson = JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8'));
  const gates = JSON.parse(await readFile(path.join(ROOT, 'config', 'quality-gates.json'), 'utf8'));
  return gates.requiredScripts.filter((script) => !(script in packageJson.scripts));
}

async function main() {
  const errors = [];
  const missingFiles = await findMissingFiles();
  const missingScripts = await checkRequiredScripts();
  const agents = await readFile(path.join(ROOT, 'AGENTS.md'), 'utf8');

  if (missingFiles.length > 0) {
    errors.push(`Missing governance files: ${missingFiles.join(', ')}`);
  }
  if (missingScripts.length > 0) {
    errors.push(`Missing required npm scripts: ${missingScripts.join(', ')}`);
  }
  if (!agents.includes('HUMAN_AI_WORKING_AGREEMENT.md')) {
    errors.push('AGENTS.md must reference the human-AI working agreement');
  }

  if (errors.length > 0) {
    console.error(`Governance check failed:\n${errors.join('\n')}`);
    process.exitCode = 1;
    return;
  }

  console.log(
    `Governance check passed: ${REQUIRED_FILES.length} files and all required scripts exist.`,
  );
}

await main();
