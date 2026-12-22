// Calamity War - World Map (Aaron's map, 2026-12-21). Tap a region: his description, then the story missions and fight stages set there.
// window.CWWorldMap.render(host, { missions, stages, img, here, playMission(index), fightAt(stageId), tone(name) })   called by game.js
//
// poly: outline on the 1536 x 1024 art. ch: story chapters set there. stages: battle stages set there.
// about: Aaron's own words from the map ("Aaries" spelled Aries; compass words left out where they disagree with where the art puts it).
(function () {
  'use strict';
  const R = [
    ['kemet', 'Kemet', '#a9d98a', [[300, 78], [390, 20], [455, 78], [520, 82], [560, 120], [592, 180], [560, 240], [535, 285], [470, 290], [385, 262], [300, 262], [245, 215], [240, 170], [212, 140], [270, 110]], 'Homeland of Raijin, Malachai, Adrian and others. A modern nation with formidable military might. People dress like 21st century normal people.', [], ['academy']],
    ['jackayan', 'Jackayan Mountains', '#d9dde6', [[455, 72], [520, 30], [640, 18], [760, 30], [880, 25], [960, 60], [935, 140], [860, 160], [760, 150], [690, 200], [600, 180], [565, 115]], 'Very deserted. An old training ground familiar to Malachai, Adrian and Raijin.', [], []],
    ['ponzu', 'Ponzu Forest', '#9ed39a', [[600, 185], [690, 205], [765, 152], [860, 162], [932, 145], [930, 215], [880, 290], [835, 325], [740, 330], [690, 310], [640, 260], [590, 240]], 'Neutral area between Umoya, Hathor and the Aries Kingdom.', [], []],
    ['hathor', 'Hathor', '#c79bf0', [[940, 90], [1010, 45], [1095, 28], [1180, 62], [1222, 110], [1205, 165], [1240, 215], [1215, 260], [1150, 300], [1060, 240], [1000, 195], [935, 205], [930, 140]], 'Nico’s hometown. Ruled by the mercenary guild and its leader “The Matriarch” Amanirenas. Women hold more power, men are oppressed. People dress like gladiators. The town of Kokkai Gijido is here: Nico, Nzinga, Alice, Michelle, Miwa and Kura are from there.', [12, 13, 14], ['hathorGrounds']],
    ['umoya', 'Umoya', '#a9d98a', [[245, 285], [330, 262], [450, 290], [520, 288], [545, 345], [600, 385], [570, 440], [540, 480], [470, 462], [400, 452], [320, 462], [240, 435], [190, 385], [205, 335]], 'A large village and home of Shanti and Rai. Strong military might, and the home of Malachai and his family. Has a strong alliance with Kemet. People dress like DBZ characters and Arrancars.', [0, 1, 2, 3, 4], ['umoyaRoad', 'forest', 'dojo']],
    ['aries', 'Aries Kingdom', '#f0cf6a', [[880, 292], [935, 215], [1000, 198], [1060, 242], [1140, 300], [1218, 325], [1190, 375], [1120, 400], [1040, 420], [930, 438], [885, 400], [850, 350]], 'A kingdom that has expanded for centuries but failed to take Kemet. Borders Kemet, Hathor, Umoya and the Fortress Dungeon. Ruled by King Dante.', [11], ['ariesCity']],
    ['terra', 'Terra City (Milo)', '#f2ebe0', [[738, 335], [810, 350], [865, 395], [890, 460], [875, 530], [825, 582], [738, 602], [655, 582], [600, 535], [580, 465], [605, 395], [665, 350]], 'The Badge Trials are held here.', [15, 16, 17, 18, 19, 20, 21, 22], ['terraPlaza', 'badgeTrials', 'finalArena', 'stoneCorridor', 'southernRidge', 'redForest', 'moonlitRuins']],
    ['baska', 'Baska', '#ff8f7a', [[1125, 405], [1195, 375], [1255, 350], [1290, 400], [1270, 450], [1290, 500], [1220, 545], [1150, 520], [1085, 480], [1090, 435]], 'Town where Rai and Awar meet face to face and immediately fight.', [], []],
    ['ciudad', 'Ciudad Grande', '#ffab55', [[225, 495], [310, 465], [410, 455], [490, 470], [565, 490], [590, 550], [570, 620], [490, 665], [400, 620], [300, 595], [235, 600], [245, 550]], 'Town where Akila, Diego and Mani grew up. People dress like athletes preparing for a sports event.', [], []],
    ['fortress', 'Curious Fortress Dungeon', '#d8cfae', [[905, 445], [1000, 430], [1085, 480], [1140, 520], [1215, 555], [1200, 620], [1120, 660], [1030, 685], [945, 670], [895, 610], [915, 540]], 'Ruled by a powerful Warlord. Borders the Aries Kingdom. Honsu Village is close by.', [5, 6, 7, 8, 9, 10], ['courtyard', 'hall', 'prisonerWing', 'hallCollapse']],
    ['shrine', 'Malachai Shrine', '#cfcfd6', [[235, 602], [305, 598], [400, 625], [492, 680], [440, 725], [350, 745], [260, 750], [195, 700], [205, 645]], 'A small nation south of Ciudad Grande devoted to praising Malachai for ending the calamity war. They view him as a god, and Rai as a prophet and son of god. Residents dress in black robes.', [], []],
    ['hojuko', 'Hojuko City', '#9fd0ff', [[600, 580], [660, 590], [738, 605], [820, 588], [870, 575], [895, 640], [890, 705], [820, 748], [740, 745], [650, 722], [590, 700], [580, 640]], 'The technology capital: manga, electronics, innovation. Same territory as Terra City.', [], []],
    ['winstown', 'Winstown', '#e8e4da', [[225, 765], [350, 748], [440, 728], [495, 685], [550, 715], [500, 760], [420, 800], [385, 860], [350, 905], [270, 885], [210, 830]], 'A nation that hates Malachai and blames him for the return of the Kekkushin. They hate his bloodline and believe Rai to be cursed. Residents dress in white robes.', [], []],
    ['celestia', 'Celestia', '#7fe3cf', [[420, 802], [500, 762], [555, 745], [575, 800], [615, 850], [600, 910], [520, 945], [420, 960], [330, 960], [355, 905], [390, 860]], 'Territory owned by Kuromaku’s mother. In alliance with the Aries Kingdom.', [], []],
    ['lem', 'Lem City', '#ff9fc4', [[560, 712], [650, 725], [745, 748], [830, 752], [880, 770], [860, 830], [810, 880], [730, 900], [650, 870], [600, 820], [570, 770]], '', [], []],
    ['lucille', 'Lucille’s Playground', '#ff7a70', [[885, 712], [960, 700], [1050, 680], [1140, 705], [1215, 740], [1248, 790], [1200, 850], [1120, 865], [1065, 900], [980, 880], [910, 825], [875, 770]], 'A vast southern territory raging with Kekkushin. Few who go there survive, but there is said to be untold treasure amongst the dangers, and rumored to be a hint to where the silhouettes come from. Rikku is from here.', [], []],
    ['neo', 'Neo City', '#7fb8ff', [[865, 840], [915, 830], [980, 884], [1065, 902], [1130, 890], [1165, 930], [1100, 985], [990, 990], [890, 985], [820, 930]], '', [], []]
  ].map(([id, name, color, poly, about, ch, stages]) => ({ id, name, color, poly, about, ch, stages }));
  const num = c => { const m = /MISSION\s+(\d+)/.exec(c || ''); return m ? +m[1] : -1; };
  const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; parent && parent.appendChild(e); return e; };
  const NS = 'http://www.w3.org/2000/svg';

  function render(host, api) {
    host.innerHTML = ''; let zoom = 1, picked = null;
    const view = el('div', 'cwm-view', host), sheet = el('div', 'cwm-sheet', view), img = el('img', '', sheet); img.src = './assets/world_map.webp'; img.alt = 'Map of the world of Calamity War'; img.draggable = false;
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 1536 1024'); sheet.appendChild(svg);
    const panel = el('aside', 'cwm-panel', host); panel.setAttribute('aria-live', 'polite');
    const tools = el('div', 'cwm-tools', host);
    for (const [label, text, d] of [['Zoom out', '−', -.5], ['Zoom in', '+', .5]]) { const b = el('button', '', tools, text); b.setAttribute('aria-label', label); b.onclick = () => setZoom(zoom + d); }
    const shapes = {};
    for (const r of R) {
      const p = document.createElementNS(NS, 'polygon'); p.setAttribute('points', r.poly.map(q => q.join()).join(' ')); p.style.setProperty('--c', r.color); p.setAttribute('tabindex', '0'); p.setAttribute('role', 'button'); p.setAttribute('aria-label', r.name);
      p.addEventListener('click', () => { if (!dragged) pick(r.id); }); p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(r.id); } });
      svg.appendChild(p); shapes[r.id] = p;
    }
    const here = R.find(r => r.ch.includes(num(api.here))); if (here) shapes[here.id].classList.add('here');
    // drag to look around with a mouse (touch scrolls by itself)
    let from = null, dragged = false;
    view.addEventListener('pointerdown', e => { dragged = false; if (e.pointerType === 'mouse') from = [e.clientX, e.clientY, view.scrollLeft, view.scrollTop]; });
    view.addEventListener('pointermove', e => { if (!from || !e.buttons) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (Math.hypot(dx, dy) > 6) dragged = true; view.scrollLeft = from[2] - dx; view.scrollTop = from[3] - dy; });
    view.addEventListener('pointerup', () => { from = null; });
    function setZoom(z) {
      const cx = (view.scrollLeft + view.clientWidth / 2) / sheet.offsetWidth, cy = (view.scrollTop + view.clientHeight / 2) / sheet.offsetHeight;
      zoom = Math.max(1, Math.min(3, z)); sheet.style.setProperty('--z', zoom); view.scrollLeft = cx * sheet.offsetWidth - view.clientWidth / 2; view.scrollTop = cy * sheet.offsetHeight - view.clientHeight / 2;
    }
    function centre(r) {
      const x = r.poly.reduce((s, q) => s + q[0], 0) / r.poly.length / 1536, y = r.poly.reduce((s, q) => s + q[1], 0) / r.poly.length / 1024;
      view.scrollTo({ left: x * sheet.offsetWidth - view.clientWidth / 2, top: y * sheet.offsetHeight - view.clientHeight / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    const missionsOf = r => api.missions.filter(m => r.ch.includes(num(m.chapter)));
    function pick(id) {
      picked = id; const r = R.find(x => x.id === id); for (const k in shapes) shapes[k].classList.toggle('on', k === id); api.tone && api.tone('move');
      panel.innerHTML = ''; panel.scrollTop = 0; if (!r) return list(); centre(r); panel.style.setProperty('--c', r.color);
      const back = el('button', 'cwm-back', panel, '← All places'); back.onclick = () => pick(null);
      el('h2', '', panel, r.name); if (r === here) el('p', 'cwm-here', panel, 'Your story is here');
      el('p', 'cwm-about', panel, r.about || 'Little is known about this place yet.');
      const ms = missionsOf(r), st = r.stages.map(s => api.stages.find(x => x.id === s)).filter(Boolean);
      if (ms.length) { el('h3', '', panel, 'Story missions'); for (const m of ms) { const b = el('button', 'cwm-row', panel); el('b', '', b, String(num(m.chapter)).padStart(2, '0')); el('span', '', b, m.title); b.onclick = () => api.playMission(m.index); } }
      if (st.length) { el('h3', '', panel, 'Fight here'); const g = el('div', 'cwm-stages', panel); for (const s of st) { const b = el('button', '', g); const im = el('img', '', b); im.src = api.img(s.id); im.alt = ''; im.loading = 'lazy'; el('span', '', b, s.name); b.onclick = () => api.fightAt(s.id); } }
      if (!ms.length && !st.length) el('p', 'cwm-none', panel, 'No missions or stages here yet.');
      back.focus({ preventScroll: true });
    }
    function list() {
      panel.style.removeProperty('--c'); el('h2', '', panel, 'Places'); el('p', 'cwm-about', panel, 'Tap a place on the map, or pick one here.');
      for (const r of R) { const b = el('button', 'cwm-row', panel); b.style.setProperty('--c', r.color); el('span', '', b, r.name); const n = missionsOf(r).length; el('em', '', b, r === here ? 'You are here' : n ? `${n} mission${n > 1 ? 's' : ''}` : ''); b.onclick = () => pick(r.id); }
    }
    list(); requestAnimationFrame(() => { view.scrollLeft = (sheet.offsetWidth - view.clientWidth) / 2; if (here) centre(here); });
  }
  window.CWWorldMap = { render, regions: R };
})();
