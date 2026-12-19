# Opening cinematic and Theater

`opening.json` drives both. `video` is the opening that plays after the splash (now `opening_v4.mp4`, 5 s). `drafts` are the retired openings, shown in
Gallery > Theater as Opening Draft V1, V2, V3. `clips` are other cinematics.

New opening: save it as `opening_v5.mp4` (16:9, H.264 + AAC, `-movflags +faststart`; a phone .mov is often HEVC, which many browsers can't play) with an
`opening_v5.jpg` cover, point `video` / `poster` at it, and move the old one into `drafts` with the next number. A new file name also avoids stale browser copies.

V1 and V2 have their sound removed: it was a placeholder soundtrack, and Aaron wants only his own music in the game. The originals with sound are in git
history (`git show 2b054dc:assets/opening/opening.mp4`, `git show ab2128a:assets/opening/opening.mp4`).
