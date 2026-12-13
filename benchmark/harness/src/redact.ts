// Keeps secrets out of stored evidence (research R13).

const KEY_PATTERNS: readonly RegExp[] = [
  /sk-ant-[A-Za-z0-9_-]{20,}/,
  /sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}/,
  /AKIA[0-9A-Z]{16}/,
  /gh[pousr]_[A-Za-z0-9]{36,}/,
];

export function redact(text: string, secretEnvNames: readonly string[], env: NodeJS.ProcessEnv = process.env): string {
  let out = text;
  for (const name of secretEnvNames) {
    const value = env[name];
    if (value && value.length >= 8) out = out.split(value).join('[REDACTED]');
  }
  return out;
}

/** Throws if anything that looks like an API key is still present. */
export function assertNoSecrets(text: string, where: string): void {
  for (const pattern of KEY_PATTERNS) {
    if (pattern.test(text)) throw new Error(`Secret-like token (${pattern.source}) found in ${where}; refusing to store it`);
  }
}

export function findSecrets(text: string): string[] {
  return KEY_PATTERNS.filter((p) => p.test(text)).map((p) => p.source);
}
