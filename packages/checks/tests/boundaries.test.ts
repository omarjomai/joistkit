// T030: the `boundaries` check program, on output recorded from dependency-cruiser 18.9.0 in a
// generated app with a second module and one planted violation per rule
// (fixtures/boundaries/; only the app's path was replaced by a neutral one).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findingsFromReport } from '../lib/boundaries.mjs';

const recorded = (name: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`./fixtures/boundaries/${name}`, import.meta.url)), 'utf8')) as Parameters<typeof findingsFromReport>[0];

// The planted files, as they were when the output was recorded.
const SOURCES: Record<string, string> = {
  'apps/api/src/tasks/server/r1.ts': "import { system } from '../../system/server/module.js';\nexport const r1 = system.id;\n",
  'apps/web/src/tasks/web/pages/r1.tsx': "import { aboutTitle } from '../../../system/web/pages/about.js';\nexport const r1 = aboutTitle;\n",
  'apps/web/src/tasks/web/pages/r5.tsx': "\nimport type { system } from '../../../../../api/src/system/server/module.js';\nexport type R5 = typeof system;\n",
  'apps/web/test/r5.test.ts': "import type { system } from '../../api/src/system/server/module.js';\nexport type R5 = typeof system;\n",
  'apps/web/src/tasks/web/pages/r6.tsx': "import { createApiClient } from '../../../generated/api.js';\nimport axios from 'axios';\nexport const r6 = [createApiClient, axios];\n",
  'apps/api/src/tasks/server/operations/r7.ts':
    "import type { Request } from 'express';\r\nimport { createServer } from 'node:http';\r\nimport { useState } from 'react';\r\nexport const r7 = [createServer, useState] as const;\r\nexport type R7 = Request;\r\n",
};
const readSource = (file: string) => SOURCES[file];

describe('findings from a dependency-cruiser report', () => {
  it('gives each violation its rule number from the rule name, the importing file and the line of the import', () => {
    const { findings, error } = findingsFromReport(recorded('depcruise.json'), readSource);
    expect(error).toBeUndefined();
    expect(findings.map((f) => `${f.rule} | ${f.code} | ${f.file}:${f.line}`).sort()).toEqual(
      [
        '1 | rule-1-server-module-public-entry | apps/api/src/tasks/server/r1.ts:1',
        '1 | rule-1-web-module-public-entry | apps/web/src/tasks/web/pages/r1.tsx:1',
        '5 | rule-5-web-no-server-source | apps/web/src/tasks/web/pages/r5.tsx:2',
        '5 | rule-5-web-no-server-source | apps/web/test/r5.test.ts:1',
        '6 | rule-6-web-module-no-client-values | apps/web/src/tasks/web/pages/r6.tsx:1',
        '6 | rule-6-web-module-no-request-library | apps/web/src/tasks/web/pages/r6.tsx:2',
        '7 | rule-7-server-domain-no-http | apps/api/src/tasks/server/operations/r7.ts:1',
        '7 | rule-7-server-domain-no-http | apps/api/src/tasks/server/operations/r7.ts:2',
        '7 | rule-7-server-domain-no-ui | apps/api/src/tasks/server/operations/r7.ts:3',
      ].sort(),
    );
    expect(findings.every((f) => f.failing !== false)).toBe(true);
  });

  it('explains the rule and names the import as it is written, never a path inside node_modules', () => {
    const { findings } = findingsFromReport(recorded('depcruise.json'), readSource);
    const express = findings.find((f) => f.file.endsWith('r7.ts') && f.line === 1);
    expect(express?.message).toBe("Rule 7: server domain code imports no HTTP framework and no network layer. Operations receive what they need from the handler context. (imports 'express')");
    const core = findings.find((f) => f.file.endsWith('r7.ts') && f.line === 2);
    expect(core?.message).toContain("(imports 'http')");
    for (const f of findings) {
      expect(f.message).not.toContain('node_modules');
      expect(f.message).not.toMatch(/work[\\/]acme-portal/);
      expect(f.file).not.toContain('node_modules');
    }
  });

  it('gives no finding for the clean app, where a module imports another through its public entries and types from the generated client', () => {
    expect(findingsFromReport(recorded('depcruise-clean.json'), readSource)).toEqual({ findings: [] });
  });

  it('falls back to line 1 when the importing file cannot be read or the import is not found', () => {
    const { findings } = findingsFromReport(recorded('depcruise.json'), () => undefined);
    expect(findings).toHaveLength(9);
    expect(findings.every((f) => f.line === 1)).toBe(true);
  });

  it('lists a violation of a rule that only warns as not failing', () => {
    const report = recorded('depcruise.json');
    for (const v of report.summary.violations) if (v.rule.name === 'rule-7-server-domain-no-ui') v.rule.severity = 'warn';
    const { findings } = findingsFromReport(report, readSource);
    expect(findings.filter((f) => f.failing === false).map((f) => f.code)).toEqual(['rule-7-server-domain-no-ui']);
  });

  it('is an error, not a pass, when the tool read no module or no TypeScript file', () => {
    const empty = recorded('depcruise-clean.json');
    empty.summary.totalCruised = 0;
    empty.modules = [];
    expect(findingsFromReport(empty, readSource).error).toMatch(/read no module/);
    const noTypeScript = recorded('depcruise-clean.json');
    noTypeScript.modules = noTypeScript.modules.filter((m) => !/\.tsx?$/.test(m.source));
    expect(findingsFromReport(noTypeScript, readSource).error).toMatch(/TypeScript/);
    expect(findingsFromReport({} as never, readSource).error).toMatch(/report/);
  });
});
