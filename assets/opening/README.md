# Opening cinematic and Theater

`opening.json` drives both. `video` is the opening that plays after the splash (now `opening_v5.mp4`, 41 s: Aaron's cut, with his song "Way Up" from 0:16 of the song to the end of the video). `drafts` are the retired openings, shown in
Gallery > Theater as Opening Draft V1 to V4. `comingSoon` is the notice line in Theater (remove it when the anime is up). `clips` are other cinematics.

New opening: save it as `opening_v6.mp4` (16:9, H.264 + AAC, `-movflags +faststart`; a phone .mov is often HEVC, which many browsers can't play) with an
`opening_v6.jpg` cover, point `video` / `poster` at it, and move the old one into `drafts` with the next number. A new file name also avoids stale browser copies.

V1 and V2 have their sound removed: it was a placeholder soundtrack, and Aaron wants only his own music in the game. The originals with sound are in git
history (`git show 2b054dc:assets/opening/opening.mp4`, `git show ab2128a:assets/opening/opening.mp4`).
