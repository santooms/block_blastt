# Burst Grid · Mobile feedback tuning

The browser, Android and Windows use the same presentation defaults. Live controls are available in the browser and Windows development window. [Tuning defaults](src/tuning.js) apply on launch and reset. Mobile costs are estimates. See [AC8 and AC9](SPEC.md#look-impact-and-sound) for gameplay feedback and [AC25–28](SPEC.md#board-feedback-and-piece-selection) for blocked boards, dealing and the board reveal.

| Technique | Previous behavior and opportunity | Implemented setting and expected result | Estimated mobile impact |
| --- | --- | --- | --- |
| Juice | Pops, trails and rewards already existed. Routine moves competed with clears. | The score starts at 108% layout scale. Apply a separate pop to 107% on ordinary moves and 116% on clears. The larger reaction now signals a bigger event. | Negligible. Reuses the existing animation. |
| Squash & Stretch | Pickup and deal had motion. Landed tiles only received a tint. | Animate surviving new tile faces from 109% × 90% through 96% × 105% to rest in 155 ms. They settle against the grid without moving the hit area. | Low. A short transform per placed tile, no grid resizing. |
| Easing Curves | Most feedback used a general ease-out. | Use cubic-bezier(.18,.8,.28,1) into the rebound at 47%, then ease-out to rest. The initial contact feels fast and the recovery softer. | Negligible. Browser animation interpolation. |
| Particle Systems | Gold shards, rings and trails already scaled with streaks. Dense clears needed a lower ceiling. | Retain 6 or 9 fragments per cleared cell subject to a 48-fragment budget. Calculate the trail origin once per clear. | Lower peak CPU work. The budget is 50% below the previous 96. Rings, trails and crown are separate. |
| Impact Effects | Single clears had a bell and bass. Additional snaps started at ×2. | Give ×1 two brief downward sweeps starting 9 and 39 ms after the 90 ms hit. Keep the stronger layered combo and simultaneous sounds. First contact has a brighter crack. | Low. Two short voices lasting 78 and 95 ms only for the first single. |
| Hit Stop | No pause at the moment of impact. | Hold only the effect canvas at 90 ms for 24–36 ms, then catch up by 406 ms. The line registers before scattering. Scoring, saving and controls remain live. | Low. Repeated frozen frames skip drawing. |
| Screen Shake | The whole play area moved, including controls. | Shake only the board well at 150% strength before clamping. Cap each axis at 14% of a cell or 7 CSS px, whichever is smaller. Duration is 111–216 ms. Cancel before pickup. | Low. One transformed surface, with a smaller moving region. |
| Haptic Feedback | A platform hook existed but did nothing. | Request 8 ms on a touch placement, 18 ms on a first single clear or 28 ms on a combo or simultaneous clear. Skip muted, reduced-motion, hidden or unsupported cases. | Negligible CPU. Brief motor use when available. Device response varies. |
| Value Hierarchy | Combo and point labels could compete near the first row. | Start praise at 90 ms, the combo at 150 ms and the clear award at 300 ms. Center the combo 4.5 cells from the top of the board. The praise appears before the multiplier and award. | Negligible. Same text elements. |
| Visual Clutter | Bright debris could obscure the next placement. | Set the fragment opacity multiplier to 0.92, or 0.72 for three or more lines. Keep the preview above effects. Allow 460 ms for placement splatter and 780 ms for clears. Reduced motion uses 445 ms. | Low to lower. Fewer active pixels late in the effect. |
| Responsive Controls | Immediate placement worked, but every pointer move measured the board and updated layout properties. | Measure after canceling shake once per pickup. Translate the ghost and retain the final release check. Resize still cancels a drag. The piece follows the pointer without repeated board measurement. | Lower main-thread work on frequent pointer events. |
| Frame Pacing | Time-based rendering existed. A full-density canvas and freshly drawn gold strip cost more on high-density displays. | Cache one strip per current scale. Limit the overlay to 1× density and about 950,000 pixels. End clears at 780 ms. Text and tile art retain native rendering. | At 3× density a 1× overlay uses about 89% fewer pixels at the same size. The overlay may look slightly softer. |

## Timing and audio

- Tap to play the three-second intro followed by the ten-second transition. Only the transition fades over its final 1.5 seconds. Its audio is separate from game settings. The menu and map use the Grieg theme at full volume, half volume or off. An unlocked island gives a short hover cue. A locked tap flashes the face and plays a rejection sound. Mute suppresses both cues. Skip the shake when map motion is disabled. Gameplay has effects only.
- On Levels, check that the sky holds still and the mist, stars, title, action glint and selected ring settle after one pass. Each visible trail lights three fixed dot groups in sequence over 1150 ms, then stays fully lit. Scroll away and back to replay it. Hover, focus or press either island to replay both visible adjoining waves once. Unlocked islands also replay their lift, halo, jet and crystals. Check static decorations under reduced motion, at 2 GB device memory or less and with four or fewer logical processors. Ignore missing hardware hints.
- The 1.2-second board fill and reveal runs on a fresh start or retry. Pickup interrupts it. Resume and reduced motion skip it.
- A placement sprays tile-colored droplets. A first single clear shows Good! and a first multi-line clear shows Great! Streaks of 2–4 show Great! and streaks of 5 or more show Amazing! Keep the actual multiplier and award visible.

Use **Motion** or **Particles** in the [playtest panel](README.md#live-playtest-controls) to preview a placement, clear or combo. Verify that these previews leave the board and score unchanged. Preserve the 8-second rainbow loop in the proposed Android build.

## Verification and tuning on a phone

Use the [handoff](HANDOFF.md) for recent results and the two unresolved visual checks. Browser captures cannot establish physical Android performance. Check physical speaker balance, haptics, the movie fade and sustained frame pacing on a device.

Compare a non-clear, first single, consecutive singles and simultaneous clears. Try grabbing the next piece immediately. If the kick feels excessive, lower the 7 px cap first. If bursts stutter on a lower-end device, profile the canvas before reducing the shard budget further.
