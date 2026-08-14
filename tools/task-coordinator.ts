import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export type TaskMode = 'read' | 'write';
export type TaskStatus = 'active' | 'handoff-ready';

export interface TaskRecord {
  schemaVersion: 1;
  id: string;
  objective: string;
  mode: TaskMode;
  scope: string[];
  status: TaskStatus;
  worktree: string;
  branch: string;
  baseCommit: string;
  startedAt: string;
  updatedAt: string;
}

export interface ClaimConflict {
  taskId: string;
  kind: 'scope-overlap' | 'shared-worktree';
  detail: string;
}

interface GitContext {
  currentRoot: string;
  primaryRoot: string;
  branch: string;
  commit: string;
}

interface ParsedArgs {
  command: string;
  options: Map<string, string | boolean>;
}

const ACTIVE_SUFFIX = '.json';
const TASK_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{2,63}$/;

export function normalizeScope(value: string): string {
  const slashed = value.trim().replaceAll('\\', '/').replace(/^\.\//, '');
  if (slashed === '*') {
    return slashed;
  }
  const normalized = path.posix.normalize(slashed).replace(/\/$/, '');
  if (!normalized || normalized === '.' || normalized.startsWith('../')) {
    throw new Error(`无效任务范围：${value}`);
  }
  return normalized;
}

export function scopesOverlap(left: string, right: string): boolean {
  const a = normalizeScope(left);
  const b = normalizeScope(right);
  if (a === '*' || b === '*') {
    return true;
  }
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
}

export function isPathCovered(filePath: string, scopes: string[]): boolean {
  const file = normalizeScope(filePath);
  return scopes.some((scope) => {
    const normalized = normalizeScope(scope);
    return normalized === '*' || file === normalized || file.startsWith(`${normalized}/`);
  });
}

export function findClaimConflicts(candidate: TaskRecord, tasks: TaskRecord[]): ClaimConflict[] {
  if (candidate.mode !== 'write') {
    return [];
  }
  const conflicts: ClaimConflict[] = [];
  for (const task of tasks) {
    if (task.id === candidate.id || task.mode !== 'write') {
      continue;
    }
    const overlapping = candidate.scope.some((left) =>
      task.scope.some((right) => scopesOverlap(left, right)),
    );
    if (overlapping) {
      conflicts.push({
        taskId: task.id,
        kind: 'scope-overlap',
        detail: `写入范围与 ${task.scope.join(', ')} 重叠`,
      });
      continue;
    }
    if (path.resolve(candidate.worktree) === path.resolve(task.worktree)) {
      conflicts.push({
        taskId: task.id,
        kind: 'shared-worktree',
        detail: '两个写入任务共用同一Git工作区，即使文件不同也会共享分支、索引和未提交状态',
      });
    }
  }
  return conflicts;
}

function runGit(args: string[], cwd = process.cwd()): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function getGitContext(): GitContext {
  const currentRoot = runGit(['rev-parse', '--show-toplevel']);
  const worktrees = runGit(['worktree', 'list', '--porcelain'], currentRoot);
  const primaryLine = worktrees.split(/\r?\n/).find((line) => line.startsWith('worktree '));
  const primaryRoot = primaryLine?.slice('worktree '.length) ?? currentRoot;
  return {
    currentRoot: path.resolve(currentRoot),
    primaryRoot: path.resolve(primaryRoot),
    branch: runGit(['branch', '--show-current'], currentRoot) || '(detached)',
    commit: runGit(['rev-parse', 'HEAD'], currentRoot),
  };
}

function getRegistryPaths(context: GitContext) {
  const root = path.join(context.primaryRoot, '.work', 'task-registry');
  return {
    root,
    active: path.join(root, 'active'),
    handoffs: path.join(root, 'handoffs'),
  };
}

async function ensureRegistry(context: GitContext): Promise<void> {
  const registry = getRegistryPaths(context);
  await Promise.all([
    mkdir(registry.active, { recursive: true }),
    mkdir(registry.handoffs, { recursive: true }),
  ]);
}

async function readTasks(context: GitContext): Promise<TaskRecord[]> {
  await ensureRegistry(context);
  const { active } = getRegistryPaths(context);
  const files = (await readdir(active)).filter((file) => file.endsWith(ACTIVE_SUFFIX));
  return Promise.all(
    files.map(async (file) => {
      const raw = await readFile(path.join(active, file), 'utf8');
      return JSON.parse(raw) as TaskRecord;
    }),
  );
}

async function writeTask(context: GitContext, task: TaskRecord): Promise<void> {
  await ensureRegistry(context);
  const destination = path.join(getRegistryPaths(context).active, `${task.id}${ACTIVE_SUFFIX}`);
  const temporary = `${destination}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(task, null, 2)}\n`, 'utf8');
  await rename(temporary, destination);
}

function parseArguments(argv: string[]): ParsedArgs {
  const [command = 'help', ...rest] = argv;
  const options = new Map<string, string | boolean>();
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    if (!token?.startsWith('--')) {
      throw new Error(`无法识别的参数：${token ?? ''}`);
    }
    const key = token.slice(2);
    const next = rest[index + 1];
    if (!next || next.startsWith('--')) {
      options.set(key, true);
    } else {
      options.set(key, next);
      index += 1;
    }
  }
  return { command, options };
}

function requiredOption(options: Map<string, string | boolean>, name: string): string {
  const value = options.get(name);
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`缺少 --${name}`);
  }
  return value.trim();
}

function parseScopes(options: Map<string, string | boolean>): string[] {
  const value = requiredOption(options, 'scope');
  const scopes = value
    .split(',')
    .map(normalizeScope)
    .filter((scope, index, all) => all.indexOf(scope) === index);
  if (scopes.length === 0) {
    throw new Error('至少需要一个写入范围');
  }
  return scopes;
}

function assertTaskId(id: string): void {
  if (!TASK_ID_PATTERN.test(id)) {
    throw new Error('任务ID必须为3—64位小写字母、数字、点、下划线或连字符');
  }
}

function now(): string {
  return new Date().toISOString();
}

async function commandStart(context: GitContext, options: Map<string, string | boolean>) {
  const id = requiredOption(options, 'id');
  assertTaskId(id);
  const tasks = await readTasks(context);
  if (tasks.some((task) => task.id === id)) {
    throw new Error(`任务 ${id} 已登记；若是交接后的新窗口，请使用 resume`);
  }
  const timestamp = now();
  const task: TaskRecord = {
    schemaVersion: 1,
    id,
    objective: requiredOption(options, 'objective'),
    mode: 'read',
    scope: [],
    status: 'active',
    worktree: context.currentRoot,
    branch: context.branch,
    baseCommit: context.commit,
    startedAt: timestamp,
    updatedAt: timestamp,
  };
  await writeTask(context, task);
  console.log(`已登记只读调查任务 ${id}。AI调查后必须用 claim 声明实际写入范围。`);
}

async function commandClaim(context: GitContext, options: Map<string, string | boolean>) {
  const id = requiredOption(options, 'id');
  const tasks = await readTasks(context);
  const existing = tasks.find((task) => task.id === id);
  if (!existing) {
    throw new Error(`任务 ${id} 尚未登记`);
  }
  const candidate: TaskRecord = {
    ...existing,
    mode: 'write',
    scope: parseScopes(options),
    status: 'active',
    worktree: context.currentRoot,
    branch: context.branch,
    updatedAt: now(),
  };
  const conflicts = findClaimConflicts(candidate, tasks);
  if (conflicts.length > 0) {
    for (const conflict of conflicts) {
      console.error(`[冲突] ${conflict.taskId}: ${conflict.detail}`);
    }
    throw new Error('写入范围未取得；请排队、缩小范围或使用独立Git worktree');
  }
  await writeTask(context, candidate);
  console.log(`任务 ${id} 已取得写入范围：${candidate.scope.join(', ')}`);
}

function formatAge(updatedAt: string): string {
  const hours = Math.floor((Date.now() - Date.parse(updatedAt)) / 3_600_000);
  return hours >= 24 ? `，${hours}小时未更新` : '';
}

async function commandStatus(context: GitContext, options: Map<string, string | boolean>) {
  const tasks = (await readTasks(context)).sort((a, b) => a.id.localeCompare(b.id));
  if (options.get('json') === true) {
    console.log(JSON.stringify(tasks, null, 2));
    return;
  }
  if (tasks.length === 0) {
    console.log('当前没有登记中的并行任务。');
    return;
  }
  for (const task of tasks) {
    const scope = task.mode === 'write' ? task.scope.join(', ') : '尚未写入';
    console.log(
      `${task.id} | ${task.status} | ${task.mode} | ${task.branch} | ${scope}${formatAge(task.updatedAt)}`,
    );
  }
}

export function parsePorcelainStatus(output: string): string[] {
  if (!output) return [];
  const entries = output.split('\0');
  const files: string[] = [];
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (!entry) continue;
    const status = entry.slice(0, 2);
    files.push(normalizeScope(entry.slice(3)));
    if (status.includes('R') || status.includes('C')) {
      const source = entries[index + 1];
      if (source) files.push(normalizeScope(source));
      index += 1;
    }
  }
  return files;
}

function changedFiles(context: GitContext): string[] {
  const output = execFileSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], {
    cwd: context.currentRoot,
    encoding: 'utf8',
  });
  return parsePorcelainStatus(output);
}

async function commandAudit(context: GitContext, options: Map<string, string | boolean>) {
  const id = requiredOption(options, 'id');
  const task = (await readTasks(context)).find((item) => item.id === id);
  if (!task) {
    throw new Error(`任务 ${id} 尚未登记`);
  }
  if (task.mode !== 'write') {
    console.log(`任务 ${id} 尚未取得写入范围。`);
    return;
  }
  const changed = changedFiles(context);
  const outside = changed.filter((file) => !isPathCovered(file, task.scope));
  if (outside.length > 0) {
    console.error(`发现声明范围外的工作区改动：\n${outside.join('\n')}`);
    throw new Error('先确认改动归属，不得暂存或提交其他任务文件');
  }
  console.log(`任务 ${id} 的当前工作区改动均在声明范围内。`);
}

async function commandHandoff(context: GitContext, options: Map<string, string | boolean>) {
  const id = requiredOption(options, 'id');
  const tasks = await readTasks(context);
  const task = tasks.find((item) => item.id === id);
  if (!task) {
    throw new Error(`任务 ${id} 尚未登记`);
  }
  const updated: TaskRecord = { ...task, status: 'handoff-ready', updatedAt: now() };
  await writeTask(context, updated);
  const reason = requiredOption(options, 'reason');
  const next = requiredOption(options, 'next');
  const files = changedFiles(context);
  const body = buildHandoff(updated, reason, next, files, context.commit);
  const destination = path.join(getRegistryPaths(context).handoffs, `${id}.md`);
  await writeFile(destination, body, 'utf8');
  console.log(`交接包已生成：${destination}`);
}

function buildHandoff(
  task: TaskRecord,
  reason: string,
  next: string,
  files: string[],
  currentCommit: string,
): string {
  const fileList =
    files.length > 0 ? files.map((file) => `- ${file}`).join('\n') : '- 无未提交改动';
  return `# 任务交接：${task.id}\n\n- 目标：${task.objective}\n- 交接原因：${reason}\n- 分支：${task.branch}\n- 起始提交：${task.baseCommit}\n- 当前提交：${currentCommit}\n- 写入范围：${task.scope.join(', ') || '尚未写入'}\n\n## 当前改动\n\n${fileList}\n\n## 下一步\n\n${next}\n\n## 新窗口开场\n\n请先读取AGENTS.md和本交接文件，运行\`npm run task:status\`并执行\`npm run task -- resume --id ${task.id}\`。先核对Git状态和权威来源，再继续；不要重做已经完成的工作。\n`;
}

async function commandResume(context: GitContext, options: Map<string, string | boolean>) {
  const id = requiredOption(options, 'id');
  const tasks = await readTasks(context);
  const task = tasks.find((item) => item.id === id);
  if (!task) {
    throw new Error(`任务 ${id} 不存在或已经完成`);
  }
  if (task.status !== 'handoff-ready') {
    throw new Error(`任务 ${id} 未标记为待交接；避免两个窗口同时继续同一任务`);
  }
  await writeTask(context, {
    ...task,
    status: 'active',
    worktree: context.currentRoot,
    branch: context.branch,
    updatedAt: now(),
  });
  console.log(`任务 ${id} 已由当前窗口接手。`);
}

async function commandFinish(context: GitContext, options: Map<string, string | boolean>) {
  const id = requiredOption(options, 'id');
  const tasks = await readTasks(context);
  const task = tasks.find((item) => item.id === id);
  if (!task) {
    throw new Error(`任务 ${id} 不存在或已经完成`);
  }
  const destination = path.join(getRegistryPaths(context).active, `${id}${ACTIVE_SUFFIX}`);
  await unlink(destination);
  console.log(`任务 ${id} 已关闭。重要结果应已进入提交、权威文档或正式交付物。`);
}

function printHelp(): void {
  console.log(`AI并行任务协调器

  status [--json]
  start   --id <id> --objective <目标>
  claim   --id <id> --scope <路径,路径>
  audit   --id <id>
  handoff --id <id> --reason <原因> --next <下一步>
  resume  --id <id>
  finish  --id <id>

用户只需描述目标；以上参数由AI调查后维护。`);
}

async function main(): Promise<void> {
  try {
    const { command, options } = parseArguments(process.argv.slice(2));
    if (command === 'help') {
      printHelp();
      return;
    }
    const context = getGitContext();
    const commands: Record<string, () => Promise<void>> = {
      start: () => commandStart(context, options),
      claim: () => commandClaim(context, options),
      status: () => commandStatus(context, options),
      audit: () => commandAudit(context, options),
      handoff: () => commandHandoff(context, options),
      resume: () => commandResume(context, options),
      finish: () => commandFinish(context, options),
    };
    const selected = commands[command];
    if (!selected) {
      throw new Error(`未知命令：${command}`);
    }
    await selected();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (import.meta.url === entry) {
  await main();
}
