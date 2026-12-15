# Calamity War combat replay

Run from the repository root with Python 3.10+ and Playwright. Install Chromium with Playwright or point the CHROME environment variable to a local Chromium executable with WebGL support. The test serves the selected root on a temporary loopback port. No npm build is needed.

```sh
python -m pip install playwright
python -m playwright install chromium
python tools/arm_qa/run.py .devtest/current
python tools/arm_qa/run.py .devtest/forms mammon:form dammo:form
```

For a quick run, add fighter IDs after the output folder. For a before and after check, keep an unchanged copy of commit ed0e966ce8cb8ed665c7119be7d35bcd26f1cc80 in a sibling folder named Calamity-War-base.

```sh
python tools/arm_qa/run.py --root ../Calamity-War-base --baseline .devtest/original
python tools/arm_qa/compare.py .devtest/original .devtest/current .devtest/roster.csv
```

The full suite uses the same 36 models as the handoff table, including Esther. The last command also accepts one or more matching fighter IDs after the CSV path. Each output folder should contain results from just one revision. An incomplete comparison fails. Baseline mode records the existing issues without failing on the new limits.

## What is measured

- Each fighter faces Guard at Kemt Academy with both AI players disabled. The game loads rigs, forms and animation clips before the replay. It uses a fixed take and the game’s own step function. Each run has 222 input frames at the simulation’s 60 Hz step. The sequence is in sequence.json.
- The pose test follows the handoff probe. It measures both elbows, wrists, forearm midpoints, knees and feet on every frame. It estimates torso width and depth from the 80th percentile of spine and hip weighted bind vertices on the largest visible skinned mesh. The measurement frame follows the hips, neck and shoulder axis. Hand, forearm, knee and foot checks also include an approximate head sphere. A score of 0 is the surface, 1 is the center. Readings above 0.20 are logged to two decimals. A deep frame has one or more scores of at least 0.45. Hair, coats, shoulder lean and stylized proportions can bias this estimate. The independent probe uses different dimensions from the correction.
- Every third frame the probe checks the longest edge of each nondegenerate triangle against its bind length, normalized by the median ratio of that frame. The CSV reports the maximum count exceeding 3× and 5× over the run. This includes hair and clothing. An increase flags a review. It does not identify an open seam by itself.
- The comparison checks animation keys, move, state, move frame, phase and form. Both arm segments and the shoulder-to-wrist distance must match within 0.00001 model units. The remaining 29 fighters must have identical recorded poses. The numeric run skips GPU draws while still updating the pose and effects. It cannot measure GPU performance or replace visual review.
- Model checks reload Dammo’s raw Overflow mesh and compare every joint, inverse bind matrix, vertex attribute and triangle with the combined geometry. They check Nico’s batching and both Horned Beast assets for mask coverage, separate shader keys, vertex shader code and hair bones. The sports check loads an asset without playing a sports match.

## Manual checks

Run a match with both fighters swapping sides, then repeat on a phone and Aaron’s computer. Review the full-speed approach and recovery for each move. Watch Shanti’s crouch through her hair, Nico’s left hand as he stands and Shinichi’s coat during forward steps. Check Dammo’s coat and Mammon’s wings from the side and back after transforming. Test grabs, hard knockdowns, team switches, supers and body contact separately. This script does not cover those cases.
