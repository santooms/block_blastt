# Burst Grid Play Store preparation

**Status** · Android 1.0 (1) (tag `v1.0.0-1`) is published to closed testing (Alpha). Production has not been applied for. The privacy policy URL is <https://santooms.github.io/burst-grid-privacy/privacy.html>. See the [publishing guide](GOOGLE_PLAY_GUIDE.md) for testers and next steps. Check [Play Console](https://play.google.com/console/) for live status. The sections below record the original preparation.

## Light work to start early

- Owner confirmed distribution rights for all bundled assets. Approved application ID com.santoodev.burstgrid. Free in all available countries. English listing, Games / Puzzle.
- Check the existing [developer registration](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en), requested identity and device checks, and trader declaration. Confirm the account’s actual commercial status with the owner. A free price alone does not establish it.
- Check account-specific testing eligibility early. For personal accounts created after November 13, 2023, plan for at least 12 testers continuously opted into a closed test for 14 days before applying for production access. Internal testing alone does not fulfill this requirement. Recruit early and collect actual feedback. See [Google's testing rules](https://support.google.com/googleplay/android-developer/answer/14151465).

## Draft listing

**Publisher**  santoo dev

**Support email**  mikhaelsanto@gmail.com

**Name**  Burst Grid

**Short description**  Clear rows and columns, chain combos and explore 50 puzzle levels.

**Full description**

Drag colorful pieces onto an 8×8 board. Fill a row or column to clear it, or complete several lines in one move. Clear on consecutive turns to grow your combo.

In Endless, choose the order of three pieces and leave room for the next deal. Try to beat your best score and share a picture of your final board.

In Levels, explore a map of crystal islands. Each of the 50 challenges has a fixed starting board and a line target. Retry as often as you like.

Play at your own pace with no timer or ads. Return to an unfinished run and adjust music and sound effects separately.

### Local listing assets

- [English listing text](store/google-play/listing-en-US.txt) for the three Play Console text fields
- [Play icon](art/icons/logo.png) at 512×512 and [feature graphic](store/google-play/feature.png) at 1024×500
- [Review sheet](store/google-play/preview.png) for local comparison only. Use the four individual 1080×1920 phone images in the order below.

| Order | Screenshot | Player action |
| --- | --- | --- |
| 1 | [Endless](store/google-play/phone/01-endless.png) | Preview a column clear before dropping a piece. |
| 2 | [Level 1](store/google-play/phone/02-level.png) | Plan moves around the starting blocks. |
| 3 | [Island map](store/google-play/phone/03-map.png) | Choose an unlocked level. |
| 4 | [Home](store/google-play/phone/04-menu.png) | Choose Endless or Levels. |

These are mobile browser captures. Compare against the installed Android release and replace any that differ before uploading. The publisher selected age bands 6–8, 9–12, 13–15, 16–17 and 18+. Before declaring them, check early reader comprehension, drag accuracy, external sharing, the intro and all SDKs against the [Families policy](https://support.google.com/googleplay/android-developer/answer/9893335) and [target audience guidance](https://support.google.com/googleplay/android-developer/answer/9285070). Kids tab placement is subject to Google review.

## Medium work before testing

| Deliverable | Preparation |
| --- | --- |
| Branding | The Play icon and feature graphic are prepared. Prepare Android launcher artwork separately. Check the [asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) before exporting. |
| Phone screenshots | Verify the four portrait screenshots against the release UI. Exclude debug panels, browser chrome, notifications and personal data. |
| Privacy | Provide a public, accessible HTTPS privacy page linked from the app and listing. Identify the publisher, support contact, local storage, handling of shared images, retention, deletion and any third-party processing. Check [Play's review guidance](https://support.google.com/googleplay/android-developer/answer/9859455). |
| App content | Review final permissions, plugins, backup behavior and network activity. Complete the [Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en), ads declaration, target audience, content rating and app access accurately. Confirm the game works without login before declaring unrestricted access. |

## Privacy copy for owner review

The policy is served from the separate public repository [santooms/burst-grid-privacy](https://github.com/santooms/burst-grid-privacy), and [store/google-play/privacy.html](store/google-play/privacy.html) is its local copy. Android 1.0 (1) displays the [bundled policy](mobile/privacy.html). In the next build, tapping Privacy on Home opens the [published policy](https://santooms.github.io/burst-grid-privacy/privacy.html) in the phone browser when online. The bundled copy remains available offline and on return. Update it when policy changes affect the app. Editing the hosted page alone does not update installed copies.

The current manifest disables backup and requests vibration. The signed bundle has no Internet permission. Scores, level progress and preferences are local. Sharing gives the chosen recipient temporary read access to a PNG. The native plugin removes cached posters older than one day when it loads. Explicitly saved files are managed separately. Recheck the merged permissions and SDK behavior before completing Data safety.

## Hard work and external dependencies

1. Done: the Play Console entry exists, Play App Signing is configured and 1.0 (1) was submitted to closed testing (Alpha).
2. Complete the applicable closed test. Record opt-in continuity, devices, issues, fixes and feedback. Apply for production access if required. Approval and review time are separate from the testing period.
3. Recheck the [target API](https://developer.android.com/google/play/requirements/target-sdk), listing, permissions, release notes, version code and app bundle hash. Get explicit owner approval for the intended countries and production release before [submitting for review](https://support.google.com/googleplay/android-developer/answer/9859348?hl=en).
4. Record the release status, build ID, rollout owner and support contact. Monitor crashes and player reports. Follow the [recovery plan](ANDROID.md#release-handover) if needed.
