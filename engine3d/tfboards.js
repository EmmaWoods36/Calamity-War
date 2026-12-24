// v1.44 transformation storyboards, panel by panel from Aaron Jackson's manga (assets/cutscenes/transformations/ and chapters 14, 15, 17, 18,
// 19 and 21). Lines and sound effects are his. One entry = one panel:
//   d seconds · c camera (bust face eye side hand wide low top foe) · a angle · p pose (animlib CIN) · k how much of the body the darkness has
//   h 1 = it eats him from one side · e eyes · v 0 rising storm .. 1 vortex · s storm colour(s) · g forehead sigil
//   t lettering [kind, text, place] kind: cap parchment, blk black box, say, shout · x sound effect [text, place]
// pre = before the change, post = the new form. b: panels of "pre" that are still quiet
const P = '#7a5ab8', V = '#a044ff', R = '#ff2432';
export const BOARDS = {
  overflow1: { css: 'red', title: 'OVERFLOW LEVEL 1', b: 1, pre: [
    { d: 1.35, c: 'bust', p: 'stand', k: 0, e: 0, o: .35, s: [P], t: [['cap', 'SOMETHING INSIDE ME IS AWAKENING...', 'lb']] },
    { d: 1.3, c: 'face', p: 'down', k: .3, e: 0, s: [P], t: [['cap', "THE DARKNESS I'VE BEEN FIGHTING...", 'rb']] },
    { d: 1.3, c: 'face', a: -.3, p: 'stand', k: .42, e: .45, s: [P], t: [['cap', "IT'S NO LONGER SOMETHING I CAN CONTROL...", 'lb']] },
    { d: 1.35, c: 'bust', a: .45, p: 'power', k: .5, e: .8, s: [P], t: [['cap', "IT'S PART OF ME. IT'S ALWAYS BEEN PART OF ME.", 'rb']] },
    { d: 1.2, c: 'eye', p: 'stare', k: .56, e: 1.15, s: [P], t: [['cap', 'I CAN DENY IT NO MORE...', 'lb']] }],
    post: [{ d: 1.5, c: 'low', p: 'power', k: 0, v: .25, s: [P], t: [['cap', 'THIS IS MY TRUE POWER.', 'lt']], x: ['FWOOOM!', 'rb'] }, { d: 1.6, c: 'bust', p: 'power', k: 0, s: [P], n: 1 }] },
  darkImpulse: { css: 'red', title: 'DARK IMPULSE', sub: 'OVERFLOW LEVEL 2', b: 1, pre: [
    { d: 1.05, c: 'bust', p: 'power', k: 0, e: 0, o: .7, s: ['#2a5ac0'], t: [['say', "I'M NOT HOLDING BACK...", 'lt']] },
    { d: 1.0, c: 'face', p: 'down', k: .42, h: 1, e: 0, s: [P], x: ['SHHHH', 'rb'] },
    { d: 1.15, c: 'bust', a: -.35, p: 'scream', k: .5, h: 1, e: .9, s: [P, R], t: [['shout', 'AARRRGHHHH!!!', 'lt']], x: ['KRAAAACK!', 'rb'] },
    { d: 1.05, c: 'eye', p: 'stand', k: .52, h: 1, e: .45, s: [P], t: [['say', 'THE DARKNESS...', 'lt']], x: ['FSSSSHHH', 'rb'] },
    { d: 1.05, c: 'bust', a: .4, p: 'down', k: .86, h: 1, e: .5, s: [P, R], t: [['say', '...IS TAKING OVER.', 'lt']] },
    { d: 1.1, c: 'face', p: 'stare', k: 1, e: 1.2, s: [P, R], t: [['say', 'I WILL NOT FIGHT IT.', 'lt']], x: ['WHOOSHH', 'rb'] }],
    post: [{ d: 1.05, c: 'low', p: 'power', k: .9, s: [P, R], x: ['FWOOOM', 'lt'] }, { d: 1.15, c: 'bust', p: 'power', k: .1, s: [P], t: [['say', 'I AM NO LONGER RAI.', 'lt']] }, { d: 1.05, c: 'bust', a: -.4, p: 'stare', k: 0, s: [P], t: [['say', 'I AM WHAT REMAINS.', 'rt']] }, { d: 1.7, c: 'low', a: .1, p: 'power', k: 0, s: [P, R], n: 1, x: ['VWOOOOSH', 'rt'] }] },
  darkEsplanade: { css: 'vio', title: 'DARK ESPLANADE', sub: 'OVERFLOW LEVEL 2', b: 1, pre: [
    { d: 1.05, c: 'bust', p: 'stand', k: 0, o: .4, s: [V], t: [['say', 'I MUST REACH THE NEXT LEVEL.', 'lt']] },
    { d: .95, c: 'face', p: 'stare', k: .3, s: [V], x: ['SHAA', 'rb'], z: 1 },
    { d: 1.05, c: 'face', a: -.35, p: 'stand', k: .4, s: [V], t: [['blk', 'THE DARKNESS RESPONDS.', 'lt']], z: 1 },
    { d: 1.15, c: 'hand', p: 'reach', k: .62, s: [V], t: [['blk', 'IT PULLS FROM WITHIN AND WITHOUT.', 'rt']], z: 2 },
    { d: 1.25, c: 'bust', p: 'hold', k: .7, s: [V], t: [['blk', 'IT CONSUMES THE WEAK. IT ELEVATES THE WILL.', 'lt']], x: ['KRRRKK!', 'rb'], z: 2 },
    { d: 1.15, c: 'face', p: 'down', k: 1, s: [V], t: [['blk', 'I LET GO OF WHO I WAS...', 'rt']] }],
    post: [{ d: 1.55, c: 'low', p: 'blades', k: .55, v: .3, s: [V], t: [['blk', "...AND BECOME WHAT I'M MEANT TO BE.", 'lt']], x: ['FWOOSH', 'rb'] }, { d: 1.8, c: 'bust', a: .15, p: 'stare', k: 0, s: [V], t: [['blk', 'THIS IS MY TRUE FORM.', 'lt']], n: 1 }] },
  pitchBlack: { css: 'vio', title: 'PITCH BLACK', sub: 'OVERFLOW LEVEL 3', b: 1, pre: [
    { d: 1.45, c: 'bust', a: .55, p: 'stand', k: 0, o: .5, s: ['#3a3a9a'], t: [['cap', 'I HAVE PROTECTED OTHERS MY ENTIRE LIFE.', 'lt']] },
    { d: 1.1, c: 'bust', p: 'down', k: .35, s: [V], t: [['cap', 'SOMETHING WITHIN ME BEGINS TO AWAKEN...', 'lb']] },
    { d: 1.0, c: 'eye', p: 'stand', k: .5, g: 1, s: [V], t: [['cap', 'A POWER BEYOND CONTROL...', 'lb']] },
    { d: 1.15, c: 'side', p: 'back', k: .7, g: .4, s: ['#4a3ac0', V], t: [['cap', 'THE DARKNESS DOES NOT RESIST... IT INVITES ME HOME.', 'lb']] },
    { d: 1.05, c: 'hand', p: 'reach', k: .82, g: 1, s: [V], t: [['cap', 'I RELEASE MY LIMITS.', 'lt']] },
    { d: 1.2, c: 'low', p: 'swell', k: .95, g: 1, v: 1, s: [V], t: [['cap', 'THIS IS NO LONGER STRENGTH. THIS IS PURPOSE.', 'lt']] },
    { d: .95, c: 'eye', p: 'stare', k: 1, g: 1.3, s: [V], t: [['cap', 'THIS IS MALACHAI.', 'lb']] }],
    post: [{ d: 1.7, c: 'low', p: 'swell', k: .2, g: 1, v: 1, s: ['#ff7a1e', V, '#c8d4ff', '#2a6aff'], t: [['blk', 'I AM THE PROTECTOR OF HUMANITY.', 'rt']] }, { d: 1.9, c: 'bust', p: 'stare', k: 0, g: 1, v: .6, s: [V, '#ff7a1e', '#c8d4ff', V], n: 1 }] },
  elementalBlack: { css: 'vio', title: 'ELEMENTAL BLACK', sub: 'THE EMPEROR OF THE FOUR REALMS', b: 1, pre: [
    { d: 1.25, c: 'bust', a: .45, p: 'stand', k: 0, o: .5, s: ['#3a3a9a'], t: [['blk', 'I HAVE MASTERED DARKNESS, BUT NOW...', 'lt']] },
    { d: 1.1, c: 'bust', p: 'stand', k: .6, v: .7, s: ['#ff6a1a', '#ff6a1a', '#2a7aff', '#2a7aff'], t: [['blk', 'THE FOUR ELEMENTS ANSWER MY CALL.', 'lb']] },
    { d: 1.0, c: 'eye', p: 'stare', k: 1, g: 1, v: .7, s: [V, '#4a8aff'], t: [['blk', 'THEY FLOW THROUGH ME AS ONE.', 'lb']] },
    { d: .85, c: 'hand', p: 'reach', k: 1, g: 1, s: ['#2a7aff'], t: [['blk', 'WATER. ADAPTATION. FLOW.', 'lt']], x: ['SHAAAA', 'lb', '#3a8aff'], el: '#5ab0ff' },
    { d: .85, c: 'hand', a: -.55, p: 'reach', k: 1, g: 1, s: ['#ff4a10'], t: [['blk', 'FIRE. DESTRUCTION. PASSION.', 'lt']], x: ['KRAAAAK', 'lb', '#ff4a20'], el: '#ff7a2a' },
    { d: .85, c: 'hand', p: 'reach', k: 1, g: 1, s: ['#a87a34'], t: [['blk', 'EARTH. STRENGTH. FOUNDATION.', 'lt']], x: ['RUMBLE', 'lb', '#c89a54'], el: '#d8a860' },
    { d: .85, c: 'hand', a: -.55, p: 'reach', k: 1, g: 1, v: .8, s: ['#8fe0cc'], t: [['blk', 'AIR. FREEDOM. PRECISION.', 'lt']], x: ['WHOOOSH', 'lb', '#d8f4ec'], el: '#c8fff0' },
    { d: 1.2, c: 'low', p: 'swell', k: 1, g: 1, v: 1, s: ['#ff6a1a', '#c89a54', '#2a7aff', '#8fe0cc'], t: [['blk', 'TOGETHER... THEY BECOME A PART OF ME.', 'lt']] }],
    post: [{ d: 1.5, c: 'low', a: .2, p: 'swell', k: .2, g: 1, v: 1, s: ['#ff6a1a', '#c89a54', '#2a7aff', '#8fe0cc'], t: [['blk', 'THIS IS MY OVERFLOW. THIS IS MY TRUE SELF.', 'lt']] }, { d: 1.9, c: 'bust', p: 'stare', k: 0, g: 1, v: .7, s: ['#ff6a1a', V, '#2a7aff', '#8fe0cc'], n: 1 }] },
  liberation: { css: 'red', title: 'DIASTRE', sub: 'LIBERATION: VALORE LEVEL 3', kan: '解放', b: 1, pre: [
    { d: 1.05, c: 'bust', p: 'power', k: .12, o: .8, s: [R], t: [['say', 'I WILL BREAK MY LIMIT.', 'lt']] },
    { d: 1.1, c: 'bust', a: -.4, p: 'crouch', k: .3, s: [R], t: [['blk', 'THE CHAINS HOLDING ME...', 'rt']], x: ['KRRRK', 'lb'] },
    { d: 1.25, c: 'bust', a: .12, p: 'hold', k: .4, s: [R], t: [['blk', "I'LL SHATTER THEM!", 'lb']], x: ['GRRAAAH!', 'rt'] },
    { d: 1.15, c: 'side', p: 'stand', k: .5, s: [R], t: [['blk', 'THE FEAR BUILT ME. BUT I CHOOSE...', 'rb']] },
    { d: 1.1, c: 'bust', p: 'crouch', k: .62, e: .8, s: [R], t: [['blk', 'TO BECOME WHAT I WAS MEANT TO BE.', 'rb']], z: 2 },
    { d: .95, c: 'eye', a: .3, p: 'stand', k: .62, e: 1.1, s: [R], t: [['blk', 'I RELEASE EVERYTHING.', 'rb']] }],
    post: [{ d: 1.7, c: 'low', p: 'blades', k: .3, v: .2, s: [R], t: [['blk', 'THIS IS MY LIBERATION.', 'lt']], x: ['FWOOOOOOSHHH', 'rb'] }, { d: 1.9, c: 'bust', p: 'crouch', k: 0, s: [R], t: [['blk', 'THE FEAR MONGER UNLEASHED.', 'rt']], n: 1 }] },
  rogerOverflow: { css: 'vio', title: 'ROGER', sub: 'ARTIFICIAL OVERFLOW', b: 1, pre: [
    { d: 1.45, c: 'bust', p: 'shrug', k: 0, o: .45, s: ['#5a4a9a'], t: [['say', 'YA KNOW KID, I COULD TELL YOU WERE GOOD...', 'lt']] },
    { d: 1.2, c: 'hand', p: 'reach', k: .45, s: ['#5a4a9a'], x: ['SHHHKK', 'rb'], z: 1 },
    { d: 1.35, c: 'face', p: 'down', k: .75, s: ['#5a4a9a'], t: [['say', "...BUT I NEVER THOUGHT YOU'D BRING THIS OUT OF ME.", 'lt']] },
    { d: .8, c: 'foe', p: 'down', k: .85, t: [['shout', '?!', 'rt']] },
    { d: 1.0, c: 'eye', p: 'stare', k: 1, e: 1, s: ['#5a4a9a', V] }],
    post: [{ d: 1.4, c: 'low', p: 'blades', k: .5, s: ['#5a4a9a', V], x: ['SHRAAAKK!', 'rb'] }, { d: 2, c: 'bust', p: 'shrug', k: 0, s: ['#5a4a9a'], t: [['say', 'SO... WHADDYA PLAN TO DO NOW?', 'lt']], n: 1 }] },
  tengOverflow: { css: 'vio', title: 'TENGANISHA', sub: 'ARTIFICIAL OVERFLOW', b: 1, pre: [
    { d: 1.15, c: 'bust', p: 'stand', k: 0, o: .6, s: [P], t: [['say', "YOU CAN'T BEAT ME. NO ONE CAN.", 'lt']] },
    { d: 1.5, c: 'low', p: 'swell', k: .06, v: .8, s: [P], ap: .5, t: [['say', 'I CAN COMPLETELY DISASSEMBLE MY MOLECULES AT WILL.', 'rt']] },
    { d: 1.2, c: 'hand', p: 'reach', k: .12, v: .5, s: [P], ap: .32, t: [['say', "HOW CAN YOU KILL WHAT YOU CAN'T TOUCH?!", 'lt']] },
    { d: .8, c: 'foe', p: 'reach', k: .6, t: [['shout', '?!', 'rt']] },
    { d: 1.35, c: 'face', a: -.3, p: 'scream', k: .4, s: [P, V], t: [['shout', "THAT'S IT, KID!! PERISH!!!!", 'lt']] }],
    post: [{ d: 1.6, c: 'low', p: 'swell', k: .1, v: 1, s: [P, V], ap: .7, x: ['VWOOSH!', 'lb'] }, { d: 1.9, c: 'bust', p: 'stare', k: 0, v: .6, s: [P], n: 1 }] },
  semudaOverflow: { css: 'vio', title: 'SEMUDA', sub: 'ARTIFICIAL OVERFLOW', b: 1, pre: [
    { d: 1.1, c: 'face', a: .5, p: 'stand', k: .1, o: .6, s: ['#a04a9a'], t: [['say', 'WHAT AM I?', 'rt']] },
    { d: 1.25, c: 'low', p: 'blades', k: .45, s: ['#a04a9a'], t: [['say', 'WHAT IS ANYONE HERE?', 'lt']], z: 1 },
    { d: 1.45, c: 'face', p: 'down', k: .7, s: ['#a04a9a'], t: [['say', "I'M JUST ANOTHER OF THE FAILED EXPERIMENTS, OF COURSE.", 'rt']], x: ['FSSSHHH', 'lb'] },
    { d: 1.1, c: 'hand', p: 'reach', k: .88, s: ['#a04a9a', V], z: 1 },
    { d: 1.05, c: 'eye', p: 'stare', k: 1, e: 0, s: ['#d05ac0'], t: [['say', 'ALTHOUGH...', 'lt']] }],
    post: [{ d: 1.7, c: 'low', p: 'swell', k: .65, v: .25, s: ['#d05ac0', V], x: ['SHRIIING!', 'rb'] }, { d: 2, c: 'face', p: 'stand', k: 0, s: ['#d05ac0'], t: [['say', "...I'M DIFFERENT FROM THE OTHERS, I SUPPOSE.", 'lt']], n: 1 }] },
  dammoOverflow: { css: 'vio', title: 'DAMMO', sub: 'ARTIFICIAL OVERFLOW', b: 0, pre: [
    { d: 1.35, c: 'bust', p: 'throat', k: .25, s: [V], x: ['GAAAHHHH!!!', 'lb'], z: 2 },
    { d: 1.6, c: 'top', a: .9, p: 'fours', k: .55, s: [V], x: ['FSSSSSSHHHH', 'rb'], z: 1 },
    { d: .8, c: 'foe', p: 'fours', k: .6, t: [['shout', '?!', 'rt']] },
    { d: 1.45, c: 'bust', a: -.25, p: 'down', k: .55, h: 1, s: [V], t: [['say', 'OH HOW CUTE, BUT ANY CHANCES YOU HAD OF ESCAPING ALIVE...', 'lt']] },
    { d: .9, c: 'eye', p: 'stare', k: .9, h: 1, s: [V] }],
    post: [{ d: 1.9, c: 'face', p: 'stare', k: 0, s: [V], t: [['blk', 'JUST VANISHED.', 'lt']] }, { d: 1.8, c: 'low', p: 'blades', k: 0, v: .3, s: [V], n: 1, x: ['SSHHKKK', 'rt'] }] },
  chimeraForm: { css: 'red', title: 'MAMMON', sub: 'BEASTMAN: CHIMERA FORM', b: 1, pre: [
    { d: 1.2, c: 'bust', p: 'stand', k: 0, o: .5, s: ['#8a3a5a'], t: [['blk', 'YOU HAVE GROWN QUITE POWERFUL.', 'lt']] },
    { d: 1.2, c: 'low', p: 'crouch', k: .25, s: ['#8a3a5a'], x: ['GRRRRR', 'rb'], z: 1 },
    { d: 1.35, c: 'face', p: 'stare', k: .5, s: ['#a83a6a'], t: [['blk', 'IF THAT IS TRULY WHAT YOU WISH...', 'lt']] },
    { d: 1.2, c: 'bust', a: -.35, p: 'scream', k: .48, s: ['#c83a7a'], t: [['blk', 'I WILL SHOW YOU THE DIFFERENCE...', 'lb']], x: ['RAAAAGH!', 'rt'], z: 2 }],
    post: [{ d: 1.8, c: 'wide', p: 'swell', k: .15, v: .2, s: ['#d0407a'], t: [['blk', '...THE DIFFERENCE BETWEEN YOUR POWER AND MINE.', 'lt']] }, { d: 1.8, c: 'bust', p: 'stare', k: 0, s: ['#d0407a'], n: 1 }] }
};
const sum = L => L.reduce((a, x) => a + x.d, 0);
// the timing the fight engine needs, and the panels in play. short = a repeat in the same match: the last look, the change, the title
export function boardFor(id, short) {
  const B = BOARDS[id]; if (!B) return null; const pre = short ? [Object.assign({}, B.pre[B.pre.length - 1], { d: 1.0, t: null })] : B.pre, post = short ? [Object.assign({}, B.post[B.post.length - 1], { d: 1.5 })] : B.post, hush = short ? .22 : .5;
  const stir = short ? 0 : sum(pre.slice(0, B.b)), T = { stir, build: sum(pre) - stir + hush, hush, reveal: sum(post) };
  return { B, pre, post, T };
}
