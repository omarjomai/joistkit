// `pnpm security:rules`: downloads the security scan's rule set from the public Semgrep registry and
// writes it to config/semgrep-rules.yml, the file the `security` check reads (offline). The rules
// are Semgrep's, under the Semgrep Rules License (semgrep.dev/legal/rules-license): it allows use for
// your own internal purposes but not redistributing them, so Joistkit does not ship them and each
// app downloads them itself. Keep the file in the app's repository so every run scans with the same
// rules; run this again to update them. If the app's repository is public, list the file in
// .gitignore instead: CI then downloads it on every run.
// The packs and the merge (one rule per id, sorted by id) are those of the Joistkit benchmark.
//   node scripts/security-rules.mjs               download and (re)write the file
//   node scripts/security-rules.mjs --if-missing  do nothing when the file is already there
// CI (scripts/ci.sh) runs it only when the file is missing, after installing the app's packages.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PACKS = ['p/javascript', 'p/typescript', 'p/react', 'p/nodejs', 'p/owasp-top-ten', 'p/secrets'];
export const RULES = 'config/semgrep-rules.yml';
const REGISTRY = 'https://semgrep.dev/c/';

/** One rule per id (a later pack's copy wins, as in the benchmark), sorted by id. */
export async function mergePacks(texts) {
  // Loaded here, not at the top, so `--if-missing` works before the app's packages are installed.
  const { parse } = await import('yaml');
  const byId = new Map();
  for (const text of texts) for (const rule of parse(text)?.rules ?? []) byId.set(rule.id, rule);
  return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
}

async function download(pack) {
  const res = await fetch(`${REGISTRY}${pack}`, { redirect: 'follow' });
  if (!res.ok) throw new Error(`${REGISTRY}${pack} answered ${res.status} ${res.statusText}`);
  return res.text();
}

async function main(args) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const file = path.join(root, RULES);
  if (args.includes('--if-missing') && existsSync(file)) {
    console.log(`${RULES} is present; not downloading.`);
    return;
  }
  // The benchmark merged the packs in file-name order; the same order decides which copy wins here.
  const packs = [...PACKS].sort((a, b) => a.localeCompare(b));
  const texts = [];
  for (const pack of packs) texts.push(await download(pack));
  const rules = await mergePacks(texts);
  const { stringify } = await import('yaml');
  if (rules.length === 0) throw new Error('the registry returned no rules');
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `# Frozen ${new Date().toISOString()} from: ${PACKS.join(' ')}\n` + stringify({ rules }));
  console.log(`${rules.length} rules written to ${RULES}`);
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`Could not download the security rule set: ${err.message}`);
    process.exit(1);
  });
}
