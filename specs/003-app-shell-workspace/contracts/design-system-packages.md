# Contract: Design-system starter packages

Covers FR-022 to FR-024 and User Story 4.

**Depends on**:

- **D5 = A** (owner, 2026-12-08): the packages live in `packages/design-system/` of the toolkit repository.
- **DS**: these packages exist only because no design system was found. Constitution v1.2.0 (UI
  constraints, from proposal P4) makes them a placeholder that the design-system project replaces. The package names and entry
  points below are the interface that any replacement must keep, or the template must be updated
  in the same change.

All four packages share one version (starting at `0.1.0`) and are released together as `.tgz` files
into `templates/web-business/vendor/design-system/` (research R4).

| Package | Entry points (`exports`) | Provides |
| --- | --- | --- |
| `@codebase/ds-tokens` | `./tokens.css`, `.` (TS constants of token names) | Semantic CSS custom properties (surface, text, muted, primary, success, danger; type scale; radius) and a Tailwind `@theme` mapping |
| `@codebase/ds-components` | `.` | `Heading`, `Text`, `StatusBadge` (`state: 'loading' \| 'ok' \| 'error'`, `label`), `LanguageSwitch` (`value`, `options`, `onChange`) |
| `@codebase/ds-patterns` | `.` | `SimplePage` (`title`, `actions?`, `children`) |
| `@codebase/eslint-config-ds` | `.` (flat config array) | The three rules below, for files matching `**/*.{ts,tsx}` under the consuming app's web folder |

## Rules

**Components and patterns**:

- Peer dependency on React only.
- Logical properties only.
- No color or spacing values outside tokens.
- Every visible string comes from the caller, so the packages carry no language.

**Lint rules**: each message starts with its rule id.

| Rule id | Fails on |
| --- | --- |
| `ds/no-hex-color` | A string or template literal containing `#` followed by 3, 4, 6 or 8 hex digits |
| `ds/no-arbitrary-value` | A class token containing `-[` … `]` |
| `ds/no-physical-direction` | A class token beginning `ml-`, `mr-`, `pl-`, `pr-`, `left-` or `right-`, or equal to or beginning `text-left`, `text-right`, `border-l`, `border-r`, `rounded-l` or `rounded-r` |

**Boundaries**:

- Deep imports are blocked by `exports`.
- The packages depend on nothing in `packages/cli` or `templates/`.
- The CLI never imports them. It only copies their packed files.
