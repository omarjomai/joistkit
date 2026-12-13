// Loads task contracts (contracts/task-contract.md): YAML front matter + Markdown body.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { BenchError } from './io.ts';
import { BENCH_ROOT } from './paths.ts';
import { TaskFrontMatter } from './schemas.ts';

export interface Task {
  meta: TaskFrontMatter;
  body: string;
  dir: string;
}

export const BENCHMARK_TASK_IDS = ['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10'] as const;

export function parseContract(text: string, where: string): { meta: TaskFrontMatter; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) throw new BenchError(`${where}: missing YAML front matter`);
  const result = TaskFrontMatter.safeParse(parse(match[1] ?? ''));
  if (!result.success) throw new BenchError(`${where}: ${result.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`);
  return { meta: result.data, body: (match[2] ?? '').trim() };
}

export function loadTask(id: string, root = BENCH_ROOT): Task {
  const dir = path.join(root, 'tasks', id);
  const file = path.join(dir, 'contract.md');
  if (!existsSync(file)) throw new BenchError(`Unknown task ${id}: ${file} not found`, 2);
  const { meta, body } = parseContract(readFileSync(file, 'utf8'), file);
  if (meta.id !== id) throw new BenchError(`${file}: id ${meta.id} does not match folder ${id}`);
  return { meta, body, dir };
}

/** All benchmark tasks present (T01–T10 folders only; SMOKE and _support excluded). */
export function loadBenchmarkTasks(root = BENCH_ROOT): Task[] {
  const dir = path.join(root, 'tasks');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /^T\d\d$/.test(name))
    .sort()
    .map((id) => loadTask(id, root));
}

/** What the agent sees as TASK.md: no reference, no effort mix (contracts/task-contract.md). */
export function renderTaskForAgent(task: Task): string {
  const vocab = [`- English: ${task.meta.uiVocabulary.en.map((l) => `"${l}"`).join(', ')}`];
  if (task.meta.uiVocabulary.ar) vocab.push(`- Arabic: ${task.meta.uiVocabulary.ar.map((l) => `"${l}"`).join(', ')}`);
  return [
    `# ${task.meta.title}`,
    '',
    task.body,
    '',
    '## UI vocabulary',
    '',
    'Use exactly these visible labels:',
    '',
    ...vocab,
    '',
  ].join('\n');
}
