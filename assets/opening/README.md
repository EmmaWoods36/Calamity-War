# Opening cinematic

Put the finished opening video here as `opening.mp4` (H.264 + AAC, 1920x1080 recommended), then set `"enabled": true` in `opening.json` (change `"video"` if the file name differs).

- It plays fullscreen once per browser session, right after the Emma Woods splash, then fades into the main menu.
- Players can skip with the SKIP button, Esc, Enter, Space, or a tap.
- Browsers block autoplay with sound until the player interacts, so the video may start muted with a "TAP FOR SOUND" button.
- Keep it under ~100 MB for GitHub Pages (a 2-minute 1080p H.264 at ~5 Mbps is about 75 MB).
- `window.CWOpening.play()` replays it (for a future Gallery → Opening entry).
