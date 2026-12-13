// Calamity War - wing motion for winged forms (v1.28; first user: Mammon's Horned Beast, Amber: "his wings should move on
// their own, so need their own rigging"). The model carries its own wing joints (Shun's rig: CW_Wing_[LR]_Root / _Mid /
// _Tip under the upper chest). Each joint gets two authored local rotations taken from Shun's proof clips - "fold" (wings
// drawn in) and "flap" (the upstroke) - stored as axis + angle in assets/models3d/index.json ("wings": { formId: {...} }).
// Every frame, after the body pose: q = rest * fold(amount) * flap(stroke). Amounts may go past 1 (a deeper fold, a wider
// spread) or below 0 (the downstroke), so one pair of authored poses covers resting, guarding, flying and the reveal.
// Wings never drive the body; they only layer on top of it (Shun: "wing-only motion layered after normal body retarget").
import * as THREE from 'three';

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _ax = new THREE.Vector3();
const axisQ = (out, a, k) => { _ax.set(a[0], a[1], a[2]); if (_ax.lengthSq() < 1e-8) return out.identity(); return out.setFromAxisAngle(_ax.normalize(), a[3] * k); };

// what the wings want for a fighter state: fold (0 = spread as modelled, ~1.4 = resting half-fold, 2+ = wrapped),
// flap amplitude (stroke size) and flap rate (strokes per second)
function want(f, st, tf) {
  if (tf === 'reveal') return { fold: -.35, amp: 1.25, rate: 1.6 };            // the reveal: wings thrown wide
  if (tf === 'build') return { fold: 1.9, amp: .08, rate: 3.2 };               // drawn in tight while he powers up, trembling
  const air = (f.y || 0) > .08;
  if (/^(down|ko|getup)/.test(st)) return { fold: 1.7, amp: 0, rate: 1 };      // limp
  if (/^(hit|launched|thrown)/.test(st)) return { fold: .6, amp: .5, rate: 3 }; // flinch open
  if (air || /^(jump|fall|air)/.test(st)) return { fold: -.1, amp: 1, rate: 2.3 };
  if (/^(dash|backdash|run|charge)/.test(st)) return { fold: .2, amp: .7, rate: 3 };
  if (/guard/.test(st)) return { fold: 2.3, amp: 0, rate: 1 };                 // wrapped forward as a shield
  if (st === 'attack') return { fold: .7, amp: .25, rate: 2.4 };               // opens with the strike
  if (/^(walk|sidestep)/.test(st)) return { fold: 1.35, amp: .1, rate: .9 };
  if (st === 'victory' || st === 'intro') return { fold: .3, amp: .35, rate: .8 };
  return { fold: 1.4, amp: .1, rate: .5 };                                     // idle: half-folded, breathing
}

export class WingRig {
  constructor(G, spec) {
    this.joints = [];
    G.g.traverse(o => { if (o.isBone && spec[o.name]) this.joints.push({ b: o, s: spec[o.name], rest: o.quaternion.clone(), tip: /_Tip$/.test(o.name) ? 1 : /_Mid$/.test(o.name) ? .55 : 0 }); });
    this.fold = 1.4; this.amp = .1; this.rate = .5; this.ph = 0; this.kick = 0; this.lastSt = '';
  }
  get ok() { return this.joints.length > 0; }
  reset() { this.fold = 1.4; this.amp = .1; this.ph = 0; this.kick = 0; }
  // st: the animation state the body is playing; tf: 'build' / 'reveal' during the transformation sequence
  update(f, st, dt, tf) {
    if (!this.ok) return;
    const w = want(f, st, tf), k = Math.min(1, dt * (tf ? 9 : 6));
    if (st !== this.lastSt) { if (/^hit/.test(st)) this.kick = .9; if (/^(jump|dash)/.test(st)) this.kick = 1.1; this.lastSt = st; }
    this.fold += (w.fold - this.fold) * k; this.amp += (w.amp - this.amp) * k; this.rate += (w.rate - this.rate) * k;
    this.ph += dt * this.rate * Math.PI * 2; this.kick = Math.max(0, this.kick - dt * 2.2);
    // a stroke spends longer coming down than going up; the kick is one hard beat on a jump, dash or hit
    const s = Math.sin(this.ph), stroke = (s > 0 ? s : s * .7) * this.amp + Math.sin(this.kick * Math.PI) * this.kick * .9;
    for (const J of this.joints) {
      const lag = Math.sin(this.ph - J.tip * .9), sj = this.amp ? ((lag > 0 ? lag : lag * .7) * this.amp + Math.sin(this.kick * Math.PI) * this.kick * .9) : stroke;
      axisQ(_q, J.s.fold, this.fold); axisQ(_q2, J.s.flap, sj);
      J.b.quaternion.copy(J.rest).multiply(_q).multiply(_q2);
    }
  }
}
