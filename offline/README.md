# Install and offline play

Adds a **Play offline** button to the main menu (top right). Its panel does two things:

1. **Install**: puts Calamity War on the device with its own icon and window (Chrome, Edge, Android; on iPhone/iPad through Share > Add to Home Screen).
2. **Save for offline**: downloads the game into the browser (about 730 MB) so it starts and plays with no internet. Online matches still need a connection.

A player who never opens the panel is not affected: no service worker is registered and nothing is stored until **Save for offline** is pressed.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Five lines in `<head>` (manifest, theme colour, two icons, `offline/offline.js`). |
| `manifest.webmanifest` | Name, icons and window settings used when the game is installed. |
| `sw.js` | Service worker. Must stay in the site root. Serves the saved copy when the network is missing. |
| `offline/offline.js` | The button, the panel and the downloader. |
| `offline/icons/` | App icons, cropped from `assets/ui/main_menu/main_menu_bg_smooth_final.png`. |
| `offline/files.json` | Fallback file list (see below). |
| `tools/offline/make_file_list.py` | Rewrites `offline/files.json`. |

## How it behaves

- **Online, with a saved copy:** every file still comes from the site first, so the newest build is what runs. A file that changed is refreshed in the saved copy as it passes through.
- **Offline, or the site does not answer:** the saved copy is used. Pages and scripts wait 4 seconds for the site before falling back; models, images and sound wait 12.
- **Keeping the copy current:** when the game is opened online (at most every 30 minutes) the downloader compares the saved copy with the site and fetches only what changed. Files removed from the game are removed from the copy.
- **Saving never competes with play:** it pauses on the fight, dance and sports screens and carries on from the menus. It also resumes by itself after a dropped connection or a closed browser.

## Which files are saved

The rules are at the top of `offline/offline.js` (`include`, `exclude`, `classic2d`, `always`). In short: the page, scripts, styles, `engine3d/`, `vendor/`, `data/`, `patches/` and `assets/`, without the classic 2D sprite sheets (`assets/sprites/`, an optional tick box in the panel, about 274 MB more), `assets/spliced_sprites/` and the full-size `assets/select_cards/*_select.png` source art. A new top-level folder that the game loads from must be added to `include`.

## Where the file list comes from

On GitHub Pages the downloader asks GitHub for the repository's current file list (one request, no key needed for a public repository). That list is always current, so nothing has to be maintained.

If that request fails (private repository, GitHub's hourly limit, another host) it uses `offline/files.json`. That file is only as new as its last rebuild:

    python3 tools/offline/make_file_list.py

Run it before pushing when game files were added or removed, if the fallback matters for you. A stale list never breaks online play; it only means brand-new files are saved the first time they are used instead of up front.

## Turning it off

- One browser: open the game with `?sw=off` on the address, or press **Remove offline copy** in the panel. Both delete the saved files and unregister the service worker.
- Everyone: delete the five lines from `index.html`. To also clear browsers that already saved a copy, replace `sw.js` with a version that unregisters itself, or leave `offline/offline.js` in place for a release so `?sw=off` and the Remove button keep working.

## Known limits

- The saved copy lives in the browser's storage for this site. Clearing site data removes it. Safari may clear it after some weeks without use unless the game was added to the Home Screen or Dock.
- Private/incognito windows have too little storage for the full copy; the panel says so.
- Opening `index.html` straight from a folder (`file://`) cannot use any of this; the panel says so there too.
