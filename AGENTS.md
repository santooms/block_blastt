# Project Engineering Rules

## Mode Triage
- **Spike / Tiny Fix:** Use a disposable branch, run local tests, discard or merge. Skip pipeline.
- **Feature / Refactor:** Follow the pipeline. (Refactors skip Red-Before-Green and keep existing tests green.)

## Non-Negotiable Rules (Enforced by `scripts/verify.mjs` & `scripts/orchestrate.mjs`)
1. Never start coding before `SPEC.md` is approved by the human (Checkpoint 1).
2. Builders may edit only their assigned files. The independent S2 test writer owns tests. Pipeline maintenance and approved contract changes belong to S1. Freeze protected paths after S2.
3. Never mock internal business logic, never make live network calls in tests, and never rely on uninjected wall-clock timers.
4. Never hardcode test inputs or weaken assertions to pass checks.
5. If genuinely blocked, stop immediately and output structured JSON (`TEST_BUG`, `SPEC_BLOCKED`, or `INFRA_BLOCKED`) with evidence.

## Savepoints
- `S1`: Shared scaffolding (dependencies, schemas, shared types, stubs) committed sequentially.
- `S2`: Audited failing tests committed before parallel builders start.
- `S3`: Exact commit SHA approved by both `verify candidate` and fresh-context Reviewer.

Read .agents/acceptance.md alongside SPEC.md. With placeholder CLIs, use isolated scoped builders, then run `node scripts/orchestrate.mjs --local FULL_S2_SHA` in the clean candidate. A fresh reviewer must inspect the diff, verification report, rendered PNG, hover capture and audio measurements. Save the review JSON outside the checkout. From clean S2 run `node scripts/orchestrate.mjs --promote EVIDENCE_DIRECTORY REVIEW_JSON_PATH`. Never self-approve. The local handoff assumes trusted report and reviewer files.
