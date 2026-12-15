"""Compare matched Calamity War arm replays. Only the Python standard library is required."""
import argparse
import csv
import json
import math
from pathlib import Path

ROSTER = Path(__file__).with_name('roster.txt').read_text().split()
FITTED = set('yuta diego nico shinichi shanti semuda awar_aries'.split())


def measures(frames):
    peaks = [max(f['thr'].values(), default=0) for f in frames]
    return {
        'peak': f'{max(peaks):.2f}' if max(peaks) else '<0.20',
        'deep_frames': sum(x >= .45 for x in peaks),
        'stretch3': max(f['o3'] for f in frames),
        'stretch5': max(f['o5'] for f in frames)
    }


def segments(frame):
    # Recover distances in the same model units used to record the pose.
    points = [[c * scale for c, scale in zip(p, frame['axis'])] for p in frame['pose']]
    for shoulder in (0, 3):
        s, e, h = points[shoulder:shoulder + 3]
        # All three sides invariant implies an unchanged elbow angle too.
        yield from (math.dist(s, e), math.dist(e, h), math.dist(s, h))


def compare(old, new, name):
    def read(path):
        return json.loads((path / (name + '.json')).read_text())
    a, b = read(old), read(new)
    if (a['fighter'], b['fighter']) != (name, name):
        raise ValueError('Wrong fighter in ' + name)
    left, right = a['frames'], b['frames']
    if len(left) != 222 or len(right) != 222:
        raise ValueError('Incomplete replay for ' + name)
    keys = ['key', 'label', 'state', 'action', 'mf', 'phase', 'form']
    mismatches = sum(any(f.get(k) != g.get(k) for k in keys) for f, g in zip(left, right))
    delta = max(abs(u-v) for f, g in zip(left, right) for u, v in zip(segments(f), segments(g)))
    before, after = measures(left), measures(right)
    issues = []
    if after['deep_frames']:
        issues.append('deep clipping')
    if mismatches:
        issues.append('timing')
    if not math.isfinite(delta) or delta > 1e-5:
        issues.append('arm shape')
    if b['errors']:
        issues.append('runtime')
    if name not in FITTED and any(f['pose'] != g['pose'] for f, g in zip(left, right)):
        issues.append('unexpected pose change')
    if any(after[k] > before[k] for k in ('stretch3', 'stretch5')):
        issues.append('review stretch')
    row = dict(fighter=name, frames=len(right))
    for key in before:
        row[key + '_before'], row[key + '_after'] = before[key], after[key]
    row.update(timing_mismatches=mismatches, max_arm_delta=f'{delta:.3g}',
               errors_before=len(a['errors']), errors_after=len(b['errors']),
               checks=', '.join(issues) if issues else 'pass')
    return row


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('baseline', type=Path)
    p.add_argument('candidate', type=Path)
    p.add_argument('csv', type=Path)
    p.add_argument('fighters', nargs='*')
    args = p.parse_args()
    rows = [compare(args.baseline, args.candidate, name) for name in (args.fighters or ROSTER)]
    with args.csv.open('w', newline='') as fp:
        writer = csv.DictWriter(fp, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(len(rows), 'fighters,', sum(r['frames'] for r in rows), 'frames per build')
    for row in rows:
        if row['checks'] != 'pass':
            print(row['fighter'], row['checks'])
    raise SystemExit(int(any(r['checks'] != 'pass' for r in rows)))
