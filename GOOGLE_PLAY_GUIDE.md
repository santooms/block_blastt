# Publishing an Android game on Google Play

**Burst Grid release record, December 18, 2026**

**Update, December 19, 2026:** version 1.0 (1) is published to Closed testing – Alpha from tag `v1.0.0-1`. Track the 14-day tester count in Play Console. Updates to the same track do not reset it. The `.docx` and `.pdf` copies are December 18 snapshots, and this Markdown file is current.

## What to do next for Burst Grid

- Open the [Burst Grid dashboard](https://play.google.com/console/u/1/developers/8387767528790340302/app/4974163935064083719/app-dashboard) and check Publishing overview. If Google flags a problem, open the issue and follow its instructions. Keep the existing submission while checks run.
- Once Alpha is available, go to Test and release → Testing → Closed testing → Manage track → Testers. Under How testers join your test, copy the web opt-in link. Save it below. The Google Group link alone does not enroll a tester.
- Send both links to willing Android users. Aim for 15 people so a few can drop out. Check the opted-in count on the dashboard. One invitation was sent during setup.

## Message to send once Alpha is available

Hi! Can you help me test Burst Grid on Android? Use the same Google account for both steps, the one you use in the Play Store.

1. Join [Burst Grid Testers](https://groups.google.com/g/burst-grid-testers) at https://groups.google.com/g/burst-grid-testers.
2. Open <paste the Play opt-in link here>, choose Become a tester and follow the Google Play link to install the game.
3. Please stay enrolled for at least 14 days. Play when convenient, try Endless and Levels, and send feedback to mikhaelsanto@gmail.com. You can close the game normally. Thanks!

## Testing log

**Play opt-in link** _________________________________________________

**Date 12 testers joined** ______________   **Eligible date shown** ______________

**Feedback, device and action taken** __________________________________

__________________________________________________________________

If someone cannot install, check that Alpha is live, their country is included, and their Play Store account matches the account that joined the group. See [Google’s closed testing instructions](https://support.google.com/googleplay/android-developer/answer/9845334).

---

## New game checklist

Use the same developer account. Give each game its own app entry and unique Android package name. The values below are examples from Burst Grid.

### 1. Create the app and prepare the build

- Open [Play Console](https://play.google.com/console/) → Create app. Enter the name, package, language, Game and price. Burst Grid uses com.santoodev.burstgrid, English (United States) and Free. Review the policies, signing terms and export declaration before accepting.
- Build a signed Android App Bundle (.aab). Keep the upload key and password backed up separately, outside Git. Use the APK for local phone checks. Check offline launch, both modes, sound, rotation, saves, sharing and cancellation on a phone.

### 2. Complete Dashboard → Finish setting up your game

- **Privacy first.** Publish an accessible policy covering this game, link it inside the app and save its public URL in Play Console before submitting Data safety. Open the URL signed out. [Burst Grid policy](https://santooms.github.io/burst-grid-privacy/privacy.html) is hosted in a [separate public repository](https://github.com/santooms/burst-grid-privacy) with Pages set to main and / (root). Keep the game code private.
- **App content.** Complete sign-in details, ads, content rating, target audience, government, financial and health questions. Burst Grid has no login or ads. Its intended audience includes children aged 6+, so review [Families requirements](https://support.google.com/googleplay/android-developer/answer/9893335).
- **Data safety.** Review permissions, SDKs, storage, sharing and network activity. Declare actual behavior for this build. An offline game still needs the [Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469). Choose a category and support email. Burst Grid uses Games → Puzzle.

### 3. Prepare the default store listing

- Add the title, short description and full description. Upload the 512 × 512 icon and 1,024 × 500 feature graphic. Add 2–8 phone screenshots. A promo video is optional. Check [Google’s asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151) and review the [AI declaration](https://support.google.com/googleplay/android-developer/answer/17262077) for each asset before saving.
- In the tetriss project, use art/icons/logo.png and store/google-play/ for feature.png, listing-en-US.txt and the phone folder. Upload the four individual images in order from Endless to Home. Compare them with the installed Android build first. Keep preview.png for reference.

---

## Closed testing, production and updates

### 4. Submit a closed test

- Choose Closed testing → Alpha. Internal testing is optional. Select the tester countries and save. Under Testers choose Google Groups, enter burst-grid-testers@googlegroups.com and save the feedback email. Confirm the group allows the intended testers to join.
- Choose Create a new release within Alpha. Upload the signed AAB. For Burst Grid 1.0 the file is in android/app/build/outputs/BurstGrid-1.0/BurstGrid-1.0.aab. Use the correct build for each release. Add a release name and notes describing what to try.
- Select Next → Preview and confirm. Resolve errors and read warnings. Version 1 had minification disabled, so the missing mapping file warning needed no action. Recheck that setting for future builds.
- Confirm the track is Closed testing – Alpha before saving. In Publishing overview, check every pending change and submit for review. With managed publishing off, approved changes publish automatically. Once available, send the two links on page 1.

### 5. Apply for production access

For this personal account, plan for each new game to meet [Google’s testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465). At application time, at least 12 testers must have stayed opted in for the preceding 14 consecutive days. Follow the dashboard count. The review date and group membership do not start that period.

Record what testers tried, issues they found and what changed. Google can request more testing if engagement is too low. When eligible, choose Apply for production on the dashboard and answer using actual feedback.

After access is granted, finish device and upgrade checks, independent release review and owner sign-off. Create a Production release using the approved bundle, confirm countries and pricing, then submit for review. Verify the live listing after publication.

### 6. Update an existing game

Ordinary updates after production access generally skip the initial 14-day qualification. Keep the same package and signing setup. Increase the version code, for example from 1 to 2, and test an in-place upgrade for saved progress. Refresh affected disclosures and listing details. Upload the new AAB, add release notes and submit. Monitor crashes and feedback. See [Google’s update checklist](https://support.google.com/googleplay/android-developer/answer/9859350).
