# Burst Grid · Mobile feedback tuning

These settings apply to the v13 preview. They preserve the artwork, board dimensions, scoring, fixed pieces and level rules. Values are the recommended starting points implemented in this build. Mobile costs are estimates of rendering or device work. No physical-device frame rate or battery use was measured.

| Technique | Previous behavior and opportunity | Implemented setting and expected result | Estimated mobile impact |
| --- | --- | --- | --- |
| Juice | Pops, trails and rewards already existed. Routine moves competed with clears. | Scale the score to 107% on ordinary moves and 116% on clears. The larger reaction now signals a bigger event. | Negligible. Reuses the existing animation. |
| Squash & Stretch | Pickup and deal had motion. Landed tiles only received a tint. | Animate surviving new tile faces from 109% × 90% through 96% × 105% to rest in 155 ms. They settle against the grid without moving the hit area. | Low. A short transform per placed tile, no grid resizing. |
| Easing Curves | Most feedback used a general ease-out. | Use cubic-bezier(.18,.8,.28,1) into the rebound at 47%, then ease-out to rest. The initial contact feels fast and the recovery softer. | Negligible. Browser animation interpolation. |
| Particle Systems | Gold shards, rings and trails already scaled with streaks. Dense clears needed a lower ceiling. | Retain 6 or 9 fragments per cleared cell subject to a 96-fragment budget, previously 116. Calculate the trail origin once per clear. | Lower peak CPU work. Up to 17% lower fragment budget. Rings, trails and crown are separate. |
| Impact Effects | Single clears had a bell and bass. Additional snaps started at ×2. | Give ×1 two brief downward sweeps starting 9 and 39 ms after the 90 ms hit. Keep the stronger layered combo and simultaneous sounds. First contact has a brighter crack. | Low. Two short voices lasting 78 and 95 ms only for the first single. |
| Hit Stop | No pause at the moment of impact. | Hold only the effect canvas at 90 ms for 32–56 ms, then catch up by 406 ms. The line registers before scattering. Scoring, saving and controls remain live. | Low. Repeated frozen frames skip drawing. |
| Screen Shake | The whole play area moved, including controls. | Shake only the board well. Cap each axis at 18% of a cell or 9 CSS px, whichever is smaller. Duration is 142–268 ms. Cancel before pickup. | Low. One transformed surface, with a smaller moving region. |
| Haptic Feedback | A platform hook existed but did nothing. | Request 8 ms on a touch placement, 18 ms on a first single clear or 28 ms on a combo or simultaneous clear. Skip muted, reduced-motion, hidden or unsupported cases. | Negligible CPU. Brief motor use when available. Device response varies. |
| Value Hierarchy | Combo and point labels could compete near the first row. | Begin the combo at 150 ms and the clear award at 300 ms. Place the combo 2.08 cells below a top-three row. The multiplier reads first. | Negligible. Same text elements. |
| Visual Clutter | Bright debris could obscure the next placement. | Set the fragment opacity multiplier to 0.92, or 0.72 for three or more lines. Keep the preview above effects. Remove the normal placement canvas once its 184 ms tint ends. | Low to lower. Fewer active pixels late in the effect. |
| Responsive Controls | Immediate placement worked, but every pointer move measured the board and updated layout properties. | Measure after canceling shake once per pickup. Translate the ghost and retain the final release check. Resize still cancels a drag. The piece follows the pointer without repeated board measurement. | Lower main-thread work on frequent pointer events. |
| Frame Pacing | Time-based rendering existed. A full-density canvas and freshly drawn gold strip cost more on high-density displays. | Cache one strip per current scale. Limit the overlay to 2× density and about 1.6 million pixels. End clears at 780 ms. Text and tile art retain native rendering. | At 3× density a 2× overlay uses about 56% fewer pixels at the same size. The overlay may look slightly softer. |

## Verification and tuning on a phone

22 focused Chrome tests passed for effects, touch, audio, offline behavior, layout and integration. A 3× touch test committed a second clear during the hold and checked vibration requests through a simulated device API. Reduced motion keeps the quiet visual path. Physical speaker balance, motor feel and sustained frame pacing remain device checks.

Compare a non-clear, first single, consecutive singles and simultaneous clears. Try grabbing the next piece immediately. If the kick feels excessive, lower the 9 px cap first. If bursts stutter on a lower-end device, profile the canvas before reducing the shard budget further.
