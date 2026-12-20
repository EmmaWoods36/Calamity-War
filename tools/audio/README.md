# Sound effects

`assets/audio/sfx/*.wav` are built by `build_sfx.py` from the npm package `@fastmotion/sfx` 0.7.0 (SFX Kit by Wyzowl, CC0 1.0 public domain, no credit needed)
plus layers generated in the script. To rebuild:

    npm pack @fastmotion/sfx && tar xzf fastmotion-sfx-*.tgz
    python3 tools/audio/build_sfx.py package/sounds assets/audio/sfx

Fight sounds are listed in `engine3d/sfx.js` (file, number of takes, loudness). To swap in your own recording, replace the .wav and keep its name.
