# Contract: Misuse catalog (FR-020, SC-001)

Each case is a file in `packages/primitives/tests/misuse/`:
- type-level cases end in `.fail.ts`, with a correct twin `.ok.ts`;
- start-up cases end in `.startup.test.ts`.

Type-level cases mark the expected error on the line before the misuse:
`// expect-error TS<code>: <message fragment>`. The harness runs the TypeScript CLI and requires:
- each `.fail.ts` has exactly its marked errors (code and fragment, on the next line) and no
  others;
- each `.ok.ts` has none.

| Case | Misuse | Caught by | Expected |
| --- | --- | --- | --- |
| a | operation without `policy` | types | TS2345 "Property 'policy' is missing" (`no-policy`) |
| b | handler returns a value that does not match `output` | types | TS2322 on the `handler` line, "Types of property 'size' are incompatible" (`wrong-output`) |
| c | handler reads an input field that is not declared | types | TS2339 "Property 'title' does not exist" (`undeclared-input`) |
| d | `can('x.y')` used by an operation but not listed in its module's `policies` | start | "policy notes.purge is not listed in module notes" (`unlisted-policy`) |
| e | `emit(event, wrongPayload)` | types | TS2322 "Type 'string' is not assignable to type 'number'" (`emit-wrong-payload`) |
| f | `on('notes.archived', …)` with a string instead of an event | types | TS2345 "Argument of type 'string' is not assignable to parameter of type 'EventDefinition…'" (`on-unknown-event`) |
| g | `enqueue(job, wrongPayload)` | types | TS2353 "'address' does not exist" (`enqueue-wrong-payload`) |
| h | `module.configure({ … })` breaks the config schema | types (literal), and start (runtime value) | TS2322 / "module shop: config.maxItems: …" (`bad-config`) |
| i | the same module listed twice in `defineApp` | types (literal ids), and start | TS2322 naming `'duplicate module id': "notes"` / "duplicate module notes" (`duplicate-module`) |
| j | `ctx.tenant(entity)` with an actor that has no organization | start (runtime test) | `forbidden` (`tenant-without-org`) |
| k | generated client called with the wrong input | types | TS2322 "Type 'number' is not assignable to type 'string'" (`client-wrong-input`) |
| l | web code reads an output field that the operation does not declare | types | TS2339 "Property 'secret' does not exist" (`client-undeclared-field`) |

The codes above are the final ones (T061); the file stem of each case is in brackets. Cases k and
l run against the generated client of the "notes" fixture app. The harness also requires that no
other error appears in any catalog file.
