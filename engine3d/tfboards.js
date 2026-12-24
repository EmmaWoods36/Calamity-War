// v1.44 transformation storyboards, panel by panel from Aaron Jackson's manga (assets/cutscenes/transformations/ and chapters 14, 15, 17, 18,
// 19 and 21). The pictures only, never his lines or lettering. One entry = one panel:
//   d seconds · c camera (bust face eye side hand wide low top foe) · a angle · p pose (animlib CIN) · k how much of the body the darkness has
//   h 1 = it eats him from one side · e eyes · v 0 rising storm .. 1 vortex · s storm colour(s) · g forehead sigil
//   x a hit in the sound. No words on screen: Amber wants the visuals of the pages only (Dec 23 2026)
// pre = before the change, post = the new form. b: panels of "pre" that are still quiet
const P = '#7a5ab8', V = '#a044ff', R = '#ff2432';
export const BOARDS = {
  overflow1: { b: 1, pre: [
    { d: 1.08, c: 'bust', p: 'stand', k: 0, e: 0, o: .35, s: [P] },
    { d: 1.04, c: 'face', p: 'down', k: .3, e: 0, s: [P] },
    { d: 1.04, c: 'face', a: -.3, p: 'stand', k: .42, e: .45, s: [P] },
    { d: 1.08, c: 'bust', a: .45, p: 'power', k: .5, e: .8, s: [P] },
    { d: 0.96, c: 'eye', p: 'stare', k: .56, e: 1.15, s: [P] }],
    post: [{ d: 1.2, c: 'low', p: 'power', k: 0, v: .25, s: [P], x: 1 }, { d: 1.15, c: 'bust', p: 'power', k: 0, s: [P] }] },
  darkImpulse: { b: 1, pre: [
    { d: 0.84, c: 'bust', p: 'power', k: 0, e: 0, o: .7, s: ['#2a5ac0'] },
    { d: 0.8, c: 'face', p: 'down', k: .42, h: 1, e: 0, s: [P], x: 1 },
    { d: 0.92, c: 'bust', a: -.35, p: 'scream', k: .5, h: 1, e: .9, s: [P, R], x: 1 },
    { d: 0.84, c: 'eye', p: 'stand', k: .52, h: 1, e: .45, s: [P], x: 1 },
    { d: 0.84, c: 'bust', a: .4, p: 'down', k: .86, h: 1, e: .5, s: [P, R] },
    { d: 0.88, c: 'face', p: 'stare', k: 1, e: 1.2, s: [P, R], x: 1 }],
    post: [{ d: 0.84, c: 'low', p: 'power', k: .9, s: [P, R], x: 1 }, { d: 0.92, c: 'bust', p: 'power', k: .1, s: [P] }, { d: 0.84, c: 'bust', a: -.4, p: 'stare', k: 0, s: [P] }, { d: 1.15, c: 'low', a: .1, p: 'power', k: 0, s: [P, R], x: 1 }] },
  darkEsplanade: { b: 1, pre: [
    { d: 0.84, c: 'bust', p: 'stand', k: 0, o: .4, s: [V] },
    { d: 0.76, c: 'face', p: 'stare', k: .3, s: [V], x: 1, z: 1 },
    { d: 0.84, c: 'face', a: -.35, p: 'stand', k: .4, s: [V], z: 1 },
    { d: 0.92, c: 'hand', p: 'reach', k: .62, s: [V], z: 2 },
    { d: 1, c: 'bust', p: 'hold', k: .7, s: [V], x: 1, z: 2 },
    { d: 0.92, c: 'face', p: 'down', k: 1, s: [V] }],
    post: [{ d: 1.24, c: 'low', p: 'blades', k: .55, v: .3, s: [V], x: 1 }, { d: 1.15, c: 'bust', a: .15, p: 'stare', k: 0, s: [V] }] },
  pitchBlack: { b: 1, pre: [
    { d: 1.16, c: 'bust', a: .55, p: 'stand', k: 0, o: .5, s: ['#3a3a9a'] },
    { d: 0.88, c: 'bust', p: 'down', k: .35, s: [V] },
    { d: 0.8, c: 'eye', p: 'stand', k: .5, g: 1, s: [V] },
    { d: 0.92, c: 'side', p: 'back', k: .7, g: .4, s: ['#4a3ac0', V] },
    { d: 0.84, c: 'hand', p: 'reach', k: .82, g: 1, s: [V] },
    { d: 0.96, c: 'low', p: 'swell', k: .95, g: 1, v: 1, s: [V] },
    { d: 0.76, c: 'eye', p: 'stare', k: 1, g: 1.3, s: [V] }],
    post: [{ d: 1.46, c: 'low', p: 'swell', k: .2, g: 1, v: 1, s: ['#ff7a1e', V, '#c8d4ff', '#2a6aff'] }, { d: 1.15, c: 'bust', p: 'stare', k: 0, g: 1, v: .6, s: [V, '#ff7a1e', '#c8d4ff', V] }] },
  elementalBlack: { b: 1, pre: [
    { d: 1, c: 'bust', a: .45, p: 'stand', k: 0, o: .5, s: ['#3a3a9a'] },
    { d: 0.88, c: 'bust', p: 'stand', k: .6, v: .7, s: ['#ff6a1a', '#ff6a1a', '#2a7aff', '#2a7aff'] },
    { d: 0.8, c: 'eye', p: 'stare', k: 1, g: 1, v: .7, s: [V, '#4a8aff'] },
    { d: 0.7, c: 'hand', p: 'reach', k: 1, g: 1, s: ['#2a7aff'], x: 1, el: '#5ab0ff' },
    { d: 0.7, c: 'hand', a: -.55, p: 'reach', k: 1, g: 1, s: ['#ff4a10'], x: 1, el: '#ff7a2a' },
    { d: 0.7, c: 'hand', p: 'reach', k: 1, g: 1, s: ['#a87a34'], x: 1, el: '#d8a860' },
    { d: 0.7, c: 'hand', a: -.55, p: 'reach', k: 1, g: 1, v: .8, s: ['#8fe0cc'], x: 1, el: '#c8fff0' },
    { d: 0.96, c: 'low', p: 'swell', k: 1, g: 1, v: 1, s: ['#ff6a1a', '#c89a54', '#2a7aff', '#8fe0cc'] }],
    post: [{ d: 1.2, c: 'low', a: .2, p: 'swell', k: .2, g: 1, v: 1, s: ['#ff6a1a', '#c89a54', '#2a7aff', '#8fe0cc'] }, { d: 1.15, c: 'bust', p: 'stare', k: 0, g: 1, v: .7, s: ['#ff6a1a', V, '#2a7aff', '#8fe0cc'] }] },
  liberation: { b: 1, pre: [
    { d: 0.84, c: 'bust', p: 'power', k: .12, o: .8, s: [R] },
    { d: 0.88, c: 'bust', a: -.4, p: 'crouch', k: .3, s: [R], x: 1 },
    { d: 1, c: 'bust', a: .12, p: 'hold', k: .4, s: [R], x: 1 },
    { d: 0.92, c: 'side', p: 'stand', k: .5, s: [R] },
    { d: 0.88, c: 'bust', p: 'crouch', k: .62, e: .8, s: [R], z: 2 },
    { d: 0.76, c: 'eye', a: .3, p: 'stand', k: .62, e: 1.1, s: [R] }],
    post: [{ d: 1.46, c: 'low', p: 'blades', k: .3, v: .2, s: [R], x: 1 }, { d: 1.15, c: 'bust', p: 'crouch', k: 0, s: [R] }] },
  rogerOverflow: { b: 1, pre: [
    { d: 1.16, c: 'bust', p: 'shrug', k: 0, o: .45, s: ['#5a4a9a'] },
    { d: 0.96, c: 'hand', p: 'reach', k: .45, s: ['#5a4a9a'], x: 1, z: 1 },
    { d: 1.08, c: 'face', p: 'down', k: .75, s: ['#5a4a9a'] },
    { d: 0.8, c: 'eye', p: 'stare', k: 1, e: 1, s: ['#5a4a9a', V] }],
    post: [{ d: 1.12, c: 'low', p: 'blades', k: .5, s: ['#5a4a9a', V], x: 1 }, { d: 1.15, c: 'bust', p: 'shrug', k: 0, s: ['#5a4a9a'] }] },
  tengOverflow: { b: 1, pre: [
    { d: 0.92, c: 'bust', p: 'stand', k: 0, o: .6, s: [P] },
    { d: 1.2, c: 'low', p: 'swell', k: .06, v: .8, s: [P], ap: .5 },
    { d: 0.96, c: 'hand', p: 'reach', k: .12, v: .5, s: [P], ap: .32 },
    { d: 1.08, c: 'face', a: -.3, p: 'scream', k: .4, s: [P, V] }],
    post: [{ d: 1.38, c: 'low', p: 'swell', k: .1, v: 1, s: [P, V], ap: .7, x: 1 }, { d: 1.15, c: 'bust', p: 'stare', k: 0, v: .6, s: [P] }] },
  semudaOverflow: { b: 1, pre: [
    { d: 0.88, c: 'face', a: .5, p: 'stand', k: .1, o: .6, s: ['#a04a9a'] },
    { d: 1, c: 'low', p: 'blades', k: .45, s: ['#a04a9a'], z: 1 },
    { d: 1.16, c: 'face', p: 'down', k: .7, s: ['#a04a9a'], x: 1 },
    { d: 0.88, c: 'hand', p: 'reach', k: .88, s: ['#a04a9a', V], z: 1 },
    { d: 0.84, c: 'eye', p: 'stare', k: 1, e: 0, s: ['#d05ac0'] }],
    post: [{ d: 1.46, c: 'low', p: 'swell', k: .65, v: .25, s: ['#d05ac0', V], x: 1 }, { d: 1.15, c: 'face', p: 'stand', k: 0, s: ['#d05ac0'] }] },
  dammoOverflow: { b: 0, pre: [
    { d: 1.08, c: 'bust', p: 'throat', k: .25, s: [V], x: 1, z: 2 },
    { d: 1.38, c: 'top', a: .9, p: 'fours', k: .55, s: [V], x: 1, z: 1 },
    { d: 1.16, c: 'bust', a: -.25, p: 'down', k: .55, h: 1, s: [V] },
    { d: 0.72, c: 'eye', p: 'stare', k: .9, h: 1, s: [V] }],
    post: [{ d: 1.63, c: 'face', p: 'stare', k: 0, s: [V] }, { d: 1.15, c: 'low', p: 'blades', k: 0, v: .3, s: [V], x: 1 }] },
  chimeraForm: { b: 1, pre: [
    { d: 0.96, c: 'bust', p: 'stand', k: 0, o: .5, s: ['#8a3a5a'] },
    { d: 0.96, c: 'low', p: 'crouch', k: .25, s: ['#8a3a5a'], x: 1, z: 1 },
    { d: 1.08, c: 'face', p: 'stare', k: .5, s: ['#a83a6a'] },
    { d: 0.96, c: 'bust', a: -.35, p: 'scream', k: .48, s: ['#c83a7a'], x: 1, z: 2 }],
    post: [{ d: 1.55, c: 'wide', p: 'swell', k: .15, v: .2, s: ['#d0407a'] }, { d: 1.15, c: 'bust', p: 'stare', k: 0, s: ['#d0407a'] }] }
};
const sum = L => L.reduce((a, x) => a + x.d, 0);
// the timing the fight engine needs, and the panels in play. short = a repeat in the same match: the last look, the change, the title
export function boardFor(id, short) {
  const B = BOARDS[id]; if (!B) return null; const pre = short ? [Object.assign({}, B.pre[B.pre.length - 1], { d: 0.8 })] : B.pre, post = short ? [Object.assign({}, B.post[B.post.length - 1], { d: 1.5 })] : B.post, hush = 0;   // no held breath before the change (Amber: "the random pauses are kind of weird")
 
  const stir = short ? 0 : sum(pre.slice(0, B.b)), T = { stir, build: sum(pre) - stir + hush, hush, reveal: sum(post) };
  return { B, pre, post, T };
}
