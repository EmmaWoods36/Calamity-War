# Calamity War — Complete Height Chart (v2)
Prepared by ChatGPT for Amber and Claude • December 7, 2026

All 35 roster entries now have usable engine heights. 19 recovered June measurements are retained unchanged; 16 estimates are expressly authorized by Amber for current development. Original creator measurements override estimates when recovered. No estimated age has been added.

| Character | Height | cm | m | Basis |
|---|---:|---:|---:|---|
| Daisuke Ten’no | 4'8" | 142.24 | 1.4224 | Recovered |
| Yuta Ten’no | 4'10" | 147.32 | 1.4732 | Recovered |
| Mahje | 4'10" | 147.32 | 1.4732 | Recovered |
| Mani | 4'11" | 149.86 | 1.4986 | Estimated |
| Akila | 4'11" | 149.86 | 1.4986 | Recovered |
| Awar Aries | 5'0" | 152.40 | 1.5240 | Recovered |
| Baburu | 5'0" | 152.40 | 1.5240 | Recovered |
| Rai | 5'1" | 154.94 | 1.5494 | Estimated |
| Nico | 5'2" | 157.48 | 1.5748 | Estimated |
| Michelle | 5'2" | 157.48 | 1.5748 | Estimated |
| Rikku | 5'3" | 160.02 | 1.6002 | Recovered |
| Diego | 5'4" | 162.56 | 1.6256 | Estimated |
| Nikki | 5'4" | 162.56 | 1.6256 | Estimated |
| Shanti | 5'5" | 165.10 | 1.6510 | Estimated |
| Shinichi Ten’no | 5'5" | 165.10 | 1.6510 | Recovered |
| Esther | 5'6" | 167.64 | 1.6764 | Recovered |
| Miwa | 5'7" | 170.18 | 1.7018 | Recovered |
| Rose | 5'7" | 170.18 | 1.7018 | Recovered |
| Goro Voss | 5'7" | 170.18 | 1.7018 | Recovered |
| Semuda | 5'8" | 172.72 | 1.7272 | Estimated |
| Pierre | 5'10" | 177.80 | 1.7780 | Recovered |
| Akira | 5'11" | 180.34 | 1.8034 | Recovered |
| Machai | 5'11" | 180.34 | 1.8034 | Recovered |
| Adrian | 6'0" | 182.88 | 1.8288 | Estimated |
| Nox Aries | 6'0" | 182.88 | 1.8288 | Estimated |
| Tenganisha | 6'0" | 182.88 | 1.8288 | Estimated |
| Seccla Aries | 6'1" | 185.42 | 1.8542 | Estimated |
| Danpen Shikake | 6'1" | 185.42 | 1.8542 | Estimated |
| Danpen Tokei | 6'1" | 185.42 | 1.8542 | Estimated |
| Diastre | 6'2" | 187.96 | 1.8796 | Recovered |
| Raijin | 6'3" | 190.50 | 1.9050 | Recovered |
| Malachai | 6'4" | 193.04 | 1.9304 | Estimated |
| Roger | 6'4" | 193.04 | 1.9304 | Estimated |
| Mammon | 6'7" | 200.66 | 2.0066 | Recovered |
| Dante Aries | 7'2" | 218.44 | 2.1844 | Recovered |

## Additional characters and NPC scale defaults

| Character | Height | m | Basis |
|---|---:|---:|---|
| Vasta | 5'10" | 1.778 | Aaron, Dec 28 2026 |
| Dammo | 5'10" | 1.7780 | Temporary scale |
| Forest Ambusher | 5'9" | 1.7526 | Temporary scale |
| Fortress Guard | 6'0" | 1.8288 | Temporary scale |
| Wraith | 6'3" | 1.9050 | Temporary scale |
| Training Dummy | 5'10" | 1.7780 | Temporary scale |

## Integration instructions from ChatGPT

- Replace the older HEIGHT_CHART.md, character_heights.csv and character_heights.json with these v2 files.
- Use `height_m` for the current engine scale. `canonical_height_m` retains the recovered historical measurement or null; `estimated_height_m` distinguishes provisional values. Never copy estimates into the canonical field.
- Measure the neutral standing body from sole to crown, excluding hair, hats, hoods, heels, weapons and effects; scale the model, skeleton, attached equipment and collision volumes coherently.
- Use one consistent ground plane and preserve character-specific body builds. Do not normalize each fighter to the same height.
- Preserve age-appropriate design; age conflicts remain unresolved, particularly Diego, Rikku, Michelle and the Malachai/Mahje timeline.
- Danpen Tokei is the canonical spelling. Keep both Danpen at equal provisional scale unless creator sources specify otherwise.
- These files supplement the original 3D reference asset archive; no new 3D meshes are included.

## Estimate rationale

- **Rai:** Headband must read 闇. Age 12; compact, athletic swordsman; slightly taller than Awar and Akila.
- **Nico:** Age 12; agile young dual-blade fighter; slightly taller than Rai.
- **Shanti:** Age 15; athletic teenage guardian, taller than the younger protagonists.
- **Adrian:** Age 21; tall, lean adult shadow warrior.
- **Malachai:** Prototype age 36; prior twin relationship conflicts with Mahje age 18; verify timeline. Adult guardian; imposing broad frame, below Mammon and Dante.
- **Mani:** Age 12; compact, agile Dragon Knight; close to Akila in height.
- **Diego:** Prototype age 12 conflicts with prior tentative age 15; neither established as canon. Young Dragon Knight with a longer-limbed build; compromise for conflicting age references.
- **Michelle:** Prototype age 12 unverified; artwork appears older. Confirm age before model production; do not infer from art. Young fighter per unverified prototype age; height is plausible without inferring age from illustration.
- **Nikki:** Compact, agile reconnaissance fighter; age unknown.
- **Nox Aries:** Tall, lean humanoid silhouette in the original sprite; age unknown.
- **Seccla Aries:** Tall, upright armored humanoid silhouette; age unknown.
- **Roger:** Broad fortress bruiser, imposing but below Mammon and Dante.
- **Tenganisha:** Display spelling conflicts with Tengansha in older source; verify. Tall, lean coat-wearing humanoid silhouette.
- **Semuda:** Original artwork only; new turnaround rejected. Tall athletic silhouette; age not established.
- **Danpen Shikake:** Locked future entry. Danpen duo artwork depicts similarly sized figures; equal provisional height, excluding cloak and hood.
- **Danpen Tokei:** Canonical spelling Tokei; legacy sprite path uses toukei. Locked future entry. Danpen duo artwork depicts similarly sized figures; equal provisional height, excluding cloak and hood.
- **Vasta:** Not counted among the 35 ordered roster entries. Prototype age 21; adult swordsman, plausible temporary scale.
- **Dammo:** Not counted among the 35 ordered roster entries. No usable age or scale reference recovered; neutral humanoid placeholder only.
- **Forest Ambusher:** Not counted among the 35 ordered roster entries. Generic masked soldier; gameplay scale only.
- **Fortress Guard:** Not counted among the 35 ordered roster entries. Generic fortress soldier; gameplay scale only.
- **Wraith:** Not counted among the 35 ordered roster entries. Supernatural NPC; approximate visual scale only, not biological height.
- **Training Dummy:** Not counted among the 35 ordered roster entries. Standard humanoid training target; gameplay scale only.
