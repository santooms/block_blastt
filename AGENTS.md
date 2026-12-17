# Project Engineering Rules

## Choose the workflow by scope

Use the smallest workflow that covers the change. Several small feedback items can share one focused pass. Combine their checks and run each relevant suite once. Read only the relevant sections of the spec and checklist.

| Change | Required verification |
| --- | --- |
| Minor visual or interaction adjustment | Implement directly. Inspect affected screen sizes and states, including touch or reduced motion where relevant. |
| Sound adjustment | Run the affected audio tests, including mute and mix checks when relevant. |
| Small bug fix | Reproduce the issue, fix it and run or add a focused regression test. |
| Documentation only | Check the diff, links and consistency. |
| New gameplay feature, major release, substantial refactor or high-risk change to shared rules or saves | Follow the full pipeline below, including independent review. |

For focused work, the implementer owns the change and its tests. A clear user request authorizes the requested behavior. Update affected criteria when needed. Skip separate spec approval, agent handoffs, full-suite runs and S1–S3 promotion by default. Report what was checked and any limits. Reserve S3 tags for fully verified releases. If the scope grows into a full-pipeline change, switch before starting that work. Honor explicit requests for broader verification.

## Rules for all changes

- Never mock internal business logic, make live network calls in tests or rely on uninjected wall-clock timers.
- Never hardcode test inputs or weaken assertions to pass checks.
- If genuinely blocked, report TEST_BUG, SPEC_BLOCKED or INFRA_BLOCKED in structured JSON with evidence.

## Full pipeline only

1. Obtain human approval of SPEC.md before coding (Checkpoint 1).
2. Builders may edit only their assigned files. The independent S2 test writer owns tests. Pipeline maintenance and approved contract changes belong to S1. Freeze protected paths after S2.
3. For refactors, skip Red-Before-Green and keep existing tests green.

### Savepoints
- `S1`: Shared scaffolding (dependencies, schemas, shared types, stubs) committed sequentially.
- `S2`: Audited failing tests committed before parallel builders start.
- `S3`: Exact commit SHA approved by both `verify candidate` and fresh-context Reviewer.

Read .agents/acceptance.md alongside SPEC.md. With placeholder CLIs, use isolated scoped builders, then run `node scripts/orchestrate.mjs --local FULL_S2_SHA` in the clean candidate. A fresh reviewer must inspect the diff, verification report, rendered PNG, hover capture and audio measurements. Save the review JSON outside the checkout. From clean S2 run `node scripts/orchestrate.mjs --promote EVIDENCE_DIRECTORY REVIEW_JSON_PATH`. Never self-approve. The local handoff assumes trusted report and reviewer files.
