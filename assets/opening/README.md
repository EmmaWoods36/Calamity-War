# Opening cinematic

`opening.mp4` is Aaron's edit (34.1 s, five acts), converted to the same spec as the V5 placeholder it replaced (1280x720, 24 fps, H.264, AAC 48 kHz stereo). Remuxed with
`-movflags +faststart` so it starts streaming immediately. `opening.json` turns it on and lists the acts used by the
chapter bar and Gallery > Cut Scenes. `poster.jpg` and `act1-4.jpg` are frames pulled from the video.

To swap in a new cut: replace `opening.mp4` (keep 16:9; remux with `ffmpeg -i in.mp4 -c copy -movflags +faststart opening.mp4`),
update the act times in `opening.json`, and regenerate the thumbnails if the shots changed.
