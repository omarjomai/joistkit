# Data Model: App Shell and Workspace (spec 003)

Spec 003 stores no business data. These are the toolkit's own records and the rules applied to
them. None of them depends on D1, D2 or D5, except where marked.

## App name

| Rule | Value |
| --- | --- |
| Pattern | `^[a-z][a-z0-9]*(-[a-z0-9]+)*$` (lowercase letters, digits, single dashes; starts with a letter; no trailing dash) |
| Length | 1–50 characters |
| Reserved | `codebase`, `node_modules`, `app`, `api`, `web`, `test`, and the Windows device names `con`, `prn`, `aux`, `nul`, `com1`–`com9`, `lpt1`–`lpt9` |
| Derived title | Dash-separated words with their first letter capitalized (`acme-portal` → `Acme Portal`) |

The pattern makes the name valid as a folder name on Windows and Linux, a pnpm package name, a
compose project name and an image name, all without escaping.

## Profile

| Field | Example | Notes |
| --- | --- | --- |
| `id` | `web-business` | The only value in v1 |
| `template` | `templates/web-business` | Folder in the toolkit |

Profiles are a fixed list in the CLI source, not configuration (constitution VIII).

## Profile template (`templates/web-business/template.json`)

| Field | Example | Notes |
| --- | --- | --- |
| `version` | `"1"` | Bumped whenever any template file changes |
| `substitute` | `["README.md", "package.json", "compose.yaml", "apps/web/index.html", "apps/web/src/app-title.ts"]` | The only files where `__APP_NAME__` and `__APP_TITLE__` are replaced. The list is illustrative; the final one is set at implementation. |
| `designSystem` | `"0.1.0"` | Version of the vendored `.tgz` set. It must equal the `version` in each `packages/design-system/*/package.json`, which a toolkit test checks. |

`template.json` is not copied into the shell.

## Design-system release (D5-dependent location)

| Field | Notes |
| --- | --- |
| `version` | Shared by the four packages |
| `files` | `vendor/design-system/<package>-<version>.tgz` × 4 |

Lifecycle:

1. Edit the packages.
2. Bump the shared version.
3. Run the release script (pack into the template's vendor folder).
4. Refresh the template lockfile.
5. Bump the template version.

These five steps happen in one change.

## Generation result

This is what `--json` prints and what tests assert. See [contracts/cli-new.md](contracts/cli-new.md).

| Field | Type |
| --- | --- |
| `ok` | boolean |
| `command` | `"new"` |
| `app`, `path`, `profile` | string |
| `versions.toolkit`, `versions.template`, `versions.designSystem` | string |
| `files` | sorted string array (POSIX relative paths) |
| `error.code`, `error.message`, `error.rule?` | string (failure only) |

## Health response (inside the shell, `@app/contracts`)

| Field | Values |
| --- | --- |
| `status` | `ok`, `unavailable` |
| `database` | `ok`, `unreachable` |

The API and the start page share it.
