# Opening cinematic

`opening.mp4` is "Legacy Demands War" (1st draft): four 30-second Higgsfield-generated acts with audio, remuxed with
`-movflags +faststart` so it starts streaming immediately. `opening.json` turns it on and lists the acts used by the
chapter bar and Gallery > Cut Scenes. `poster.jpg` and `act1-4.jpg` are frames pulled from the video.

To swap in a new cut: replace `opening.mp4` (keep 16:9; remux with `ffmpeg -i in.mp4 -c copy -movflags +faststart opening.mp4`),
update the act times in `opening.json`, and regenerate the thumbnails if the shots changed.
