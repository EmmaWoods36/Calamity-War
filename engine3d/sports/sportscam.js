// v1.29.3 Sports camera views (Amber, Dec 14: "bird's-eye, close-up and POV cameras"). One module for all three sports:
//   broadcast  each sport's own framing, exactly as it was          bird  from above, the whole play readable
//   close      low and near, behind / beside your player            pov   through your player's eyes
// C, the camera button on screen, the controller's View button or the pause menu steps through them; the choice is
// remembered per sport. v1.29.3 also: pan around (Amber). Drag on
// the court, the right stick or [ ] turn the view, pinch / wheel / - = zoom, V or a double tap puts it back. It only draws: the rules, the CPU and the ball never read it. The stick follows the view in POV and when
// the view is turned (up = away from the camera), so turn() rotates the human's input into court space before the sport uses it.
import { THREE, boneOf, el } from './common.js';

export const VIEWS = ['broadcast', 'bird', 'close', 'pov'];
const EN = { cam: 'Camera', cam_broadcast: 'Broadcast', cam_bird: "Bird's-eye", cam_close: 'Close-up', cam_pov: 'POV' };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = THREE.MathUtils.clamp;

// spec: { sport, root (HUD), S (strings getter), me() -> athlete, ball() -> Vector3, frame(view, me, ball, portrait) -> { pos:[x,y,z], at:[x,y,z], fov },
//         look(me, ball) -> yaw wanted in POV (0 = toward +z, PI = toward -z), steer: whether the stick follows the POV }
export function makeSportsCam(spec) {
  const key = 'cw.sportsCam.' + spec.sport, pos = new THREE.Vector3(), at = new THREE.Vector3(), v = new THREE.Vector3(), head = new THREE.Vector3();
  let view = 'broadcast', fresh = true, yaw = Math.PI, pitch = 0, hid = null, who = null, padWas = false;
  let oy = 0, op = 0, oz = 1, rest = 0, tall = null, hideTall = false;   // the player's own turn, tilt and zoom on top of the view
  const keys = new Set(), sph = new THREE.Spherical(), rel = new THREE.Vector3(), box = new THREE.Box3(), dir = new THREE.Vector3();
  const lim = spec.limit || Math.PI, turnBy = (dx, dy) => { oy = lim < Math.PI ? clamp(oy + dx, -lim, lim) : wrap(oy + dx); op = clamp(op + dy, -1.2, 1.2); rest = 0; }, zoomBy = f => { oz = clamp(oz * f, .45, 1.9); };
  try { const s = localStorage.getItem(key); if (VIEWS.includes(s)) view = s; } catch (e) {}
  const T = k => (spec.S() || {})[k] || EN[k];
  const btn = el('button', 'cws-cam', spec.root); btn.type = 'button'; btn.tabIndex = -1;
  const label = () => { btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 7h3l2-2h8l2 2h3v12H3zM12 9a4 4 0 100 8 4 4 0 000-8z"/></svg>'; btn.append(T('cam_' + view)); btn.setAttribute('aria-label', T('cam') + ': ' + T('cam_' + view)); };
  const cam = {
    get view() { return view; },
    label: () => T('cam') + ': ' + T('cam_' + view),
    get turned() { return [oy, op, oz]; },
    recenter() { oy = op = 0; oz = 1; },
    set(n) { if (!VIEWS.includes(n)) return; view = n; fresh = true; cam.recenter(); try { localStorage.setItem(key, n); } catch (e) {} label(); spec.root.classList.toggle('cws-pov', n === 'pov'); },
    next() { cam.set(VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]); },
    refresh: label,
    // the pause menu's own row: a button that steps through the views while the match stands still behind it
    menuButton(b) { b.textContent = cam.label(); b.onclick = () => { cam.next(); b.textContent = cam.label(); }; },
    turn(inp) {
      const h = view === 'pov' ? yaw : Math.PI + oy; if (!spec.steer || !inp || (view !== 'pov' && Math.abs(oy) < .05)) return inp;
      const fx = Math.sin(h), fz = Math.cos(h), x = inp.x, f = -inp.z; inp.x = -fz * x + fx * f; inp.z = fx * x + fz * f; return inp;
    },
    // after the sport placed its own (broadcast) camera
    apply(camera, dt) {
      const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null, now = !!(pad && pad.buttons[8] && pad.buttons[8].pressed);
      if (now && !padWas) cam.next(); padWas = now;
      const rx = pad ? pad.axes[2] || 0 : 0, ry = pad ? pad.axes[3] || 0 : 0;
      if (Math.hypot(rx, ry) > .2) turnBy(-rx * dt * 2.4, ry * dt * 1.6);
      if (pad && pad.buttons[11] && pad.buttons[11].pressed) cam.recenter();
      if (keys.size) { turnBy(((keys.has('[') ? 1 : 0) - (keys.has(']') ? 1 : 0)) * dt * 1.8, 0); if (keys.has('-')) zoomBy(1 + dt); if (keys.has('=') || keys.has('+')) zoomBy(1 - dt); }
      const port = camera.aspect < 1, me = spec.me(), ball = spec.ball();
      let fov = spec.fov(port);
      if (view === 'pov' && me) {
        if (me !== who) { who = me; fresh = true; }
        const want = spec.look(me, ball, yaw), k = fresh ? 1 : 1 - Math.exp(-dt * 6);
        yaw = wrap(yaw + wrap(want - yaw) * k);
        const eye = me.H * .93, dx = ball.x - me.p.x, dz = ball.z - me.p.z, d = Math.hypot(dx, dz);
        const wp = d > .7 ? clamp(Math.atan2(ball.y - eye - (me.y || 0), d), -.42, .5) * .75 - .04 : -.16; pitch += (wp - pitch) * k;
        // the head turns a little toward the ball; the stick keeps to the steady heading above
        const off = d > .7 ? clamp(wrap(Math.atan2(dx, dz) - yaw), -.4, .4) * .6 : 0; cam.off = fresh ? off : (cam.off || 0) + (off - (cam.off || 0)) * k;
        // looking around in POV drifts back to the play once you let go
        if (!drags.size && (rest += dt) > .6) { oy *= Math.exp(-dt * 4); op *= Math.exp(-dt * 4); }
        const y = yaw + cam.off + oy, pt = clamp(pitch - op, -1.2, 1.2);
        camera.position.set(me.p.x + Math.sin(yaw) * .16, (me.y || 0) + eye, me.p.z + Math.cos(yaw) * .16);
        camera.lookAt(v.set(camera.position.x + Math.sin(y) * Math.cos(pt), camera.position.y + Math.sin(pt), camera.position.z + Math.cos(y) * Math.cos(pt)));
        fov = (port ? 88 : 70) * clamp(oz, .45, 1.15); fresh = false;
      } else if (view !== 'broadcast' && me) {
        const f = spec.frame(view, me, ball, port), k = fresh ? 1 : 1 - Math.exp(-dt * 4);
        pos.lerp(v.set(...f.pos), k); at.lerp(v.set(...f.at), k); fresh = false;
        camera.position.copy(pos); camera.lookAt(at); fov = f.fov;
      }
      hideTall = false;
      if (view !== 'pov' && me) {
        const turned = Math.abs(oy) > .001 || Math.abs(op) > .001 || Math.abs(oz - 1) > .001;
        if (turned) {   // swing around the point the view is looking at (for the sport's own framing: where it meets the court)
          camera.getWorldDirection(dir); const t = view === 'broadcast' ? Math.min(40, (camera.position.y - 1) / Math.max(.12, -dir.y)) : camera.position.distanceTo(at);
          v.copy(camera.position).addScaledVector(dir, t); rel.copy(camera.position).sub(v); sph.setFromVector3(rel);
          sph.theta += oy; sph.phi = clamp(sph.phi - op, .06, 1.48); sph.radius = Math.max(2.4, sph.radius * oz); rel.setFromSpherical(sph); camera.position.copy(v).add(rel);
          const R = spec.room; camera.position.x = clamp(camera.position.x, -R[0], R[0]); camera.position.z = clamp(camera.position.z, R[1], R[2]); camera.position.y = clamp(camera.position.y, .5, R[3]);
          camera.lookAt(v);
        }
        hideTall = camera.position.y > spec.roof && (view === 'bird' || turned);
      }
      if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
    },
    // POV: your own head and hair are folded away for this one picture, the arms and the ball stay in view
    render(renderer, scene, camera) {
      // from above, whatever hangs over the court (gym scoreboard, lamps, roof) is left out of the picture
      if (hideTall && !tall) { tall = []; scene.updateMatrixWorld(); scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.visible && o.geometry) { box.setFromObject(o, false); if (box.min.y > spec.roof - .8 && box.min.y < 60) tall.push(o); } }); }
      const off = hideTall ? tall.filter(o => o.visible) : null; if (off) off.forEach(o => { o.visible = false; });
      const me = view === 'pov' && spec.me(), b = me && !me.noRig && boneOf(me, 'head');
      if (b) { head.copy(b.scale); b.scale.setScalar(.0001); } else if (me && me.noRig) { hid = me.model; hid.visible = false; }
      renderer.render(scene, camera);
      if (off) off.forEach(o => { o.visible = true; });
      if (b) b.scale.copy(head); if (hid) { hid.visible = true; hid = null; }
    },
    // a label over an athlete: [x, y] in HUD pixels. Yours sits low in the middle in POV; anyone behind the view is off screen
    place(a, p, camera, w, h) {
      if (view === 'pov' && a === spec.me()) return [w * .5, h * .66];
      p.project(camera); return p.z > 1 ? [-9999, -9999] : [(p.x * .5 + .5) * w, (-p.y * .5 + .5) * h];
    }
  };
  // ---- drag / pinch / wheel on the picture itself (the HUD lets them through; the touch stick and buttons keep their own)
  const C = spec.canvas, drags = new Map(); let pinch = 0, tapT = 0, moved = 0; C.style.touchAction = 'none'; C.style.cursor = 'grab';
  const spread = () => { const [a, b] = [...drags.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  C.addEventListener('pointerdown', e => { drags.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; try { C.setPointerCapture(e.pointerId); } catch (err) {} if (drags.size === 2) pinch = spread(); C.style.cursor = 'grabbing'; });
  C.addEventListener('pointermove', e => { const d = drags.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (drags.size === 2) { const s = spread(); if (pinch > 0 && s > 0) zoomBy(pinch / s); pinch = s; return; }
    const k = 3.2 / Math.max(320, Math.min(C.clientWidth, C.clientHeight * 1.6)); turnBy(view === 'pov' ? dx * k : -dx * k, dy * k); });
  const drop = e => { if (!drags.delete(e.pointerId)) return; pinch = 0; rest = 0; C.style.cursor = 'grab'; if (moved < 8 && !drags.size) { const t = performance.now(); if (t - tapT < 320) cam.recenter(); tapT = t; } };
  C.addEventListener('pointerup', drop); C.addEventListener('pointercancel', drop); C.addEventListener('lostpointercapture', drop);
  C.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(clamp(e.deltaY, -80, 80) * .0022)); }, { passive: false });
  cam.key = (k, on) => { if (!['[', ']', '-', '=', '+'].includes(k)) { if (on && k === 'v') cam.recenter(); return; } if (on) keys.add(k); else keys.delete(k); };
  btn.onclick = e => { e.stopPropagation(); cam.next(); btn.blur(); };
  label(); spec.root.classList.toggle('cws-pov', view === 'pov');
  return cam;
}
