# Opening cinematic

`opening.mp4` is the V5 review cut (111.6 s, 31 shots, five acts; shot list in the V5 zip). Temporary generated soundtrack and placeholder title plate. Remuxed with
`-movflags +faststart` so it starts streaming immediately. `opening.json` turns it on and lists the acts used by the
chapter bar and Gallery > Cut Scenes. `poster.jpg` and `act1-4.jpg` are frames pulled from the video.

To swap in a new cut: replace `opening.mp4` (keep 16:9; remux with `ffmpeg -i in.mp4 -c copy -movflags +faststart opening.mp4`),
update the act times in `opening.json`, and regenerate the thumbnails if the shots changed.
