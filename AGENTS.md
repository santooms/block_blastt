# Project Engineering Rules

## Mode Triage
- **Spike / Tiny Fix:** Use a disposable branch, run local tests, discard or merge. Skip pipeline.
- **Feature / Refactor:** Follow the pipeline. (Refactors skip Red-Before-Green and keep existing tests green.)

## Non-Negotiable Rules (Enforced by `scripts/verify.mjs` & `scripts/orchestrate.mjs`)
1. Never start coding before `SPEC.md` is approved by the human (Checkpoint 1).
2. Never edit files in `tests/`, `SPEC.md`, `scripts/`, or outside your assigned `allowed_files`.
3. Never mock internal business logic, never make live network calls in tests, and never rely on uninjected wall-clock timers.
4. Never hardcode test inputs or weaken assertions to pass checks.
5. If genuinely blocked, stop immediately and output structured JSON (`TEST_BUG`, `SPEC_BLOCKED`, or `INFRA_BLOCKED`) with evidence.

## Savepoints
- `S1`: Shared scaffolding (dependencies, schemas, shared types, stubs) committed sequentially.
- `S2`: Audited failing tests committed before parallel builders start.
- `S3`: Exact commit SHA approved by both `verify candidate` and fresh-context Reviewer.
