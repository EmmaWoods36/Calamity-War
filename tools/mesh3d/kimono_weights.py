#!/usr/bin/env python3
"""Miwa's yukata moves with her (Amber, Dec 29 2026: "Miwa Yukata needs proper weighting"). Sleeves hang on the arms alone, the body of it on the back, the skirt opens with both legs,
and wherever sleeve and skirt had grown together they are parted.   kimono_weights.py miwa_kimono.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbedit import *
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def main(path):
    e = Ed(path); H = e.pos('Head'); J = {n: e.k(n) for n in ('Neck', 'Spine2', 'Spine1', 'Spine', 'Hips')}; feet = [k for k, n in enumerate(e.jn) if re.search('Foot|Toe', n)]; Y = {n: (e.pos(n) - H) @ e.up for n in J}
    for q in e.parts:
        nm = e.j['materials'][q['mat']].get('name')
        if nm not in ('CW_Body', 'model'): continue
        e.j['materials'][q['mat']]['doubleSided'] = True; V = q['P'] - H; x, y = V @ e.rt, V @ e.up; ax = np.abs(x); D = np.zeros((len(V), len(e.jn)))
        bw = np.interp(-y, [0, .10, .13, .21, .27, .34, .45, .9], [.05, .066, .066, .064, .078, .088, .092, .092]); sleeve = (ax > bw) & (y > -.47) & (y < -.10) | (ax > .072) & (y >= -.10)
        # sleeves and arms
        arm = np.where(y > -.13, st(.052, .092, ax), 1.) * np.where(y > -.13, 1, sleeve)
        fo = st(.118, .165, ax)
        for s, m in (('Left', x > 0), ('Right', x <= 0)): D[:, e.k(s + 'Arm')] += np.where(m, arm * (1 - fo), 0); D[:, e.k(s + 'ForeArm')] += np.where(m, arm * fo, 0)
        # back and obi: from joint to joint
        rest = 1 - D.sum(1); names = ['Neck', 'Spine2', 'Spine1', 'Spine', 'Hips']; ys = np.array([Y[n] for n in names]); leg = st(-.27, -.50, y) * .94
        for i, n in enumerate(names):
            w = np.interp(-y, -ys, np.eye(5)[i]); D[:, J[n]] += rest * w * (1 - leg)
        # the skirt follows both legs, side by side, softly; from the knee down the shins take part
        side = st(-.05, .05, x); shin = st(-.44, -.60, y) * .72
        for s, w in (('Left', side), ('Right', 1 - side)): D[:, e.k(s + 'UpLeg')] += rest * leg * w * (1 - shin); D[:, e.k(s + 'Leg')] += rest * leg * w * shin
        old = np.zeros_like(D); np.add.at(old, (np.arange(len(V))[:, None], q['J']), q['W']); keep = (old[:, feet].sum(1) > .3) & (y < -.70) | (y > -.055) & (ax < .045); D[keep] = old[keep]
        T = q['T']; mix = sleeve[T].any(1) & ~sleeve[T].all(1) & (y[T].max(1) < -.125); print(nm, 'sleeve points', int(sleeve.sum()), 'parted', int(mix.sum())); q['T'] = T[~mix]
        jt = np.argsort(-D, 1)[:, :4]; w = np.take_along_axis(D, jt, 1); q['J'], q['W'] = jt, w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    e.save(path)
if __name__ == '__main__': main(sys.argv[1])
