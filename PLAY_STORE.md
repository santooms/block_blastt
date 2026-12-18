# Burst Grid Play Store preparation

Draft for the publisher. No account changes, uploads or submissions have been made as part of this handoff. Use the [Android plan](ANDROID.md) for engineering dependencies.

## Light work to start early

- Confirm the publisher identity, support email, application ID, target audience, countries, languages and pricing. The proposed category is Games / Puzzle. Verify ownership or distribution permission for the artwork, video, audio, fonts and store graphics.
- Check [Play Console registration](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en). New registration has a one-time US$25 fee. The owner handles payment and any identity or device verification requested by Google.
- Check account-specific testing eligibility early. For personal accounts created after November 13, 2023, plan for at least 12 testers continuously opted into a closed test for 14 days before applying for production access. Internal testing alone does not fulfill this requirement. Recruit early and collect actual feedback. See [Google's testing rules](https://support.google.com/googleplay/android-developer/answer/14151465).

## Draft listing

**Name**  Burst Grid

**Short description**  Clear rows, chain combos and solve 50 untimed block puzzles.

**Full description**

Drag colorful pieces onto an 8×8 board. Fill a row or column to clear it, or complete several lines in one move. Clear on consecutive turns to grow your combo.

In Endless, choose the order of three pieces and leave room for the next deal. Try to beat your best score and share a picture of your final board.

In Levels, explore a map of crystal islands. Each of the 50 challenges has a fixed starting board and a line target. Retry as often as you like.

Play at your own pace with no timer or ads. Return to an unfinished run and adjust music and sound effects separately.

## Medium work before testing

| Deliverable | Preparation |
| --- | --- |
| Branding | Prepare a 512×512 Play icon and a 1024×500 feature graphic. Prepare Android launcher artwork separately. Check the [asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) before exporting. |
| Phone screenshots | Capture the actual release UI in portrait. Suggested sequence is a clear preview, a combo, the island map and level progress. Exclude debug panels, browser chrome, notifications and personal data. |
| Privacy | Provide a public, accessible HTTPS privacy page linked from the app and listing. Identify the publisher, support contact, local storage, handling of shared images, retention, deletion and any third-party processing. Check [Play's review guidance](https://support.google.com/googleplay/android-developer/answer/9859455). |
| App content | Review final permissions, plugins, backup behavior and network activity. Complete the [Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en), ads declaration, target audience, content rating and app access accurately. Confirm the game works without login before declaring unrestricted access. |

## Privacy copy for owner review

Replace the bracketed fields and verify every statement against the signed build before publishing.

> [Publisher] provides Burst Grid. The game stores your scores, unfinished games, level progress and sound settings on your device. You can clear this progress in Android’s app storage settings. [Explain whether Android backup can restore these settings.]
>
> When you choose Share Score, the game creates an image of your latest score and final board. You decide whether to save it or select another app to receive it. That app handles the image under its own privacy practices. [Describe temporary file cleanup and any additional data collection, sharing or retention found during review.]
>
> For privacy questions, contact [support email]. Effective [date].

## Hard work and external dependencies

1. After the owner approves distribution, create the Play Console entry using the confirmed identity. Configure Play App Signing and start with the signed AAB in internal testing. Check the installed build and any Console warnings.
2. Complete the applicable closed test. Record opt-in continuity, devices, issues, fixes and feedback. Apply for production access if required. Approval and review time are separate from the testing period.
3. Recheck the [target API](https://developer.android.com/google/play/requirements/target-sdk), listing, permissions, release notes, version code and app bundle hash. Get explicit owner approval for the intended countries and production release before [submitting for review](https://support.google.com/googleplay/android-developer/answer/9859348?hl=en).
4. Record the release status, build ID, rollout owner and support contact. Monitor crashes and player reports. Follow the [recovery plan](ANDROID.md#release-handover) if needed.
