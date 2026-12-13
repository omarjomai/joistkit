#!/usr/bin/env bash
# Freezes the Semgrep rule set into config/semgrep-rules.yml so baseline and Phase 4 use identical
# rules (research R10). Run once before `bench freeze`; re-running changes the manifest fingerprint.
set -euo pipefail
cd "$(dirname "$0")/.."

packs=(p/javascript p/typescript p/react p/nodejs p/owasp-top-ten p/secrets)
out=config/semgrep-rules.yml
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

for pack in "${packs[@]}"; do
  name=${pack#p/}
  curl -fsSL "https://semgrep.dev/c/$pack" -o "$tmp/$name.yml"
done

node --input-type=module -e '
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { parse, stringify } from "yaml";
const dir = process.argv[1];
const byId = new Map();
for (const f of readdirSync(dir).sort()) {
  for (const rule of parse(readFileSync(`${dir}/${f}`, "utf8")).rules ?? []) byId.set(rule.id, rule);
}
const rules = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(process.argv[2], `# Frozen ${new Date().toISOString()} from: ${process.argv[3]}\n` + stringify({ rules }));
console.log(`${rules.length} rules written to ${process.argv[2]}`);
' "$tmp" "$out" "${packs[*]}"
