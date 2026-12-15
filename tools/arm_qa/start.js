([a, b, sid, form]) => {
  const G = window.CWGame;
  const st = G.stageOptions.find((x) => x.id === sid) || {};
  G.start3D({
    teams: [[a], [b]],
    ai: [false, false],
    aiLevel: ['normal', 'normal'],
    stage: { id: sid, url: G.assets[sid] },
    stageName: st.name || sid,
    stageInfo: (id) => ({
      url: G.assets[id],
      name: (G.stageOptions.find((x) => x.id === id) || {}).name || id,
    }),
    roundSeconds: 0,
    bestOf3: false,
    rounds: 1,
    stats: (id) => G.characters[id] || {},
    names: Object.fromEntries([a, b].map((id) => [id, (G.characters[id] || {}).name || id])),
    specialNames: {},
    portraitFor: (id) => ({ src: './assets/cutouts/' + id + '.webp', face: 0.3 }),
    labels: ['PLAYER 1', 'PLAYER 2'],
    healthLayers: [1, 1],
    meshes: true,
    physics: 1,
    quality: 'low',
    fpsCap: 0,
    helpText: '',
    quickIntro: true,
    startForm: form ? [[a], []] : null,
    onResult: () => {},
    onExit: () => {},
  });
  const c = CW3D.ctx;
  c.manualLoop = true;
  c.cfg.autoPerf = false;
  return true;
};
