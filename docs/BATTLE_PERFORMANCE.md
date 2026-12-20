# Battle performance (v1.29.0)

Aaron's notes, Part I. Everything here was measured on a computer with **no graphics card** (software drawing), so the times only compare
builds with each other. They are not FPS on the MacBook or the iPhone; those still need a real test (last section).

## What was slow
1. **Shaders built mid-fight.** The warm-up compiled effects for the canvas, before the stage had added its lamps. The fight draws into a
   different buffer with a different number of lights, so none of that work was used: 6 shaders were built on the first special, 7-8 per match.
2. **Too many pixels and lights.** Every lit pixel was lit by 8 moving point lights plus the stage's, at 1.25x resolution with soft shadows.
   Auto started every machine there and could not go below Medium. Choosing "Low" was also held at Medium.
3. **Canvas smoothing and a blend layer** that cost time every frame and showed nothing.

## Cost of one frame (1280x720, dense screen, Rai vs Nico, Mountain Village)
| | calm | heavy effects |
|---|---|---|
| v1.28.27 Auto (how every machine started) | 727 ms | 877 ms |
| v1.28.27 "Low" | 484 ms | 560 ms |
| v1.29.0 Medium | 413 ms | 466 ms |
| v1.29.0 Low | 252 ms | 321 ms |
| v1.29.0 High (sharper than before) | 1291 ms | 1488 ms |

Medium and Low were re-measured after the last change; High was not.

## Checked
- The same seeded CPU fight (2,400 steps) gives identical positions, health and Kani on Low, Medium and High, 8 runs out of 8.
- New shaders during a fight's specials: 0.
- Three CPU 3v3 fights covering all ten fighters, 7,200 steps each: no errors, no bad numbers.

## Still needs real hardware
Press **Shift+P** in a fight (F3 also works on Windows; on a Mac F3 opens Mission Control) for FPS, frame-time spikes and what caused them. Wanted: 2015 MacBook Pro and iPhone 17, Auto and Low, one normal fight and
one with lots of specials; also heat after 10 minutes, two players at once, and the Ryzen mini PC before buying.


## v1.30.3 - Aaron's MacBook (first real numbers, Dec 20)
Safari, already on Low: 11 fps, 94 ms a frame (195 ms as the fight opened), 49 draws. His phone has no lag. Measured here, the game's own code is about
3 ms of a frame, so nearly all of the 94 ms is drawing. Same test computer as above (no graphics card), 1440x790:

| | Low | Lowest |
|---|---|---|
| Mountain Village, Diego vs Nico | 182 ms | 105 ms |
| Forest, Rai vs AkiRa | 376 ms | 184 ms |

Lowest drops shadows, reflections and moving lights, draws fewer pixels and thinner scenery. Auto picks it only under 30 fps.
Not known yet: whether Safari on that Mac is using its graphics chip at all. Shift+P now splits out drawing time to help tell.
