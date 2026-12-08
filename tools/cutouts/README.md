# Fighter cut-outs and versus-screen graphics

`assets/cutouts/<card>.webp` are the fighters cut out of their select-card art, used by the versus screen.
- `cands.py` runs three background-removal models (rembg: isnet-anime, isnet-general-use, u2net) on each card's
  inner art (`pip install "rembg[cpu]"`; models download on first run).
- `final.py` holds the per-character pick (`PICK`: A/G/U = model, F = soft-faded card art when no model gave a clean
  figure), keeps a faint wisp of the card's painted aura around each fighter, and writes the webp files + manifest.
  Re-run both after adding or changing a select card, and add the new character to `PICK`.

`assets/ui/vs/*.webp` (logo, READY?, stage plate with the text erased, VS, 3·2·1, emblems) are cut from Amber's
READY? mockup (`ready_mockup.jpg`) by `versus_assets.py`, then given real transparency.
