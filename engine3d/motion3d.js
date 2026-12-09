// =====================================================================================================
// Animation clips for rigged 3D fighters (v0.91).
//
// When a GLB carries animation clips (Tripo animations, Mixamo, hand-keyed in Blender), the fighter plays them for
// each game state instead of the engine's procedural poses. States without a clip fall back to the procedural
// retarget, so a model with only "idle" and "walk" still fights with every move.
//
// Clips are matched by name (see STATE_RX) or mapped explicitly in assets/models3d/index.json:
//   "rai": { "glb": "rai/rai.glb", "clips": { "light": "Rai_Jab", "special": "Void_Calamity" } }
// A move can also have its own clip: "clips": { "move:voidCalamity": "Void_Calamity" }.
// Attack clips are time-stretched to the move's real frame data, so hit timing never changes.
// =====================================================================================================
import * as THREE from 'three';

export const STATES = ['idle', 'walk_forward', 'walk_back', 'dash', 'jump', 'crouch', 'guard', 'light', 'heavy', 'special', 'throw', 'charge', 'hurt', 'launched', 'ko', 'getup', 'victory', 'intro', 'taunt'];
const STATE_RX = {
  idle: /idle|stance|breath/i, walk_forward: /walk.?(f|fwd|forward)?$|walk_?forward|^walk/i, walk_back: /walk.?(b|back|backward)/i,
  dash: /dash|run|sprint/i, jump: /jump|leap/i, crouch: /crouch/i, guard: /guard|block/i,
  light: /jab|light|punch|slash_?1|attack_?1/i, heavy: /heavy|strong|kick|slash_?2|attack_?2/i, special: /special|skill|super|ult|kani|kekku/i,
  throw: /throw|grab/i, charge: /charge|power.?up|aura/i, hurt: /hurt|hit|damage|react/i, launched: /launch|knock.?back|fall/i, ko: /ko|death|die|defeat/i,
  getup: /get.?up|stand.?up|rise/i, victory: /victory|win|celebrat/i, intro: /intro|entrance|appear/i, taunt: /taunt/i
};
const LOOP = new Set(['idle', 'walk_forward', 'walk_back', 'dash', 'crouch', 'guard', 'charge']);
const HOLD = new Set(['ko', 'victory', 'jump', 'launched']);

export class ClipPlayer {
  constructor(root, gltf, entry = {}) {
    this.mixer = new THREE.AnimationMixer(root);
    const clips = gltf.animations || [];
    const byName = new Map(clips.map(c => [c.name, c]));
    this.map = {};
    for (const [k, v] of Object.entries(entry.clips || {})) if (byName.has(v)) this.map[k] = byName.get(v);
    for (const st of STATES) if (!this.map[st]) { const c = clips.find(c2 => STATE_RX[st].test(c2.name)); if (c) this.map[st] = c; }
    if (!this.map.walk_back && this.map.walk_forward) this.map.walk_back = this.map.walk_forward;   // played in reverse
    this.cur = null; this.curKey = ''; this.actions = new Map();
  }
  get count() { return Object.keys(this.map).length; }
  has(state, move) { return !!(this.map['move:' + move] || this.map[state]); }
  action(c) { let a = this.actions.get(c); if (!a) { a = this.mixer.clipAction(c); this.actions.set(c, a); } return a; }
  // returns true if a clip drives this state (then the procedural retarget is skipped)
  play(state, o = {}) {
    const clip = (o.move && this.map['move:' + o.move]) || this.map[state];
    if (!clip) { if (this.cur) { this.cur.fadeOut(.12); this.cur = null; this.curKey = ''; } return false; }
    const key = state + '|' + (o.move || '') + '|' + (o.serial || 0);
    if (key !== this.curKey) {
      const a = this.action(clip);
      a.reset(); a.enabled = true;
      a.setLoop(LOOP.has(state) ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      a.clampWhenFinished = HOLD.has(state) || !LOOP.has(state);
      a.timeScale = state === 'walk_back' && clip === this.map.walk_forward ? -1 : 1;
      if (a.timeScale < 0) a.time = clip.duration;
      // attacks: stretch the clip over the move's startup+active+recovery so the hit lands on the right frame
      if (o.frames > 0) a.timeScale = clip.duration / (o.frames / 60);
      if (this.cur && this.cur !== a) a.crossFadeFrom(this.cur, o.frames ? .06 : .14, false);
      a.play(); this.cur = a; this.curKey = key;
    }
    return true;
  }
  update(dt) { this.mixer.update(dt); }
}

// fighter state -> clip state name
export function clipState(f, move) {
  switch (f.state) {
    case 'attack': case 'throwing': {
      const m = move || {}, n = (f.move || '') + ' ' + (m.name || '');
      if (f.state === 'throwing' || m.throw || /throw|grab/i.test(n)) return 'throw';
      if (m.cost || m.anim === 'beam' || m.anim === 'blast' || m.anim === 'install' || m.anim === 'transform' || /ult|super|special/i.test(n)) return 'special';
      if ((m.pow || 1) >= 1.3 || /heavy|power|launcher|kick/i.test(n)) return 'heavy';
      return 'light';
    }
    case 'charge': return 'charge';
    case 'hit': return 'hurt';
    case 'launched': case 'thrown': return 'launched';
    case 'down': return f.hp <= 0 ? 'ko' : 'launched';
    case 'ko': return 'ko';
    case 'getup': return 'getup';
    case 'block': return 'guard';
    case 'air': case 'jumpsquat': return 'jump';
    case 'dash': case 'backdash': case 'rushing': case 'side': return 'dash';
    case 'victory': return 'victory';
    case 'intro': return 'intro';
    default: {   // stand / land
      if (f.charging) return 'charge';
      if (f.guarding) return 'guard';
      if (f.crouch) return 'crouch';
      if (f.walk > 0) return 'walk_forward';
      if (f.walk < 0) return 'walk_back';
      return 'idle';
    }
  }
}
