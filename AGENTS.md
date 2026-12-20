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

## Git, versions and releases

The GitHub repository [santooms/block_blastt](https://github.com/santooms/block_blastt) is public by owner decision. Never commit secrets, signing material, `.env` files or compiled builds.

- **`main`** holds the latest tested work and keeps moving. It does not have to match the live app.
- **Branches** are short-lived. Do one change per branch, merge it into `main` after the owner tests it, then delete the branch. Ask before pushing, force-pushing, deleting remote branches or rewriting history.
- **Release tags** mark exactly what is live. The newest `v*` tag is the live version. The first upload was tagged `v1.0.0-1`. Later uploads use plain `vX.Y.Z` tags, for example `v1.1.0`. Urgent fixes to the live app branch from that tag.
- **Version numbers** come from git. Never edit `versionName` or `versionCode` by hand. [scripts/version.mjs](scripts/version.mjs) computes both, and [android/app/build.gradle](android/app/build.gradle) and the Android staging read them. `versionCode` is the commit count, so it rises with every commit. `versionName` is the latest tag, plus how many commits main is past it, for example `1.0.0+35`. The Android privacy popup shows the version. Use a patch version (1.0.1) for fixes and a minor version (1.1.0) for new features.
- **Play upload**: commit everything, then create the annotated tag `vX.Y.Z` on that commit before building, so the build reads exactly `X.Y.Z`. Build and upload the bundle. Push the tag and publish a GitHub Release from it: `gh release create vX.Y.Z --notes-file store/google-play/release-notes-en-US.txt --generate-notes`. The player-facing notes live in [store/google-play/release-notes-en-US.txt](store/google-play/release-notes-en-US.txt) (Play "What's new", 500 characters at most); paste the same text into the Play release. Rewrite that file for each release.
- **Commit identity** is `santooms` with the GitHub noreply email `369784444+santooms@users.noreply.github.com`. Push with the santooms account. Never commit or push under any other GitHub account.
- **History** was rewritten on 2026-12-18 to correct authorship. Commit hashes made before that date are invalid. Never push branches, tags or backups created before then. The local `S3-verified-*` and `checkpoint-2-*` tags were moved to the matching new commits and keep their old names.
- **Privacy policy** for Google Play is hosted in the separate public repository [santooms/burst-grid-privacy](https://github.com/santooms/burst-grid-privacy), which contains only `privacy.html`. It is served at <https://santooms.github.io/burst-grid-privacy/privacy.html>. [store/google-play/privacy.html](store/google-play/privacy.html) is the local copy of that page. The app also bundles [mobile/privacy.html](mobile/privacy.html) for offline use. Keep the policy text identical in all three. Editing the hosted page does not change installed apps.

## Full pipeline only

1. Obtain human approval of SPEC.md before coding (Checkpoint 1).
2. Builders may edit only their assigned files. The independent S2 test writer owns tests. Pipeline maintenance and approved contract changes belong to S1. Freeze protected paths after S2.
3. For refactors, skip Red-Before-Green and keep existing tests green.

### Savepoints
- `S1`: Shared scaffolding (dependencies, schemas, shared types, stubs) committed sequentially.
- `S2`: Audited failing tests committed before parallel builders start.
- `S3`: Exact commit SHA approved by both `verify candidate` and fresh-context Reviewer.

Read .agents/acceptance.md alongside SPEC.md. With placeholder CLIs, use isolated scoped builders, then run `node scripts/orchestrate.mjs --local FULL_S2_SHA` in the clean candidate. A fresh reviewer must inspect the diff, verification report, rendered PNG, hover capture and audio measurements. Save the review JSON outside the checkout. From clean S2 run `node scripts/orchestrate.mjs --promote EVIDENCE_DIRECTORY REVIEW_JSON_PATH`. Never self-approve. The local handoff assumes trusted report and reviewer files.
