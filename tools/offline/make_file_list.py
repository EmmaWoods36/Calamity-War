#!/usr/bin/env python3
"""Write offline/files.json: the list of files the "Play offline" downloader falls back on.

On GitHub Pages the downloader asks GitHub for the live file list, so this file is only
used when that is not possible (private repository, GitHub's hourly limit, another host).
Run it from the repository root after adding or removing game files:

    python3 tools/offline/make_file_list.py

It lists every committed file with its size and git id. Which of them go into the offline
copy is decided in one place only: the include/exclude rules at the top of offline/offline.js.
"""
import json, subprocess, sys, os

def main():
    root = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True, check=True).stdout.strip()
    os.chdir(root)
    out = subprocess.run(['git', 'ls-tree', '-r', '-l', '-z', 'HEAD'], capture_output=True, check=True).stdout.decode('utf-8')
    files = []
    for entry in out.split('\0'):
        if not entry:
            continue
        meta, path = entry.split('\t', 1)
        mode, kind, sha, size = meta.split()
        if kind != 'blob' or path == 'offline/files.json':
            continue
        files.append([path, int(size), sha])
    commit = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
    with open('offline/files.json', 'w', encoding='utf-8') as f:
        json.dump({'commit': commit, 'files': files}, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print(f'offline/files.json: {len(files)} files, {sum(x[1] for x in files) / 1e6:.0f} MB in the repository')

if __name__ == '__main__':
    sys.exit(main())
