(() => {
  'use strict';

  const screens = {
    main: document.getElementById('screen'),
    select: document.getElementById('characterScreen'),
    loadGame: document.getElementById('loadGameScreen'),
    calamitySports: document.getElementById('calamitySportsScreen'),
    basketball: document.getElementById('basketballScreen'),
    dance: document.getElementById('danceScreen'),
    extras: document.getElementById('extrasScreen'),
    worldMap: document.getElementById('worldMapScreen'),
    battleCharacters: document.getElementById('battleCharacterScreen'),
    stageSelect: document.getElementById('stageSelectScreen'),
    ready: document.getElementById('readyScreen'),
    pvp: document.getElementById('pvpScreen'),
    storySetup: document.getElementById('storySetupScreen'),
    mission: document.getElementById('missionScreen'),
    story: document.getElementById('storyScreen'),
    fight: document.getElementById('fightScreen'),
    gameOver: document.getElementById('gameOverScreen'),
    gallery: document.getElementById('galleryScreen'),
    stageGallery: document.getElementById('stageGalleryScreen'),
    options: document.getElementById('optionsScreen')
  };

  const assets = {
    main: './assets/main_menu_genten.webp',
    select: './assets/character_select.jpg',
    select1v1Template: './assets/character_select_1v1_template.png',
    selectTeamTemplate: './assets/character_select_team_template.png',
    stageSelectTemplate: './assets/stage_select_template.png',
    readyVsTemplate: './assets/ready_vs_template.png',
    randomSelectCard: './assets/select_cards/web/random_card.webp',
    gameOverDefeat: './assets/game_over_story_defeat.png',
    dojo: './assets/bg_dojo_ruins.jpg',
    finalArena: './assets/bg_tournament_arena.jpg',
    forest: './assets/bg_forest.jpg',
    courtyard: './assets/bg_fortress_courtyard.jpg',
    hall: './assets/bg_fortress_hall.jpg',
    redForest: './assets/bg_red_forest.jpg',
    stoneCorridor: './assets/bg_stone_corridor.jpg',
    moonlitRuins: './assets/bg_moonlit_ruins.jpg',
    experimentLab: './assets/bg_experiment_lab.jpg',
    ruinedLab: './assets/bg_ruined_lab.jpg',
    village: './assets/bg_mountain_village.jpg',
    city: './assets/bg_terra_registration_plaza.jpg',
    exam: './assets/bg_kemt_academy.jpg',
    labyrinth: './assets/bg_stone_corridor.jpg',
    nightForest: './assets/bg_moonlit_ruins.jpg',
    terraPlaza: './assets/bg_terra_registration_plaza.jpg',
    stoneRuins: './assets/bg_mystical_forest_ruins.jpg',
    southernRidge: './assets/bg_southern_ridge.jpg',
    // v1.28.4 Aaron's manga locations (painted from his panels): five fight stages and seven story backdrops
    prisonerWing: './assets/bg_fortress_prisoner_wing.webp',
    hathorGrounds: './assets/bg_hathor_training_grounds.webp',
    ariesCity: './assets/bg_aries_city_aftermath.webp',
    umoyaRoad: './assets/bg_umoya_road_forest.webp',
    hallCollapse: './assets/bg_fortress_hall_collapse.webp',
    fortressRoof: './assets/bg_fortress_roof.webp',   // v1.45.0 from Aaron's Dammo scenes
    umoyaVillage: './assets/bg_umoya_village.webp',
    throneRoom: './assets/bg_aries_throne_room.webp',
    hovercraftCabin: './assets/bg_hovercraft_cabin.webp',
    sixBells: './assets/bg_hathor_six_bells.webp',
    examHall: './assets/bg_written_exam_hall.webp',
    hiddenCanyon: './assets/bg_hidden_canyon.webp',
    sportsArena: './assets/bg_super_sports_arena.webp',
    academy: './assets/bg_kemt_academy.jpg',
    airship: './assets/bg_airship_deck.jpg',
    darkEsplanade: './assets/bg_dark_esplanade.jpg',
    badgeTrials: './assets/bg_terra_registration_plaza.jpg'
  };

  const images = {};
  const assetStatus = {};
  Object.entries(assets).forEach(([key, src]) => {
    images[key] = new Image();
    assetStatus[key] = 'loading';
    images[key].onload = () => { assetStatus[key] = 'loaded'; };
    images[key].onerror = () => { assetStatus[key] = 'missing'; console.warn('Missing image asset:', src); };
    images[key].src = src;
  });



  // Prototype sprite manifest. These are standardized transparent PNG canvases.
  // P2 sprites are mirrored in the canvas renderer by flipping on the x-axis when facing left.
  const SPRITE_POSES = ['idle', 'walk_forward', 'walk_back', 'crouch', 'light', 'heavy', 'special', 'guard', 'jump', 'hurt', 'ko', 'victory'];

  // Character ids can be canonical in the game while reusing older asset folders.
  // Awar == Awar Aries and Dante == Dante Aries, but the browser sprite folders are still awar/ and dante/.
  const SPRITE_FILE_ALIASES = {
    dante_aries: 'dante',
    dummy: 'training_dummy_shadow',
    handler: 'tenganisha',
    danpen: 'danpen_shikake'
  };

  // v0.97: three dummies - shadow, ninja (the fortress guard model) and the stationary straw post
  // v1.02: the creator-approved Kekkushin replaces the shadow dummy (saved 'shadow' settings carry over); the stationary
  // straw dummy and the ninja stay
  const DUMMY_TYPES = ['kekkushin', 'ninja', 'stationary'];
  function trainingDummyType(v = state?.settings?.trainingDummyType) { if (v === 'shadow') v = 'kekkushin'; return DUMMY_TYPES.includes(v) ? v : 'kekkushin'; }
  function trainingDummyColor() { return { kekkushin: '#2ad4ff', ninja: '#7e43ff', stationary: '#b08a4a' }[trainingDummyType()]; }

  function trainingDummyVariantKey() {
    return 'training_dummy_' + trainingDummyType();
  }

  function trainingDummyDisplayName() {
    return { kekkushin: 'KEKKUSHIN', ninja: 'TRAINING DUMMY NINJA', stationary: 'STATIONARY DUMMY' }[trainingDummyType()];
  }

  function isTrainingDummyId(id) {
    return id === 'dummy' || id === 'training_dummy_shadow' || id === 'training_dummy_kekkushin' || id === 'training_dummy_ninja' || id === 'training_dummy_stationary';
  }

  // v1.19: 'miwa' removed - her published sprite set depicts Rose (identity audit); she draws as a pending placeholder
  const SPRITE_CHARACTER_IDS = ['rai', 'nico', 'shanti', 'adrian', 'malachai', 'rikku', 'mani', 'diego', 'akila', 'akira', 'shinichi', 'yuta', 'daisuke', 'michelle', 'nikki', 'awar_aries', 'rose', 'pierre', 'goro', 'mammon', 'dante_aries', 'nox_aries', 'seccla_aries', 'diastre', 'roger', 'dammo', 'tenganisha', 'baburu', 'machai', 'mahje', 'raijin', 'esther', 'semuda', 'dummy', 'training_dummy_shadow', 'awar', 'handler'];

  function standardSpriteSet(id) {
    const fileId = SPRITE_FILE_ALIASES[id] || id;
    const folder = fileId;
    const prefix = fileId;
    return Object.fromEntries(SPRITE_POSES.map(pose => [pose, `./assets/sprites/${folder}/${prefix}_${pose}.png`]));
  }

  const spriteSources = Object.fromEntries(SPRITE_CHARACTER_IDS.map(id => [id, standardSpriteSet(id)]));

  // Visible alpha bounds for each sprite pose. Used to draw only the character silhouette,
  // so poses with extra transparent padding do not pop larger/smaller in battle.
  const spriteBounds = {
      "rai": {
          "idle": {
              "sx": 160,
              "sy": 100,
              "sw": 579,
              "sh": 720
          },
          "light": {
              "sx": 80,
              "sy": 257,
              "sw": 740,
              "sh": 563
          },
          "heavy": {
              "sx": 42,
              "sy": 170,
              "sw": 815,
              "sh": 650
          },
          "special": {
              "sx": 42,
              "sy": 170,
              "sw": 815,
              "sh": 650
          },
          "guard": {
              "sx": 149,
              "sy": 100,
              "sw": 601,
              "sh": 720
          },
          "jump": {
              "sx": 141,
              "sy": 100,
              "sw": 617,
              "sh": 720
          },
          "hurt": {
              "sx": 154,
              "sy": 100,
              "sw": 591,
              "sh": 720
          },
          "ko": {
              "sx": 80,
              "sy": 375,
              "sw": 740,
              "sh": 385
          }
      },
      "nico": {
          "idle": {
              "sx": 80,
              "sy": 180,
              "sw": 740,
              "sh": 700
          },
          "light": {
              "sx": 91,
              "sy": 100,
              "sw": 717,
              "sh": 720
          },
          "heavy": {
              "sx": 73,
              "sy": 170,
              "sw": 754,
              "sh": 650
          },
          "special": {
              "sx": 73,
              "sy": 170,
              "sw": 754,
              "sh": 650
          },
          "guard": {
              "sx": 91,
              "sy": 100,
              "sw": 717,
              "sh": 720
          },
          "jump": {
              "sx": 80,
              "sy": 268,
              "sw": 740,
              "sh": 552
          },
          "hurt": {
              "sx": 80,
              "sy": 453,
              "sw": 740,
              "sh": 367
          },
          "ko": {
              "sx": 80,
              "sy": 393,
              "sw": 740,
              "sh": 367
          }
      },
      "shanti": {
          "idle": {
              "sx": 232,
              "sy": 100,
              "sw": 435,
              "sh": 720
          },
          "light": {
              "sx": 116,
              "sy": 100,
              "sw": 668,
              "sh": 720
          },
          "heavy": {
              "sx": 69,
              "sy": 170,
              "sw": 762,
              "sh": 650
          },
          "special": {
              "sx": 69,
              "sy": 170,
              "sw": 762,
              "sh": 650
          },
          "guard": {
              "sx": 175,
              "sy": 100,
              "sw": 550,
              "sh": 720
          },
          "jump": {
              "sx": 187,
              "sy": 100,
              "sw": 525,
              "sh": 720
          },
          "hurt": {
              "sx": 175,
              "sy": 100,
              "sw": 550,
              "sh": 720
          },
          "ko": {
              "sx": 80,
              "sy": 305,
              "sw": 740,
              "sh": 455
          }
      }
  };


  // Characters whose dark clothing gets eaten by the second-pass background flood-fill.
  const SANITIZE_SKIP_SECOND_PASS = new Set(['nico']);

  function sanitizeSpriteBackground(img, charId) {
    try {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) return img;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const cctx = canvas.getContext('2d', { willReadFrequently: true });
      cctx.drawImage(img, 0, 0);
      const imageData = cctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      const idxOf = (x, y) => y * w + x;
      const rgbaAt = (idx) => {
        const p = idx * 4;
        return [data[p], data[p + 1], data[p + 2], data[p + 3]];
      };
      const brightNeutral = (idx, loose=false) => {
        const [r,g,b,a] = rgbaAt(idx);
        if (a <= 5) return true;
        const max = Math.max(r,g,b);
        const min = Math.min(r,g,b);
        const chroma = max - min;
        return loose ? (max >= 170 && chroma <= 88) : (max >= 198 && chroma <= 72);
      };

      // First pass: flood-fill from the real image edges.
      const seen = new Uint8Array(w * h);
      const q = [];
      const push = (x, y, test) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const idx = idxOf(x, y);
        if (seen[idx] || !test(idx)) return;
        seen[idx] = 1;
        q.push(idx);
      };
      for (let x = 0; x < w; x++) { push(x, 0, brightNeutral); push(x, h - 1, brightNeutral); }
      for (let y = 0; y < h; y++) { push(0, y, brightNeutral); push(w - 1, y, brightNeutral); }
      for (let qi = 0; qi < q.length; qi++) {
        const idx = q[qi];
        const p = idx * 4;
        data[p] = 0; data[p + 1] = 0; data[p + 2] = 0; data[p + 3] = 0;
        const x = idx % w;
        const y = Math.floor(idx / w);
        push(x + 1, y, brightNeutral); push(x - 1, y, brightNeutral); push(x, y + 1, brightNeutral); push(x, y - 1, brightNeutral);
      }

      // Second pass: skip for characters with dark clothing that gets incorrectly removed.
      if (!charId || !SANITIZE_SKIP_SECOND_PASS.has(charId)) {
      // Find the remaining opaque bounding rectangle and flood-fill bright/neutral backdrop colors from that rectangle's perimeter.
      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const a = data[(idxOf(x, y) * 4) + 3];
          if (a > 5) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
        }
      }
      if (maxX >= minX && maxY >= minY) {
        const bgSamples = [];
        const addSample = (x, y) => {
          if (x < 0 || y < 0 || x >= w || y >= h) return;
          const idx = idxOf(x, y);
          const [r,g,b,a] = rgbaAt(idx);
          if (a <= 5) return;
          const max = Math.max(r,g,b), min = Math.min(r,g,b);
          if (max >= 120 && (max - min) <= 90) bgSamples.push([r,g,b]);
        };
        const xStep = Math.max(1, Math.floor((maxX - minX + 1) / 64));
        const yStep = Math.max(1, Math.floor((maxY - minY + 1) / 64));
        for (let x = minX; x <= maxX; x += xStep) { addSample(x, minY); addSample(x, Math.min(maxY, minY + 2)); addSample(x, Math.max(minY, maxY - 2)); addSample(x, maxY); }
        for (let y = minY; y <= maxY; y += yStep) { addSample(minX, y); addSample(Math.min(maxX, minX + 2), y); addSample(Math.max(minX, maxX - 2), y); addSample(maxX, y); }
        const sampleColors = [];
        bgSamples.forEach((c, i) => {
          if (i % Math.max(1, Math.floor(bgSamples.length / 18)) !== 0) return;
          if (sampleColors.every(d => ((c[0]-d[0])**2 + (c[1]-d[1])**2 + (c[2]-d[2])**2) > 300)) sampleColors.push(c);
        });
        const closeToBg = (idx) => {
          const [r,g,b,a] = rgbaAt(idx);
          if (a <= 5) return true;
          if (brightNeutral(idx, true)) return true;
          return sampleColors.some(c => ((r-c[0])**2 + (g-c[1])**2 + (b-c[2])**2) < 4200);
        };
        const seen2 = new Uint8Array(w * h);
        const q2 = [];
        const push2 = (x, y) => {
          if (x < minX || x > maxX || y < minY || y > maxY) return;
          const idx = idxOf(x, y);
          if (seen2[idx] || !closeToBg(idx)) return;
          seen2[idx] = 1;
          q2.push(idx);
        };
        for (let x = minX; x <= maxX; x++) { push2(x, minY); push2(x, maxY); }
        for (let y = minY; y <= maxY; y++) { push2(minX, y); push2(maxX, y); }
        for (let qi = 0; qi < q2.length; qi++) {
          const idx = q2[qi];
          const p = idx * 4;
          data[p] = 0; data[p + 1] = 0; data[p + 2] = 0; data[p + 3] = 0;
          const x = idx % w;
          const y = Math.floor(idx / w);
          push2(x + 1, y); push2(x - 1, y); push2(x, y + 1); push2(x, y - 1);
        }
      }
      } // end SANITIZE_SKIP_SECOND_PASS guard

      cctx.putImageData(imageData, 0, 0);
      canvas.loaded = true;
      canvas.complete = true;
      canvas._visibleBounds = computeSpriteVisibleBounds(canvas);
      return canvas;
    } catch (err) {
      console.warn('Sprite background cleanup skipped:', err);
      return img;
    }
  }

  function computeSpriteVisibleBounds(sprite) {
    try {
      const w = sprite.naturalWidth || sprite.width;
      const h = sprite.naturalHeight || sprite.height;
      if (!w || !h) return null;
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const cctx = canvas.getContext('2d', { willReadFrequently: true });
      cctx.drawImage(sprite, 0, 0);
      const data = cctx.getImageData(0, 0, w, h).data;
      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 12) {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < minX || maxY < minY) return null;
      const pad = 8;
      minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
      maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
      return { sx: minX, sy: minY, sw: maxX - minX + 1, sh: maxY - minY + 1 };
    } catch (_) { return null; }
  }

  function spriteIsUsable(sprite) {
    return !!(sprite && ((sprite.processed && (sprite.processed.width || sprite.processed.naturalWidth)) || (sprite.complete && sprite.naturalWidth)));
  }

  const SPRITE_POSE_ALIASES = {
    // Pierre's current generated jump reads like hurt/KO, so use idle until a clean jump sprite is generated.
    pierre: { jump: 'idle', hurt: 'guard', walk_forward: 'idle', walk_back: 'idle' }
  };

  const SPRITE_POSE_FALLBACKS = {
    idle: ['idle'],
    walk_forward: ['walk_forward', 'idle'],
    walk_back: ['walk_back', 'idle'],
    crouch: ['crouch', 'guard', 'idle'],
    light: ['light', 'heavy', 'special', 'idle'],
    heavy: ['heavy', 'light', 'special', 'idle'],
    special: ['special', 'heavy', 'light', 'idle'],
    guard: ['guard', 'idle'],
    jump: ['jump', 'idle'],
    hurt: ['hurt', 'guard', 'idle'],
    ko: ['ko', 'hurt', 'idle'],
    victory: ['victory', 'idle']
  };

  function fighterVisualPose(fighter) {
    const rawPose = fighterPose(fighter);
    return SPRITE_POSE_ALIASES[fighter.id]?.[rawPose] || rawPose;
  }

  // Sprites are loaded lazily per character (the 2D engine only). Eager-loading all ~400 PNGs froze boot.
  const spriteImages = {};
  function loadSpriteSet(charId) {
    if (spriteImages[charId] || !spriteSources[charId]) return spriteImages[charId];
    spriteImages[charId] = {};
    Object.entries(spriteSources[charId]).forEach(([pose, src]) => {
      const img = new Image();
      img.onload = () => {
        img.loaded = true;
        img.processed = sanitizeSpriteBackground(img, charId);
      };
      img.onerror = () => { console.warn('Missing sprite asset:', src); };
      img.src = src;
      spriteImages[charId][pose] = img;
    });
    return spriteImages[charId];
  }

  function fighterPose(fighter) {
    if (fighter.dead || fighter.hp <= 0) return 'ko';
    if (fighter.hitCooldown > 0 && !fighter.guard) return 'hurt';
    if (!fighter.onGround) return 'jump';
    if (fighter.guard) return 'guard';
    if (fighter.attackTimer > 0) return fighter.attackKind || 'light';
    if (Math.abs(fighter.vx || 0) > 0.28) {
      const movingTowardOpponent = Math.sign(fighter.vx) === Math.sign(fighter.facing || 1);
      return movingTowardOpponent ? 'walk_forward' : 'walk_back';
    }
    return 'idle';
  }

  function getFighterSprite(fighter) {
    const spriteId = isTrainingDummyId(fighter.id) ? trainingDummyVariantKey() : fighter.id;
    let set = spriteImages[spriteId] || loadSpriteSet(spriteId);
    if ((!set || Object.values(set).every(img => !spriteIsUsable(img))) && isTrainingDummyId(fighter.id)) set = loadSpriteSet('training_dummy_shadow');
    if (!set) return null;
    const visualPose = fighterVisualPose(fighter);
    const fallbackList = SPRITE_POSE_FALLBACKS[visualPose] || [visualPose, 'idle'];
    const order = [...new Set([visualPose, ...fallbackList, 'idle'])];
    for (const pose of order) {
      const raw = set[pose];
      if (!spriteIsUsable(raw)) continue;
      fighter._lastDrawPose = pose;
      return raw.processed || raw;
    }
    return null;
  }

  const state = {
    screen: 'main',
    selected: 'rai',
    battle: { mode: 'pvp-local', type: 'single', format: '1v1', p1: 'rai', p2: 'nico', p1Team: ['rai'], p2Team: ['nico'], stage: 'forest', activeSide: 'p1', activeSlot: 0, cpuSide: 'p2' },
    tournament: null,
    stageWheelIndex: 0,
    stageSpinTimer: null,
    stageHoverTimer: null,
    randomHoverTimers: {},
    randomHoverSnapshots: {},
    readyTimer: null,
    storyIndex: 0,
    lastStoryIndex: 0,
    debug: false,
    storyAssist: true,
    storyDifficulty: 'normal',
    cpuDifficulty: 'normal',
    handicap: 'off',
    menuIndex: 0,
    settings: { mute: false, volume: 0.7, language: 'english', announcer: true, roundTimeSeconds: 90, roundsTotal: 3, p1HealthBars: 2, p2HealthBars: 2,   /* v1.27.9 Aaron: rounds were long - 90 s and 2 health layers; still best of 3 (win 2 rounds) */ trainingDummyType: 'kekkushin', trainingDummyBehavior: 'idle', trainingDummyDifficulty: 'normal' },
    pvp: false,
    fightMode: 'story',
    lastFightItem: null,
    lastFightMode: 'story',
    fight: null,
    keys: new Set()
  };




  // Real audio file wiring. These WAVs live in assets/audio/.
  // The game still has procedural fallbacks, but these are the actual file-based SFX/music hooks.
  // Aaron's fight music: every fight draws one at random, or the player picks one in Settings (v1.44, Aaron: "more to choose from")
  const FIGHT_SONGS = [['fight_whooohoowhooooh.mp3', 'Whooohoowhooooh'], ['fight_hit.mp3', 'HIT'], ['fight_misunderstood.mp3', 'Misunderstood'], ['fight_hood_rat_bass.mp3', 'Hood Rat Bass'], ['fight_tell_kinn.m4a', 'Tell Kinn'], ['fight_storm.mp3', 'Storm'], ['fight_ampm_inferno.mp3', 'AmPm Inferno'], ['fight_minus_3.mp3', '-3'], ['fight_tdfw.mp3', 'TDFW'], ['fight_ampm_trap_almost.mp3', 'AmPm Trap...almost'], ['fight_vibes.mp3', 'Vibes'], ['fight_diamonds.mp3', 'Diamonds'], ['fight_not_a_drill.mp3', 'Not a Drill'], ['fight_neck_tie_ball.mp3', 'Neck Tie Ball'], ['fight_somethinn.mp3', 'Somethinn'], ['fight_acoustic.mp3', 'Acoustic'], ['fight_guitar_instrumental.mp3', 'Guitar Instrumental']];
  const audioSources = {
    music: {
      // v1.27.3 (Aaron): his own music only - every AI / synth placeholder is gone. Menus: "where do we go" (prod. by
      // ampm). Fights, character / stage select, training and story are silent until his tracks arrive.
      title: './assets/audio/music/main_menu_where_do_we_go.m4a',
      // Aaron's story-scene music by mood (each story scene carries a `mood`)
      story_ominous: './assets/audio/music/story_ominous_choir.m4a', story_cool: './assets/audio/music/story_cool_newer_groove.m4a',
      story_smooth: './assets/audio/music/story_smooth_ampm_salsa_rap.m4a', story_emotional: './assets/audio/music/story_emotional_get_well_soon.m4a',
      story_touching: './assets/audio/music/story_touching_the_spot.m4a', story_inspirational: './assets/audio/music/story_inspirational_climbing.m4a',
      // Aaron's fight music - one picked at random for every fight and every Calamity Sports match.
      // v1.27.12 Aaron: fight music must sound phenomenal - these are his original files, copied bit for bit (no re-encode)
      battle: FIGHT_SONGS.map(([f]) => './assets/audio/music/' + f),   // Aaron, Dec 23 2026
      sportsMenu: './assets/audio/music/sports_menu_fresh_flight.mp3',   // "fresh flight" on the Calamity Sports selection screen (Aaron)
      battleMenu: './assets/audio/music/battle_menu_wake_up.mp3', danceSelect: './assets/audio/music/dance_select_yea.mp3',   // "wake up" on the Battle Mode menus, "yea" on the Dance Studio selection screens (Aaron)
      story_evil: './assets/audio/music/story_evil_indestructible_evil.mp3', story_memory: './assets/audio/music/story_memory_sad_memory.mp3'
    },
    sfx: {
      menuCursor: './assets/audio/sfx/menu_cursor.wav',
      menuConfirm: './assets/audio/sfx/menu_confirm.wav',
      menuBack: './assets/audio/sfx/menu_back.wav',
      menuError: './assets/audio/sfx/menu_error.wav',
      characterLock: './assets/audio/sfx/character_select_lock.wav',
      randomRoll: './assets/audio/sfx/random_roll.wav',
      stageWhoosh: './assets/audio/sfx/stage_select_whoosh.wav',
      roundStart: './assets/audio/sfx/round_start.wav',
      fightStart: './assets/audio/sfx/fight_start.wav',
      hitLight: './assets/audio/sfx/hit_light.wav',
      hitHeavy: './assets/audio/sfx/hit_heavy.wav',
      guardBlock: './assets/audio/sfx/guard_block.wav',
      jump: './assets/audio/sfx/jump.wav',
      land: './assets/audio/sfx/land.wav',
      specialCharge: './assets/audio/sfx/special_charge.wav',
      specialRelease: './assets/audio/sfx/special_release.wav',
      koImpact: './assets/audio/sfx/ko_impact.wav',
      pauseOpen: './assets/audio/sfx/pause_open.wav',
      pauseClose: './assets/audio/sfx/pause_close.wav',
      victory: './assets/audio/sfx/victory_stinger.wav',
      gameOver: './assets/audio/sfx/game_over_stinger.wav'
    }
  };

  let currentMusic = null;
  // v1.46.3 (Aaron: "now not playing any music"): one player for every song. Safari only lets a player start by itself after a tap or key has
  // started it once; a new player per song was refused, and the game believed the song was already on and never tried again
  const musicPlayer = new Audio(); musicPlayer.preload = 'auto'; let musicBlessed = false;
  const musicOn = () => !!currentMusic && !state.settings?.mute && !document.hidden && !document.querySelector('.cw-clip, #cwOpening');
  function kickMusic() {   // inside a tap or key press: start whatever should be playing, or just unlock the player for later
    if (musicOn()) { if (currentMusic.paused) currentMusic.play().then(() => { musicBlessed = true; }).catch(() => {}); else musicBlessed = true; return; }
    if (musicBlessed || currentMusic) return; musicBlessed = true;
    try { musicPlayer.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='; musicPlayer.play().then(() => { if (!currentMusic) musicPlayer.pause(); }).catch(() => { musicBlessed = false; }); } catch (e) { musicBlessed = false; }
  }
  ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click'].forEach(t => window.addEventListener(t, kickMusic, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (!currentMusic) return; if (document.hidden) currentMusic.pause(); else if (musicOn()) currentMusic.play().catch(() => {}); });
  setInterval(() => { if (musicOn() && currentMusic.paused) currentMusic.play().catch(() => {}); }, 2500);   // whatever stopped it (a call, a sleeping laptop, a refused start), it comes back
  let currentMusicKey = null;
  const lastPoolPick = {};
  let audioUnlocked = false;
  let useProceduralMusic = false; // v1.27.3: the synthesized placeholder themes are retired (Aaron: no AI / placeholder music)

  function audioVolume(multiplier = 1) {
    return Math.max(0, Math.min(1, (state.settings?.volume ?? 0.7) * multiplier));
  }

  function playSfx(key, volumeMultiplier = 1) {
    if (state.settings?.mute) return false;
    const src = audioSources.sfx[key];
    if (!src) return false;
    try {
      const a = new Audio(src);
      a.volume = audioVolume(volumeMultiplier * .75);   // v1.31.0 the new sounds are mastered louder than the old beeps
      a.preload = 'auto';
      a.play().catch(() => {});
      audioUnlocked = true;
      return true;
    } catch (_) {
      return false;
    }
  }

  function stopMusic() {
    // Stop procedural music engine
    if (window.CalamityMusicEngine) {
      window.CalamityMusicEngine.stop();
    }
    // Stop WAV fallback
    if (currentMusic) {
      try {
        currentMusic.pause();
      } catch (_) {}
    }
    currentMusic = null;
    currentMusicKey = null;
  }

  function startMusic(key) {
    if (document.querySelector('.cw-clip')) return;   // v1.43 a video is on and has its own song: never two at once
    if (state.settings?.mute) {
      stopMusic();
      return;
    }
    // Don't restart if already playing this theme
    if (currentMusicKey === key) return;

    // Try procedural music engine first
    if (useProceduralMusic && window.CalamityMusicEngine && window.CalamityMusicEngine.hasTheme(key)) {
      stopMusic();
      window.CalamityMusicEngine.setVolume(audioVolume(0.5));
      window.CalamityMusicEngine.setMuted(false);
      if (window.CalamityMusicEngine.start(key)) {
        currentMusicKey = key;
        audioUnlocked = true;
        return;
      }
    }

    // Fallback to WAV files
    let src = audioSources.music[key];
    if (!src) return;
    if (Array.isArray(src)) {   // a pool: a different track than last time
      const own = key === 'battle' && src.find(u => u.endsWith('/' + state.settings?.fightSong)); if (own) src = [own];
      const pool = src.length > 1 ? src.filter(x => x !== lastPoolPick[key]) : src;
      src = lastPoolPick[key] = pool[Math.floor(Math.random() * pool.length)];
    }
    stopMusic();
    try {
      const a = musicPlayer; clearTimeout(duckT); clearInterval(duckBack); a.src = src;
      a.loop = true;
      a.volume = audioVolume(key === 'battle' ? 0.42 : 0.34);
      a.preload = 'auto';
      currentMusic = a;
      currentMusicKey = key;
      a.play().then(() => { audioUnlocked = musicBlessed = true; }).catch(() => {});   // refused? the next tap, key or the 2.5 s check starts it
    } catch (_) {}
  }

  // v1.30.1 the fight engine asks for quiet before a big hit: the music drops to `level`, then comes back after `ms`
  let duckT = 0, duckBack = 0;
  window.addEventListener('cw-duck', e => {
    const a = currentMusic, d = e.detail || {}; if (!a) return; const full = audioVolume(currentMusicKey === 'battle' ? 0.42 : 0.34);
    clearTimeout(duckT); clearInterval(duckBack); a.volume = Math.max(0, Math.min(1, full * (d.level ?? .3)));
    duckT = setTimeout(() => { duckBack = setInterval(() => { if (currentMusic !== a || a.volume >= full - .02) { clearInterval(duckBack); if (currentMusic === a) a.volume = full; return; } a.volume = Math.min(1, a.volume + full * .08); }, 40); }, d.ms || 600);
  });

  function refreshAudioVolumes() {
    if (window.CalamityMusicEngine) {
      window.CalamityMusicEngine.setVolume(audioVolume(0.5));
    }
    if (currentMusic) currentMusic.volume = audioVolume(currentMusicKey === 'battle' ? 0.42 : 0.34);
  }

  function musicForScreen(name) {
    if (name === 'fight') return 'battle';   // v1.27.4 fights and training use Aaron's fight music
    if (name === 'basketball') return 'sportsMenu';   // v1.51 (Aaron: "the same song that I selected to play on the calamity sports menu should play for all sports"); only the Dance Studio has its own
    if (name === 'dance') return state.dance ? 'dance' : 'danceSelect';                              // the Dance Studio plays its own song: menu music stops
    if (name === 'fight') {
      // Per-stage music: use the stage ID as the music key
      if (state.fightMode === 'training') return 'training';
      const stageId = state.battle?.stage || 'forest';
      // Map stage IDs to music theme keys
      if (window.CalamityMusicEngine && window.CalamityMusicEngine.hasTheme(stageId)) return stageId;
      return 'forest'; // fallback
    }
    if (name === 'pvp' || name === 'battleCharacters' || name === 'stageSelect' || name === 'ready') return 'battleMenu';   // v1.28 character / stage select keep Aaron's menu song (the old select theme was AI music, removed)
    // All menu screens get the title/adventure theme
    if (name === 'main' || name === 'loadGame' || name === 'gallery' || name === 'extras' || name === 'stageGallery' || name === 'options' || name === 'storySetup' || name === 'worldMap' || name === 'mission') return 'title';
    if (name === 'calamitySports') return 'sportsMenu';
    if (name === 'story') return 'story';   // v1.27.3 Aaron has story-scene music coming: silent until it lands, not the menu song
    return null;
  }

  function updateMusicForScreen(name = state.screen) {
    const musicKey = musicForScreen(name);
    if (!musicKey) return;
    if (!audioSources.music[musicKey]) { stopMusic(); return; }   // no track yet for this screen: silence, never a placeholder
    startMusic(musicKey);
  }

  function unlockAudioForCurrentScreen() {
    if (audioUnlocked) {
      updateMusicForScreen(state.screen);
      return;
    }
    // Browsers need a user gesture before audio can start. This is called from clicks/keys.
    updateMusicForScreen(state.screen);
  }


  const difficultySettings = {
    easy: {
      label: 'Easy',
      desc: 'CPU is slower and less aggressive. Story enemies have lower HP and damage.',
      enemyHp: 0.78,
      enemyDamage: 0.72,
      aiAggression: 0.48,
      aiGuard: 0.004,
      aiSpecial: 0.045,
      aiCooldownMin: 48,
      aiCooldownMax: 58,
      aiMovement: 0.84
    },
    normal: {
      label: 'Normal',
      desc: 'Balanced story combat. The best place to start.',
      enemyHp: 1,
      enemyDamage: 1,
      aiAggression: 0.68,
      aiGuard: 0.006,
      aiSpecial: 0.10,
      aiCooldownMin: 28,
      aiCooldownMax: 28,
      aiMovement: 1
    },
    hard: {
      label: 'Hard',
      desc: 'CPU reacts faster, blocks more, and hits harder. Story enemies are tougher.',
      enemyHp: 1.22,
      enemyDamage: 1.18,
      aiAggression: 0.82,
      aiGuard: 0.011,
      aiSpecial: 0.15,
      aiCooldownMin: 18,
      aiCooldownMax: 22,
      aiMovement: 1.08
    },
    extreme: {
      label: 'EXTREME',
      desc: 'Aggressive CPU, heavy damage, higher HP. Pure chaos.',
      enemyHp: 1.5,
      enemyDamage: 1.42,
      aiAggression: 0.95,
      aiGuard: 0.018,
      aiSpecial: 0.22,
      aiCooldownMin: 10,
      aiCooldownMax: 16,
      aiMovement: 1.18
    },
    // v1.46.1 (Amber): "there should be 1 level even harder than extreme called Crazy ahh mf"
    crazy: { label: 'Crazy ahh mf', desc: 'It reads you, it never lets up, and it hits like a truck. Good luck.', enemyHp: 1.8, enemyDamage: 1.65, aiAggression: 1, aiGuard: 0.026, aiSpecial: 0.3, aiCooldownMin: 5, aiCooldownMax: 9, aiMovement: 1.25 }
  };

  const LANGUAGE_LABELS = {
    english: 'English',
    spanish: 'Español',
    japanese: '日本語'
  };

  const LOCALIZATION = {
    english: {
      storyMode: 'Story Mode', worldMap: 'World Map', worldMapKicker: 'Story Route', worldMapCopy: 'Choose a region to preview Calamity War locations. Every place the story takes you.', worldMapReadout: 'Select a region. The chosen region will be remembered as the current stage preview.', loadGame: 'Load Game', tournament: 'Tournament', battleMode: 'Battle Mode', trainingMode: 'Training Mode', calamitySports: 'Calamity Sports', gallery: 'Gallery', settings: 'Settings',
      characters: 'Characters', stages: 'Stages', cutScenes: 'Theater', extras: 'Extras', back: 'Back', mainMenu: 'Main Menu', battleSetup: 'Battle Setup', battleStage: 'Battle Stage', continue: 'Continue', random: 'Random', randomStage: 'Random Stage',
      pressEnter: 'Press ENTER / Tap a menu option', pressStart: 'Press Start', updatedBattleFlow: 'Updated Battle Flow', battleFlowCopy: 'Main Menu → Battle Mode Setup → Character Select → Battle Stage → Ready Screen → Countdown → Fight.',
      miniGames: 'Mini Games', sportsCopy: 'Basketball, kickball, tennis and soccer with the whole cast, powers and transformations included.', basketball: 'Basketball', tennis: 'Tennis', basketballCopy: '1v1 up to 5v5, even or uneven. Half court, first to 7.', tennisCopy: 'The Badge Trials match: Akila vs Goro, or anyone you pick.', sportsChoose: 'Pick a sport.',
      saveCopy: 'Five save slots for Story Mode progress. Save from a story scene, then load from here later.', characterRoster: 'Character Roster', rosterSub: 'Tap a fighter to read about them.',
      battleSetupTitle: 'Battle Setup', battleSetupCopy: 'Choose who is fighting, whether it is a single or team battle, and how many fighters each side brings before going to Character Select.', opponent: 'Opponent', playerVsPlayer: 'Player vs Player', playerVsCpu: 'Player vs CPU', cpuVsCpu: 'CPU vs CPU', battleFormat: 'Battle Format', cpuDifficulty: 'CPU Difficulty',
      p1Fighters: 'Player 1 Fighters', p2Fighters: 'Player 2 Fighters', cpuControl: 'CPU Control', cpuP1: 'CPU controls Player 1', cpuP2: 'CPU controls Player 2', continueCharacterSelect: 'Continue to Character Select', pickPlayer1: 'Pick Player 1', chooseFighters: 'Choose Fighters', randomP1: 'Random P1', randomP2: 'Random P2', randomBoth: 'Random Match Up', dummyLocked: 'Dummy Locked', randomTrainingTeam: 'Random Training Team', continueBattleStage: 'Continue to Battle Stage',
      battleStageSelect: 'SELECT BATTLE STAGE', stageSetupCopy: 'Choose the arena after choosing fighters, or hit Random Stage and let the game pick where the fight happens.', stageHelp: 'Rotate the stage wheel, tap a stage thumbnail, or let the AI randomize the arena.', selected: 'Selected', aiShuffling: 'AI shuffling',
      ready: 'Ready?', readySubcopy: 'Selected stage appears below READY? and the countdown launches the fight automatically.', player1: 'Player 1', player2: 'Player 2', player2Cpu: 'Player 2', trainingDummy: 'Training Dummy',
      galleryCopy: 'Fighters, stages and Aaron’s anime scenes.', galleryChoose: 'Choose a gallery section.', galleryCharactersCopy: 'Roster profiles, move notes, and character art.', galleryStagesCopy: 'Battle backgrounds and arena previews.', galleryCutscenesCopy: 'The opening, past opening drafts, cinematics and story scenes.', galleryExtrasCopy: 'Bonus art, concepts, credits, and unlockables.', stageGallery: 'Stage Gallery', stageGalleryCopy: 'Every arena in the game.',
      settingsTitle: 'Settings', showHitboxes: 'Show hitboxes', storyAssistHints: 'Story mode assist hints', muteMenuSounds: 'Mute menu sounds', announcerVoice: 'Announcer voice', gameVolume: 'Game Volume', roundTimeTitle: 'Battle / Tournament Round Time', roundTimeNote: 'Set the round timer like a digital clock. Minimum is 00:30. 10:00 is the max timed round; going over 10:00 becomes ∞.', minDown: '− Min', minUp: '+ Min', secDown: '− Sec', secUp: '+ Sec', healthBarsTitle: 'Battle Mode Health Bars', healthBarsNote: 'Default is 2 layers. Set P1 or P2/CPU from 1–5 for handicap-style matches.', language: 'Language', languageNote: 'Changes the menus and match text. Story dialogue is in English for now.', handicap: 'Handicap', off: 'Off',
      storySetup: 'Story Setup', storySetupCopy: 'Choose the story difficulty, then start from the beginning or jump to a mission/chapter beat.', storyDifficulty: 'Story Difficulty', startFullStory: 'Start Full Story', missionSelect: 'Mission Select', missionSelectCopy: 'Jump to Forest Ambush, Stone Wall Labyrinth, Diastre, Fire and Steel, or the current endpoint.',
      storyModeDefeat: 'Story Mode Defeat', gameOver: 'Game Over', retryBattle: 'Retry Battle', loadCheckpoint: 'Load Checkpoint', gameOverHelp: 'Press Enter to retry, or Escape to return to the main menu.',
      matchOver: 'Match Over', chooseNext: 'Choose your next battle option.', drawNext: 'Draw match. Run it back or choose new fighters.', rematch: 'Rematch', characterSelect: 'Character Select',
      paused: 'Paused', fightPaused: 'Fight Paused', resume: 'Resume', moveList: 'Move List', quickSettings: 'Quick Settings', mode: 'Mode', difficulty: 'Difficulty', round: 'Round', stage: 'Stage', storyAssist: 'Story Assist', on: 'On', currentActive: 'Current active', pauseHome: 'Press P or Escape to resume. You can check settings, controls, and the move list without leaving the fight.',
      easy: 'Easy', normal: 'Normal', hard: 'Hard', crazyDesc: 'It reads you, it never lets up, and it hits like a truck. Good luck.', extreme: 'EXTREME', selectedDifficulty: 'Selected',
      easyDesc: 'CPU is slower and less aggressive. Story enemies have lower HP and damage.', normalDesc: 'Balanced story combat. The best place to start.', hardDesc: 'CPU reacts faster, blocks more, and hits harder. Story enemies are tougher.', extremeDesc: 'Aggressive CPU, heavy damage, higher HP. Pure chaos.',
      roundWord: 'Round', fight: 'Fight!', ko: 'K.O.', youWin: 'You Win!', youLose: 'You Lose!', draw: 'Draw', time: 'Time!'
    },
    spanish: {
      storyMode: 'Modo Historia', worldMap: 'Mapa Mundial', worldMapKicker: 'Ruta de Historia', worldMapCopy: 'Elige una región para previsualizar ubicaciones de Calamity War. Todos los lugares a los que te lleva la historia.', worldMapReadout: 'Elige una región. La región elegida se recordará como la vista previa del escenario actual.', loadGame: 'Cargar Partida', tournament: 'Torneo', battleMode: 'Modo Batalla', trainingMode: 'Entrenamiento', calamitySports: 'Deportes Calamity', gallery: 'Galería', settings: 'Ajustes',
      characters: 'Personajes', stages: 'Escenarios', cutScenes: 'Cine', extras: 'Extras', back: 'Atrás', mainMenu: 'Menú Principal', battleSetup: 'Configuración de Batalla', battleStage: 'Escenario de Batalla', continue: 'Continuar', random: 'Aleatorio', randomStage: 'Escenario Aleatorio',
      pressEnter: 'Presiona ENTER / Toca una opción', pressStart: 'Presiona Start', updatedBattleFlow: 'Flujo de Batalla Actualizado', battleFlowCopy: 'Menú Principal → Configuración → Selección de Personaje → Escenario → Pantalla Ready → Cuenta Regresiva → Pelea.',
      miniGames: 'Minijuegos', sportsCopy: 'Baloncesto, kickball, tenis y fútbol con todo el elenco, con poderes y transformaciones.', basketball: 'Baloncesto', tennis: 'Tenis', basketballCopy: 'De 1 contra 1 a 5 contra 5, parejo o no. Media cancha, gana el primero a 7.', tennisCopy: 'El partido de las Pruebas de Insignia: Akila contra Goro, o quien elijas.', sportsChoose: 'Elige un deporte.',
      saveCopy: 'Cinco espacios de guardado para el progreso del Modo Historia. Guarda desde una escena y carga desde aquí después.', characterRoster: 'Lista de Personajes', rosterSub: 'Pantalla de referencia para los luchadores disponibles.',
      battleSetupTitle: 'Configuración de Batalla', battleSetupCopy: 'Elige quién pelea, si será combate individual o por equipos, y cuántos luchadores trae cada lado antes de seleccionar personajes.', opponent: 'Oponente', playerVsPlayer: 'Jugador vs Jugador', playerVsCpu: 'Jugador vs CPU', cpuVsCpu: 'CPU vs CPU', battleFormat: 'Formato de Batalla', cpuDifficulty: 'Dificultad CPU',
      p1Fighters: 'Luchadores Jugador 1', p2Fighters: 'Luchadores Jugador 2 / CPU', cpuControl: 'Control de CPU', cpuP1: 'CPU controla Jugador 1', cpuP2: 'CPU controla Jugador 2', continueCharacterSelect: 'Continuar a Selección de Personaje', pickPlayer1: 'Elige Jugador 1', chooseFighters: 'Elige Luchadores', randomP1: 'Aleatorio J1', randomP2: 'Aleatorio J2', randomBoth: 'Encuentro Aleatorio', dummyLocked: 'Dummy bloqueado', randomTrainingTeam: 'Equipo de entrenamiento aleatorio', continueBattleStage: 'Continuar a Escenario',
      battleStageSelect: 'Selección de Escenario', stageSetupCopy: 'Elige la arena después de elegir luchadores, o usa Escenario Aleatorio para que el juego decida.', stageHelp: 'Gira la rueda de escenarios, toca una miniatura, o deja que la IA aleatorice la arena.', selected: 'Seleccionado', aiShuffling: 'IA mezclando',
      ready: '¿Listos?', readySubcopy: 'El escenario elegido aparece debajo de READY? y la cuenta regresiva inicia la pelea automáticamente.', player1: 'Jugador 1', player2: 'Jugador 2', player2Cpu: 'Jugador 2', trainingDummy: 'Muñeco de Práctica',
      galleryCopy: 'Luchadores, escenarios y las escenas de anime de Aaron.', galleryChoose: 'Elige una sección de la galería.', galleryCharactersCopy: 'Perfiles, notas de movimientos y arte de personajes.', galleryStagesCopy: 'Fondos de batalla y vistas previas de arenas.', galleryCutscenesCopy: 'El opening, sus borradores anteriores, cinemáticas y escenas de la historia.', galleryExtrasCopy: 'Arte extra, conceptos, créditos y desbloqueables.', stageGallery: 'Galería de Escenarios', stageGalleryCopy: 'Todas las arenas del juego.',
      settingsTitle: 'Ajustes', showHitboxes: 'Mostrar hitboxes', storyAssistHints: 'Ayudas del Modo Historia', muteMenuSounds: 'Silenciar sonidos del menú', announcerVoice: 'Voz del presentador', gameVolume: 'Volumen del Juego', roundTimeTitle: 'Tiempo de Ronda Batalla / Torneo', roundTimeNote: 'Configura el temporizador como reloj digital. Mínimo 00:30. 10:00 es el máximo; pasar de 10:00 se vuelve ∞.', minDown: '− Min', minUp: '+ Min', secDown: '− Seg', secUp: '+ Seg', healthBarsTitle: 'Barras de Salud del Modo Batalla', healthBarsNote: 'El valor predeterminado es 2 capas. Ajusta J1 o J2/CPU de 1–5 como handicap.', language: 'Idioma', languageNote: 'Cambia los menús y el texto de los combates. Los diálogos de la historia están en inglés por ahora.', handicap: 'Handicap', off: 'Desactivado',
      storySetup: 'Configuración de Historia', storySetupCopy: 'Elige la dificultad de historia y empieza desde el principio o salta a una misión.', storyDifficulty: 'Dificultad de Historia', startFullStory: 'Comenzar Historia Completa', missionSelect: 'Selección de Misión', missionSelectCopy: 'Salta a Emboscada del Bosque, Laberinto de Piedra, Diastre, Fuego y Acero, o el punto actual.',
      storyModeDefeat: 'Derrota del Modo Historia', gameOver: 'Game Over', retryBattle: 'Reintentar Batalla', loadCheckpoint: 'Cargar Punto de Control', gameOverHelp: 'Presiona Enter para reintentar, o Escape para volver al menú principal.',
      matchOver: 'Fin del Combate', chooseNext: 'Elige tu próxima opción de batalla.', drawNext: 'Empate. Revancha o elige nuevos luchadores.', rematch: 'Revancha', characterSelect: 'Selección de Personaje',
      paused: 'Pausa', fightPaused: 'Pelea en Pausa', resume: 'Continuar', moveList: 'Lista de Movimientos', quickSettings: 'Ajustes Rápidos', mode: 'Modo', difficulty: 'Dificultad', round: 'Ronda', stage: 'Escenario', storyAssist: 'Ayuda de Historia', on: 'Activado', currentActive: 'Activo actual', pauseHome: 'Presiona P o Escape para continuar. Puedes revisar ajustes, controles y movimientos sin salir de la pelea.',
      easy: 'Fácil', normal: 'Normal', hard: 'Difícil', crazyDesc: 'Te lee, no para nunca y pega como un camión. Suerte.', extreme: 'EXTREMO', selectedDifficulty: 'Seleccionado',
      easyDesc: 'La CPU es más lenta y menos agresiva. Los enemigos de historia tienen menos HP y daño.', normalDesc: 'Combate equilibrado. El mejor punto de partida.', hardDesc: 'La CPU reacciona más rápido, bloquea más y golpea más fuerte. Los enemigos de historia son más duros.', extremeDesc: 'CPU agresiva, daño alto y más HP. Puro caos.',
      roundWord: 'Ronda', fight: '¡Pelea!', ko: 'K.O.', youWin: '¡Ganaste!', youLose: '¡Perdiste!', draw: 'Empate', time: '¡Tiempo!'
    },
    japanese: {
      storyMode: 'ストーリーモード', worldMap: 'ワールドマップ', worldMapKicker: 'ストーリールート', worldMapCopy: 'カラミティ・ウォーの地域をプレビューできます。このワールドハブは、後でミッション、ルート、解放エリアにつながります。', worldMapReadout: '地域を選択してください。選択した地域は現在のステージプレビューとして記憶されます。', loadGame: 'ロードゲーム', tournament: 'トーナメント', battleMode: 'バトルモード', trainingMode: 'トレーニングモード', calamitySports: 'カラミティスポーツ', gallery: 'ギャラリー', settings: '設定',
      characters: 'キャラクター', stages: 'ステージ', cutScenes: 'シアター', extras: 'エクストラ', back: '戻る', mainMenu: 'メインメニュー', battleSetup: 'バトル設定', battleStage: 'バトルステージ', continue: '続ける', random: 'ランダム', randomStage: 'ランダムステージ',
      pressEnter: 'ENTER / メニューをタップ', pressStart: 'スタートを押す', updatedBattleFlow: '更新済みバトルフロー', battleFlowCopy: 'メインメニュー → バトル設定 → キャラクター選択 → ステージ選択 → READY画面 → カウントダウン → ファイト。',
      miniGames: 'ミニゲーム', sportsCopy: '全キャラで遊べるバスケ、キックボール、テニス、サッカー。必殺技も変身も使えます。', basketball: 'バスケットボール', tennis: 'テニス', basketballCopy: '1対1から5対5まで、人数差もOK。ハーフコート、7点先取。', tennisCopy: 'バッジ試験の試合：AKILA 対 GORO。好きなキャラでもOK。', sportsChoose: 'スポーツを選んでください。',
      saveCopy: 'ストーリーモード進行用の5つのセーブスロット。シーンから保存し、ここからロードできます。', characterRoster: 'キャラクター一覧', rosterSub: '使用可能ファイターの参照画面。',
      battleSetupTitle: 'バトル設定', battleSetupCopy: '誰が戦うか、個人戦かチーム戦か、各サイドの人数を選んでからキャラクター選択へ進みます。', opponent: '相手', playerVsPlayer: 'プレイヤー vs プレイヤー', playerVsCpu: 'プレイヤー vs CPU', cpuVsCpu: 'CPU vs CPU', battleFormat: 'バトル形式', cpuDifficulty: 'CPU難易度',
      p1Fighters: 'プレイヤー1人数', p2Fighters: 'プレイヤー2人数', cpuControl: 'CPU操作', cpuP1: 'CPUがプレイヤー1を操作', cpuP2: 'CPUがプレイヤー2を操作', continueCharacterSelect: 'キャラクター選択へ', pickPlayer1: 'プレイヤー1を選択', chooseFighters: 'ファイター選択', randomP1: 'P1ランダム', randomP2: 'P2ランダム', randomBoth: 'ランダム対戦', dummyLocked: 'ダミー固定', randomTrainingTeam: 'トレーニングチームランダム', continueBattleStage: 'ステージ選択へ',
      battleStageSelect: 'バトルステージ選択', stageSetupCopy: 'ファイターを選んだ後にアリーナを選ぶか、ランダムで決定します。', stageHelp: 'ステージホイールを回す、サムネイルを押す、またはランダムにします。', selected: '選択中', aiShuffling: 'AIシャッフル中',
      ready: 'READY?', readySubcopy: '選択ステージがREADY?の下に表示され、カウントダウン後に自動で開始します。', player1: 'プレイヤー1', player2: 'プレイヤー2', player2Cpu: 'プレイヤー2', trainingDummy: 'トレーニングダミー',
      galleryCopy: 'ファイター、ステージ、アーロンのアニメシーン。', galleryChoose: 'ギャラリー項目を選択。', galleryCharactersCopy: 'プロフィール、技メモ、キャラクターアート。', galleryStagesCopy: 'バトル背景とアリーナプレビュー。', galleryCutscenesCopy: 'オープニング、過去のオープニング案、ムービー、ストーリーシーン。', galleryExtrasCopy: 'ボーナスアート、コンセプト、クレジット、アンロック要素。', stageGallery: 'ステージギャラリー', stageGalleryCopy: 'ゲーム内の全ステージ。',
      settingsTitle: '設定', showHitboxes: 'ヒットボックス表示', storyAssistHints: 'ストーリー補助ヒント', muteMenuSounds: 'メニュー音をミュート', announcerVoice: '仮アナウンサー音声', gameVolume: 'ゲーム音量', roundTimeTitle: 'バトル / トーナメント ラウンド時間', roundTimeNote: 'デジタル時計のように設定。最小00:30。最大10:00で、それを超えると∞になります。', minDown: '− 分', minUp: '+ 分', secDown: '− 秒', secUp: '+ 秒', healthBarsTitle: 'バトルモード体力バー', healthBarsNote: '初期値は2レイヤー。P1またはP2/CPUを1〜5に設定してハンデとして使えます。', language: '言語', languageNote: 'メニューと試合中の文字を切り替えます。ストーリーのセリフは今のところ英語です。', handicap: 'ハンデ', off: 'オフ',
      storySetup: 'ストーリー設定', storySetupCopy: 'ストーリー難易度を選び、最初から始めるかミッションにジャンプします。', storyDifficulty: 'ストーリー難易度', startFullStory: 'ストーリー開始', missionSelect: 'ミッション選択', missionSelectCopy: '森の奇襲、石壁迷宮、ディアストレ、炎と鋼、現在地点へジャンプ。',
      storyModeDefeat: 'ストーリーモード敗北', gameOver: 'ゲームオーバー', retryBattle: 'バトル再挑戦', loadCheckpoint: 'チェックポイント読込', gameOverHelp: 'Enterで再挑戦、Escapeでメインメニューへ戻ります。',
      matchOver: '試合終了', chooseNext: '次のバトル操作を選択。', drawNext: '引き分け。再戦または新しいファイターを選択。', rematch: '再戦', characterSelect: 'キャラクター選択',
      paused: 'ポーズ', fightPaused: 'バトル一時停止', resume: '再開', moveList: '技リスト', quickSettings: 'クイック設定', mode: 'モード', difficulty: '難易度', round: 'ラウンド', stage: 'ステージ', storyAssist: 'ストーリー補助', on: 'オン', currentActive: '現在の操作キャラ', pauseHome: 'PまたはEscapeで再開。バトルを離れずに設定、操作、技リストを確認できます。',
      easy: 'イージー', normal: 'ノーマル', hard: 'ハード', crazyDesc: '動きを読まれ、休む暇もなく、一撃が重い。健闘を祈る。', extreme: 'EXTREME', selectedDifficulty: '選択中',
      easyDesc: 'CPUは遅く、攻撃性も低め。ストーリー敵のHPとダメージも低下。', normalDesc: 'バランスの取れたストーリーバトル。最初はこれがおすすめ。', hardDesc: 'CPUの反応、ガード、火力が上昇。ストーリー敵も強化。', extremeDesc: '高攻撃性、高ダメージ、高HP。ストレステストと混沌用。',
      roundWord: 'ラウンド', fight: 'ファイト！', ko: 'K.O.', youWin: '勝利！', youLose: '敗北！', draw: '引き分け', time: 'タイム！'
    }
  };

  const LANG_TAGS = { english: 'en', spanish: 'es', japanese: 'ja' };
  try { const L = localStorage.getItem('cw.lang'); if (L) state.settings.language = L; } catch (e) {}
  // v1.07 Character Select / Results strings
  Object.assign(LOCALIZATION.english, { slotOpen: 'OPEN', slotPicking: 'PICKING', slotN: 'Slot {n}', pvLocked: 'LOCKED IN', pvChoosing: 'CHOOSING', pvNotLocked: 'NOT LOCKED IN', pvPreview: 'PREVIEW', pvPreviewSlot: 'PREVIEWING SLOT {n}',
    lockFirst: 'Lock in every slot first: {side} slot {n}', fighterUnavailable: 'No longer available, replaced: {names}', nameWins: '{name} WINS', teamWins: '{side} TEAM WINS', roundsScore: 'Rounds {a}–{b}',
    settings: 'Settings', volumeLabel: 'Volume', frameRateLabel: 'Frame rate', backToResults: 'Back to Results', pvLoading: 'LOADING {name}', pvNoRig: '2D ART · NO 3D MODEL YET', pvFailed: 'MODEL FAILED TO LOAD', taglineFallback: 'EN' });
  Object.assign(LOCALIZATION.spanish, { slotOpen: 'LIBRE', slotPicking: 'ELIGIENDO', slotN: 'Puesto {n}', pvLocked: 'CONFIRMADO', pvChoosing: 'ELIGIENDO', pvNotLocked: 'SIN CONFIRMAR', pvPreview: 'VISTA PREVIA', pvPreviewSlot: 'VISTA PREVIA · PUESTO {n}',
    lockFirst: 'Confirma todos los puestos primero: {side} puesto {n}', fighterUnavailable: 'Ya no disponible, reemplazado: {names}', nameWins: '¡GANA {name}!', teamWins: '¡GANA EL EQUIPO DE {side}!', roundsScore: 'Rondas {a}–{b}',
    settings: 'Ajustes', volumeLabel: 'Volumen', frameRateLabel: 'Fotogramas', backToResults: 'Volver a Resultados', pvLoading: 'CARGANDO {name}', pvNoRig: 'ARTE 2D · SIN MODELO 3D AÚN', pvFailed: 'NO SE PUDO CARGAR EL MODELO', taglineFallback: 'EN' });
  Object.assign(LOCALIZATION.japanese, { slotOpen: '空き', slotPicking: '選択中', slotN: 'スロット{n}', pvLocked: '決定', pvChoosing: '選択中', pvNotLocked: '未決定', pvPreview: 'プレビュー', pvPreviewSlot: 'スロット{n}をプレビュー中',
    lockFirst: '先に全スロットを決定してください：{side} スロット{n}', fighterUnavailable: '使用できないため変更しました：{names}', nameWins: '{name}の勝利', teamWins: '{side}チームの勝利', roundsScore: 'ラウンド {a}–{b}',
    settings: '設定', volumeLabel: '音量', frameRateLabel: 'フレームレート', backToResults: 'リザルトに戻る', pvLoading: '{name} 読み込み中', pvNoRig: '2Dアート・3Dモデル準備中', pvFailed: 'モデルを読み込めません', taglineFallback: 'EN' });
  Object.assign(LOCALIZATION.english, { selectSide: 'SELECT {side}', singleBattle: 'SINGLE BATTLE', teamBattle: 'TEAM BATTLE', battleSetupBack: 'Battle Setup', infoAge: 'AGE', infoStyle: 'STYLE', infoSpecial: 'SPECIAL', statAttack: 'ATTACK', statSpeed: 'SPEED', statDefense: 'DEFENSE', statTechnique: 'TECHNIQUE', statPower: 'POWER', hintConfirm: 'CONFIRM', hintBack: 'BACK', hintRandom: 'RANDOM', hintOptions: 'OPTIONS' });
  Object.assign(LOCALIZATION.spanish, { selectSide: 'ELEGIR {side}', singleBattle: 'COMBATE INDIVIDUAL', teamBattle: 'COMBATE POR EQUIPOS', battleSetupBack: 'Preparar Batalla', infoAge: 'EDAD', infoStyle: 'ESTILO', infoSpecial: 'ESPECIAL', statAttack: 'ATAQUE', statSpeed: 'VELOCIDAD', statDefense: 'DEFENSA', statTechnique: 'TÉCNICA', statPower: 'PODER', hintConfirm: 'CONFIRMAR', hintBack: 'ATRÁS', hintRandom: 'ALEATORIO', hintOptions: 'OPCIONES' });
  Object.assign(LOCALIZATION.japanese, { selectSide: '{side}を選択', singleBattle: 'シングルバトル', teamBattle: 'チームバトル', battleSetupBack: 'バトル設定', infoAge: '年齢', infoStyle: 'スタイル', infoSpecial: '必殺技', statAttack: '攻撃', statSpeed: 'スピード', statDefense: '防御', statTechnique: 'テクニック', statPower: 'パワー', hintConfirm: '決定', hintBack: '戻る', hintRandom: 'ランダム', hintOptions: 'オプション' });
  Object.assign(LOCALIZATION.english, { suddenDeath: 'SUDDEN DEATH', crAi: 'Made with AI', aiNote: 'AI was used to create this game. The original story and character designs were created by a human.', finalRound: 'FINAL ROUND', roundN: 'ROUND {n}', winsRound: '{name} WINS THE ROUND', enters: '{name} ENTERS!', stageBreak: 'STAGE BREAK!', floorBreak: 'FLOOR BREAK!', counter: 'COUNTER!', wallSplat: 'WALL SPLAT!', ringOut: 'RING OUT!', firstStrike: 'FIRST STRIKE!', noTeammate: 'NO TEAMMATE LEFT', cantTagHit: "CAN'T TAG WHILE HIT", cantTagBlock: "CAN'T TAG WHILE BLOCKING", doubleKo: 'DOUBLE K.O.', tagReady: 'TAG READY IN {s}s' });
  Object.assign(LOCALIZATION.spanish, { suddenDeath: 'MUERTE SÚBITA', crAi: 'Hecho con IA', aiNote: 'Se usó IA para crear este juego. La historia original y los diseños de personajes fueron creados por un humano.', finalRound: 'RONDA FINAL', roundN: 'RONDA {n}', winsRound: '{name} GANA LA RONDA', enters: '¡ENTRA {name}!', stageBreak: '¡ESCENARIO ROTO!', floorBreak: '¡SUELO ROTO!', counter: '¡CONTRAATAQUE!', wallSplat: '¡CONTRA EL MURO!', ringOut: '¡FUERA DEL RING!', firstStrike: '¡PRIMER GOLPE!', noTeammate: 'NO QUEDAN COMPAÑEROS', cantTagHit: 'NO PUEDES CAMBIAR MIENTRAS RECIBES GOLPES', cantTagBlock: 'NO PUEDES CAMBIAR MIENTRAS BLOQUEAS', doubleKo: 'DOBLE K.O.', tagReady: 'CAMBIO LISTO EN {s} s' });
  Object.assign(LOCALIZATION.japanese, { suddenDeath: 'サドンデス', crAi: 'AIの使用について', aiNote: 'このゲームの制作にはAIが使用されています。原作ストーリーとキャラクターデザインは人間が創作したものです。', finalRound: 'ファイナルラウンド', roundN: 'ラウンド{n}', winsRound: '{name} ラウンド勝利', enters: '{name} 参戦！', stageBreak: 'ステージブレイク！', floorBreak: 'フロアブレイク！', counter: 'カウンター！', wallSplat: 'ウォールスプラット！', ringOut: '場外！', firstStrike: 'ファーストストライク！', noTeammate: '交代できる仲間がいません', cantTagHit: '被弾中は交代できません', cantTagBlock: 'ガード中は交代できません', doubleKo: 'ダブルK.O.', tagReady: 'あと{s}秒で交代可能' });
  // the engine's announcer / HUD / preview strings in the current language (CW3D.setStrings)
  function engineStrings() {
    const L = currentLanguage(), out = { lang: LANG_TAGS[L] || 'en' };
    ['fight', 'ko', 'time', 'draw', 'finalRound', 'roundN', 'winsRound', 'enters', 'stageBreak', 'floorBreak', 'counter', 'wallSplat', 'ringOut', 'firstStrike', 'noTeammate', 'cantTagHit', 'cantTagBlock', 'doubleKo', 'tagReady', 'taglineFallback'].forEach(k => { out[k] = t(k); });
    out.wins = t('nameWins'); out.loading = t('pvLoading'); out.noRig = t('pvNoRig'); out.failed = t('pvFailed');
    out.fight = String(out.fight).toUpperCase(); out.time = String(out.time).toUpperCase(); out.draw = String(out.draw).toUpperCase();
    return out;
  }
  (function pushEngineStrings(n) { if (window.CW3D && window.CW3D.setStrings) window.CW3D.setStrings(engineStrings()); else if (n < 80) setTimeout(() => pushEngineStrings(n + 1), 250); })(0);
  Object.assign(LOCALIZATION.english, { bbTitle: 'CALAMITY BASKETBALL', bbFirstTo: 'FIRST TO {n}', bbRules: 'Half court, first to 7. Inside the arc 1 · outside 2. After a basket the other player checks it at the top. After a steal or defensive rebound, take it back past the arc. Out of bounds: other player\'s ball.',
    bbControls: 'WASD move · Shift drive · J hold, release at the top of the meter to shoot (on defense: contest) · K crossover (on defense: steal) · L or Q pass to a teammate, aim with WASD (on defense: switch player) · Esc pause', bbCheck: 'CHECK BALL', bbMake: 'BUCKET!', bbMakeTwo: 'FROM DEEP!', bbMiss: 'MISS', bbSteal: 'STEAL!', bbBlock: 'BLOCKED!', bbOut: 'OUT OF BOUNDS', bbTakeBack: 'TAKE IT BACK',
    bbPerfect: 'PERFECT RELEASE', bbGood: 'GOOD RELEASE', bbEarly: 'EARLY', bbLate: 'LATE', bbContested: 'CONTESTED', bbOpen: 'OPEN', bbRebound: 'REBOUND', bbYouBall: 'YOUR BALL', bbCpuBall: "CPU'S BALL", bbWins: '{name} WINS', bbScore: '{a} – {b}',
    bbExit: 'Sports Menu', bbRestart: 'Restart', bbLoading: 'LOADING {name}', bbCleared: 'CLEARED', bbYou: 'YOU', bbCpu: 'CPU', bbPlay: 'Play' });
  Object.assign(LOCALIZATION.spanish, { bbTitle: 'BALONCESTO CALAMITY', bbFirstTo: 'GANA EL PRIMERO A {n}', bbRules: 'Media cancha, gana el primero a 7. Dentro del arco 1 · fuera 2. Tras una canasta, el otro jugador saca desde arriba. Tras un robo o rebote defensivo, saca el balón más allá del arco. Fuera de banda: balón para el otro jugador.',
    bbControls: 'WASD mover · Shift penetrar · J mantén y suelta en lo alto del medidor para tirar (en defensa: tapar) · K cruce (en defensa: robar) · L o Q pasar a un compañero, apunta con WASD (en defensa: cambiar de jugador) · Esc pausa', bbCheck: 'SAQUE', bbMake: '¡CANASTA!', bbMakeTwo: '¡DE LEJOS!', bbMiss: 'FALLO', bbSteal: '¡ROBO!', bbBlock: '¡TAPÓN!', bbOut: 'FUERA', bbTakeBack: 'SÁCALA DEL ARCO',
    bbPerfect: 'LANZAMIENTO PERFECTO', bbGood: 'BUEN LANZAMIENTO', bbEarly: 'PRONTO', bbLate: 'TARDE', bbContested: 'DEFENDIDO', bbOpen: 'SOLO', bbRebound: 'REBOTE', bbYouBall: 'TU BALÓN', bbCpuBall: 'BALÓN DE LA CPU', bbWins: '¡GANA {name}!', bbScore: '{a} – {b}',
    bbExit: 'Menú de Deportes', bbRestart: 'Reiniciar', bbLoading: 'CARGANDO {name}', bbCleared: 'LISTO', bbYou: 'TÚ', bbCpu: 'CPU', bbPlay: 'Jugar' });
  Object.assign(LOCALIZATION.japanese, { bbTitle: 'カラミティ・バスケットボール', bbFirstTo: '{n}点先取', bbRules: 'ハーフコート、7点先取。アーク内1点・アーク外2点。得点後は相手がトップからチェック。スティールやディフェンスリバウンド後はアークの外まで戻すこと。アウトオブバウンズは相手ボール。',
    bbControls: 'WASD 移動・Shift ドライブ・J 長押ししてメーターの頂点で離すとシュート（守備時: チェック）・K クロスオーバー（守備時: スティール）・L か Q 味方にパス、WASD で狙う（守備時: 選手切り替え）・Esc ポーズ', bbCheck: 'チェックボール', bbMake: 'ナイスシュート！', bbMakeTwo: 'ロングシュート！', bbMiss: 'ミス', bbSteal: 'スティール！', bbBlock: 'ブロック！', bbOut: 'アウトオブバウンズ', bbTakeBack: 'アークの外へ',
    bbPerfect: 'パーフェクト', bbGood: 'グッド', bbEarly: '早い', bbLate: '遅い', bbContested: 'チェックされた', bbOpen: 'フリー', bbRebound: 'リバウンド', bbYouBall: 'あなたのボール', bbCpuBall: 'CPUのボール', bbWins: '{name}の勝利', bbScore: '{a} – {b}',
    bbExit: 'スポーツメニュー', bbRestart: 'リスタート', bbLoading: '{name} 読み込み中', bbCleared: 'OK', bbYou: 'あなた', bbCpu: 'CPU', bbPlay: 'プレイ' });
  Object.assign(LOCALIZATION.english, { tnTitle: 'BADGE TRIALS · TENNIS', tnSub: '{a} vs {b}', tnProto: 'Tennis scoring: 0, 15, 30, 40, game. At 40-40 it is deuce: win by two. First to 3 games.', tnRules: 'The Badge Trials match. Tennis scoring: 0, 15, 30, 40, game; at 40-40 it is deuce and you win by two. First to 3 games. Serve into the diagonal box; two faults lose the point. The ball must land in before it bounces twice.',
    tnControls: 'WASD move · Shift sprint · J swing as the ball reaches you (A / D aims) · K lob · serve: J to toss, J again at the top', tnServe: '{name} TO SERVE', tnFault: 'FAULT', tnDouble: 'DOUBLE FAULT', tnOut: 'OUT', tnNet: 'NET', tnAce: 'ACE!', tnWinner: 'WINNER!', tnPoint: 'POINT {name}', tnPerfect: 'PERFECT', tnWhiff: 'MISSED', tnWins: '{name} WINS THE TRIAL', tnMatchPoint: 'MATCH POINT' });
  Object.assign(LOCALIZATION.spanish, { tnTitle: 'PRUEBAS DE INSIGNIA · TENIS', tnSub: '{a} contra {b}', tnProto: 'Puntuación de tenis: 0, 15, 30, 40 y juego. Con 40-40 hay deuce: gana quien saque dos de ventaja. Gana el primero a 3 juegos.', tnRules: 'El partido de las Pruebas de Insignia. Puntuación de tenis: 0, 15, 30, 40 y juego; con 40-40 hay deuce y se gana por dos. Gana el primero a 3 juegos. Saca al cuadro en diagonal; dos faltas pierden el punto. La pelota debe entrar antes de botar dos veces.',
    tnControls: 'WASD mover · Shift correr · J golpear cuando llega la pelota (A / D apunta) · K globo · saque: J lanzar, J otra vez arriba', tnServe: 'SACA {name}', tnFault: 'FALTA', tnDouble: 'DOBLE FALTA', tnOut: 'FUERA', tnNet: 'RED', tnAce: '¡ACE!', tnWinner: '¡GANADOR!', tnPoint: 'PUNTO PARA {name}', tnPerfect: 'PERFECTO', tnWhiff: 'FALLADO', tnWins: '¡{name} SUPERA LA PRUEBA!', tnMatchPoint: 'PUNTO DE PARTIDO' });
  Object.assign(LOCALIZATION.japanese, { tnTitle: 'バッジ試験・テニス', tnSub: '{a} 対 {b}', tnProto: 'テニスのスコア：0、15、30、40、ゲーム。40-40はデュースで2ポイント差が必要。3ゲーム先取。', tnRules: 'バッジ試験の試合。テニスのスコア：0、15、30、40、ゲーム。40-40はデュースで2ポイント差が必要。3ゲーム先取。対角のサービスボックスへサーブ。フォールト2回で失点。2バウンド前に相手コートへ返すこと。',
    tnControls: 'WASD 移動・Shift ダッシュ・J ボールが来たらスイング（A / D で狙う）・K ロブ・サーブ：J でトス、頂点でもう一度 J', tnServe: '{name}のサーブ', tnFault: 'フォールト', tnDouble: 'ダブルフォールト', tnOut: 'アウト', tnNet: 'ネット', tnAce: 'エース！', tnWinner: 'ウィナー！', tnPoint: '{name}のポイント', tnPerfect: 'パーフェクト', tnWhiff: '空振り', tnWins: '{name} 試験突破', tnMatchPoint: 'マッチポイント' });
  // v1.16 Calamity Soccer (prototype) - Badge Trials 3v3, Chapter 44
  // v1.19 Calamity Dance Studio
  Object.assign(LOCALIZATION.english, { extras: 'Extras & Credits', crCore: 'Core Team', crAnim: 'Animation & Motion Capture', crTools: 'Production Tools & Assistance', crSoftware: 'Software & Fonts', danceStudio: 'Calamity Dance Studio', dzFreestyle: 'Freestyle', dzFreestyleCopy: 'Pick a dancer, a battle stage and a song, then mix any of the dance moves live. Your camera, your speed.',
    dzRhythm: 'Dance Battle', dzRhythmCopy: 'Hit the arrows on the beat to Aaron\'s music. Solo or 2-player versus, four difficulties.', dzClean: 'Clean call-outs (hides the bleeped lines)', dzRhythmKicker: 'DANCE BATTLE', dzStep1: '1 · Dancer', dzStep2: '2 · Stage', dzStep3: '3 · Music', dzOwnSong: 'Play my own song file', dzStart: 'Start Dancing',
    dzNoMusic: 'No music', dzSongsSoon: 'Aaron\'s song list will appear here. Until then: no music, or play a song file from your device.', dzBackHub: '← Dance Studio', dzBackMain: '← Main Menu', dzMiniGames: 'MINI GAMES' });
  Object.assign(LOCALIZATION.spanish, { extras: 'Extras y créditos', crCore: 'Equipo principal', crAnim: 'Animación y captura de movimiento', crTools: 'Herramientas y asistencia de producción', crSoftware: 'Software y tipografías', danceStudio: 'Estudio de Baile Calamity', dzFreestyle: 'Estilo libre', dzFreestyleCopy: 'Elige bailarín, escenario de batalla y canción, y mezcla los pasos en vivo. Tu cámara, tu velocidad.',
    dzRhythm: 'Batalla de baile', dzRhythmKicker: 'BATALLA DE BAILE', dzRhythmCopy: 'Pulsa las flechas al ritmo de la música de Aaron. 1 jugador o 2 jugadores cara a cara, cuatro dificultades.', dzStep1: '1 · Bailarín', dzStep2: '2 · Escenario', dzStep3: '3 · Música', dzOwnSong: 'Usar mi propia canción', dzStart: 'A bailar',
    dzNoMusic: 'Sin música', dzSongsSoon: 'Aquí aparecerá la lista de canciones de Aaron. Mientras tanto: sin música o una canción de tu dispositivo.', dzBackHub: '← Estudio de Baile', dzBackMain: '← Menú principal', dzMiniGames: 'MINIJUEGOS' });
  Object.assign(LOCALIZATION.japanese, { extras: 'おまけ・クレジット', crCore: 'コアチーム', crAnim: 'アニメーション・モーションキャプチャー', crTools: '制作ツール・協力', crSoftware: 'ソフトウェア・フォント', danceStudio: 'カラミティ・ダンススタジオ', dzFreestyle: 'フリースタイル', dzFreestyleCopy: 'ダンサー、バトルステージ、曲を選んで、ダンスをライブでミックス。カメラも速さも自由。',
    dzRhythm: 'ダンスバトル', dzRhythmKicker: 'ダンスバトル', dzRhythmCopy: 'Aaronの曲に合わせて矢印キーを押そう。1人プレイか2人対戦、難易度は4段階。', dzStep1: '1・ダンサー', dzStep2: '2・ステージ', dzStep3: '3・音楽', dzOwnSong: '自分の曲ファイルを使う', dzStart: 'ダンス開始',
    dzNoMusic: '音楽なし', dzSongsSoon: 'ここにAaronの曲リストが入ります。それまでは音楽なし、または端末の曲ファイルを使えます。', dzBackHub: '← ダンススタジオ', dzBackMain: '← メインメニュー', dzMiniGames: 'ミニゲーム' });
  // v1.17 crowd on/off (sports setup): presentation only
  Object.assign(LOCALIZATION.english, { spTeamCols: 'TEAM COLOURS', teamCol_red: 'Red', teamCol_blue: 'Blue', teamCol_green: 'Green', teamCol_purple: 'Purple', spPowers: 'POWERS', spPowersOn: 'Play to fill your Kani meter. Full: E / pad Y uses your power, R / pad B transforms (fighters who have a transformation). The CPU does both too.', spSuperKey: 'With a full Kani meter: E use your power · R transform', spSuperPad: 'With a full Kani meter: {y} use your power · {b} transform', spSuperTouch: 'With a full Kani meter: E use your power · R transform', spPowersOff: 'Straight sports: no meters, no powers.' });
  Object.assign(LOCALIZATION.spanish, { spTeamCols: 'COLORES DE EQUIPO', teamCol_red: 'Rojo', teamCol_blue: 'Azul', teamCol_green: 'Verde', teamCol_purple: 'Morado', spPowers: 'PODERES', spPowersOn: 'Juega para llenar el medidor de Kani. Lleno: E / Y del mando usa tu poder, R / B del mando te transforma (si tu luchador tiene transformación). La CPU también hace ambas cosas.', spSuperKey: 'Con el medidor de Kani lleno: E usar tu poder · R transformarte', spSuperPad: 'Con el medidor de Kani lleno: {y} usar tu poder · {b} transformarte', spSuperTouch: 'Con el medidor de Kani lleno: E usar tu poder · R transformarte', spPowersOff: 'Deporte puro: sin medidores ni poderes.' });
  Object.assign(LOCALIZATION.japanese, { spTeamCols: 'チームカラー', teamCol_red: '赤', teamCol_blue: '青', teamCol_green: '緑', teamCol_purple: '紫', spPowers: 'パワー', spPowersOn: 'プレイでカニメーターがたまる。満タンでE／パッドYはパワー、R／パッドBは変身（変身できるキャラのみ）。CPUも両方使います。', spSuperKey: 'カニメーター満タン時：E パワー · R 変身', spSuperPad: 'カニメーター満タン時：{y} パワー · {b} 変身', spSuperTouch: 'カニメーター満タン時：E パワー · R 変身', spPowersOff: '純粋なスポーツ：メーターもパワーもなし。' });
  Object.assign(LOCALIZATION.english, { spCrowd: 'CROWD', bbTooHard: 'TOO HARD!', spCrowdOn: 'On', spCrowdOff: 'Off', spCrowdNoteOn: 'Spectators, cheers and a gasp when something breaks.', spCrowdNoteOff: 'A quiet gym: just the ball, the sneakers and the room.' });
  Object.assign(LOCALIZATION.spanish, { spCrowd: 'PÚBLICO', bbTooHard: '¡DEMASIADO FUERTE!', spCrowdOn: 'Sí', spCrowdOff: 'No', spCrowdNoteOn: 'Espectadores, ovaciones y un grito ahogado cuando algo se rompe.', spCrowdNoteOff: 'Un gimnasio en silencio: solo el balón, las zapatillas y el eco.' });
  Object.assign(LOCALIZATION.japanese, { spCrowd: '観客', bbTooHard: '強すぎ！', spCrowdOn: 'あり', spCrowdOff: 'なし', spCrowdNoteOn: '観客席、歓声、何かが壊れたときのどよめき。', spCrowdNoteOff: '静かな体育館：ボールとシューズの音、響く館内だけ。' });
  Object.assign(LOCALIZATION.english, { soccer: 'Soccer', soccerCopy: 'Badge Trials 3v3: Red Team (you) vs Blue Team (CPU), first to 5.', scTitle: 'BADGE TRIALS · SOCCER', scSub: 'RED TEAM vs BLUE TEAM · 3v3',
    scProto: '3v3, first to 5 goals or the higher score after 30 minutes (the clock runs 10x). Enclosed pitch: the ball stays in play.',
    scRules: 'The Badge Trials 3v3 (Chapter 44): first to 5 goals, or the higher score when 30 minutes are up (the clock runs 10x fast). Enclosed pitch: the ball stays in play off the boards. You control the Red player with the brighter ring; you switch to whoever gets the ball. The third player on each side minds the goal.',
    scControls: 'WASD move · Shift sprint · J pass (toward a teammate in the direction you hold) · K shoot (hold to power up, release to strike; hold W / S to aim far / near) · Defending: J tackle, K slide, Q switch player',
    scHtpPad: 'Left stick move · {rb} sprint · {a} pass · {x} shoot (hold to power up) · defending: {a} tackle, {x} slide, {lb} switch player · {m} pause', scHtpTouch: 'Stick to move and aim · ACTION = pass / tackle · SKILL = shoot (hold) / slide · SPRINT · SWITCH = change player · II to pause',
    scKickoff: 'KICK-OFF', scGoal: 'GOAL!', scScorer: '{name} SCORES', scSaved: 'SAVED!', scTackle: 'TACKLE!', scSteal: 'WON IT', scRed: 'RED TEAM', scBlue: 'BLUE TEAM', scWins: '{name} WIN THE TRIAL', scDraw: 'DRAW', scFulltime: 'FULL TIME', scStandin: '{name} (stand-in: rig not delivered yet)', scCaptainP2: 'CPU captain' });
  Object.assign(LOCALIZATION.spanish, { soccer: 'Fútbol', soccerCopy: '3 contra 3 de las Pruebas de Insignia: Equipo Rojo (tú) contra Equipo Azul (CPU), gana el primero a 5.', scTitle: 'PRUEBAS DE INSIGNIA · FÚTBOL', scSub: 'EQUIPO ROJO contra EQUIPO AZUL · 3 contra 3',
    scProto: '3 contra 3, gana el primero a 5 goles o el que más tenga a los 30 minutos (el reloj va 10 veces más rápido). Campo cerrado: el balón siempre sigue en juego.',
    scRules: 'El 3 contra 3 de las Pruebas de Insignia (capítulo 44): gana el primero a 5 goles, o el que más tenga al cumplirse los 30 minutos (el reloj va 10 veces más rápido). Campo cerrado: el balón rebota en las vallas y sigue en juego. Controlas al jugador rojo con el aro más brillante; pasas a controlar a quien recibe el balón. El tercer jugador de cada equipo cuida la portería.',
    scControls: 'WASD mover · Shift esprintar · J pasar (al compañero en la dirección que marques) · K tirar (mantén para cargar, suelta para chutar; W / S apuntan al palo lejano / cercano) · Defendiendo: J entrada, K barrida, Q cambiar de jugador',
    scHtpPad: 'Stick izquierdo mover · {rb} esprintar · {a} pasar · {x} tirar (mantén para cargar) · defendiendo: {a} entrada, {x} barrida, {lb} cambiar de jugador · {m} pausa', scHtpTouch: 'Stick para mover y apuntar · ACCIÓN = pasar / entrada · HABILIDAD = tirar (mantén) / barrida · ESPRINT · CAMBIO = cambiar de jugador · II para pausar',
    scKickoff: 'SAQUE INICIAL', scGoal: '¡GOL!', scScorer: '¡GOL DE {name}!', scSaved: '¡PARADA!', scTackle: '¡ENTRADA!', scSteal: 'RECUPERADO', scRed: 'EQUIPO ROJO', scBlue: 'EQUIPO AZUL', scWins: '¡{name} SUPERA LA PRUEBA!', scDraw: 'EMPATE', scFulltime: 'FINAL DEL PARTIDO', scStandin: '{name} (figura provisional: falta su modelo)', scCaptainP2: 'Capitán CPU' });
  Object.assign(LOCALIZATION.japanese, { soccer: 'サッカー', soccerCopy: 'バッジ試験の3対3：赤チーム（あなた）対 青チーム（CPU）、5点先取。', scTitle: 'バッジ試験・サッカー', scSub: '赤チーム 対 青チーム・3対3',
    scProto: '3対3、5点先取、または30分経過時点で得点の多いチームの勝ち（時計は10倍速）。囲まれたピッチ：ボールは常にインプレー。',
    scRules: 'バッジ試験の3対3（第44話）：5点先取、または30分経過時点で得点の多いチームの勝ち（時計は10倍速）。囲まれたピッチなので、ボールはフェンスに当たってもインプレー。明るいリングの赤チームの選手を操作し、ボールを持った味方に操作が切り替わります。各チームの3人目がゴールを守ります。',
    scControls: 'WASD 移動・Shift ダッシュ・J パス（押している方向の味方へ）・K シュート（長押しでパワー、離して蹴る。W / S でファー / ニアを狙う）・守備：J タックル、K スライディング、Q 選手切り替え',
    scHtpPad: '左スティック 移動・{rb} ダッシュ・{a} パス・{x} シュート（長押しでパワー）・守備：{a} タックル、{x} スライディング、{lb} 選手切り替え・{m} ポーズ', scHtpTouch: 'スティックで移動と狙い・ACTION = パス / タックル・SKILL = シュート（長押し）/ スライディング・SPRINT・SWITCH = 選手切り替え・II でポーズ',
    scKickoff: 'キックオフ', scGoal: 'ゴール！', scScorer: '{name}のゴール', scSaved: 'セーブ！', scTackle: 'タックル！', scSteal: 'ボール奪取', scRed: '赤チーム', scBlue: '青チーム', scWins: '{name}が試験を突破', scDraw: '引き分け', scFulltime: '試合終了', scStandin: '{name}（仮モデル：リグ未着）', scCaptainP2: 'CPUキャプテン' });
  // v1.47 kickball and the sports team picker
  Object.assign(LOCALIZATION.english, {"bbTapPick": "Tap a player to swap in anyone you want", "dzDanceHere": "Dance here", "bbFewer": "One player fewer", "bbMore": "One more player", "kickball": "Kickball", "kickballCopy": "6 v 6: three innings, real kickball rules plus superpowers.", "kbTitle": "CALAMITY KICKBALL", "kbSub": "6 v 6", "kbProto": "3 innings · 3 outs · 3 strikes (a foul counts as one) · 4 balls is a walk", "kbRules": "6 v 6, three innings, you kick first. Three strikes is an out (a foul counts as a strike), four balls is a walk, three outs and you switch. You are out if they catch your kick in the air, get the ball to the base before you, tag you, or hit you with the ball between bases. Over the fence is a home run. Seven runs ends a turn. Tied? Up to two extra innings.", "kbControls": "Kicking: A / D step sideways, hold J to load up, let go when the ball reaches the ring · let go early and it goes left, late and it goes right · hold W to kick it high, S to keep it low · Running: J run to the next base, K go back · Pitching: A / D aim, hold J for speed, K changes the pitch · Fielding: WASD run, J throw to the base you point at (right 1st, up 2nd, left 3rd, down home), K throw at the runner, Q switch player · E superpower (kick, pitch, run or field) · R transform · Esc pause", "kbHtpPad": "Kicking: left stick step and aim, hold {a}, let go when the ball reaches the ring · Running: {a} next base, {x} go back · Pitching: left stick aim, hold {a}, {x} changes the pitch · Fielding: left stick run, {a} throw to the base you point at, {x} throw at the runner, {lb} switch player · {m} pause", "kbHtpTouch": "Kicking: stick to step and aim, hold ACTION, let go when the ball reaches the ring · Running: ACTION next base, SKILL go back · Pitching: stick to aim, hold ACTION, SKILL changes the pitch · Fielding: stick to run, ACTION throws to the base you point at, SKILL throws at the runner, SWITCH changes player · II to pause", "kbTop": "TOP {n}", "kbBottom": "BOTTOM {n}", "kbOuts": "OUTS", "kbStrikes": "STRIKES", "kbBallsC": "BALLS", "kbOut": "OUT!", "kbStrike": "STRIKE {n}", "kbStrikeout": "STRUCK OUT!", "kbBall": "BALL {n}", "kbWalk": "WALK", "kbFoul": "FOUL", "kbHomer": "HOME RUN!", "kbGrand": "GRAND SLAM!", "kbCaught": "CAUGHT!", "kbForce": "OUT AT {b}!", "kbTag": "TAGGED OUT!", "kbPeg": "PEGGED!", "kbRun": "{name} SCORES!", "kbPerfect": "PERFECT!", "kbEarly": "EARLY", "kbLate": "LATE", "kbMiss": "MISSED!", "kbChange": "SWITCH SIDES", "kbYouKick": "YOU KICK", "kbYouField": "YOU FIELD", "kbB1": "1ST", "kbB2": "2ND", "kbB3": "3RD", "kbB4": "HOME", "kbStraight": "STRAIGHT", "kbCurve": "CURVE", "kbBounce": "BOUNCER", "kbExtra": "EXTRA INNING", "kbTipKick": "Hold J · let go when the ball reaches the ring", "kbTipRun": "J next base · K go back", "kbTipPitch": "A / D aim · hold J to pitch · K: {p}", "kbTipField": "J throw to a base · K throw at the runner", "kbTipKickT": "Hold ACTION · let go when the ball reaches the ring", "kbTipRunT": "ACTION next base · SKILL go back", "kbTipPitchT": "Aim with the stick · hold ACTION to pitch · SKILL: {p}", "kbTipFieldT": "ACTION throw to a base · SKILL throw at the runner"});
  Object.assign(LOCALIZATION.spanish, {"bbTapPick": "Toca a un jugador para cambiarlo por quien quieras", "dzDanceHere": "Bailar aquí", "bbFewer": "Un jugador menos", "bbMore": "Un jugador más", "kickball": "Kickball", "kickballCopy": "6 contra 6: tres entradas, reglas reales de kickball y superpoderes.", "kbTitle": "KICKBALL CALAMITY", "kbSub": "6 contra 6", "kbProto": "3 entradas · 3 outs · 3 strikes (el foul cuenta) · 4 bolas es base", "kbRules": "6 contra 6, tres entradas, tú pateas primero. Tres strikes es un out (el foul cuenta como strike), cuatro bolas dan base y con tres outs se cambia de lado. Quedas fuera si atrapan tu patada en el aire, si el balón llega a la base antes que tú, si te tocan o si te dan con el balón entre bases. Por encima de la valla es jonrón. Siete carreras terminan el turno. ¿Empate? Hasta dos entradas extra.", "kbControls": "Patear: A / D moverse de lado, mantén J para cargar y suelta cuando el balón llegue al aro · si sueltas pronto va a la izquierda, tarde a la derecha · mantén W para patear alto, S para raso · Correr: J a la siguiente base, K volver · Lanzar: A / D apuntar, mantén J para la velocidad, K cambia el lanzamiento · Defender: WASD correr, J lanzar a la base que señales (derecha 1.ª, arriba 2.ª, izquierda 3.ª, abajo home), K lanzar al corredor, Q cambiar de jugador · E superpoder · R transformarse · Esc pausa", "kbHtpPad": "Patear: stick izquierdo moverse y apuntar, mantén {a} y suelta cuando el balón llegue al aro · Correr: {a} siguiente base, {x} volver · Lanzar: stick apuntar, mantén {a}, {x} cambia el lanzamiento · Defender: stick correr, {a} lanzar a la base que señales, {x} lanzar al corredor, {lb} cambiar de jugador · {m} pausa", "kbHtpTouch": "Patear: stick para moverte y apuntar, mantén ACTION y suelta cuando el balón llegue al aro · Correr: ACTION siguiente base, SKILL volver · Lanzar: stick para apuntar, mantén ACTION, SKILL cambia el lanzamiento · Defender: stick para correr, ACTION lanza a la base que señales, SKILL lanza al corredor, SWITCH cambia de jugador · II pausa", "kbTop": "ALTA {n}", "kbBottom": "BAJA {n}", "kbOuts": "OUTS", "kbStrikes": "STRIKES", "kbBallsC": "BOLAS", "kbOut": "¡OUT!", "kbStrike": "STRIKE {n}", "kbStrikeout": "¡PONCHADO!", "kbBall": "BOLA {n}", "kbWalk": "BASE POR BOLAS", "kbFoul": "FOUL", "kbHomer": "¡JONRÓN!", "kbGrand": "¡GRAND SLAM!", "kbCaught": "¡ATRAPADA!", "kbForce": "¡OUT EN {b}!", "kbTag": "¡TOCADO!", "kbPeg": "¡LE DIO!", "kbRun": "¡ANOTA {name}!", "kbPerfect": "¡PERFECTO!", "kbEarly": "PRONTO", "kbLate": "TARDE", "kbMiss": "¡FALLÓ!", "kbChange": "CAMBIO DE LADO", "kbYouKick": "TE TOCA PATEAR", "kbYouField": "TE TOCA DEFENDER", "kbB1": "1.ª", "kbB2": "2.ª", "kbB3": "3.ª", "kbB4": "HOME", "kbStraight": "RECTA", "kbCurve": "CURVA", "kbBounce": "BOTE", "kbExtra": "ENTRADA EXTRA", "kbTipKick": "Mantén J · suelta cuando el balón llegue al aro", "kbTipRun": "J siguiente base · K volver", "kbTipPitch": "A / D apuntar · mantén J para lanzar · K: {p}", "kbTipField": "J lanzar a una base · K lanzar al corredor", "kbTipKickT": "Mantén ACTION · suelta cuando el balón llegue al aro", "kbTipRunT": "ACTION siguiente base · SKILL volver", "kbTipPitchT": "Apunta con el stick · mantén ACTION para lanzar · SKILL: {p}", "kbTipFieldT": "ACTION lanza a una base · SKILL lanza al corredor"});
  Object.assign(LOCALIZATION.japanese, {"bbTapPick": "選手をタップすると、好きなキャラに変えられます", "dzDanceHere": "ここで踊る", "bbFewer": "1人減らす", "bbMore": "1人増やす", "kickball": "キックボール", "kickballCopy": "6対6・3イニング。本物のキックボールのルールに超能力をプラス。", "kbTitle": "カラミティ・キックボール", "kbSub": "6対6", "kbProto": "3イニング・3アウトで交代・3ストライクでアウト（ファウルも1つ）・4ボールで出塁", "kbRules": "6対6、3イニング。あなたが先攻。3ストライクでアウト（ファウルもストライク）、4ボールで出塁、3アウトで攻守交代。蹴ったボールをノーバウンドで捕られる、ベースに着く前にボールが届く、タッチされる、塁間でボールを当てられるとアウト。フェンスを越えればホームラン。7点で攻撃終了。同点なら最大2回の延長。", "kbControls": "キック：A / D で左右に移動、J 長押しでため、ボールが輪に来たら離す · 早いと左、遅いと右へ飛ぶ · W で高く、S で低く · 走塁：J 次の塁へ、K 戻る · 投球：A / D で狙い、J 長押しで球速、K で球種変更 · 守備：WASD 移動、J 向けた方向の塁へ送球（右＝1塁、上＝2塁、左＝3塁、下＝ホーム）、K ランナーに当てる、Q 選手切り替え · E 必殺 · R 変身 · Esc ポーズ", "kbHtpPad": "キック：左スティックで移動と狙い、{a} 長押し、ボールが輪に来たら離す · 走塁：{a} 次の塁へ、{x} 戻る · 投球：左スティックで狙い、{a} 長押し、{x} で球種変更 · 守備：左スティックで移動、{a} 向けた塁へ送球、{x} ランナーに当てる、{lb} 選手切り替え · {m} ポーズ", "kbHtpTouch": "キック：スティックで移動と狙い、ACTION 長押し、ボールが輪に来たら離す · 走塁：ACTION 次の塁へ、SKILL 戻る · 投球：スティックで狙い、ACTION 長押し、SKILL で球種変更 · 守備：スティックで移動、ACTION 向けた塁へ送球、SKILL ランナーに当てる、SWITCH 選手切り替え · II でポーズ", "kbTop": "{n}回表", "kbBottom": "{n}回裏", "kbOuts": "アウト", "kbStrikes": "ストライク", "kbBallsC": "ボール", "kbOut": "アウト！", "kbStrike": "ストライク{n}", "kbStrikeout": "三振！", "kbBall": "ボール{n}", "kbWalk": "フォアボール", "kbFoul": "ファウル", "kbHomer": "ホームラン！", "kbGrand": "満塁ホームラン！", "kbCaught": "キャッチ！", "kbForce": "{b}アウト！", "kbTag": "タッチアウト！", "kbPeg": "命中アウト！", "kbRun": "{name} 生還！", "kbPerfect": "パーフェクト！", "kbEarly": "早い", "kbLate": "遅い", "kbMiss": "空振り！", "kbChange": "攻守交代", "kbYouKick": "あなたの攻撃", "kbYouField": "あなたの守備", "kbB1": "1塁", "kbB2": "2塁", "kbB3": "3塁", "kbB4": "ホーム", "kbStraight": "ストレート", "kbCurve": "カーブ", "kbBounce": "バウンド", "kbExtra": "延長戦", "kbTipKick": "J 長押し · ボールが輪に来たら離す", "kbTipRun": "J 次の塁へ · K 戻る", "kbTipPitch": "A / D で狙い · J 長押しで投球 · K：{p}", "kbTipField": "J 塁へ送球 · K ランナーに当てる", "kbTipKickT": "ACTION 長押し · ボールが輪に来たら離す", "kbTipRunT": "ACTION 次の塁へ · SKILL 戻る", "kbTipPitchT": "スティックで狙い · ACTION 長押しで投球 · SKILL：{p}", "kbTipFieldT": "ACTION 塁へ送球 · SKILL ランナーに当てる"});
  Object.assign(LOCALIZATION.english, { cam: 'Camera', cam_broadcast: 'Broadcast', cam_bird: 'Bird\'s-eye', cam_close: 'Close-up', cam_pov: 'POV', camKey: 'C camera view · drag or [ ] to pan around · scroll or - = to zoom · V to reset', camTouch: 'Camera button (top left) changes the view · drag the court to pan around · pinch to zoom · double tap to reset', camPad: 'View button changes the camera · right stick pans around · press it to reset', boardTitle: 'SCOREBOARD', boardEnterName: 'Enter your name', boardSave: 'Save', boardSkip: 'Skip', boardClose: 'Close', boardRank: '#', boardName: 'Name', boardScore: 'Score', boardDetail: 'Match', boardEmpty: 'No scores yet. Be the first.', board_basketball: 'Basketball', board_tennis: 'Tennis · Badge Trials', board_soccer: 'Soccer', board_tournament: 'Tournament', scoreboards: 'Scoreboards', howToPlay: 'How to Play', htpRules: 'Rules', htpKeyboard: 'Keyboard', htpPad: 'Controller', htpTouch: 'Touch', tourStages: '{n} stages', bbHtpPad: 'Left stick move · {rb} drive · {a} hold and release to shoot (defense: contest) · {x} crossover (defense: steal) · {lb} pass (defense: switch player) · {m} pause', bbHtpTouch: 'Stick to move · ACTION = shoot / contest · SKILL = crossover / steal · PASS = pass / switch player · SPRINT to drive · II to pause', tnHtpPad: 'Left stick move · {rb} sprint · {a} swing (stick aims) · {x} lob · serve: {a} toss, {a} again at the top · {m} pause', tnHtpTouch: 'Stick to move and aim · ACTION = swing / serve · SKILL = lob · SPRINT · II to pause' });
  Object.assign(LOCALIZATION.spanish, { cam: 'Cámara', cam_broadcast: 'Transmisión', cam_bird: 'Vista aérea', cam_close: 'Primer plano', cam_pov: 'Primera persona', camKey: 'C cambiar cámara · arrastra o [ ] para girar la vista · rueda o - = para zoom · V para restablecer', camTouch: 'El botón de cámara (arriba a la izquierda) cambia la vista · arrastra la cancha para girar · pellizca para zoom · doble toque para restablecer', camPad: 'Botón View cambia la cámara · stick derecho gira la vista · púlsalo para restablecer', boardTitle: 'MARCADOR', boardEnterName: 'Escribe tu nombre', boardSave: 'Guardar', boardSkip: 'Omitir', boardClose: 'Cerrar', boardRank: '#', boardName: 'Nombre', boardScore: 'Puntos', boardDetail: 'Partido', boardEmpty: 'Aún no hay puntuaciones. Sé el primero.', board_basketball: 'Baloncesto', board_tennis: 'Tenis · Pruebas de Insignia', board_soccer: 'Fútbol', board_tournament: 'Torneo', scoreboards: 'Marcadores', howToPlay: 'Cómo jugar', htpRules: 'Reglas', htpKeyboard: 'Teclado', htpPad: 'Mando', htpTouch: 'Táctil', tourStages: '{n} etapas', bbHtpPad: 'Stick izquierdo mover · {rb} penetrar · {a} mantén y suelta para tirar (defensa: tapar) · {x} cruce (defensa: robar) · {lb} pasar (defensa: cambiar de jugador) · {m} pausa', bbHtpTouch: 'Stick para mover · ACTION = tirar / tapar · SKILL = cruce / robo · PASS = pasar / cambiar de jugador · SPRINT para penetrar · II pausa', tnHtpPad: 'Stick izquierdo mover · {rb} correr · {a} golpear (el stick apunta) · {x} globo · saque: {a} lanzar, {a} otra vez arriba · {m} pausa', tnHtpTouch: 'Stick para mover y apuntar · ACTION = golpear / sacar · SKILL = globo · SPRINT · II pausa' });
  Object.assign(LOCALIZATION.japanese, { cam: 'カメラ', cam_broadcast: '中継', cam_bird: '真上', cam_close: 'クローズアップ', cam_pov: '一人称', camKey: 'C カメラ切り替え・ドラッグか [ ] で視点回転・ホイールか - = でズーム・V でリセット', camTouch: '左上のカメラボタンで視点切り替え・コートをドラッグで回転・ピンチでズーム・ダブルタップでリセット', camPad: 'View ボタンでカメラ切り替え・右スティックで回転・押し込みでリセット', boardTitle: 'スコアボード', boardEnterName: '名前を入力', boardSave: '保存', boardSkip: 'スキップ', boardClose: '閉じる', boardRank: '順位', boardName: '名前', boardScore: 'スコア', boardDetail: '試合', boardEmpty: 'まだ記録がありません。', board_basketball: 'バスケットボール', board_tennis: 'テニス・バッジ試験', board_soccer: 'サッカー', board_tournament: 'トーナメント', scoreboards: 'スコアボード', howToPlay: '遊び方', htpRules: 'ルール', htpKeyboard: 'キーボード', htpPad: 'コントローラー', htpTouch: 'タッチ', tourStages: '{n}ステージ', bbHtpPad: '左スティック 移動・{rb} ドライブ・{a} 長押しして離すとシュート（守備: チェック）・{x} クロスオーバー（守備: スティール）・{lb} パス（守備: 選手切り替え）・{m} ポーズ', bbHtpTouch: 'スティックで移動・ACTION シュート／チェック・SKILL クロスオーバー／スティール・PASS パス／選手切り替え・SPRINT ドライブ・II ポーズ', tnHtpPad: '左スティック 移動・{rb} ダッシュ・{a} スイング（スティックで狙う）・{x} ロブ・サーブ：{a} でトス、頂点で {a}・{m} ポーズ', tnHtpTouch: 'スティックで移動と狙い・ACTION スイング／サーブ・SKILL ロブ・SPRINT・II ポーズ' });
  if (window.CWBoards) window.CWBoards.setTranslator(k => t(k));
  function padGlyphs() { const g = window.CWGlyph || (k => k.toUpperCase()); return { a: g('a'), b: g('b'), x: g('x'), y: g('y'), rb: g('rb'), lb: g('lb'), m: g('m') }; }
  function tf(key, vars) { return t(key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''); }

  function currentLanguage() {
    return LOCALIZATION[state.settings.language] ? state.settings.language : 'english';
  }

  window.CWText = key => t(key);
  function t(key) {
    const lang = currentLanguage();
    return LOCALIZATION[lang]?.[key] || LOCALIZATION.english[key] || key;
  }

  function setText(selector, text) {
    const el = document.querySelector(selector);
    if (el) el.textContent = text;
  }

  function setAllText(selector, text) {
    document.querySelectorAll(selector).forEach(el => { el.textContent = text; });
  }

  function setLabelPrefix(inputId, text) {
    const input = document.getElementById(inputId);
    const label = input?.closest('label');
    if (!label) return;
    const node = Array.from(label.childNodes).find(n => n.nodeType === Node.TEXT_NODE);
    if (node) node.nodeValue = `${text} `;
  }

  function languageOptionsHtml() {
    return Object.entries(LANGUAGE_LABELS).map(([value, label]) => `<option value="${value}" ${currentLanguage() === value ? 'selected' : ''}>${label}</option>`).join('');
  }

  function syncLanguageSelects() {
    document.querySelectorAll('select.language-select-control').forEach(select => {
      const selected = currentLanguage();
      if (!select.dataset.built) {
        select.innerHTML = languageOptionsHtml();
        select.dataset.built = 'true';
      }
      select.value = selected;
    });
  }

  function wireInlineLanguageSelect(select) {
    if (!select || select.dataset.wired) return;
    select.dataset.wired = 'true';
    select.addEventListener('change', e => setLanguage(e.target.value));
  }


  // v0.50: Ornate main-menu selector support.
  // The main-menu buttons are no longer plain text boxes. Each one is a real button
  // containing a left diamond, stretchable center bar, right ornate arrow tip, and a label.
  function decorateMainMenuButton(btn) {
    if (!btn || btn.querySelector('.menu-selector-frame')) return;
    const labelText = (btn.textContent || '').trim();
    btn.textContent = '';
    const frame = document.createElement('span');
    frame.className = 'menu-selector-frame';
    frame.setAttribute('aria-hidden', 'true');
    frame.innerHTML = '<span class="selector-left"></span><span class="selector-center"></span><span class="selector-right"></span>';
    const label = document.createElement('span');
    label.className = 'menu-label';
    label.textContent = labelText;
    btn.append(frame, label);
  }

  function decorateMainMenuButtons() {
    document.querySelectorAll('.main-menu .main-buttons button').forEach(decorateMainMenuButton);
  }

  function setOrnateMainMenuButtonLabel(btn, label) {
    if (!btn) return;
    decorateMainMenuButton(btn);
    const menuLabel = btn.querySelector('.menu-label');
    if (menuLabel) menuLabel.textContent = label;
    else btn.textContent = label;
  }

  function setLanguage(language) {
    state.settings.language = LOCALIZATION[language] ? language : 'english';
    try { localStorage.setItem('cw.lang', state.settings.language); } catch (e) {}   // v1.07: the language persists
    applyLanguage();
    if (state.screen === 'battleCharacters') renderBattleCharacters();               // new select labels follow it
    if (window.CW3D && window.CW3D.setStrings) window.CW3D.setStrings(engineStrings());
    syncLanguageSelects();
    const note = document.getElementById('languagePlaceholderNote');
    if (note) note.textContent = t('languageNote');
  }

  function applyLanguage() {
    const lang = currentLanguage();
    document.documentElement.lang = LANG_TAGS[lang] || 'en';

    const actionLabels = {
      story: t('storyMode'), 'world-map': t('worldMap'), 'load-game': t('loadGame'), tournament: t('tournament'), pvp: t('battleMode'), training: t('trainingMode'), 'calamity-sports': t('calamitySports'), 'dance-studio': t('danceStudio'), gallery: t('gallery'), extras: t('extras'), options: t('settings'),
      'gallery-characters': t('characters'), 'gallery-stages': t('stages'), 'gallery-cutscenes': t('cutScenes'), 'gallery-extras': t('extras')
    };
    decorateMainMenuButtons();
    Object.entries(actionLabels).forEach(([action, label]) => {
      document.querySelectorAll(`[data-action="${action}"]`).forEach(btn => {
        if (btn.matches('.main-menu .main-buttons button')) setOrnateMainMenuButtonLabel(btn, label);
        else if (btn.matches('.settings-shortcut')) btn.textContent = `⚙ ${t('settings')}`;
        else if (btn.querySelector('strong')) btn.querySelector('strong').textContent = label;
        else btn.textContent = label;
      });
    });

    // Don't overwrite stage select settings button (it's just a gear icon now)
    // setAllText('.settings-shortcut', `⚙ ${t('settings')}`);
    document.querySelectorAll('.back-btn[data-action="back"]').forEach(btn => btn.textContent = `← ${t('mainMenu')}`);
    document.querySelectorAll('.back-btn[data-action="battle-characters"]').forEach(btn => btn.textContent = t('back'));
    // Keep keyboard prompt buttons intact - don't overwrite their kbd elements
    document.querySelectorAll('.back-btn[data-action="stage-back"]').forEach(btn => btn.textContent = `← ${t('battleStage')}`);
    document.querySelectorAll('.back-btn[data-action="story"]').forEach(btn => btn.textContent = `← ${t('storySetup')}`);
    document.querySelectorAll('.back-btn[data-action="extras"]').forEach(btn => btn.textContent = `← ${t('extras')}`);
    setText('#danceBack', `← ${t('calamitySports')}`);
    document.querySelectorAll('.back-btn[data-action="gallery"]').forEach(btn => btn.textContent = `← ${t('gallery')}`);

    setText('.press-start', t('pressEnter'));
    setText('.lore-box h2', t('updatedBattleFlow'));
    setText('.lore-box p', t('battleFlowCopy'));

    setText('#worldMapKicker', t('worldMapKicker'));
    setText('#worldMapTitle', t('worldMap'));
    setText('#worldMapCopy', t('worldMapCopy'));
    setText('#worldMapReadout', t('worldMapReadout'));

    setText('#calamitySportsScreen .kicker', t('miniGames'));
    setText('#calamitySportsScreen h1', t('calamitySports'));
    setText('#calamitySportsScreen .sports-scoreboards', t('scoreboards'));
    setText('#calamitySportsScreen .sports-wrap > p', t('sportsCopy'));
    const sportsCards = document.querySelectorAll('#calamitySportsScreen .sports-card');
    if (sportsCards.length) { try { renderSportsHub(); } catch (e) { /* first paint: the list is defined further down */ } }   // v1.16 cards come from SPORT_LIST

    setText('#loadGameScreen .kicker', t('storyMode'));
    setText('#loadGameScreen h1', t('loadGame'));
    setText('#loadGameScreen .save-wrap > p', t('saveCopy'));

    setText('#characterScreen .roster-panel h1', t('characterRoster'));
    setText('#characterScreen .roster-panel .sub', t('rosterSub'));

    setText('#pvpScreen .kicker', t('battleMode'));
    setText('#pvpScreen h1', t('battleSetupTitle'));
    setText('#pvpScreen .battle-mode-card > p', t('battleSetupCopy'));
    const pvpPanels = document.querySelectorAll('#pvpScreen .compact-panel h2');
    if (pvpPanels[0]) pvpPanels[0].textContent = t('opponent');
    if (pvpPanels[1]) pvpPanels[1].textContent = t('battleFormat');
    if (pvpPanels[2]) pvpPanels[2].textContent = t('cpuDifficulty');
    const modeBtns = document.querySelectorAll('#battleModeButtons button');
    if (modeBtns[0]) modeBtns[0].textContent = t('playerVsPlayer');
    if (modeBtns[1]) modeBtns[1].textContent = t('playerVsCpu');
    if (modeBtns[2]) modeBtns[2].textContent = t('cpuVsCpu');
    const teamRows = document.querySelectorAll('#pvpScreen .team-size-row span');
    if (teamRows[0]) teamRows[0].textContent = t('p1Fighters');
    if (teamRows[1]) teamRows[1].textContent = t('p2Fighters');
    const nextButton = document.querySelector('[data-action="battle-open-select"] strong');
    if (nextButton) nextButton.textContent = t('continueCharacterSelect');

    // Title shows the live pick ("PLAYER 1 • RAI") instead of a generic "Choose Fighters" heading
    try { if (document.getElementById('battleP1Preview')) updateBattlePrimaryPreview(); } catch (e) {}
    setText('#battleRosterTitle', t('pickPlayer1'));
    setText('#randomP1', t('randomP1'));
    setText('#randomP2', t('randomP2'));
    setText('#randomBoth', t('randomBoth'));
    labelContinue();

    setText('#stageSelectScreen h1', t('battleStageSelect'));
    setText('#stageSetupCopy', t('stageSetupCopy'));
    setText('#stageSelectScreen .stage-help', t('stageHelp'));
    // Don't overwrite keyboard prompt buttons - they have kbd elements
    // setText('#randomStage', t('random'));
    // setText('#startConfiguredBattle', t('continue'));

    setText('#readyTitle', t('ready'));
    setText('.ready-subcopy', t('readySubcopy'));
    setText('.ready-team-p1 h2', t('player1'));
    setText('.ready-team-p2 h2', t('player2'));

    setText('#galleryScreen .kicker', t('gallery').toUpperCase());
    setText('#galleryScreen h1', t('gallery'));
    setText('#galleryScreen .gallery-hub-wrap > p', t('galleryCopy'));
    const galleryCards = document.querySelectorAll('#galleryScreen .gallery-hub-grid button');
    const galleryKeys = [['characters','galleryCharactersCopy'],['stages','galleryStagesCopy'],['cutScenes','galleryCutscenesCopy'],['extras','galleryExtrasCopy']];
    galleryCards.forEach((card, i) => { const keys = galleryKeys[i]; if (!keys) return; card.querySelector('strong').textContent = t(keys[0]); card.querySelector('span').textContent = t(keys[1]); });
    setText('#stageGalleryScreen h1', t('stageGallery'));
    document.querySelectorAll('#extrasScreen [data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });   // v1.23 Extras & Credits headings
    setText('#stageGalleryScreen > p', t('stageGalleryCopy'));

    setText('#optionsScreen h1', t('settingsTitle'));
    setLabelPrefix('toggleDebug', t('showHitboxes'));
    setLabelPrefix('toggleAssist', t('storyAssistHints'));
    setLabelPrefix('toggleMenuMute', t('muteMenuSounds'));
    setLabelPrefix('toggleAnnouncerVoice', t('announcerVoice'));
    setLabelPrefix('gameVolumeSlider', t('gameVolume'));
    setText('.round-time-setting h2', t('roundTimeTitle'));
    setText('.round-time-setting .settings-note', t('roundTimeNote'));
    setText('#roundMinDown', t('minDown'));
    setText('#roundMinUp', t('minUp'));
    setText('#roundSecDown', t('secDown'));
    setText('#roundSecUp', t('secUp'));
    setText('.health-layer-setting h2', t('healthBarsTitle'));
    setText('.health-layer-setting .settings-note', t('healthBarsNote'));
    const layerSpans = document.querySelectorAll('.health-layer-row span');
    if (layerSpans[0]) layerSpans[0].textContent = t('player1');
    if (layerSpans[1]) layerSpans[1].textContent = t('player2Cpu');
    setLabelPrefix('languageSelect', t('language'));
    setText('#languagePlaceholderNote', t('languageNote'));
    setLabelPrefix('handicapSelect', t('handicap'));
    const handicap = document.getElementById('handicapSelect');
    if (handicap) {
      const labels = [t('off'), `${t('player1')} +25% HP`, `${t('player2Cpu')} +25% HP`, `${t('player1')} -25% HP`, `${t('player2Cpu')} -25% HP`];
      Array.from(handicap.options).forEach((opt, i) => { if (labels[i]) opt.textContent = labels[i]; });
    }

    setText('#storySetupScreen .kicker', t('storySetup'));
    setText('#storySetupScreen h1', t('storyMode'));
    setText('#storySetupScreen .mode-card > p', t('storySetupCopy'));
    setText('#storySetupScreen .difficulty-panel h2', t('storyDifficulty'));
    const storyModeButtons = document.querySelectorAll('#storySetupScreen .mode-buttons button');
    if (storyModeButtons[0]) { storyModeButtons[0].querySelector('strong').textContent = t('startFullStory'); }
    if (storyModeButtons[1]) { storyModeButtons[1].querySelector('strong').textContent = t('missionSelect'); storyModeButtons[1].querySelector('span').textContent = t('missionSelectCopy'); }
    setText('#missionScreen .kicker', t('storyMode'));
    setText('#missionScreen h1', t('missionSelect'));

    setText('#continueStory', t('continue'));
    setText('#skipToFight', t('fight'));
    setText('#openSaveSlots', t('loadGame').replace(/^Load|^Cargar|^ロードゲーム$/, t('loadGame')));

    setText('#gameOverScreen .kicker', t('storyModeDefeat'));
    setText('#gameOverScreen h1', t('gameOver'));
    setText('#retryStoryBattle', t('retryBattle'));
    setText('#loadStoryCheckpoint', t('loadCheckpoint'));
    setText('#gameOverMainMenu', t('mainMenu'));
    setText('#gameOverScreen p', t('gameOverHelp'));

    setText('#matchOverOverlay .kicker', t('matchOver'));
    setText('#matchOverSubtitle', state.results ? resultsSubtitle() : t('chooseNext')); if (state.results) setText('#matchOverTitle', resultsTitle());
    setText('#matchRematch', t('rematch'));
    document.querySelectorAll('.cw-hints [data-hint]').forEach(b => { const key = { confirm: 'hintConfirm', back: 'hintBack', random: 'hintRandom', options: 'hintOptions' }[b.dataset.hint]; if (!key) return; const tn = [...b.childNodes].reverse().find(n => n.nodeType === 3); if (tn) tn.textContent = t(key); });
    setText('#matchContinueStory', t('continueStory') || 'Continue Story');
    setText('#matchCharacterSelect', t('characterSelect'));
    setText('#matchMainMenu', t('mainMenu'));

    setText('#pauseOverlay .kicker', t('paused'));
    setText('#pauseOverlay h2', t('fightPaused'));
    setText('#pauseResume', t('resume'));
    setText('#pauseSettings', t('settings'));
    setText('#pauseMoveList', t('moveList'));
    setText('#pauseMainMenu', t('mainMenu'));

    document.querySelectorAll('.player-label').forEach((el, i) => { el.textContent = i === 0 ? t('player1').toUpperCase() : t('player2').toUpperCase(); });
    syncLanguageSelects();
    refreshDifficultyUI(false);
  }


  function difficultyLabel(key) {
    const labels = { easy: t('easy'), normal: t('normal'), hard: t('hard'), extreme: t('extreme'), crazy: 'Crazy ahh mf' };
    return labels[key] || labels.normal;
  }

  function difficultyDesc(key) {
    const descs = { easy: t('easyDesc'), normal: t('normalDesc'), hard: t('hardDesc'), extreme: t('extremeDesc'), crazy: t('crazyDesc') };
    return descs[key] || descs.normal;
  }

  function trainingDummyBehaviorLabel(key = state.settings.trainingDummyBehavior) {
    return ({ idle: 'Idle', block: 'Block', attack: 'Attack' })[key] || 'Idle';
  }

  function applyTrainingDummyDifficulty(fighter) {
    if (!fighter) return;
    const behavior = state.settings.trainingDummyBehavior || 'idle';
    const diffKey = state.settings.trainingDummyDifficulty || 'normal';
    const diff = difficultySettings[diffKey] || difficultySettings.normal;
    fighter.isTrainingDummy = true;
    fighter.dummyBehavior = behavior;
    fighter.dummyDifficulty = diffKey;
    fighter.name = trainingDummyDisplayName();
    fighter.id = 'dummy';
    fighter.c = { ...fighter.c, name: trainingDummyDisplayName(), color: trainingDummyColor() };
    fighter.isAI = behavior === 'attack';
    fighter.guard = behavior === 'block';
    fighter.aiAggression = diff.aiAggression;
    fighter.aiGuard = behavior === 'block' ? 1 : diff.aiGuard;
    fighter.aiSpecial = diff.aiSpecial;
    fighter.aiCooldownMin = diff.aiCooldownMin;
    fighter.aiCooldownMax = diff.aiCooldownMax;
    fighter.aiMovement = behavior === 'attack' ? diff.aiMovement : 0;
    fighter.damageMod = behavior === 'attack' ? Math.max(.35, diff.enemyDamage || 1) : 0;
  }

  function applyTrainingDummySettingsLive() {
    const f = state.fight;
    if (!f || !f.training) return;
    const dummy = f.team2?.[0] || f.p2;
    applyTrainingDummyDifficulty(dummy);
    if (dummy) {
      dummy.hp = dummy.maxHp;
      dummy.meter = dummy.maxMeter;
      dummy.dead = false;
      dummy.attackTimer = 0;
      dummy.attackKind = null;
      dummy.hitCooldown = 0;
      dummy.x = Math.max(dummy.x, 640);
      dummy.facing = -1;
    }
    f.p2 = dummy;
    updateFightNames();
    updateRoundSplash();
    const modeHint = document.getElementById('modeHint');
    if (modeHint) modeHint.textContent = `TRAINING: ${trainingDummyDisplayName()} · ${trainingDummyBehaviorLabel()}${state.settings.trainingDummyBehavior === 'attack' ? ` · CPU ${difficultyLabel(state.settings.trainingDummyDifficulty)}` : ''} · Q/E switch · R reset`;
  }

  function wireTrainingDummyPauseControls() {
    const typeSelect = document.getElementById('trainingDummyTypeSelect');
    const behaviorSelect = document.getElementById('trainingDummyBehaviorSelect');
    const difficultySelect = document.getElementById('trainingDummyDifficultySelect');
    const difficultyRow = document.getElementById('trainingDummyDifficultyRow');
    const status = document.getElementById('trainingDummySettingsStatus');
    const sync = () => {
      if (typeSelect) state.settings.trainingDummyType = trainingDummyType(typeSelect.value);
      if (behaviorSelect) state.settings.trainingDummyBehavior = ['idle','block','attack'].includes(behaviorSelect.value) ? behaviorSelect.value : 'idle';
      if (difficultySelect) state.settings.trainingDummyDifficulty = ['easy','normal','hard','extreme','crazy'].includes(difficultySelect.value) ? difficultySelect.value : 'normal';
      if (difficultyRow) difficultyRow.classList.toggle('muted-row', state.settings.trainingDummyBehavior !== 'attack');
      if (difficultySelect) difficultySelect.disabled = state.settings.trainingDummyBehavior !== 'attack';
      applyTrainingDummySettingsLive();
      if (status) status.textContent = `${trainingDummyDisplayName()} · ${trainingDummyBehaviorLabel()}${state.settings.trainingDummyBehavior === 'attack' ? ` · CPU ${difficultyLabel(state.settings.trainingDummyDifficulty)}` : ''}`;
    };
    [typeSelect, behaviorSelect, difficultySelect].forEach(el => el?.addEventListener('change', sync));
    sync();
  }

  function refreshDifficultyUI(updateLanguage = true) {
    const storyCopy = document.getElementById('storyDifficultyText');
    const cpuCopy = document.getElementById('cpuDifficultyText');
    if (storyCopy) storyCopy.textContent = difficultyDesc(state.storyDifficulty);
    const storySelected = document.getElementById('storyDifficultySelected');
    if (storySelected) storySelected.textContent = `${t('selectedDifficulty')}: ${difficultyLabel(state.storyDifficulty)}`;
    if (cpuCopy) cpuCopy.textContent = difficultyDesc(state.cpuDifficulty);
    document.querySelectorAll('#storyDifficultyButtons button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.difficulty === state.storyDifficulty);
      btn.textContent = difficultyLabel(btn.dataset.difficulty);
    });
    document.querySelectorAll('#cpuDifficultyButtons button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.difficulty === state.cpuDifficulty);
      btn.textContent = difficultyLabel(btn.dataset.difficulty);
    });
  }

  const characters = {
    rai: { name: 'RAI', role: 'Heir of Two Storms', age: 12, style: 'MMA / Mimicry', color: '#d2202f', bio: 'A reckless young warrior carrying legacy, discipline, and the pressure of a bloodline he barely understands.', stats: [84, 88, 62, 78, 86], hp: 112, speed: 4.45, power: 1.08, special: 'Bakuhatsu Infinite' },
    shanti: { name: 'SHANTI', role: 'Forceful Guardian', age: 15, style: 'Kenpo / Salon', color: '#ff3aa5', bio: 'Sharp-tongued and fiercely protective. Her pink energy excels at pressure, reversals, and crowd control.', stats: [74, 78, 62, 76, 86], hp: 105, speed: 4.0, power: 1.06, special: "Dura's Breath" },
    nico: { name: 'NICO', role: 'A-Class Mercenary', age: 12, style: 'Capoeira / Cancel', color: '#1689ff', bio: 'Fast, suspicious, and loyal once trust is earned. He does not flinch, even against fear itself.', stats: [82, 94, 56, 86, 72], hp: 106, speed: 4.85, power: 1.04, special: 'Bathynomous Slice' },
    adrian: { name: 'ADRIAN', role: 'Shadow Warrior', age: 21, style: 'Kenpo / Tortoise', color: '#7e43ff', bio: 'Disciplined master and mission gatekeeper. Calm, surgical, and impossible to read.', stats: [83, 72, 70, 93, 81], hp: 125, speed: 3.8, power: 1.12, special: 'Tortoise' },
    malachai: { name: 'MALACHAI', role: 'Protector', age: 36, style: 'Wing Chun / Sync', color: '#d9bc7b', bio: 'A warrior, protector, and hero whose shadow hangs over Rai’s path.', stats: [92, 65, 86, 80, 90], hp: 140, speed: 3.4, power: 1.25, special: 'Sync' },
    diego: { name: 'DIEGO', role: 'Dragon Knight', age: 12, style: 'Moraingy / Telekinesis', color: '#7c39ff', bio: 'Forged by loss and driven by rage. His darkness is power, prison, and shield all at once.', stats: [86, 78, 72, 76, 92], hp: 120, speed: 4.05, power: 1.18, special: 'Dark Esplanade' },
    mani: { name: 'MANI', role: 'Dragon Knight', age: 11, style: 'Sword / Dispel', color: '#42d8ff', bio: 'Disciplined, mission-first, and brutally focused. Her wind Kan turns precision into pressure.', stats: [76, 86, 70, 88, 78], hp: 112, speed: 4.35, power: 1.04, special: 'Dispel' },
    rikku: { name: 'RIKKU', role: 'Assassin', age: 12, style: 'Tantō / Facsimile', color: '#d69c45', bio: 'An assassin hired to observe Rai. Deadpan, dangerous, and much softer than she wants anyone to know.', stats: [78, 92, 50, 88, 68], hp: 98, speed: 4.9, power: 1.0, special: 'Facsimile' },
    akila: { name: 'AKILA', role: 'Sleeping God?', age: 11, style: 'Jeet Kun Do / Kani Master', color: '#e5a142', bio: 'Acts sleepy, snack-obsessed, and unserious on purpose. That is misdirection: nobody has seen how strong he really is.', stats: [98, 99, 94, 100, 97], hp: 145, speed: 5.05, power: 1.32, special: 'Flowing Sun Strike', hiddenGod: true },
    akira: { name: 'AKIRA', role: 'White Storm', age: 16, style: 'Kickboxing Champion', color: '#59a7ff', bio: 'The undefeated world youth champion. He moves like a storm and treats impossible exams like warm-ups.', stats: [92, 96, 78, 94, 90], hp: 135, speed: 4.95, power: 1.28, special: 'Bakuhatsu: Concentrate' },
    shinichi: { name: 'SHINICHI TEN’NO', role: 'Ten’no Heir', age: 14, style: 'Kung Fu / Sword', color: '#a98cff', bio: 'Disciplined, cold, and burdened by clan legacy. He wants answers from Rai, whether Rai has them or not.', stats: [84, 86, 72, 90, 78], hp: 118, speed: 4.35, power: 1.1, special: 'Shadow Sweep' },
    yuta: { name: 'YUTA TEN’NO', role: 'Exam Entrant', age: 12, style: 'Kung Fu / Daggers', color: '#ffd27a', bio: 'A Ten’no fighter with twin daggers and enhanced speed. By the time you see him, he has already cut you.', stats: [74, 96, 56, 70, 74], hp: 102, speed: 4.75, power: 1.0, special: 'Twin Purgatory' },
    daisuke: { name: 'DAISUKE TEN’NO', role: 'Lightning Prodigy', age: 12, style: 'Kung Fu / Multi-Blade Sword', color: '#9fd8ff', bio: 'A Ten’no prodigy who fights with nothing but lightning and martial arts. His bolts are fast enough to answer before you finish moving.', stats: [80, 86, 60, 84, 86], hp: 106, speed: 4.2, power: 1.1, special: 'Light Judgment' },
    michelle: { name: 'MICHELLE', role: 'Hathor Mercenary', age: 15, style: 'Tigress Transformation', color: '#2ec471', bio: 'Nico’s village ally. She is sharp, protective, flirty, and lethal when the mission turns ugly.', stats: [78, 86, 58, 82, 74], hp: 104, speed: 4.5, power: 1.03, special: 'Tigress' },
    miwa: { name: 'MIWA', role: 'Hathor Mercenary', age: 21, style: 'Brazilian Jiu-Jitsu / Saber', color: '#2d5edb', bio: 'A tactical frontline fighter whose wind control slices through fire, pressure, and arrogance.', stats: [82, 82, 72, 92, 78], hp: 115, speed: 4.15, power: 1.08, special: 'Kekku: Fukai' },
    vasta: { name: 'VASTA', role: 'Hathor Mercenary', age: 21, style: 'Ranged Combat / Energy Manipulation', color: '#a755ff', bio: 'A stylish opportunist whose fireballs change concentration, heat, density, and velocity.', stats: [86, 76, 60, 92, 88], hp: 114, speed: 4.0, power: 1.12, special: 'Black Sun' },
    diastre: { name: 'DIASTRE', role: 'The Fear Monger', age: '??', style: 'Valore / Fear', color: '#ff1d24', bio: 'A red-haired monster who leaks fear, breaks wills, and treats strong opponents as entertainment.', stats: [98, 90, 88, 72, 99], hp: 155, speed: 4.45, power: 1.38, special: 'Valore' },
    dante: { name: 'DANTE ARIES', role: 'Warlord of Aries', age: 42, style: 'Brawler / Greatsword', color: '#b87333', bio: 'The warlord of Aries Kingdom.', stats: [98, 62, 98, 82, 99], hp: 170, speed: 3.1, power: 1.42, special: 'Warlord Pressure' },
    nikki: { name: 'NIKKI', role: 'Hathor Mercenary', age: '??', style: 'Blades / Recon', color: '#d24b68', bio: 'A quick-witted Hathor mercenary who lives on speed, recon, and knives.', stats: [74, 90, 54, 84, 70], hp: 102, speed: 4.75, power: 1.0, special: 'Red Flash' },
    baburu: { name: 'BABURU', role: 'Aries Lieutenant', age: '??', style: 'Crimson Blade / Fire', color: '#49c36d', bio: 'An Aries Kingdom lieutenant who leads from the front with fire and a crimson blade.', stats: [84, 66, 82, 70, 86], hp: 128, speed: 3.55, power: 1.16, special: 'Crimson Blade' },
    machai: { name: 'MACHAI', role: 'Storm Strategist', age: 16, style: 'Zero Gravity', color: '#4fa7ff', bio: 'A tactical prodigy tied to the storm bloodline.', stats: [82, 82, 72, 96, 84], hp: 118, speed: 4.1, power: 1.1, special: 'Zero Gravity' },
    mahje: { name: 'MAHJE', role: 'The Qahri', age: 32, style: 'Barriers / Qahr', color: '#b56cff', bio: 'Rai’s aunt. Short, calm, and almost impossible to get through: she walls off the fight with Kani barriers, then ends it with Qahr.', stats: [80, 70, 88, 92, 86], hp: 122, speed: 3.9, power: 1.12, special: 'Domain of Mahje' },
    raijin: { name: 'RAIJIN', role: 'Former Warlord', age: '??', style: 'Foresight', color: '#c8d6ff', bio: 'Elder statesman of the storm bloodline.', stats: [90, 58, 94, 90, 92], hp: 150, speed: 3.25, power: 1.28, special: 'Foresight' },
    esther: { name: 'ESTHER', role: 'Lady of Thunder Court', age: '??', style: 'Thunder / Matriarch', color: '#f2d58a', bio: 'Elegant, controlled, and dangerous.', stats: [78, 72, 82, 92, 84], hp: 124, speed: 3.85, power: 1.08, special: 'Thunder Grace' },
    roger: { name: 'ROGER', role: 'Fortress Bruiser', age: '??', style: 'Spikes and Whips', color: '#b87333', bio: 'A smug fortress enforcer guarding the prisoner wing.', stats: [82, 48, 82, 44, 70], hp: 130, speed: 2.9, power: 1.18, special: 'Wall Breaker' },
    dammo: { name: 'DAMMO', role: 'Fortress Lab Enforcer', age: '30s', style: 'Karate / Overflow 3', color: '#4a1a8a', bio: 'A calm man in a black suit who turns his own shadow into spikes, chains and floods of darkness. One of the fortress’s artificial Overflow users.', stats: [72, 66, 70, 62, 78], hp: 125, speed: 3.2, power: 1.1, special: 'Speed Blitz Barrage' },
    handler: { name: 'TENGANISHA', role: 'Fortress Handler', age: '??', style: 'Body-Part Separation', color: '#111111', bio: 'A fortress elite linked to the captives, able to attack from bizarre angles through detachment.', stats: [76, 66, 70, 88, 92], hp: 128, speed: 3.75, power: 1.15, special: 'Second Tornado' },
    ambusher: { name: 'AMBUSHER', role: 'Masked Soldier', age: '??', style: 'Blade Mob', color: '#34343b', bio: 'Rank-and-file masked enemy.', stats: [48, 42, 40, 32, 25], hp: 80, speed: 2.8, power: .82, special: 'Rush Slash' },
    guard: { name: 'FORTRESS GUARD', role: 'Fortress Soldier', age: '??', style: 'Blade Guard', color: '#3f424d', bio: 'A stronger fortress soldier.', stats: [55, 46, 52, 44, 35], hp: 90, speed: 3.1, power: .9, special: 'Counter Slash' },
    wraith: { name: 'WRAITH', role: 'Shadow Vessel', age: '???', style: 'Drain / Nightmare', color: '#34135c', bio: 'A shadow bound to Diego’s inner world, feeding on hatred, loss, and life force.', stats: [78, 66, 70, 80, 88], hp: 120, speed: 3.8, power: 1.12, special: 'Soul Drain' },
    awar_aries: { name: 'AWAR ARIES', role: 'Rebellion King', age: 12, style: 'Kung Fu / Counter', color: '#8b1c24', bio: 'A rejected prodigy and rebel leader whose defeat changes nothing about the storm coming.', stats: [86, 86, 68, 90, 84], hp: 120, speed: 4.25, power: 1.12, special: 'Perfect Counter' },
    rose: { name: 'ROSE', role: 'Double Agent', age: 16, style: 'Saber / Spycraft', color: '#179b57', bio: 'A decorated warrior and secret agent whose loyalty points where the rebellion tells it to.', stats: [76, 78, 70, 86, 72], hp: 108, speed: 4.0, power: 1.02, special: 'Silent Shield' },
    pierre: { name: 'PIERRE', role: 'Shadow Strategist', age: 13, style: 'Katana / Strategist', color: '#9d1b22', bio: 'Awar’s right hand. Tactical, cold, and always looking three moves ahead.', stats: [74, 76, 62, 94, 70], hp: 105, speed: 3.9, power: 1.0, special: 'Red Line' },
    goro: { name: 'GORO VOSS', role: 'Iron Fortress', age: 18, style: 'Brute / Spiked Club', color: '#8f2424', bio: 'Big, strong, and not the brightest. He swings a spiked club and keeps swinging until something stops moving.', stats: [92, 40, 96, 40, 90], hp: 155, speed: 2.65, power: 1.35, special: 'Club of Judgment' },
    mammon: { name: 'MAMMON', role: 'Iron Ram Commander', age: 34, style: 'Horned Beast / Sword', color: '#9a6a31', bio: 'Dante’s younger brother and commander of the Thirteen Iron Rams.', stats: [92, 46, 96, 68, 94], hp: 160, speed: 2.8, power: 1.36, special: 'Horned Beast' },
    danpen: { name: 'DANPEN', role: 'Shadowbound Duo', age: '???', style: 'Clock / Trap', color: '#4a2577', bio: 'Locked. Two figures draped in shadow whose power is tied to Diego’s past.', stats: [95, 85, 80, 98, 98], hp: 150, speed: 4.2, power: 1.3, special: 'Clock Trap' },
    dummy: { name: 'TRAINING DUMMY', role: 'Practice Target', age: 'N/A', style: 'Training', color: '#777777', bio: 'A non-attacking practice dummy used for move timing, spacing, and special-meter testing.', stats: [0, 0, 100, 0, 0], hp: 999, speed: 0, power: 0, special: 'None' }
  };


  // Canonical / expanded roster aliases for the current game build.
  characters.awar = characters.awar_aries;
  characters.dante_aries = characters.dante;
  characters.dante = characters.dante_aries;
  characters.nox_aries = characters.nox_aries || { name: 'NOX ARIES', role: 'Dark Eclipse', age: '???', style: 'Void / Gravity', color: '#5f28d6', bio: 'An elegant nightmare-form fighter using void pressure and black flame.', stats: [88, 84, 76, 94, 90], hp: 128, speed: 4.18, power: 1.18, special: 'Eclipse Orb' };
  characters.seccla_aries = characters.seccla_aries || { name: 'SECCLA ARIES', role: 'Arcane Commander', age: '???', style: 'Magic / Blade', color: '#d9a545', bio: 'A tactical Aries variant who fights with sigils, blade control, and pressure traps.', stats: [82, 78, 72, 96, 84], hp: 120, speed: 3.95, power: 1.12, special: 'Golden Sigil' };
  characters.tenganisha = characters.tenganisha || { name: 'TENGANISHA', role: 'Fortress Handler', age: '??', style: 'Detachment / Body Split', color: '#111111', bio: 'A fortress elite linked to the captives, able to attack from bizarre angles through detachment.', stats: [76, 66, 70, 88, 92], hp: 128, speed: 3.75, power: 1.15, special: 'Detachment' };
  characters.handler = characters.tenganisha;
  characters.semuda = characters.semuda || { name: 'SEMUDA', role: 'Calamity Witch', age: '??', style: 'Pink Flame / Command', color: '#e92aa4', bio: 'A stylish, dangerous fighter who turns charm and pressure into battlefield control.', stats: [86, 80, 72, 92, 88], hp: 118, speed: 4.1, power: 1.16, special: 'Velvet Calamity' };
  // v1.27 (Aaron): the Kekkushin can be picked as its own teammate in group battles and is the ONLY fighter that may fill
  // more than one slot on a team ("in reality they surround their prey"). Same black body as the Kekkushin training dummy.
  // v1.28.7 (Amber): the training opponent is called by what it is - the Kekkushin is "KEKKUSHIN" on every card, poster and
  // label (the ninja and straw-post dummies keep their own names)
  if (characters.dummy) Object.defineProperty(characters.dummy, 'name', { get: () => trainingDummyDisplayName(), set: () => {}, enumerable: true, configurable: true });
  characters.kekkushin = characters.kekkushin || { name: 'KEKKUSHIN', role: 'Shadow Swarm', age: 'N/A', style: 'Swarm / Shadow', color: '#2ad4ff', bio: 'Shadow creatures that hunt in packs and surround their prey. The only fighter that can fill more than one slot on the same team.', stats: [70, 74, 70, 40, 60], hp: 90, speed: 4.2, power: 0.92, special: 'Surround' };
  const MULTI_PICK = new Set(['kekkushin', 'ambusher', 'guard']);   // v1.28.3 story mooks come in pairs   // fighters allowed in more than one slot of the same team
  characters.danpen_shikake = characters.danpen_shikake || { name: 'DANPEN SHIKAKE', role: 'Shadowbound Duo', age: '???', style: 'Trap / Mechanism', color: '#4a2577', bio: 'Locked. One half of the shadowbound Danpen pair.', stats: [95, 85, 80, 98, 98], hp: 150, speed: 4.2, power: 1.3, special: 'Trap Mechanism' };
  characters.danpen_tokei = characters.danpen_tokei || { name: 'DANPEN TOKEI', role: 'Shadowbound Duo', age: '???', style: 'Clock / Time Snare', color: '#5b2a94', bio: 'Locked. One half of the shadowbound Danpen pair.', stats: [94, 84, 80, 99, 98], hp: 150, speed: 4.2, power: 1.3, special: 'Clock Snare' };
  characters.danpen = characters.danpen_shikake;


  const roster = [
    // Core story row
    'rai', 'nico', 'shanti', 'adrian', 'malachai',
    // Badge Trials / current party row
    'rikku', 'mani', 'diego', 'akila', 'akira',
    // Ten’no / Hathor row
    'shinichi', 'yuta', 'daisuke', 'miwa', 'michelle', 'vasta',
    // Rebellion / Aries row
    'nikki', 'awar_aries', 'rose', 'pierre',
    // Heavy hitters / bosses / special row
    'goro', 'mammon', 'dante_aries', 'diastre',
    // Aries variants / final row
    'nox_aries', 'seccla_aries', 'roger', 'dammo', 'tenganisha', 'baburu',
    'machai', 'mahje', 'raijin', 'semuda', 'kekkushin',   // Esther: story/cutscene character only (Aaron), not on the roster
    // locked future duo
    'danpen_shikake', 'danpen_tokei'
  ];

  const rosterGroups = {
    core: ['rai', 'nico', 'shanti', 'adrian', 'malachai'],
    badge: ['rikku', 'mani', 'diego', 'akila', 'akira', 'shinichi', 'yuta', 'daisuke'],
    hathor: ['miwa', 'michelle', 'vasta', 'nikki'],
    rebellion: ['awar_aries', 'rose', 'pierre'],
    aries: ['goro', 'mammon', 'dante_aries', 'nox_aries', 'seccla_aries', 'baburu'],
    special: ['diastre', 'roger', 'dammo', 'tenganisha', 'machai', 'mahje', 'raijin', 'semuda', 'kekkushin', 'danpen_shikake', 'danpen_tokei']
  };


  const stageOptions = [
    { id: 'forest', name: 'Moonlit Forest Path', tag: 'Forest Trial', desc: 'Clean night-forest arena for early story fights.' },
    { id: 'moonlitRuins', name: 'Moonlit Forest Ruins', tag: 'Labyrinth Woods', desc: 'Ancient forest ruins under the full moon.' },
    { id: 'stoneRuins', name: 'Mystical Stone Ruins', tag: 'Ancient Labyrinth', desc: 'Moonlit runes, ruined walls, and a clean center lane for duels.' },
    { id: 'southernRidge', name: 'Southern Ridge Gate', tag: 'Badge Trials', desc: 'A mountain path beneath the moon, leading toward the next phase.' },
    { id: 'redForest', name: 'Valore Nightmare Forest', tag: 'Fear Monger', desc: 'Corrupted red forest for Diastre and nightmare battles.' },
    { id: 'stoneCorridor', name: 'Stone Wall Labyrinth', tag: 'Badge Trials', desc: 'Blue-lit corridor arena with wind banners.' },
    { id: 'terraPlaza', name: 'Terra Registration Plaza', tag: 'Tournament City', desc: 'The bright city plaza where the Badge Trials begin.' },
    { id: 'badgeTrials', name: 'Badge Trials Tournament Stage', tag: 'Badge Trials', desc: 'The raised stone ring in Terra where the Badge Trials are fought, with the whole city watching.' },
    { id: 'academy', name: 'Kemt Academy Courtyard', tag: 'Training Grounds', desc: 'Daylight practice arena with weapon racks and target posts.' },
    { id: 'airship', name: 'Hovercraft Sky Deck', tag: 'Airship Route', desc: 'Sunset deck battle high above the clouds.' },
    { id: 'darkEsplanade', name: 'Dark Esplanade', tag: 'Inner World', desc: 'Diego’s chained nightmare realm made into a battle arena.' },
    { id: 'courtyard', name: 'Fortress Courtyard', tag: 'Fortress', desc: 'Exterior fortress fight space.' },
    { id: 'hall', name: 'Purple Torch Hall', tag: 'Fortress Interior', desc: 'Interior hall for rescue and handler fights.' },
    { id: 'experimentLab', name: 'Kekku Experiment Lab', tag: 'Memory of Blood', desc: 'Chains, machines, and purple electric arcs.' },
    { id: 'ruinedLab', name: 'Ruined Laboratory Arena', tag: 'Destroyed Lab', desc: 'The aftermath of experiments and rebellion.' },
    { id: 'village', name: 'Hidden Mountain Village', tag: 'Refuge', desc: 'Warm village at twilight beneath the mountains.' },
    { id: 'dojo', name: 'Malachai Manor Ruins', tag: 'Origin', desc: 'The ruined training grounds where Rai’s path begins.' },
    { id: 'finalArena', name: 'Badge Trials Final Arena', tag: 'Zenith Tournament', desc: 'The packed dome arena where the Badge Trials final tournament is decided.' },
    // v1.28.4 from Aaron's manga panels
    { id: 'umoyaRoad', name: 'Umoya Road', tag: 'Recommendation Mission', desc: 'The daylight forest road where Rai and Nico first clash.' },
    { id: 'prisonerWing', name: 'Fortress Prisoner Wing', tag: 'Dammo’s Fortress', desc: 'Chandelier-lit hall of Dammo’s fortress where Nico faces Roger.' },
    { id: 'hallCollapse', name: 'Fortress Hall Collapse', tag: 'Dammo’s Fortress', desc: 'Purple Torch Hall breaking apart around the transformed Dammo.' },
    { id: 'fortressRoof', name: 'Fortress Roof', tag: 'Dammo’s Fortress', desc: 'Rain, purple torches and lightning on top of Dammo’s fortress, where Rai fights him.' },
    { id: 'ariesCity', name: 'Aries City Aftermath', tag: 'Aries Kingdom', desc: 'A night street in the Aries Kingdom, still smoking from the collapse.' },
    { id: 'hathorGrounds', name: 'Kemt Training Grounds', tag: '105 Days', desc: 'The mountain training yard where Raijin, Mahje and Shanti push the boys.' }
  ];
  function randomChoice(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function playableCharacters() {
    return roster.filter(id => !isLockedCharacter(id) && characters[id]);
  }

  function randomCharacter(excludeId = null) {
    const pool = playableCharacters().filter(id => id !== excludeId);
    return randomChoice(pool.length ? pool : playableCharacters());
  }

  function randomStage() {
    return randomChoice(stageOptions).id;
  }

  const SELECT_CARD_OVERRIDES = {
    awar: 'awar_aries',
    dante: 'dante_aries',
    handler: 'tenganisha',
    tenganisha: 'tenganisha',
    danpen: 'danpen_shikake',
    kekkushin: 'training_dummy_kekkushin'   // v1.28 his art lives under the training-dummy name (cutouts, HUD bust, story scenes)
  };

  // v1.01: the game loads 512x768 web copies (~90 KB) of Amber's 1024x1536 card masters (~2.6 MB each, 108 MB in all);
  // tools/make_card_thumbs.py rebuilds them after a card changes
  function selectCardSrc(id) {
    const key = SELECT_CARD_OVERRIDES[id] || id;
    return `./assets/select_cards/web/${key}.webp`;
  }
  // cards whose art has no nameplate of its own get a matching gold plate (every current card has one designed in)
  const CARD_NEEDS_NAMEPLATE = new Set([]);

  function spritePreviewSrc(id, pose='idle') {
    const key = SPRITE_FILE_ALIASES[id] || id;
    return `./assets/sprites/${key}/${key}_${pose}.png`;
  }

  function safeCssUrl(src) {
    return `url("${String(src).replace(/"/g, '%22')}")`;
  }

  const CHARACTER_ALIASES = { awar: 'awar_aries', dante: 'dante_aries', handler: 'tenganisha', danpen: 'danpen_shikake' };
  function canonId(id) {
    return CHARACTER_ALIASES[id] || id;
  }

  // story-only characters: appear in cutscenes, never selectable or used as random / CPU picks (Aaron: Esther is not playable)
  const NON_PLAYABLE = new Set(['esther']);
  function isLockedCharacter(id) {
    return id === 'danpen' || id === 'danpen_shikake' || id === 'danpen_tokei' || NON_PLAYABLE.has(id);
  }


  function clampTeam(team, fallback='rai') {
    const cleaned = (Array.isArray(team) ? team : [fallback]).map(canonId).filter((id, i, all) => characters[id] && !isLockedCharacter(id) && (MULTI_PICK.has(id) || all.indexOf(id) === i));
    if (!cleaned.length) cleaned.push(fallback);
    return cleaned.slice(0, 3);
  }

  function getBattleTeam(side) {
    const key = side === 'p2' ? 'p2Team' : 'p1Team';
    const fallback = side === 'p2' ? 'nico' : 'rai';
    state.battle[key] = clampTeam(state.battle[key], fallback);
    return state.battle[key];
  }

  function setBattleTeam(side, team) {
    const key = side === 'p2' ? 'p2Team' : 'p1Team';
    const fallback = side === 'p2' ? 'nico' : 'rai';
    state.battle[key] = clampTeam(team, fallback);
    state.battle[side] = state.battle[key][0];
  }

  function teamNames(ids) {
    return clampTeam(ids).map(id => characters[id].name).join(' / ');
  }

  function randomTeam(size=1, avoid=[]) {
    const pool = playableCharacters().filter(id => !avoid.includes(id));
    const picks = [];
    const source = pool.length >= size ? pool.slice() : playableCharacters().slice();
    while (picks.length < size && source.length) {
      const pick = randomChoice(source);
      picks.push(pick);
      const idx = source.indexOf(pick);
      if (idx >= 0) source.splice(idx, 1);
    }
    while (picks.length < size) picks.push(randomCharacter());
    return picks.slice(0, 3);
  }

  function setTeamSize(side, size, shouldRender = true) {
    let n = Math.max(1, Math.min(3, Number(size) || 1));
    if (state.battle.type === 'single') n = 1;
    const current = getBattleTeam(side).slice(0, n);
    const avoid = current.slice();
    while (current.length < n) {
      const pick = randomCharacter(avoid[0] || null);
      current.push(pick);
      avoid.push(pick);
    }
    setBattleTeam(side, current);
    state.battle.activeSide = side;
    state.battle.activeSlot = Math.min(state.battle.activeSlot || 0, n - 1);
    if (shouldRender) renderBattleCharacters();
  }

  function activeBattleId() {
    const team = getBattleTeam(state.battle.activeSide);
    state.battle.activeSlot = Math.max(0, Math.min(team.length - 1, state.battle.activeSlot || 0));
    return team[state.battle.activeSlot];
  }

  // v1.28 MISSION 00 (Amber, 2026-12-13): the prologue before Mission 01. Fight 1 is Rai vs one Kekkushin and teaches how
  // to play (tutorial: true). The Kekkushin calls in more: Rai vs three. That fight continues the story either way
  // (loseContinues) - win and you get the extra "still standing" beat, lose and Adrian saves you - and both lead into
  // Adrian talking to Rai, which hands over to Mission 01. Scene text is placeholder wording for Amber / Aaron to replace
  // (draft: true); nothing here adds lore beyond the beats Amber described.
  const PROLOGUE = [
    { type: 'scene', bg: 'forest', arc: 'Prologue', chapter: 'MISSION 00', title: 'Something in the Dark', mood: 'ominous', draft: true, text: 'Rai is alone on the forest path when a Kekkushin, one of the shadow creatures that hunt in packs, steps out of the dark and blocks the way.' },
    { type: 'fight', stage: 'forest', arc: 'Prologue', player: 'rai', enemy: 'kekkushin', title: 'First Lesson', chapter: 'MISSION 00', tutorial: true, intro: 'One Kekkushin. Learn to move, strike and guard, then put it down.' },
    { type: 'scene', bg: 'forest', arc: 'Prologue', chapter: 'MISSION 00', title: 'They Hunt in Packs', mood: 'ominous', draft: true, text: 'The first one falls, and more Kekkushin pour out of the shadows. Rai is surrounded.' },
    { type: 'fight', stage: 'forest', arc: 'Prologue', player: 'rai', team2: ['kekkushin', 'kekkushin', 'kekkushin'], title: 'Surrounded', chapter: 'MISSION 00', loseContinues: true, intro: 'Three Kekkushin. Win, or survive long enough for help to arrive. The story goes on either way.' },
    { type: 'scene', bg: 'forest', arc: 'Prologue', chapter: 'MISSION 00', title: 'Still Standing', mood: 'cool', branch: 'win', draft: true, text: 'Rai drops the last Kekkushin on his own and is still on his feet when Adrian steps out of the trees.' },
    { type: 'scene', bg: 'forest', arc: 'Prologue', chapter: 'MISSION 00', title: 'Saved', mood: 'ominous', branch: 'lose', draft: true, text: 'The swarm drags Rai down. Then something cuts through the Kekkushin, and when Rai comes to, Adrian is standing over him.' },
    { type: 'scene', bg: 'forest', arc: 'Prologue', chapter: 'MISSION 00', title: 'Adrian', mood: 'smooth', draft: true, text: 'Adrian talks with Rai about what just happened, and about what comes next.' },
  ];
  // v1.28.3 STORY REBUILD (Aaron's manga, read page by page from his Drive, 2026-12-13): 22 missions in manga order.
  // Arc 1 = Ch.1-21 (recommendation mission, Dammo's fortress), Arc 1.5 = Ch.22-31 (105 days of training in Kemt),
  // Arc 2 = Ch.31-44 (Badge Trials up to Phase 2). Scene text paraphrases the manga panels; quoted lines are Aaron's own.
  // Aaron is still writing the Badge Trials: Mission 22 (Phase 2 soccer) is the current end and more missions will follow.
  const story = [
    ...PROLOGUE,
    // ------------------------------------------------------------ ARC 1: THE RECOMMENDATION MISSION
    { type: 'scene', bg: 'forest', arc: 'Arc 1', chapter: 'MISSION 01', title: 'Living Off the Forest', mood: 'smooth', text: 'Rai has been training on his own in the forest, surviving off scraps. An old man stops him on the path and begs for money or food. Then the bandits step out of the trees.', line: 'Rai: “I’m only gonna ask this once. Are you sure you wanna do this?”' },
    { type: 'fight', stage: 'forest', arc: 'Arc 1', player: 'rai', team2: ['ambusher', 'ambusher'], title: 'Baraka’s Sword', chapter: 'MISSION 01', intro: 'The bandits think a kid alone in the woods is easy money. Rai leaps five meters into the air, takes Baraka’s sword and throws it back like a boomerang.' },
    { type: 'scene', bg: 'forest', arc: 'Arc 1', chapter: 'MISSION 01', title: 'Old Man Adrian', mood: 'cool', text: 'Adrian arrives as the last bandit falls. He came for the bandits and found shadows too, weak ones. He also had someone tailing Rai the whole time: Shanti.', line: 'Adrian: “I see independent training took an interesting turn.”  Rai: “One of your men… or Shan?”' },
    { type: 'scene', bg: 'forest', arc: 'Arc 1', chapter: 'MISSION 02', title: 'There Were Seven', mood: 'smooth', text: 'Adrian mocks Rai for not even handling five bandits. Rai insists there were seven, then asks whose fault it is when a student isn’t prepared: is he a bad pupil, or is Adrian a trash master?', line: 'Adrian: “I’ve trained every warrior to come from Umoya for the last sixteen years!!!”  Rai: “So the whole village is trash?!”' },
    { type: 'fight', stage: 'forest', arc: 'Arc 1', player: 'rai', enemy: 'adrian', title: 'Trash Master', chapter: 'MISSION 02', intro: 'Adrian the Swift, one of the 13 Shujaa, did not like that answer. Nobody expects Rai to win. Show him anyway.' },
    // v1.31.0 Aaron: the first fight with Shanti is canon (Ch.4, the day after the bandits). It ends in the Bakuhatsu that shakes the village in the next scene.
    { type: 'scene', bg: 'umoyaRoad', arc: 'Arc 1', chapter: 'MISSION 02', title: 'Round Two', mood: 'cool', text: 'The next day Rai wakes up sore. Shanti and Adrian both jumped him out in the forest, and Shanti just walked up to his house like nothing happened. Time for some payback.', line: 'Rai: “I couldn’t take one of you on alone, why would you both attack me?!”  Shanti: “Well, at least we saved you first.”' },
    { type: 'fight', stage: 'umoyaRoad', arc: 'Arc 1', player: 'rai', enemy: 'shanti', title: 'Show Me What You’ve Got', chapter: 'MISSION 02', intro: 'Shanti: “Next time just shut up and say thank you instead of being a brat. Show me what you’ve got, kid.” Rai has been waiting for a chance to show something off.' },
    { type: 'scene', bg: 'umoyaVillage', arc: 'Arc 1', chapter: 'MISSION 03', title: 'The Explosion', mood: 'cool', text: 'Shanti tells him to wait. Too late: Bakuhatsu! An explosion of Rai’s Kani shakes all of Umoya. He has learned to emit waves of energy straight from his body, and he is already stronger than most of Umoya’s guard.', line: 'Adrian: “I have a mission for him first, before I make my decision.”' },
    { type: 'scene', bg: 'umoyaVillage', arc: 'Arc 1', chapter: 'MISSION 03', title: 'The Recommendation Deal', mood: 'smooth', text: 'Rai needs a recommendation letter to reach the Badge Trials. Malachai won’t train him; that life isn’t the one he wants for his son. So Adrian makes a deal: investigate the disappearances near Honsu Village, a territory under the Aries Kingdom. The Badge Trials are in four months.', line: 'Rai: “So the mission is look into the disappearances and rescue the people who went missing?”  Adrian: “If you can.”' },
    { type: 'scene', bg: 'umoyaRoad', arc: 'Arc 1', chapter: 'MISSION 03', title: 'Why Are We Walking?', mood: 'smooth', text: 'Shanti escorts Rai. She is vice commander of the territory’s police force, but at fifteen she is still too young for a hovercycle, so they walk. On the road, a bandit crew demands their bags.', line: 'Shanti: “That’s not all of you. I sense 26.”  Shanti: “Like hell. Come take them.”' },
    { type: 'fight', stage: 'umoyaRoad', arc: 'Arc 1', player: 'shanti', team2: ['ambusher', 'ambusher'], title: 'Twenty-Six', chapter: 'MISSION 03', intro: 'Twenty-six bandits, two kids and a set of bags. Shanti doesn’t hand anything over.' },
    { type: 'scene', bg: 'umoyaRoad', arc: 'Arc 1', chapter: 'MISSION 04', title: 'The 26th Presence', mood: 'ominous', text: 'In the brawl, one presence in the forest doesn’t belong to the bandits. It belongs to a boy hunting the same kidnappers: Nico, a mercenary raised in the Matriarch’s guild.', line: 'Nico: “I was wondering how some little kid could be on par with me.”' },
    { type: 'fight', stage: 'umoyaRoad', arc: 'Arc 1', player: 'rai', enemy: 'nico', title: 'On Par', chapter: 'MISSION 04', intro: 'Rai collides with Nico. Neither trusts the other, and neither is willing to lose.' },
    { type: 'scene', bg: 'umoyaRoad', arc: 'Arc 1', chapter: 'MISSION 04', title: 'Sinking into Darkness', mood: 'emotional', film: 'rai_vs_nico_full', text: 'Malachai calls to check on his son; he slaughtered a horde of Kekkushin and a fifteen-meter giant rose from their bodies. Nico realises who Rai’s father is. Then he tells his own story.', backOf: 'NICO', back: [{ bg: 'village', cast: ['nico'], text: 'It started with an earthquake. Then the flames.' }, { bg: 'village', cast: ['nico'], text: 'The Silhouettes came out of the fire. They took his sister.' }, { bg: 'nightForest', cast: ['nico'], text: 'They dragged his father down into the dark, and Nico could only watch him sink.' }, { bg: 'nightForest', cast: ['nico'], text: 'The Matriarch’s guild raised him as a mercenary. He has been hunting the ones who took his family ever since.' }], line: 'Nico: “Your dad is Malachai Ten’no? The strongest rogue hero?”  Rai: “Yea, for now. Pretty soon I’ll surpass him.”' },
    { type: 'scene', bg: 'umoyaRoad', arc: 'Arc 1', chapter: 'MISSION 05', title: 'Let’s Play', mood: 'ominous', text: 'Nico believes the kidnappers are trafficking young women and working with the Silhouettes. Shanti has been taken too. A portal opens into the dark, and when Nico hesitates, Rai goes in alone.', line: 'Rai: “Fine, sit here and be a coward! I’ll save them all myself.”  Nico: “My sister’s not dead!”' },
    { type: 'fight', stage: 'courtyard', arc: 'Arc 1', player: 'rai', team2: ['guard', 'guard'], title: 'Curious Fortress', chapter: 'MISSION 05', intro: 'The portal drops Rai into a fortress. Above him, its master wants his shipment delivered. Below him, the guards close in. He smiles anyway.' },
    // v1.49 (Aaron: "add a 3v1 with Nico vs kekkushin right before his fight with Roger"). Ch.11 p.1, his own lines. They come one after another
    // and he never heals, so each one is weaker than a lone Kekkushin
    { type: 'scene', bg: 'hall', arc: 'Arc 1', chapter: 'MISSION 06', title: 'Inside the Fortress', mood: 'ominous', v: 27, text: 'Nico comes in after all, both swords drawn. He is alone in the dark halls of the fortress when Kekkushin close in around him.', line: 'Nico: “Where the hell am I?”' },
    { type: 'fight', stage: 'hall', arc: 'Arc 1', player: 'nico', team2: ['kekkushin', 'kekkushin', 'kekkushin'], boss: { hp: .3, dmg: .6 }, v: 27, title: 'Nico vs the Kekkushin', chapter: 'MISSION 06', intro: 'Three Kekkushin stand between Nico and the prisoner wing. Cut through all of them.' },
    { type: 'scene', bg: 'prisonerWing', arc: 'Arc 1', chapter: 'MISSION 06', title: 'Mysterious Girl', mood: 'ominous', text: 'Through the fortress halls a girl begs to be saved and points the way down a spiral staircase, to the prisoner wing and the man who runs it.', line: 'Nico: “That way it is.”  Roger: “It’s rude to break into someone’s house. Name’s Roger.”  Nico: “Anyone who does this to women… is gonna pay.”' },
    { type: 'fight', stage: 'prisonerWing', arc: 'Arc 1', player: 'nico', enemy: 'roger', title: 'Nico vs Roger', chapter: 'MISSION 06', intro: 'Roger guards the prisoner wing with spikes and blades. Nico does not negotiate with men who cage women.' },
    { type: 'scene', bg: 'hall', arc: 'Arc 1', chapter: 'MISSION 07', title: 'Merchandise', mood: 'ominous', film: 'nico_vs_roger', text: 'Deeper inside, Rai runs into a man who recognises his headband.', line: 'Tenganisha: “Name’s Tenganisha. You must be the son of that guy… Malachai. I’ve always wanted to test my abilities against your father’s. You’ll make a nice warm up.”' },
    { type: 'fight', stage: 'hall', arc: 'Arc 1', player: 'rai', enemy: 'handler', title: 'Technique in the Clutch', chapter: 'MISSION 07', intro: 'Tenganisha can take his body apart at will. Clear your mind, read his energy with Hyper Awareness and strike when he comes back together.' },
    { type: 'scene', bg: 'hall', arc: 'Arc 1', chapter: 'MISSION 07', title: 'The Heir', mood: 'ominous', film: 'rai_vs_tenganisha', text: 'Tenganisha gives up the secret: they need an heir. A dungeon always regenerates until the Kekkushin bloodline tied to it perishes. The children who aren’t heirs are used for experiments that turn people into Kekkushin.', line: 'Tenganisha: “If we lose a few straggler travelers along the way, what’s the harm?”' },
    { type: 'scene', bg: 'hall', arc: 'Arc 1', chapter: 'MISSION 08', title: 'The Girl Who Doomed Us All', mood: 'ominous', text: 'Nico frees Shanti, and a prisoner named Kuromaku heals the wounded with her own Kekku. Then the woman behind the experiments arrives. Any man who falls under her gaze becomes a glass sculpture.', line: 'Semuda: “Nice to meet you, I’m Semuda.”  Shanti: “My master was one of the 13 Shujaa who fought in the Calamity War. Adrian the Swift.”' },
    { type: 'fight', stage: 'hall', arc: 'Arc 1', player: 'shanti', enemy: 'semuda', title: 'Durga’s Breath', chapter: 'MISSION 08', intro: 'Meteor Shower. Charm Nebula. Semuda shakes the whole building. Protect the boy behind you and answer with Durga’s Breath.' },
    { type: 'scene', bg: 'hall', arc: 'Arc 1', chapter: 'MISSION 08', title: 'Semuda’s Truth', mood: 'cool', film: 'shanti_vs_semuda', text: 'Semuda thought Shanti was only blocking. She was gathering herself to unleash the same attack again. The glass breaks, and the man inside thanks her.', line: 'Shanti: “Now let’s find Rai and this Dammo guy. I bet he’s the one who runs this place.”' },
    { type: 'scene', bg: 'hall', arc: 'Arc 1', chapter: 'MISSION 09', title: 'Top Floor Battle', mood: 'evil', filmAfter: 'dammo_a_shadows', text: 'Rai reaches the top floor. The master of the fortress never thought his three would lose.', line: 'Dammo: “I am Dammo, and this is my fortress. Tell me, son of Malachai, have you noticed it yet?”' },
    { type: 'fight', stage: 'hall', arc: 'Arc 1', player: 'rai', enemy: 'dammo', boss: { hp: 1.25, dmg: 1.15, aiUp: 1 }, title: 'Top Floor Battle', chapter: 'MISSION 09', intro: 'Dammo has stopped going easy on the boy. It hurts, but keep your concentration and search for an opening.' },
    { type: 'scene', bg: 'fortressRoof', arc: 'Arc 1', chapter: 'MISSION 10', title: 'An Unexpected Transformation', mood: 'evil', film: 'dammo_b_brawl', filmAfter: ['shanti_nico_vs_dammo', 'dark_impulse_dream', 'dammo_c_overflow'], text: 'Dammo transforms. Rai screams, and his friends burst in.', line: 'Shanti: “Rai!! We’re here to help.”  Dammo: “Oh how cute, but any chances you three had of escaping alive… just vanished.”' },
    { type: 'fight', stage: 'fortressRoof', arc: 'Arc 1', player: 'rai', team1: ['rai', 'nico', 'shanti'], enemy: 'dammo', startForm: ['dammo'], boss: { hp: 2.1, dmg: 1.5, aiUp: 2, tune: { aggr: .15, block: .2, react: 3, think: 3 } }, title: 'An Unexpected Transformation', chapter: 'MISSION 10', intro: 'Dammo in his transformed state. Three kids. One fortress coming down around them.' },
    { type: 'scene', bg: 'ariesCity', arc: 'Arc 1', chapter: 'MISSION 11', title: 'Aries Kingdom', mood: 'ominous', film: ['dammo_d_giant', 'rai_vs_dammo_3'], text: 'By order of the Warlord, anyone unauthorized in Aries Kingdom territory is to be arrested. Mammon comes for the fortress’s vessels. Kuromaku calls out to someone she can sense nearby.', line: 'Kuromaku: “I know you can hear me. Please, stop this man before he kills us all.”' },
    // v1.54 (Aaron, Dec 28): Baburu and Rose back Mammon up; the three lines are his
    { type: 'scene', bg: 'ariesCity', arc: 'Arc 1', chapter: 'MISSION 11', title: 'Trespassers', mood: 'ominous', v: 32, text: 'Baburu and Rose step up beside Mammon. They want Rai and his friends arrested too.', line: 'Baburu: “You’re all trespassers.”  Shanti: “Trespassers?”  Rose: “D-don’t move!”' },
    { type: 'scene', bg: 'ariesCity', arc: 'Arc 1', chapter: 'MISSION 11', title: 'Prince Awar', mood: 'cool', text: 'The Warlord’s own son steps in.', line: 'Mammon: “Prince Awar, what are you doing meddling in affairs that do not concern you?”  Awar: “I’ll have your head soon enough. Then my old man is next.”' },
    { type: 'fight', stage: 'ariesCity', arc: 'Arc 1', player: 'awar_aries', enemy: 'mammon', title: 'The Difference in Power', chapter: 'MISSION 11', intro: 'Mammon says he will show Awar the difference between their power. Prove him wrong.' },
    { type: 'scene', bg: 'throneRoom', arc: 'Arc 1', chapter: 'MISSION 11', title: 'The Son of Malachai', mood: 'evil', text: 'Before the Warlord’s throne, Dammo delivers six new vessels. Mammon reports that a child disarmed Dammo and took his own transformed attack without a scratch. Awar, his followers and the son of Malachai are to be executed on sight.', line: 'Dante: “We won’t hunt Malachai’s son just yet. I’m certain that I’ll run into him myself soon enough.”' },
    { type: 'scene', bg: 'hovercraftCabin', arc: 'Arc 1', chapter: 'ARC 1 CLEAR', title: 'Two Days Later', mood: 'touching', text: 'Rai wakes up two days later in Adrian’s hovercraft. Nico is still there; Rai’s mother treated his injuries. Everyone argues over whether it was a tower, a fortress or a castle, and Adrian punches Rai for saying he’s out of shape.', line: 'Rai: “Wait!!! Where are we even going?”  Adrian: “We’re going to Kemt.”' },
    // ------------------------------------------------------------ ARC 1.5: 105 DAYS IN KEMT (Amber, Dec 29: the four months of training are in Kemt, not Hathor; ids keep their old name)
    { type: 'scene', bg: 'hovercraftCabin', arc: 'Arc 1.5', chapter: 'MISSION 12', title: 'Going to See Gramps', mood: 'smooth', text: 'Badge or arrest: Nico can train for one on Adrian’s recommendation or be arrested for travelling without one. They will train under the man who trained Malachai and Adrian, with Mahje and Machai, for the next few months.', line: 'Rai: “We’re going to see Gramps?”  Adrian: “It’s going to be a long few months, boys. Tomorrow the real training begins.”' },
    { type: 'scene', bg: 'hathorGrounds', arc: 'Arc 1.5', chapter: 'MISSION 12', title: 'Morning Chase', mood: 'smooth', text: 'Granny Esther serves breakfast, but they have to catch her first. They chase her for two hours. Every morning they fail, Raijin makes them drink his punishment juice, then fifty minutes of pushups, ten minutes per pushup.', line: 'Esther: “Catch me if you can.”  Nico: “Is your entire family insane?!”' },
    { type: 'scene', bg: 'hathorGrounds', arc: 'Arc 1.5', chapter: 'MISSION 12', title: 'Training with Raijin', mood: 'cool', text: 'Master Raijin starts with a game of tag. It sounds childish until neither boy can get near the old man.', line: 'Raijin: “100,000 Macs to whomever can tag me. 100,000 each if you both can.”' },
    { type: 'fight', stage: 'hathorGrounds', arc: 'Arc 1.5', player: 'rai', team1: ['rai', 'nico'], enemy: 'raijin', trainer: { hp: .9, dmg: .8 }, title: 'Tag', chapter: 'MISSION 12', intro: 'Rai and Nico against Master Raijin, the man who trained Malachai. Is he even human?' },
    { type: 'scene', bg: 'sixBells', arc: 'Arc 1.5', chapter: 'MISSION 13', title: 'Six Bells', mood: 'smooth', text: 'Behind a wall of dense metal hang six bells that measure the Kani in an attack. Rai has a great amount of Kani but no real control over it. Nico already has decent control.', line: 'Raijin: “Looks like you have no real control over your Kani at all, Rai.”' },
    { type: 'scene', bg: 'hathorGrounds', arc: 'Arc 1.5', chapter: 'MISSION 13', title: 'Adrian’s Lesson', mood: 'inspirational', text: 'Mahje, Malachai’s twin sister, seals the boys in barriers to meditate and find their Kekku. Nico’s is Nullification: no Kekku works within 36 centimetres of him. Rai’s is Mimicry, but it can’t copy everything.', line: 'Adrian: “Power without understanding is dangerous. But understanding without discipline is useless.”' },
    { type: 'scene', bg: 'hathorGrounds', arc: 'Arc 1.5', chapter: 'MISSION 13', title: 'Training with Mahje', mood: 'smooth', text: 'Not everyone takes the small teacher seriously at first.', line: 'Mahje: “Who are you calling little girl?!”' },
    { type: 'fight', stage: 'hathorGrounds', arc: 'Arc 1.5', player: 'rai', team1: ['rai', 'nico'], enemy: 'mahje', trainer: { hp: 1.7, dmg: 1.25 }, lessons: 'kani', title: 'Training with Mahje', chapter: 'MISSION 13', intro: 'Say it again. Mahje’s barriers, and her temper, against both boys.' },
    // v1.33.4 (Aaron: "They should fight Machai and Adrian in the training arc too. That canonically happened")
    { type: 'scene', bg: 'hathorGrounds', arc: 'Arc 1.5', chapter: 'MISSION 13', title: 'Training with Machai', mood: 'cool', v: 24, text: 'Machai takes his turn with the boys on the training grounds.' },
    { type: 'fight', stage: 'hathorGrounds', arc: 'Arc 1.5', player: 'rai', team1: ['rai', 'nico'], enemy: 'machai', v: 24, trainer: { hp: 1.3, dmg: 1 }, title: 'Training with Machai', chapter: 'MISSION 13', intro: 'Rai and Nico against Machai. Show him what Kemt has taught you so far.' },
    { type: 'scene', bg: 'hathorGrounds', arc: 'Arc 1.5', chapter: 'MISSION 13', title: 'Training with Adrian', mood: 'inspirational', v: 24, text: 'Adrian steps in to see how far the boys have come.' },
    { type: 'fight', stage: 'hathorGrounds', arc: 'Arc 1.5', player: 'rai', team1: ['rai', 'nico'], enemy: 'adrian', v: 24, trainer: { hp: 1.3, dmg: 1 }, lessons: 'power', title: 'Training with Adrian', chapter: 'MISSION 13', intro: 'Rai and Nico against Adrian, the man who brought them here.' },
    // v1.46 (Amber: "Rai and Nico should have to fight each of their trainers and it should be difficult even on easy"): trainer = see TRAINER in start3DFight
    { type: 'fight', stage: 'hathorGrounds', arc: 'Arc 1.5', player: 'rai', team1: ['rai', 'nico'], enemy: 'esther', v: 25, trainer: { hp: 1.5, dmg: 1.12 }, title: 'Catch Me If You Can', chapter: 'MISSION 14', intro: 'Day 20. Granny Esther has breakfast, and she isn’t giving it up for free. Catch her.' },
    { type: 'scene', bg: 'hathorGrounds', arc: 'Arc 1.5', chapter: 'MISSION 14', title: 'Day 20', mood: 'touching', text: 'Shanti tutors them in place of school and catches Nico writing song lyrics instead of notes. On day 20 they catch Granny in under five minutes, and breakfast finally beats the punishment juice.', line: 'Rai: “We’re gonna get those badges, get stronger than the 13 Shujaa, find your sister, and eradicate the Kekkushin.”' },
    { type: 'scene', bg: 'hathorGrounds', arc: 'Arc 1.5', chapter: 'MISSION 14', title: 'The Final Test', mood: 'cool', text: 'After 105 days, Shanti steps toward the boys herself.', line: 'Shanti: “Let’s go Rai, show me what you’ve got.”' },
    { type: 'fight', stage: 'hathorGrounds', arc: 'Arc 1.5', player: 'rai', team1: ['rai', 'nico'], enemy: 'shanti', trainer: { hp: 1.55, dmg: 1.15 }, title: 'The Final Test', chapter: 'MISSION 14', intro: 'Show Shanti what 105 days of training made. Her letter of recommendation is on the line.' },
    { type: 'scene', bg: 'hathorGrounds', arc: 'Arc 1.5', chapter: 'ARC 1.5 CLEAR', title: 'Make Us Proud', mood: 'inspirational', text: 'The boys earn their letters, signed and sealed, and leave Kemt. New places. New lessons. New legacy.', line: 'Shanti: “Yea sensei, he’s ready now.”' },
    // ------------------------------------------------------------ ARC 2: BADGE TRIALS
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'Terra City', mood: 'smooth', text: 'Terra City in the Milo Region runs on Kani drawn from the earth, stored by a two-hundred-year-old pyramid. Adrian sees Rai and Nico off, and they head to the registration building next to the pyramid.', line: 'Adrian: “Here are your letters of recommendation, signed and sealed. Make us proud, kids.”' },
    // v1.49 (Aaron: "extend the interaction when Rai and Nico first meet Diego, Mani and Akila"). Ch.31, his lines; one swear word left out
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'While in Line', mood: 'ominous', v: 27, text: 'While in line, they run into some interesting characters: Mani, Diego and Akila. Mani speaks up, and Diego turns on her.', line: 'Diego: “Shut up! You’ll do as you’re told or do nothing at all!”  Mani: “I- I’m sorry, Master, I just thought…”  Diego: “When I want to know what you think, I’ll ask you.”  Nico: “You shouldn’t ever hit a woman; especially not around me.”  Diego: “Mind your own damn business.”  Nico: “I can’t believe someone like you was recommended to receive a badge.”  Diego: “If you’ve got something to say, weakling, say it to my face.”  Nico: “You’ll die before you reach the exam.”' },
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'Not Your Buddy', mood: 'smooth', v: 27, text: 'Akila grins and puts a hand on Diego’s shoulder.', line: 'Diego: “Get your hand off of me, you idiot. I am not your ‘buddy’.”' },
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'A Test of Character', mood: 'ominous', v: 30, text: 'Terra City’s Badge Trials are not just a test of strength. They are a test of character.' },
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'Don’t Touch Me', mood: 'smooth', v: 27, text: 'Nico holds out a hand to help Mani up. She slaps it away.', line: 'Mani: “Don’t touch me.”  Nico: “I was only trying to help you up.”  Mani: “I don’t need help from a weakling like you.”  Akila: “Oof!”  Rai: “Hey Nico, I’ll see you inside after you’re done talking to your new friends.”  Nico: “Wait… and these are not new friends. We’re not even friends.”' },
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'The Envelope', mood: 'ominous', v: 30, text: 'Rai enters the registration building and hands a strange man his envelope. Nico dashes in and slaps his own down on the desk.', line: 'Strange Man: “Hmm.”' },
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'The White Storm', mood: 'cool', text: 'Posters cover the hall: Akira, the White Storm, world youth champion. Diastre, the Fear Monger, Zenith Tournament champion. And Akira himself is standing right in front of them.', line: 'Rai: “It’s Akira!!! He’s the number one warrior in Hojuko Rumble!! Undefeated, 300-0!! I have his flyer on my wall at home!!!”  Rai: “Hey, Akira, right? My name is Rai. It’s nice to meet you!”  Akira: “Hmm? Oh, yea… nice to meet ya, kid.”  Diastre: “Fraternizing with all of the weaklings, are we, Akira?”  Akira: “Well, I mean, I am replying to you right now, aren’t I, Diastre?”' },
    // v1.49 (Aaron: "add the visual novel scene with Michelle meeting Rai and Nico"). Ch.31. She is 15 and Nico is 12 here, so she is a friend from home
    // v1.50 the page before it. Her betrothed / beloved lines stay out (she is 15, he is 12): she is an excited friend from home
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'Someone from Home', mood: 'smooth', v: 30, text: 'Whump! A girl with green locs crashes into Nico.', line: 'Michelle: “Nico!!! I’m so happy to see you here!!! The Matriarch didn’t tell us you were coming too!”  Nico: “Tch. Well, I certainly had no intention of it until she and this lunkhead’s master forced me.”  Rai: “Hey!”  Rai: “Hey, I’m Rai. Nice to meet you.”  Michelle: “Huh? Your Kani feels really familiar, Rai. Have we met before?”  Rai: “Not unless you’ve been to Umoya. Who are you, anyway?”' },
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'Michelle', mood: 'smooth', v: 27, text: 'She is a mercenary from Kokkai Gijido in the Hathor Region, the city Nico calls home.', line: 'Michelle: “Me? My name is Michelle.”  Nico: “Are the other girls here with you as well?”  Michelle: “As a matter of fact, they are!! They’re upstairs, though. I only came down to wish you good luck!”  Nico: “Go back to your friends!!”' },
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'Hooosh!', mood: 'smooth', v: 30, text: 'Nico throws Michelle all the way back upstairs. The whole hall watches her fly.', line: 'Crowd: “Wooooah!!”' },
    // v1.54 (Aaron, Dec 28): she lands by her friends and they laugh at her. The teasing is about being thrown, not about a couple (she is 15, he is 12)
    { type: 'scene', bg: 'terraPlaza', arc: 'Arc 2', chapter: 'MISSION 15', title: 'Special Delivery', mood: 'smooth', v: 32, text: 'Michelle lands upstairs, right in front of Nikki and Miwa. They burst out laughing.', line: 'Nikki: “Hahaha! Did he just throw you?!”  Miwa: “You said you’d be right back. I didn’t think you meant by air.”  Michelle: “I only wanted to wish him good luck!”  Nikki: “And how did that go?”  Michelle: “…He’s in a good mood today.”' },
    { type: 'scene', bg: 'examHall', arc: 'Arc 2', chapter: 'MISSION 15', title: 'Written Examination', mood: 'smooth', text: 'The first challenge isn’t a fight. Strategy, leadership, ethics, combat analysis, territory politics, fifteen minutes. Then the floor disappears.', line: 'Akira: “This isn’t just about strength. It never was.”' },
    { type: 'scene', bg: 'nightForest', arc: 'Arc 2', chapter: 'MISSION 15', title: 'Falling', mood: 'inspirational', text: 'The examinees fall out of the sky into a strange forest: Rai, Nico, Akila, Diego, Mani, Akira and the Ten’no brothers. Rai remembers what Mahje taught him.', line: 'Rai: “I can’t let my fear take control.”  Akila: “We’re flying!”' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 15', title: 'Stone Wall Labyrinth', mood: 'ominous', text: 'Find the exit within the time limit; fighting is not required, but encouraged. Rock walls erupt and split everyone into sectors, and three Ten’no brothers want to know who Rai really is.', line: 'Announcement: “You must find the entrance to the next part of the exam within the next 48 hours.”' },
    { type: 'fight', stage: 'stoneCorridor', arc: 'Arc 2', player: 'rai', team2: ['shinichi', 'yuta'], title: 'Rai vs Shinichi Ten’no', chapter: 'MISSION 15', intro: 'Shinichi Ten’no strikes; Yuta attacks from the side with both swords. The Ten’no grudge is older than Rai understands.' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 16', title: 'Revelation of Blood', mood: 'memory', flash: true, film: 'rai_vs_shinichi', text: 'Rai’s great-grandfather was a man named Kigen. Kigen had two sons, Raijin and Ryujin. The Ten’no brothers are descendants of Ryujin.', line: 'Shinichi: “Shall I enlighten you on your crime?”  Rai: “So? What about it?”' },
    { type: 'fight', stage: 'stoneCorridor', arc: 'Arc 2', player: 'rai', enemy: 'daisuke', title: 'Light and Void', chapter: 'MISSION 16', intro: 'Daisuke summons Light Judgment. Rai answers with Void Calamity and learns he can return the same kind of power.' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 16', title: 'Ask Your Grandfather', mood: 'emotional', text: 'One strike. One decision. Shinichi Ten’no, fourteen, heir to the Ten’no clan, falls. The battle is won, but there is no triumph in Rai’s eyes. Match 2: winner, Rai.', line: 'Shinichi: “You want to know our gripe with you? Ask your grandfather.”  Rai: “What did Raijin do?”' },
    // v1.54 (Aaron, Dec 28): Nico and the girls from home, the southern ridge, and Michelle following him into the forest, where the two are ambushed
    { type: 'scene', bg: 'nightForest', arc: 'Arc 2', chapter: 'MISSION 17', title: 'Just Like Home', mood: 'touching', v: 32, text: 'Nico, Michelle, Nikki and Miwa find each other at the edge of the forest. For a moment it feels like Kokkai Gijido again.', line: 'Nikki: “All of us in one place. Just like back home in Kokkai Gijido.”  Miwa: “Except nobody is making us run laps before sunrise.”  Michelle: “Nico always finished first, then acted like he wasn’t tired!”  Nico: “I wasn’t.”  Nikki: “You fell asleep in your rice.”  Nico: “…That was one time.”' },
    { type: 'scene', bg: 'nightForest', arc: 'Arc 2', chapter: 'MISSION 17', title: 'The Southern Ridge', mood: 'ominous', v: 32, text: 'They agree to split up and meet again at the southern ridge. Nico heads into the forest alone, and Michelle follows him.', line: 'Miwa: “The southern ridge, then. Don’t be late.”  Nico: “I work better alone.”  Michelle: “Too bad. I’m coming with you.”' },
    // v1.46 (Aaron: "Nico and Michelle vs 3 ambushes before Nico vs Diastre")
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 17', title: 'Outnumbered', mood: 'ominous', v: 25, text: 'Elsewhere in the labyrinth, Nico and Michelle are surrounded by fifteen enemies.' },
    { type: 'fight', stage: 'stoneCorridor', arc: 'Arc 2', player: 'nico', team1: ['nico', 'michelle'], team2: ['ambusher', 'ambusher', 'ambusher'], v: 25, title: 'Nico and Michelle vs the Ambushers', chapter: 'MISSION 17', intro: 'Fifteen against two. Clear the way: switch between Nico and Michelle and take them down.' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 17', title: 'Fifteen', mood: 'ominous', text: 'Nico moves like lightning. Fourteen of them are down before they can react. Only Diastre Valedore is left.', line: 'Diastre: “Not bad. You cleared the trash fast. But now, it’s just you and me.”' },
    { type: 'fight', stage: 'stoneCorridor', arc: 'Arc 2', player: 'nico', enemy: 'diastre', boss: { hp: 1.15, dmg: 1.05, aiUp: 1 }, title: 'Nico vs Diastre', chapter: 'MISSION 17', intro: 'Diastre rushes without hesitation. Block, then answer with Armada and Meia-lua de compasso.' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 17', title: 'Respect', mood: 'cool', film: 'nico_vs_diastre', text: 'Nico doesn’t flinch and doesn’t run. Diastre likes that.', line: 'Diastre: “You stand and fight me head on. Very few do. That’s enough to earn my respect.”' },
    // v1.49.1 (Aaron: "add a fight where we play as Diego and Mani fighting ambushers before we play with Rai against Diego")
    { type: 'scene', bg: 'redForest', arc: 'Arc 2', chapter: 'MISSION 18', title: 'The Red Forest', mood: 'ominous', v: 28, text: 'In the red forest, Diego and Mani walk straight into an ambush.' },
    { type: 'fight', stage: 'redForest', arc: 'Arc 2', player: 'diego', team1: ['diego', 'mani'], team2: ['ambusher', 'ambusher', 'ambusher'], boss: { hp: .75, dmg: .8 }, v: 28, title: 'Diego and Mani vs the Ambushers', chapter: 'MISSION 18', intro: 'Three ambushers block the way. Switch between Diego and Mani and take them down.' },
    // v1.33.4 (Aaron: "Rai fights Diego twice before he fights Diastre")
    { type: 'scene', bg: 'redForest', arc: 'Arc 2', chapter: 'MISSION 18', title: 'Diego', mood: 'ominous', v: 24, text: 'The exam continues: find the exit within the time limit. In the red forest on the outskirts of the Milo Region, Rai runs into Diego and Mani.', line: 'Diego: “Tch. Look what we found. A lost puppy. Did you seriously think you could get through this part without us?”  Mani: “You’re in our way. That’s all that needs to be said. Step aside. Or don’t. Doesn’t matter. We’ll end it either way.”  Rai: “Diego. Mani. Figures I’d run into you two sooner or later. Save the intro. I’m not hungry.”  Diego: “Shut up and die, brat! I’ll crack every bone in your body and leave you crawling!”  Mani: “We don’t waste time on trash. You won’t last two minutes. Don’t disappoint us.”  Mani: “First to find the exit wins. Maybe we’ll let you live if you surprise us.”  Diego: “Alright. Let’s see who’s the problem here. Time’s ticking. Don’t slow me down.”' },
    { type: 'fight', stage: 'darkEsplanade', arc: 'Arc 2', player: 'rai', enemy: 'diego', v: 24, title: 'Rai vs Diego', chapter: 'MISSION 18', intro: 'Rai against Diego. Neither one is here to make friends.' },
    { type: 'scene', bg: 'redForest', arc: 'Arc 2', chapter: 'MISSION 18', title: 'Not Finished', mood: 'cool', v: 24, text: 'Diego gets back up. It isn’t settled yet.' },
    { type: 'fight', stage: 'darkEsplanade', arc: 'Arc 2', player: 'rai', enemy: 'diego', v: 24, title: 'Rai vs Diego II', chapter: 'MISSION 18', intro: 'Round two with Diego. Then the forest goes quiet, and something bigger is coming.' },
    // v1.46.1 (Aaron/Amber: "Rai and Diego fight twice, then double team blue Danpen, then Rai & Diego vs Diastre, THEN Rai and Diego transformed vs Diastre on super aggressive mode, also transformed")
    { type: 'scene', bg: 'redForest', arc: 'Arc 2', chapter: 'MISSION 18', title: 'Shadowbound', mood: 'ominous', film: 'rai_vs_diego', v: 26, text: 'The shadows between the red trees start to move. Danpen Tokei steps out of them, and Rai and Diego end up on the same side.' },
    { type: 'fight', stage: 'redForest', arc: 'Arc 2', player: 'rai', team1: ['rai', 'diego'], enemy: 'danpen_tokei', v: 26, title: 'Rai and Diego vs Danpen', chapter: 'MISSION 18', intro: 'Double team Danpen Tokei. Watch the ground for his traps, and switch between Rai and Diego.' },
    // v1.50 (Aaron: "When Rai and Rikku first met"): his Ch.8 pages, replacing the draft talk. Left out: cuter than I expected / jealous (they are 12). v1.51.1 (Aaron): the morning after Rai and Diego fight, before Diastre; late = it used to stand before Best Nap Ever (older saves)
    { type: 'scene', bg: 'forest', arc: 'Arc 2', chapter: 'MISSION 18', late: true, title: 'The Next Morning', mood: 'emotional', v: 30, text: 'The next morning. Rai, Mani and Diego rest in the forest. Diego is badly hurt.', line: 'Diego: “Tch. You really think I need your help?”  Rai: “No. I think you’d be dead without it.”  Mani: “Diego… you’re still bleeding. And your fever hasn’t broken.”  Diego: “I don’t care. I’ve lost people. I won’t do that again.”  Diego: “…You saved me. So, thanks. I guess. Don’t get used to it, kid.”  Rai: “Hmph. That’s the closest you’ll get to saying it.”  Mani: “We’re not done.”  Diego: “Yeah, yeah… just don’t die on me before we finish this.”' },
    { type: 'scene', bg: 'forest', arc: 'Arc 2', chapter: 'MISSION 18', late: true, title: 'The Assassin Arrives', mood: 'ominous', text: 'Crack. A branch snaps. Someone is watching them from the trees.', line: 'Mani: “Did you hear that?”  Rikku: “(So that’s the boy who forced back a wraith…)”  Rai: “Come out.”  Diego: “Tch. Knew we weren’t alone.”  Rikku: “Relax. If I wanted you dead…”  Rai: “That’s not funny.”' },
    { type: 'scene', bg: 'forest', arc: 'Arc 2', chapter: 'MISSION 18', late: true, title: 'Suspicion', mood: 'smooth', v: 30, text: 'She drops out of the tree and lands right in front of them.', line: 'Rikku: “Rikku. Assassin.”  Diego: “…You just admitted that.”  Rikku: “Should I have lied?”  Diego: “I hate weird people.”  Rikku: “You’d already be dead.”  Rai: “Yeah.”  Rai: “Okay. I don’t like her.”' },
    { type: 'scene', bg: 'forest', arc: 'Arc 2', chapter: 'MISSION 18', late: true, title: 'Interest', mood: 'ominous', v: 30, text: 'Rikku points straight at Rai.', line: 'Rikku: “I was actually here for him.”  Diego: “Explain.”  Rikku: “I was hired to observe him. Attacking him was an option.”  Rai: “I knew it.”' },
    { type: 'scene', bg: 'forest', arc: 'Arc 2', chapter: 'MISSION 18', late: true, title: 'A Change of Heart', mood: 'touching', v: 30, text: 'Rikku puts her hands up.', line: 'Rikku: “Relax. I changed my mind.”  Rikku: “I watched him walk into danger for someone he barely knew. Most warriors fight for glory. He fought because someone needed help.”  Rikku: “So now I’m curious. Tell me, Rai… are you always this brave?”  Rai: “…Are you always this weird?”  Rikku: “Usually worse.”  Diego: “I definitely don’t trust her.”  Rai: “Finally, something we agree on.”' },
    { type: 'scene', bg: 'redForest', arc: 'Arc 2', chapter: 'MISSION 18', title: 'Counterstrike', mood: 'ominous', text: 'Rai and Diego take on Diastre together. Diastre realises one of them can copy another person’s Kekku.', line: 'Rai: “My ability is Mimicry. I can copy any Kekku ability.”  Diastre: “Two rats that can wear another’s skin… this just got a hell of a lot more fun.”' },
    { type: 'fight', stage: 'redForest', arc: 'Arc 2', player: 'rai', team1: ['rai', 'diego'], enemy: 'diastre', title: 'Counterstrike', chapter: 'MISSION 18', intro: 'Rai and Diego against the Fear Monger. Level 2 of Valore makes his enemies see their worst nightmares.' },
    { type: 'scene', bg: 'experimentLab', arc: 'Arc 2', chapter: 'MISSION 19', title: 'Memory of Blood', mood: 'memory', film: 'rai_diego_vs_diastre_1', flash: true, text: 'The nightmare shows Diego his past. His own mother ran the Kekku experiments that turn humans into Kekkushin. Diego, six, born a Kekkushin hybrid, was the key, and they drained almost all of his Kani. Mani was there too, a five-year-old girl.', line: 'Diego: “I destroyed their lab. I took their power. But I left her life.”' },
    { type: 'scene', bg: 'village', arc: 'Arc 2', chapter: 'MISSION 19', title: 'Akila’s Village', mood: 'touching', text: 'Diego and Mani escaped together and found refuge in a village hidden in the mountains, where Akila’s Uncle Kael took them in. That is how they met Akila, a boy with no parents either.', line: 'Kael: “No one hunts children in my village. Not on my watch.”' },
    { type: 'scene', bg: 'redForest', arc: 'Arc 2', chapter: 'MISSION 19', title: 'Clash of Wills', mood: 'evil', text: 'The hallucinations bring out new forms. Rai becomes Dark Impulse. Diego becomes Dark Esplanade.', line: 'Diastre: “Rai Ten’no and Diego Fernandez! I guess the hallucinations brought you to these forms I see in front of me.”' },
    { type: 'fight', stage: 'redForest', arc: 'Arc 2', player: 'rai', team1: ['rai', 'diego'], enemy: 'diastre', startForm: ['rai', 'diego', 'diastre'], startStage: { rai: 1 }, boss: { hp: 1.45, dmg: 1.3, aiUp: 2, minLevel: 'hard', tune: { aggr: .3, block: .15, react: 4, think: 6 } }, title: 'Clash of Wills', chapter: 'MISSION 19', intro: 'Dark Impulse and Dark Esplanade against Diastre. Rapid Strike. Searing Fist. Shadow Uppercut. Void Step. Tag.' },
    { type: 'scene', bg: 'redForest', arc: 'Arc 2', chapter: 'MISSION 19', title: 'Level 3', mood: 'evil', film: 'rai_diego_vs_diastre_2', text: 'Diastre walks away, still standing.', line: 'Diastre: “You’d have never lived past level 3. Have fun in your nightmares. I’ll see you all later.”' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 20', title: 'The Storm', mood: 'cool', text: 'Elsewhere in the labyrinth, three shots ring out. Awar Aries, the rejected prodigy, came to the trials to disrupt his father’s plans, and to kill Akira.', line: 'Akira: “Three shots. Nope.”  Akira: “Then I’ll cut you down.”' },
    { type: 'fight', stage: 'stoneCorridor', arc: 'Arc 2', player: 'akira', enemy: 'awar_aries', title: 'The Storm', chapter: 'MISSION 20', intro: 'The White Storm against the rejected prodigy. Awar fights with darkness and guns; Akira doesn’t show emotions. He doesn’t need to.' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 20', title: 'Loyalty', mood: 'emotional', text: 'A path opens and Akira walks through it, leaving Awar on the ground.', line: 'Akira: “See you at the next phase… if you can move in time.”  Awar: “…He’s gone.”' },
    // v1.54.1 (Aaron, Dec 28: "Badge trials should include Goro vs Nikki and Pierre vs Rose"). This is what kept Pierre: his next line to Awar is "I was occupied"
    // v1.54.2 his Ch.39 page, his lines: they trade blows and information at the same time (Rose is a double agent)
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 20', title: 'Two Strategists', mood: 'ominous', v: 33, text: 'Elsewhere, Pierre crosses swords with Rose. Two strategists. Two swords. Two minds that refuse to be outthought. Neither seeks glory. Both seek outcome.', line: 'Pierre: “You fight well for a girl who hides behind loyalty.”  Pierre: “Loyalty is not a shield. It’s a chain.”  Rose: “Lord Awar believes chains break kings.”  Pierre: “He believes many things. Belief is easy. Execution is everything.”  Rose: “Then we agree on this. War is not won by belief alone.”  Pierre: “What news do you bring from your master?”  Rose: “The Warlord is working with a man in a blue cloak. They are gathering resources. Moving pieces silently.”  Rose: “They plan for something greater than a single war.”  Pierre: “A blue cloak, you say. Strategist? Merchant? Sorcerer?”  Rose: “Unknown. But the Warlord trusts him. That is enough.”  Pierre: “Then your master prepares for a storm.”  Rose: “He believes the empire will crumble. He wants to be ready when it does. Or to start the collapse himself. Either way, war is coming.”  Rose: “And when it does… those without vision will be buried first.”  Rose: “Then let’s see who can see further.”  Pierre: “Agreed. But remember, Rose… vision without power is just a beautiful lie.”' },
    { type: 'fight', stage: 'stoneCorridor', arc: 'Arc 2', player: 'pierre', enemy: 'rose', v: 33, title: 'Pierre vs Rose', chapter: 'MISSION 20', intro: 'Two wills. One outcome. Pierre’s teleports and katana against Rose’s saber.' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 20', title: 'Dream of Nothing', mood: 'ominous', v: 34, text: 'Two wills. One outcome. Pierre holds out his hand, and purple energy gathers in it. Qahr.', line: 'Pierre: “You’ve done well, Rose. Thank you for the information.”  Pierre: “Now your use has ended.”  Rose: “?!”  Pierre: “Sleep, Rose. Dream of nothing.”' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 20', title: 'The Silent Shield', mood: 'ominous', v: 34, text: 'Rose falls. The Silent Shield, removed. The path opens, and Pierre walks on.', line: 'Pierre: “Be sure to awaken in time… and make it to the next phase, won’t you?”' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 20', title: 'Loyalty Beyond Defeat', mood: 'emotional', v: 30, text: 'Footsteps in the corridor. Pierre, Awar’s strategist, has found him.', line: 'Pierre: “Lord Awar.”  Awar: “…Took you long enough.”  Pierre: “My apologies. I was occupied.”  Awar: “Tch. Did you see that? That bastard treated me like I was nothing.”  Pierre: “That is because he is stronger than you.”  Awar: “Whose side are you on?”  Pierre: “Yours. Always.”  Pierre: “Your defeat changes nothing. You remain the leader of this rebellion.”  Awar: “…You’re annoying.”  Pierre: “I’ve been told that before.”  Pierre: “Can you walk, Lord Awar?”  Awar: “If Akira can keep moving… then so can I.”' },
    { type: 'scene', bg: 'stoneCorridor', arc: 'Arc 2', chapter: 'MISSION 20', title: 'Still Marching', mood: 'emotional', v: 30, text: 'The rebellion had suffered a defeat… but its king and strategist still marched forward.' },
    // v1.54.1 (Aaron): she is on her way to the southern ridge (The Southern Ridge, Mission 17)
    { type: 'scene', bg: 'moonlitRuins', arc: 'Arc 2', chapter: 'MISSION 21', title: 'Wrong Giant', mood: 'ominous', v: 33, text: 'Fast. Quiet. Deadly. That’s how you take down a giant. Nikki strikes from behind, and her blades bounce right off Goro.', line: 'Wrong giant.' },
    { type: 'fight', stage: 'moonlitRuins', arc: 'Arc 2', player: 'nikki', enemy: 'goro', boss: { hp: 1.15, dmg: 1.05 }, loseContinues: true, v: 33, title: 'Nikki vs Goro', chapter: 'MISSION 21', intro: 'His armor is thick and he hits hard, but he is slow. Stay moving, wait for his club to miss, then strike.' },
    // Ch.39: she loses this one, so the story goes on from here whether the player wins or not
    { type: 'scene', bg: 'moonlitRuins', arc: 'Arc 2', chapter: 'MISSION 21', title: 'The Fortress Doesn’t', mood: 'evil', v: 34, text: 'Goro is still standing. Nikki throws smoke for cover, but he doesn’t need eyes. She goes for the back of the neck, and he grabs her. One shot. She flies like a rag doll.', line: 'Don’t get attached. The Fortress doesn’t. Another examinee removed. Another step closer to war.' },
    { type: 'scene', bg: 'moonlitRuins', arc: 'Arc 2', chapter: 'MISSION 21', title: 'Resting My Eyes', mood: 'smooth', text: 'Elsewhere, an armored giant called the Fortress removes examinee after examinee. Akila falls asleep in the middle of it all. A fireball nearly hits him, and Miwa, a Hathor mercenary, pulls him clear.', line: 'Miwa: “Are you seriously sleeping during an exam?! You could have died!”  Akila: “I was just resting my eyes…”' },
    { type: 'scene', bg: 'moonlitRuins', arc: 'Arc 2', chapter: 'MISSION 21', title: 'The Art of Concentrated Flame', mood: 'ominous', text: 'Vasta, another Hathor mercenary, controls fire by its heat, density and speed: Will-o’-the-Wisp, Explosive Burst, Searing Comet, Steel-Melt. Miwa calls his sneak attacks against the rules.', line: 'Vasta: “The rules don’t protect you. Strategy does.”' },
    { type: 'fight', stage: 'moonlitRuins', arc: 'Arc 2', player: 'miwa', enemy: 'vasta', title: 'Fire and Steel', chapter: 'MISSION 21', intro: 'Kani Spirit-Blade Concealment. Put more Kani into the sword than Vasta puts heat into his flames, and out-concentrate him.' },
    { type: 'scene', bg: 'moonlitRuins', arc: 'Arc 2', chapter: 'MISSION 21', title: 'Pride Gets You Nowhere', mood: 'cool', text: 'Vasta concedes. When the dust clears, Akila has vanished, leaving his manga and his chocolates behind.', line: 'Vasta: “Your Kekku… your control… was superior. I concede defeat.”  Miwa: “Exam or not, pride gets you nowhere.”' },
    { type: 'scene', bg: 'hiddenCanyon', arc: 'Arc 2', chapter: 'MISSION 22', title: 'Best Nap Ever', mood: 'touching', text: 'Akila wakes with a brownie in hand as a tall boy with white hair walks past without looking back. Akira. He didn’t feel scary to Akila; he felt like someone fighting for something big. And Akila knows where the entrance to the next phase is: west, up the river, the left path, a hidden canyon.', line: 'Akila: “One day, I’ll meet him again. Until then… I’ll keep getting stronger.”' },
    { type: 'scene', bg: 'nightForest', arc: 'Arc 2', chapter: 'MISSION 22', title: 'Reunited', mood: 'touching', text: 'Night in the forest. Nico spots Rai through the trees and runs at him, and the two of them crash into a hug.', line: 'Nico: “Rai!!!!”  Rai: “Nico?!”  Nico: “I knew you’d make it, Rai!!”  Rai: “I knew you would too, Nico!!”' },
    // v1.49.2 the rest of the reunion page, Aaron's lines; Rikku is one of the group of friends here
    { type: 'scene', bg: 'nightForest', arc: 'Arc 2', chapter: 'MISSION 22', title: 'All Together Now', mood: 'touching', v: 29, text: 'Rikku is with Rai, and so are Diego and Mani.', line: 'Diego: “Hmph. Took you long enough.”  Mani: “The labyrinth isn’t over. We move on.”  Rikku: “No rest for the weary! Besides, we’re all together now.”  Rai: “Yeah! Together we’re unstoppable!!”' },
    { type: 'scene', bg: 'nightForest', arc: 'Arc 2', chapter: 'MISSION 22', title: 'No Matter the Path', mood: 'inspirational', v: 29, text: 'The next phase is waiting. And they’re ready.', line: 'Nico: “That’s what I’m talking about!! Friends. Comrades. Family. No matter the path, we walk it together.”' },
    { type: 'scene', bg: 'nightForest', arc: 'Arc 2', chapter: 'MISSION 22', title: 'Stronger Together', mood: 'inspirational', v: 30, text: 'Michelle steps out of the trees behind Nico.', line: 'Michelle: “Right behind you.”  Mani: “Let’s not waste any time.”  Diego: “Yeah, yeah. Just move.”  Nico: “We’ve both grown a lot, Rai. Can’t wait to see what you’ve been working on!”  Rai: “Ha! You already know. Let’s see who’s stronger now.”  Diego: “Spare me the contest. We all know who the strongest one here is.”  Michelle: “Focus, everyone. The next phase won’t be easy. But together, we’ll handle it.”  Diego: “Tsk. Fine. Just try not to slow me down.”' },
    { type: 'scene', bg: 'nightForest', arc: 'Arc 2', chapter: 'MISSION 22', title: 'She Walks Her Own Path', mood: 'touching', v: 30, text: 'Before they move out, Michelle stops Nico.', line: 'Michelle: “This is where we part ways, Nico. I’ve got to meet up with the others from my village. They’re waiting for me near the southern ridge. I won’t keep them waiting.”  Nico: “Yeah… I get it. Be careful out there, Michelle.”  Michelle: “I always am. That’s why I made it this far, right? Don’t get in too much trouble without me.”  Nico: “I won’t. You take care too.”  Nico: “(I’ll keep moving forward. For the ones we’ve lost. For the ones we’ll protect.)”' },
    { type: 'scene', bg: 'nightForest', arc: 'Arc 2', chapter: 'MISSION 22', title: 'Little Crumb', mood: 'smooth', v: 30, text: 'A little further on, they find Akila on the ground next to a box of brownies, fast asleep.', line: 'Nico: “Akila?!”  Rai: “You’ve got brownie and cookie crumbs all over you.”  Rikku: “He fell asleep with dessert in both hands.”  Mani: “He’s sleeping during the Badge Trials.”  Diego: “Typical. Akila has always been like this.”  Nico: “We’ve been through a fortress, a kingdom, and a whole registration process…”  Rai: “He’s definitely not taking this seriously…”  Rikku: “Maybe he just knows how to save energy.”  Mani: “Or maybe it’s an ability.”  Rikku: “Wake up, little crumb. The party’s not over without you.”  Akila: “Hnn… what time is it…?”  Rai: “Finally. He just doesn’t care until things get exciting.”  Akila: “Heh heh… sleep is training. Gotta keep my body and mind fresh!”  Nico: “That’s not how this works! This is not a picnic!”  Akila: “Then why do they give us snacks?”  Diego: “Let’s just get moving before he sleeps again.”  Nico: “Alright!! Lead the way, Rai!”' },
    { type: 'scene', bg: 'nightForest', arc: 'Arc 2', chapter: 'MISSION 22', title: 'One Path', mood: 'inspirational', v: 30, text: 'Our goal is simple. Find the entrance. Clear the trial. Advance to the next phase. We walk together. We fight together. We win together.' },
    { type: 'scene', bg: 'sportsArena', arc: 'Arc 2', chapter: 'MISSION 22', title: 'The Next Phase', mood: 'inspirational', text: 'The next phase is a Super Sports Arena: soccer field, tennis court, basketball court, kickball field. Phase 2, the Athletic Trials. Soccer is 3 vs 3, first to 5 goals. Red Team: Diego, Michelle and Nikki. Blue Team: Nico, Miwa and Rikku.', line: 'Diego: “It’s just soccer. I get to play against Nico. And Miwa. Besides… friends from home make the best rivals.”' },
    { type: 'sports', sport: 'soccer', stage: 'badgeTrials', arc: 'Arc 2', team1: ['diego', 'michelle', 'nikki'], team2: ['nico', 'miwa', 'rikku'], p1: 'diego', p2: 'rikku', title: 'Athletic Trials: Soccer', chapter: 'MISSION 22', intro: 'Red Team (you) against Blue Team, 3 vs 3, first to 5 goals. Win the match to clear Phase 2.' },
    { type: 'scene', bg: 'badgeTrials', arc: 'CURRENT END', chapter: 'TO BE CONTINUED', title: 'The Trials Go On', mood: 'inspirational', text: 'The soccer match is over, but Phase 2 isn’t. On the tennis court Akila faces Goro Voss, the Iron Fortress, and on the basketball court Akira and Awar share a team. The Badge Trials continue in Aaron’s next chapters.', line: 'Akila: “This is my time to shine!”' }
  ];

  // Mission Select (replay / testing): the arc starts plus every story fight in manga order, built from the same
  // records the briefing, VS card and fight use, so each card names exactly who you play, who you face and where.
  const missions = (() => {
    const nm = id => (characters[id] || {}).name || String(id).replace(/_/g, ' ');
    const stg = id => (stageOptions.find(x => x.id === id) || {}).name || id;
    const list = [{ title: 'Start Full Story', index: 0, tag: 'FULL RUN', desc: 'Play from Mission 0 (the Kekkushin prologue) through Mission 22, the Badge Trials soccer match.' }];
    let arc = '';
    story.forEach((it, i) => {
      if (it.arc !== arc && /^(Arc|Prologue)/.test(it.arc || '')) { arc = it.arc; list.push({ title: it.arc === 'Prologue' ? 'Mission 0: Prologue' : it.arc === 'Arc 1' ? 'Arc 1: Recommendation Mission' : it.arc === 'Arc 1.5' ? 'Arc 1.5: 105 Days in Kemt' : it.arc === 'Arc 2' ? 'Arc 2: Badge Trials' : it.arc, index: i, tag: it.arc.toUpperCase(), desc: 'Every scene and fight of the arc, in order.' }); }
      if (it.type !== 'fight' && it.type !== 'sports') return;
      const you = (it.team1 || [it.player]).map(nm).join(' & '), foe = (it.team2 || [it.enemy]).map(nm).join(' & ');
      list.push({ title: it.title, index: i, tag: it.chapter, desc: `You play ${you} · vs ${foe} · ${stg(it.stage)}`, fight: true });
    });
    const end = story.findIndex(it => it.arc === 'CURRENT END');
    if (end >= 0) list.push({ title: 'To Be Continued', index: end, tag: 'CURRENT END', desc: 'Phase 2 goes on: tennis and basketball are still to come in Aaron’s next chapters.' });
    return list;
  })();

  const SAVE_KEY_PREFIX = 'calamityWarStorySlot';
  const MAX_SAVE_SLOTS = 5;

  // Safe storage wrapper — falls back to in-memory storage when persistence is unavailable
  const _lsName = 'loc' + 'al' + 'Storage';
  const memStore = {};
  const safeStorage = {
    getItem(key) { try { return window[_lsName].getItem(key); } catch(e) { return memStore[key] || null; } },
    setItem(key, val) { try { window[_lsName].setItem(key, val); } catch(e) { memStore[key] = val; } },
    removeItem(key) { try { window[_lsName].removeItem(key); } catch(e) { delete memStore[key]; } }
  };

  function saveSlotKey(slot) {
    return `${SAVE_KEY_PREFIX}${slot}`;
  }

  function readSaveSlot(slot) {
    try {
      const raw = safeStorage.getItem(saveSlotKey(slot));
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.warn('Could not read save slot', slot, err);
      return null;
    }
  }

  // v1.28.11 Aaron lost a hard-won fight by going to the menu without saving: every story win now autosaves (an Autosave
  // card on Load Game, plus the slot you last saved to or loaded from), and leaving the story for the menu with unsaved
  // progress asks which slot to save to.
  const AUTO_SAVE_KEY = 'calamityWarStoryAuto';
  function storySavePayload() {
    const item = story[state.storyIndex] || story[0];
    return {
      version: '0.34', storyIndex: Math.max(0, state.storyIndex || 0), lastStoryIndex: Math.max(0, state.lastStoryIndex || state.storyIndex || 0),
      storyDifficulty: state.storyDifficulty || 'normal', title: item?.title || 'Story Mode', chapter: item?.chapter || 'STORY MODE', savedAt: new Date().toISOString()
    };
  }
  // v1.46 (Amber): a Theater video with `unlock` opens once that story fight is won (remembered even after a new game)
  const FILM_KEY = 'cw.filmsUnlocked';
  function fightsWon() { try { return JSON.parse(safeStorage.getItem(FILM_KEY) || '[]'); } catch (e) { return []; } }
  window.CWFilmLocked = title => {
    if (!title || fightsWon().includes(title)) return false;
    const at = story.findIndex(it => it.type === 'fight' && it.title === title); if (at < 0) return false;
    const past = [readAutoSave(), ...[1, 2, 3].map(n => { try { return JSON.parse(safeStorage.getItem(saveSlotKey(n)) || 'null'); } catch (e) { return null; } })];   // saves from before this update count too
    return !past.some(p => p && p.storyIndex > at);
  };
  function storyProgressMade() {   // call right after state.storyIndex moves forward on a win
    const won = story[state.lastStoryIndex], had = fightsWon();
    if (won && won.type === 'fight' && won.title && !had.includes(won.title)) safeStorage.setItem(FILM_KEY, JSON.stringify([...had, won.title]));
    const payload = storySavePayload();
    safeStorage.setItem(AUTO_SAVE_KEY, JSON.stringify(payload));
    if (state.activeSaveSlot) { safeStorage.setItem(saveSlotKey(state.activeSaveSlot), JSON.stringify(payload)); state.storyDirty = false; flashSmall(`Progress saved · Slot ${state.activeSaveSlot}`); }
    else { state.storyDirty = true; flashSmall('Progress autosaved'); }
  }
  function readAutoSave() { try { const raw = safeStorage.getItem(AUTO_SAVE_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }

  function writeSaveSlot(slot) {
    state.activeSaveSlot = slot; state.storyDirty = false;
    const item = story[state.storyIndex] || story[0];
    const payload = {
      version: '0.34',   // 0.34: what happens after those two fights (v1.54.2); 0.33: Pierre vs Rose (Mission 20) and Nikki vs Goro (Mission 21) added (v1.54.1); 0.32: four new scenes (Missions 11, 15, 17; v1.54); 0.31: Rai meets Rikku in Mission 18 instead of 22 (v1.51.1); 0.30: Aaron's manga pages between fights (Missions 15, 20, 22; v1.50); 0.29: the full reunion (Mission 22, v1.49.2); 0.28: Diego and Mani's ambush (Mission 18, v1.49.1); 0.27: Nico vs the Kekkushin (Mission 06) and the Terra City meetings (Mission 15) added (v1.49); 0.26: Danpen added to Mission 18 (v1.46.1); 0.25: Nico and Michelle's ambush added (v1.46); 0.24: Machai, Adrian and two Diego fights added (v1.33.4); 0.23: Rai vs Shanti added to Mission 02 (v1.31.0); 0.22: the 22-mission manga rebuild (v1.28.3); 0.21: Mission 00 added before Mission 01
      storyIndex: Math.max(0, state.storyIndex || 0),
      lastStoryIndex: Math.max(0, state.lastStoryIndex || state.storyIndex || 0),
      storyDifficulty: state.storyDifficulty || 'normal',
      title: item?.title || 'Story Mode',
      chapter: item?.chapter || 'STORY MODE',
      savedAt: new Date().toISOString()
    };
    safeStorage.setItem(saveSlotKey(slot), JSON.stringify(payload));
    renderSaveSlots();
    flashSmall(`Saved to Slot ${slot}.`);
  }

  function deleteSaveSlot(slot) {
    safeStorage.removeItem(saveSlotKey(slot));
    renderSaveSlots();
    flashSmall(`Slot ${slot} cleared.`);
  }

  function loadSaveSlot(slot) {
    const data = slot === 'auto' ? readAutoSave() : readSaveSlot(slot);
    if (data) { if (slot !== 'auto') state.activeSaveSlot = slot; state.storyDirty = false; }
    if (!data) {
      flashSmall(`Slot ${slot} is empty.`);
      return;
    }
    state.storyDifficulty = data.storyDifficulty || 'normal';
    // v1.28.3 the story was rebuilt from the manga, so an older save's index no longer lines up: find the same title,
    // else the same mission number, else the start
    let at = Math.max(0, Number(data.storyIndex) || 0);
    const V22 = data.version === '0.22', same = data.version === '0.23' || V22, moved = i => { i = Math.max(0, Number(i) || 0); return V22 && i >= story.findIndex(it => it.title === 'Round Two') ? i + 2 : i; };   // v1.31.0 two new entries in Mission 02 push later saves along
    // v1.51.1 the Rikku scenes moved from Mission 22 to 18: older saves are read in the old order, and one that stopped on those scenes goes on after them
    const lateOnes = story.filter(it => it.late), rest31 = story.filter(it => !it.late), nap = rest31.findIndex(it => it.title === 'Best Nap Ever'), order30 = [...rest31.slice(0, nap), ...lateOnes, ...rest31.slice(nap)], spot = it => !it ? story.length - 1 : story.indexOf(it.late ? rest31[nap] : it);
    const pre24 = order30.filter(it => !(it.v >= 24)), up24 = i => spot(pre24[i]);   // v1.33.4 new training-arc and Diego fights move older saves along
    if (same) at = up24(moved(at));
    else { const byTitle = story.findIndex(it => it.title === data.title), byChap = story.findIndex(it => it.chapter === data.chapter); at = byTitle >= 0 ? byTitle : byChap >= 0 ? byChap : 0; }
    // v1.46 the ambush (17) and Granny Esther (14) move 0.24 saves along; v1.46.1 Danpen (18) moves 0.24 and 0.25 saves along
    const since = { '0.24': 25, '0.25': 26, '0.26': 27, '0.27': 28, '0.28': 29, '0.29': 30, '0.30': 31, '0.31': 32, '0.32': 33, '0.33': 34, '0.34': 99 }[data.version], V24 = !!since, old = since === 99 ? story : since >= 32 ? story.filter(it => !(it.v >= since)) : V24 ? order30.filter(it => !(it.v >= since)) : story, up25 = i => { const it = old[Math.max(0, Number(i) || 0)]; return since >= 32 ? (it ? story.indexOf(it) : story.length - 1) : spot(it); };
    if (V24) at = up25(data.storyIndex);
    state.lastStoryIndex = V24 ? up25(data.lastStoryIndex ?? data.storyIndex) : same ? up24(moved(data.lastStoryIndex ?? data.storyIndex)) : at;
    refreshDifficultyUI();
    openStory(at);
  }

  function formatSaveDate(iso) {
    if (!iso) return 'No date';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Unknown date';
    return d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function renderSaveSlots() {
    const grid = document.getElementById('saveSlotGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const auto = readAutoSave();
    if (auto) {
      const card = document.createElement('article');
      card.className = 'save-slot-card filled autosave-card';
      card.innerHTML = `<div class="slot-tag">AUTOSAVE</div><h2>${auto.title}</h2><p>${auto.chapter || 'STORY MODE'} · ${String(auto.storyDifficulty || 'normal').toUpperCase()}</p>
        <em>Saved ${formatSaveDate(auto.savedAt)} · after your last story win</em><div class="slot-actions"><button type="button" data-load-auto="1">Load</button></div>`;
      grid.appendChild(card);
      card.querySelector('[data-load-auto]').addEventListener('click', () => loadSaveSlot('auto'));
    }
    for (let slot = 1; slot <= MAX_SAVE_SLOTS; slot++) {
      const data = readSaveSlot(slot);
      const card = document.createElement('article');
      card.className = 'save-slot-card' + (data ? ' filled' : ' empty');
      card.innerHTML = `
        <div class="slot-tag">SLOT ${slot}</div>
        <h2>${data ? data.title : 'Empty Slot'}</h2>
        <p>${data ? `${data.chapter || 'STORY MODE'} · ${String(data.storyDifficulty || 'normal').toUpperCase()}` : 'No save data yet.'}</p>
        <em>${data ? `Saved ${formatSaveDate(data.savedAt)}` : 'Choose Save Current to store progress here.'}</em>
        <div class="slot-actions">
          <button type="button" data-save-slot="${slot}">Save Current</button>
          <button type="button" data-load-slot="${slot}" ${data ? '' : 'disabled'}>Load</button>
          <button type="button" data-delete-slot="${slot}" ${data ? '' : 'disabled'}>Delete</button>
        </div>
      `;
      grid.appendChild(card);
    }
    grid.querySelectorAll('[data-save-slot]').forEach(btn => btn.addEventListener('click', () => writeSaveSlot(Number(btn.dataset.saveSlot))));
    grid.querySelectorAll('[data-load-slot]').forEach(btn => btn.addEventListener('click', () => loadSaveSlot(Number(btn.dataset.loadSlot))));
    grid.querySelectorAll('[data-delete-slot]').forEach(btn => btn.addEventListener('click', () => deleteSaveSlot(Number(btn.dataset.deleteSlot))));
  }

  function renderMissions() {
    const grid = document.getElementById('missionGrid');
    if (!grid) return;
    grid.innerHTML = missions.map((m, i) => `
      <button class="mission-card" data-mission-index="${m.index}">
        <span>${m.tag}</span>
        <strong>${String(i + 1).padStart(2, '0')}. ${m.title}</strong>
        <em>${m.desc}</em>
      </button>
    `).join('');
    grid.querySelectorAll('[data-mission-index]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.storyPlayer = null;
        openStory(Number(btn.dataset.missionIndex)); // the mission's own data decides who fights (no picker)
      });
    });
  }

  // v1.07: visible build label on the main menu and settings (testers report it with their results)
  const CW_BUILD = 'v1.59.3';
  window.CW_BUILD = CW_BUILD;
  { const b = document.createElement('div'); b.className = 'cw-build'; b.textContent = 'BUILD ' + CW_BUILD; document.body.appendChild(b); }
  function showScreen(name) {
    if (name === 'main' && state.storyDirty && !state._savePromptOpen && ['story', 'fight', 'gameOver', 'basketball', 'mission', 'storySetup'].includes(state.screen)) { askSaveBeforeMenu(); return; }
    document.body.classList.toggle('cw-show-build', name === 'main' || name === 'options');
    if (name !== 'basketball' && state.basketball) { state.basketball.stop(); state.basketball = null; }
    if (name !== 'dance' && document.querySelector('.cwc')) import('./engine3d/dance/charter.js').then(m => m.closeCharter());
    if (name !== 'dance') dzPreviewStop(false);
    const heavy = state.screen === 'basketball' || state.screen === 'dance';   // the 3D screen being left, if any
    if (name !== 'dance' && state.dance) { state.dance.stop(); state.dance = null; }
    clearReadyCountdown();
    if (name !== 'ready' && name !== 'fight') state.storyVersus = null;   // v1.49.3 a story fight you left must not start in place of the next Battle Mode match
    if (name !== 'fight') hideMatchOverPopup();
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[name].classList.add('active');
    state.screen = name;
    if (name === 'battleCharacters' && needsLocks()) labelContinue();
    if (name !== 'fight') {
      stopFight();
      if (window.CW3D && window.CW3D.running) window.CW3D.stop();
      if ((name === 'basketball' || name === 'dance' || heavy) && window.CW3D && window.CW3D.freeModels && matchMedia('(pointer: coarse)').matches) window.CW3D.freeModels();   // v1.46.1 a phone can't hold the last fight and a sport
      document.getElementById('fightScreen')?.classList.remove('engine-3d');
      state.fight3d = null;
    }
    applyLanguage();
    updateMusicForScreen(name);
    window.CWBeta && window.CWBeta.screen(name);
  }

  // v1.28.11 'Save your progress?' when leaving the story for the menu with progress that isn't in a slot yet
  function askSaveBeforeMenu() {
    state._savePromptOpen = true;
    if (window.CW3D && window.CW3D.running) window.CW3D.stop();
    const wrap = document.createElement('div'); wrap.className = 'cw-save-prompt';
    const p = storySavePayload();
    let html = `<div class="cw-save-box"><div class="kicker">STORY MODE</div><h2>Save your progress?</h2><p>${p.chapter} · ${p.title}</p><div class="cw-save-slots">`;
    for (let slot = 1; slot <= MAX_SAVE_SLOTS; slot++) { const d = readSaveSlot(slot); html += `<button type="button" data-slot="${slot}"><b>SLOT ${slot}</b><span>${d ? d.title : 'Empty'}</span></button>`; }
    html += `</div><div class="cw-save-row"><button type="button" data-skip="1">Leave without saving</button><button type="button" data-stay="1">Keep playing</button></div><em>Your last win is also in the Autosave on Load Game.</em></div>`;
    wrap.innerHTML = html; document.body.appendChild(wrap);
    const close = () => { wrap.remove(); state._savePromptOpen = false; };
    wrap.querySelectorAll('[data-slot]').forEach(b => b.addEventListener('click', () => { writeSaveSlot(Number(b.dataset.slot)); close(); showScreen('main'); }));
    wrap.querySelector('[data-skip]').addEventListener('click', () => { state.storyDirty = false; close(); showScreen('main'); });
    wrap.querySelector('[data-stay]').addEventListener('click', () => { close(); openStory(Math.max(0, state.storyIndex || 0)); });
  }

  // Game Over menu: the art is the screen (its painted GAME OVER / title stay); the three buttons sit in its empty frames
  // and the red highlight bar moves with the selection (arrows / W S / mouse; Enter picks it)
  const gameOverButtons = () => ['retryStoryBattle', 'loadStoryCheckpoint', 'gameOverMainMenu'].map(id => document.getElementById(id)).filter(Boolean);
  const gameOverIndex = () => Math.max(0, gameOverButtons().findIndex(b => b.classList.contains('selected')));
  function gameOverSelect(i) {
    const bs = gameOverButtons(); if (!bs.length) return;
    const k = (i + bs.length) % bs.length;
    bs.forEach((b, j) => b.classList.toggle('selected', j === k));
    playSfx('menuCursor', .25);
  }
  gameOverButtons().forEach((b, j) => b.addEventListener('mouseenter', () => { if (!b.classList.contains('selected')) gameOverSelect(j); }));
  function gameOverPrompt() {
    const el = document.querySelector('#gameOverScreen .go-prompt'); if (!el) return;
    const pad = window.CWPad && window.CWPad.connected();
    el.innerHTML = pad ? '<kbd class="pad a">A</kbd> Select <kbd>✚</kbd> Choose <kbd class="pad b">B</kbd> Main Menu'
      : '<kbd>Enter</kbd> Select <kbd>↑</kbd><kbd>↓</kbd> Choose <kbd>Esc</kbd> Main Menu';
  }
  document.addEventListener('cwPadChange', gameOverPrompt);
  function showStoryGameOver() {
    gameOverButtons().forEach((b, j) => b.classList.toggle('selected', j === 0));
    const item = state.lastFightItem || {};
    const nameOf = id => (characters[id] || {}).name || String(id).replace(/_/g, ' '), list = ids => [...new Set(ids)].map(nameOf).join(' & ');
    const foe = item.team2 || item.enemy ? list(item.team2 || [item.enemy]) : '';
    // v1.49.2 (Aaron): the screen shows whoever you were playing, not always Rai. Rai on his own keeps his painting; tools/gameover_pose.py + gameover_art.py made the rest
    const lost = [...new Set(item.team1 || [item.player || 'rai'])].slice(0, 3), alone = lost.length === 1 && lost[0] === 'rai';
    const art = document.querySelector('#gameOverScreen .go-art'), fallen = document.querySelector('#gameOverScreen .go-fallen');
    if (art) art.src = `./assets/ui/gameover_${alone ? 'bg' : 'field'}.webp`;
    if (fallen) { fallen.className = 'go-fallen n' + lost.length; fallen.innerHTML = ''; if (!alone) lost.forEach(id => { const im = new Image(); im.alt = ''; im.onerror = () => im.remove(); im.src = `./assets/ui/gameover_${id}.webp`; fallen.appendChild(im); }); }
    const mission = document.querySelector('#gameOverScreen .go-mission');
    if (mission) mission.innerHTML = item.title ? `<small>${item.chapter || ''}</small><b>${item.title}</b>${foe ? `<span>${list(lost)} defeated by ${foe}</span>` : ''}` : '';
    gameOverPrompt();
    showScreen('gameOver');
    playSfx('gameOver', 0.85);
    playEvilGameOverLaugh();
  }

  function retryStoryBattle() {
    if (state.lastFightItem && state.lastFightMode === 'story') {
      startFight(state.lastFightItem, 'story');
    } else {
      openStory(Math.max(0, state.lastStoryIndex || state.storyIndex || 0));
    }
  }

  function loadStoryCheckpoint() {
    openStory(Math.max(0, state.lastStoryIndex || 0));
  }

  function setStoryScreen(item) {
    document.getElementById('chapterTag').textContent = item.chapter || 'STORY MODE';
    document.getElementById('storyTitle').textContent = item.title;
    document.getElementById('storyText').textContent = item.text;
    document.getElementById('speakerLine').textContent = item.line || '';
    const storyBackdrop = document.getElementById('storyBackdrop');
    storyBackdrop.style.backgroundImage = `url('${assets[item.bg || 'forest']}')`;
  }

  function openStory(index = 0) {
    // v1.28 branch scenes (Mission 00): a scene with branch 'win' / 'lose' plays only after that result
    const skips = it => it && it.type === 'scene' && it.branch && it.branch !== state.storyBranch;
    while (skips(story[index])) index++;
    state.storyIndex = index;
    const item = story[state.storyIndex];
    if (item) window.CWBeta && window.CWBeta.chapter(item.chapter);
    if (!item) return showScreen('extras');   // v1.46 the story is over: the end credits
    if (item.type === 'fight' || item.type === 'sports') {
      // a mission picked straight from the list: its briefing, then the VS, all from the same encounter record
      playStoryScenes(sceneBeats([], item), { chapter: item.chapter }, () => item.type === 'sports' ? startStorySports(item) : showStoryVersus(item));
      return;
    }
    // a run of scenes (same arc) and the fight that closes it
    const block = []; let j = index;
    while (story[j] && story[j].type === 'scene' && story[j].arc === item.arc) { if (!skips(story[j])) block.push(story[j]); j++; }
    state.storyBranch = null;   // a branch only colours the scenes right after its fight
    const fight = story[j] && (story[j].type === 'fight' || story[j].type === 'sports') && story[j].arc === item.arc ? story[j] : null;
    setStoryScreen(item);
    showScreen('story');
    playStoryScenes(sceneBeats(block, fight), { chapter: item.chapter }, () => {
      state.storyIndex = j;
      if (fight && fight.type === 'sports') startStorySports(fight);
      else if (fight) showStoryVersus(fight);
      else openStory(j);
    });
  }

  // the VS poster for a story fight, built from the same encounter record the fight uses
  function showStoryVersus(item) {
    const p1 = clampTeam(item.team1 || [item.player || 'rai']), p2 = clampTeam(item.team2 || [item.enemy || 'guard']);
    state.storyVersus = item;
    state.battle.stage = item.stage || state.battle.stage;
    showScreen('ready');
    renderVersusPoster(p1, p2, 'story');
    const v = document.querySelector('#readyScreen .vs4');
    if (v) { const m = v.querySelector('.vs4-mode'); if (m) m.textContent = `${item.chapter || 'STORY'} · ${item.title || ''}`; }
    prepareThenCount(p1, p2, () => showScreen('story'));
  }

  // v1.28.3 a story mission played as a Calamity Sports match (Ch.44 Phase 2: the Athletic Trials soccer match).
  // Same module and rules as the Sports menu, with the manga's teams; win to go on, lose (or leave) to replay the briefing.
  function startStorySports(item) {
    const SP = SPORTS[item.sport]; if (!SP) { state.storyIndex += 1; return openStory(state.storyIndex); }
    window.CWSport = item.sport; showScreen('basketball');
    const setup = document.getElementById('basketballSetup'), root = document.getElementById('basketballRoot');
    setup.classList.add('hidden'); root.innerHTML = '';
    let won = false, crowdOn = true; try { crowdOn = localStorage.getItem('cw.sportsCrowd') !== 'off'; } catch (e) {}
    import(SP.mod).then(m => {
      if (state.screen !== 'basketball') return; window.CWBeta && window.CWBeta.startMatch(item.sport);
      m.start(root, { p1: item.p1 || SP.p1, p2: item.p2 || SP.p2, colors: ['red', 'blue'], powers: true, strings: SP.strings(), crowd: crowdOn, volume: state.settings.volume ?? .7, mute: !!state.settings.mute,
        onResult: r => { window.CWBeta && window.CWBeta.endMatch('finished'); won = r.score[0] > r.score[1]; if (won) recordSportsWin(item.sport); },
        onExit: () => { m.stop(); state.basketball = null; if (won) { state.storyIndex = story.indexOf(item) + 1; storyProgressMade(); openStory(state.storyIndex); } else openStory(story.indexOf(item)); } });
      state.basketball = m;
    }).catch(err => { console.error('[story sports]', err); openStory(story.indexOf(item)); });
  }

  function continueStory() {
    state.storyIndex += 1;
    openStory(state.storyIndex);
  }

  function skipToFight() {
    const next = story.findIndex((item, i) => i >= state.storyIndex && (item.type === 'fight' || item.type === 'sports'));
    if (next >= 0) openStory(next);
  }

  // ============================================================== v0.82 STORY SCENES (illustrated dialogue)
  // Until story videos exist, every mission plays as a talking-portrait scene built from the story data itself:
  // narration from `text`, dialogue from `line`, and a fight briefing from the fight record (`intro`, team1/team2),
  // so the briefing, the VS poster and the fight always show the same encounter. Nothing here writes new dialogue.
  const SCENE_SHADOW = {};   // guards and ambushers are the ninja (Aaron, Dec 28)
  const SCENE_SEEN_KEY = 'cw.scenesSeen';
  const sceneCutout = id => {
    const k = SELECT_CARD_OVERRIDES[id] || id;
    if (SCENE_SHADOW[k] || SCENE_SHADOW[id]) return `./assets/cutouts/${SCENE_SHADOW[k] || SCENE_SHADOW[id]}.svg`;
    return `./assets/cutouts/${k}.webp`;
  };
  // Source-matched expression variants for exact spoken lines. Only opt-in expressions load an additional image.
  // Keyed to the authored line as well as the character and scene; if the script changes, neutral is the safe default.
  const SCENE_FACE_CUES = [
    ['Old Man Adrian', 'adrian', 'I see independent training took an interesting turn.', 'amused'],
    ['Why Are We Walking?', 'shanti', 'Like hell. Come take them.', 'defiant'],
    ['The 26th Presence', 'nico', 'I was wondering how some little kid could be on par with me.', 'skeptical'],
    ['Two Days Later', 'rai', 'Wait!!! Where are we even going?', 'surprised'],
    ['Top Floor Battle', 'dammo', 'I am Dammo, and this is my fortress. Tell me, son of Malachai, have you noticed it yet?', 'speaking'],
    ['The Art of Concentrated Flame', 'vasta', 'The rules don’t protect you. Strategy does.', 'smug'],
    ['Pride Gets You Nowhere', 'vasta', 'Your Kekku… your control… was superior. I concede defeat.', 'defeated'],
    ['Aries Kingdom', 'kuromaku', 'I know you can hear me. Please, stop this man before he kills us all.', 'crying'],
  ];
  // v1.46 characters who are in a narrated beat without a line of their own, and how they look there
  const SCENE_NARR_FACES = { 'They Hunt in Packs': { kekkushin: 'rallying' }, 'First Lesson': { kekkushin: 'menacing' }, 'Surrounded': { kekkushin: 'triumphant' }, 'Still Standing': { kekkushin: 'defeated' }, 'Saved': { kekkushin: 'hurt' }, 'Inside the Fortress': { kekkushin: 'menacing' }, 'Nico vs the Kekkushin': { kekkushin: 'rallying' }, 'The Girl Who Doomed Us All': { kuromaku: 'smile' }, 'Aries Kingdom': { kuromaku: 'worried' }, 'The Art of Concentrated Flame': { vasta: 'neutral' }, 'Pride Gets You Nowhere': { vasta: 'surprised' } };
  function sceneFaceSrc(b, id) {
    const nf = b.kind !== 'say' && SCENE_NARR_FACES[b.title]; if (nf && nf[id]) return `./assets/cutouts/expressions/${id}_${nf[id]}.webp`;
    if (b.kind !== 'say' || b.speaker !== id) return sceneCutout(id);
    const cue = SCENE_FACE_CUES.find(([title, who, line]) => b.title === title && who === id && line === b.text);
    if (cue) return `./assets/cutouts/expressions/${id}_${cue[3]}.webp`;
    // v1.55 everyone's faces (Amber's expression pack, Dec 29 2026): each line has its own, chosen from what is said; a new line shows the speaking face
    const F = SCENE_FACES, n = F && ((F.lines[id] || {})[String(b.text || '').slice(0, 40)] || F.talk[id]); return n ? `./assets/cutouts/expressions/${n}.webp` : sceneCutout(id);
  }
  let SCENE_FACES = null; fetch('./data/scene-faces.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => { SCENE_FACES = j; }).catch(() => {});
  function sceneLoadFace(img, id, url) {
    if (img.dataset.faceUrl === url) return;
    const neutral = sceneCutout(id);
    img.dataset.faceUrl = url;
    img.onerror = () => {
      const pending = './assets/cutouts/pending.svg';
      if (img.getAttribute('src') === neutral) { img.onerror = null; img.src = pending; }
      else img.src = neutral;
    };
    img.src = url;
  }
  // people who talk in the story without being fighters (Kuromaku's art: Amber, Dec 25 2026)
  const SCENE_ONLY = { kuromaku: { name: 'KUROMAKU', color: '#e0304a' } };
  const sceneName = id => (characters[id] || SCENE_ONLY[id] || {}).name || String(id).toUpperCase();
  const sceneColor = id => (characters[id] || SCENE_ONLY[id] || {}).color || '#d6ae68';
  // first names as they appear in the story text -> roster ids
  const SCENE_NAMES = (() => {
    const map = {};
    ['rai', 'shanti', 'nico', 'adrian', 'malachai', 'diego', 'mani', 'rikku', 'akila', 'akira', 'shinichi', 'yuta', 'daisuke', 'michelle', 'miwa', 'vasta', 'diastre', 'nikki', 'baburu', 'machai', 'mahje', 'raijin', 'esther', 'roger', 'dammo', 'handler', 'rose', 'pierre', 'goro', 'mammon', 'semuda', 'dante', 'awar_aries', 'kekkushin']
      .forEach(id => { if (characters[id]) map[sceneName(id).split(/\s+/)[0].replace(/[^A-Za-z]/g, '').toLowerCase()] = id; });
    Object.keys(SCENE_ONLY).forEach(id => { map[id] = id; });
    map.tengansha = 'handler'; map.tenganisha = 'handler';
    return map;
  })();
  const sceneSpeakerId = name => SCENE_NAMES[String(name || '').trim().split(/\s+/)[0].replace(/[^A-Za-z]/g, '').toLowerCase()] || null;
  function sceneMentions(text) {
    const out = [];
    String(text || '').replace(/[A-Z][a-z]+/g, (w, at, all) => {
      const id = SCENE_NAMES[w.toLowerCase()];
      if (id && !/^\s+Manor/.test(all.slice(at + w.length)) && !out.includes(id)) out.push(id); // "Malachai Manor" is a place
      return w;
    });
    return out;
  }
  // "Nico: “Truce?”  Rai: “For now.”" -> [{who:'Nico', say:'Truce?'}, ...]; anything without a quote is a system line
  function sceneLines(line) {
    const out = [], re = /([^:“”]+?):\s*“([^”]*)”/g; let m;
    while ((m = re.exec(line || ''))) out.push({ who: m[1].trim(), say: m[2].trim() });
    if (!out.length && line) out.push({ system: String(line).trim() });
    return out;
  }
  // who stands where: the coming fight's own side on the left, its opponents on the right, everyone else fills in
  function sceneSides(cast, fight) {
    const t1 = fight ? clampTeam(fight.team1 || [fight.player || 'rai']) : [], t2 = fight ? clampTeam(fight.team2 || [fight.enemy || 'guard']) : [];
    const L = [], R = [];
    cast.forEach(id => (t2.includes(id) ? R : t1.includes(id) ? L : null)?.push(id));
    cast.forEach(id => { if (!L.includes(id) && !R.includes(id)) (L.length <= R.length ? L : R).push(id); });
    return [...L.slice(0, 2).map((id, k) => [id, 'L', k]), ...R.slice(0, 2).map((id, k) => [id, 'R', k])];
  }
  function sceneBeats(block, fight) {
    const beats = [];
    block.forEach((it, i) => {
      const lines = sceneLines(it.line);
      const speakers = lines.map(l => sceneSpeakerId(l.who)).filter(Boolean);
      const cast = sceneSides([...new Set([...speakers, ...sceneMentions(it.text)])].slice(0, 4), fight);   // v1.33.4 (Aaron: "it says Rai but has Nico on the screen") whoever talks is always on screen
      const head = { chapter: it.chapter, title: it.title, bg: assets[it.bg || 'forest'] || assets.forest, mood: it.mood };
      // v1.43 (Aaron: "people should KNOW the story"): film = one of his videos first, back = a flashback told in its own look, flash = the
      // whole scene is a memory. They live on the scene itself, so story saves keep pointing at the same missions
      for (const f of [].concat(it.film || [])) beats.push({ ...head, kind: 'film', cast, film: f, text: '', first: false });   // one anime scene or several back to back
      if (it.text) beats.push({ ...head, kind: 'narr', cast, text: it.text, first: true, flash: !!it.flash });
      (it.back || []).forEach((b, k) => beats.push({ ...head, bg: assets[b.bg] || head.bg, kind: 'narr', mood: 'memory', cast: sceneSides(b.cast || [], null), text: b.text, flash: true, flashOf: k === 0 ? it.backOf : '', first: false }));
      let now = cast;   // v1.50
      lines.forEach((l, k) => {
        if (l.system) beats.push({ ...head, kind: 'system', cast, text: l.system, first: !it.text && k === 0 });
        else { const sp = sceneSpeakerId(l.who);
          if (sp && !now.some(c => c[0] === sp)) { const quiet = id => lines.slice(0, k).map(q => sceneSpeakerId(q.who)).lastIndexOf(id), out = now.reduce((a, c) => quiet(c[0]) < quiet(a[0]) ? c : a); now = now.map(c => c === out ? [sp, c[1], c[2]] : c); }
          beats.push({ ...head, kind: 'say', cast: now, speaker: sceneSpeakerId(l.who), who: l.who, text: l.say, first: !it.text && k === 0 }); }
      });
      for (const f of [].concat(it.filmAfter || [])) beats.push({ ...head, kind: 'film', cast, film: f, text: '', first: false });   // v1.46 a video that runs straight into the fight
    });
    if (fight) {
      const t1 = clampTeam(fight.team1 || [fight.player || 'rai']), t2 = clampTeam(fight.team2 || [fight.enemy || 'guard']);
      const stage = stageOptions.find(st => st.id === fight.stage);
      beats.push({ kind: 'brief', chapter: fight.chapter, title: fight.title, first: true, t1, t2,
        bg: stage ? stageBgUrl(stage) : (assets[fight.stage] || assets.forest), text: fight.intro || '',
        where: stage ? stage.name : '' });
    }
    return beats;
  }
  // v1.52.8 (Amber: "why is the card the same for the top two?"): the tournament ring stands in front of the plaza painting, so its card shows the ring itself
  function stageCard(id) { return id === 'badgeTrials' ? './assets/tour_badgeTrials.jpg' : assets[id]; }
  function stageBgUrl(st) { return stageUrlFor(st && st.id); }
  function markSceneSeen(chapter) {
    if (!chapter) return;
    try { const seen = JSON.parse(safeStorage.getItem(SCENE_SEEN_KEY) || '[]'); if (!seen.includes(chapter)) { seen.push(chapter); safeStorage.setItem(SCENE_SEEN_KEY, JSON.stringify(seen)); } } catch (e) { /* storage off */ }
  }

  let scenePlayer = null;
  function playStoryScenes(beats, opts = {}, done = () => {}) {
    if (scenePlayer) scenePlayer.close(true);
    if (!beats.length) { done(); return; }
    const gallery = !!opts.gallery;
    const root = document.createElement('div');
    root.id = 'cwScene'; root.className = 'cw-scene' + (gallery ? ' gallery' : '');
    root.innerHTML = `
      <div class="sc-bg a"></div><div class="sc-bg b"></div><div class="sc-shade"></div>
      <div class="sc-cast"></div>
      <div class="sc-bar top"></div><div class="sc-bar bot"></div>
      <div class="sc-head"><small class="sc-chap"></small><h2 class="sc-title"></h2><span class="sc-where"></span></div>
      <div class="sc-vs" aria-hidden="true">VS</div>
      <div class="sc-box" role="dialog" aria-live="polite"><div class="sc-name"></div><p class="sc-text"></p><i class="sc-next">▼</i></div>
      <div class="sc-ui">
        ${gallery ? '' : '<button type="button" class="sc-menu">MENU</button><button type="button" class="sc-save">SAVE</button>'}
        <button type="button" class="sc-auto" aria-pressed="false">AUTO</button>
        <button type="button" class="sc-skip">${gallery ? 'CLOSE' : 'SKIP'} <b>▸▸</b></button>
      </div>
      <div class="sc-hint"></div>`;
    document.body.appendChild(root);
    const $ = q => root.querySelector(q);
    const cast = $('.sc-cast'), box = $('.sc-box'), nameEl = $('.sc-name'), textEl = $('.sc-text');
    let i = -1, typing = 0, full = '', shown = 0, auto = false, autoT = 0, bgFlip = false, closed = false;
    const figs = {};
    const hint = () => { $('.sc-hint').textContent = window.CWPad && window.CWPad.connected() ? 'Ⓐ next · Ⓑ skip' : matchMedia('(pointer: coarse)').matches ? 'Tap for next' : 'Click / Enter next · A auto · Esc skip'; };
    hint();

    function setBg(url) {
      const a = $('.sc-bg.a'), b = $('.sc-bg.b'), on = bgFlip ? a : b, off = bgFlip ? b : a;
      if (off.dataset.url === url) return;
      on.style.backgroundImage = `url('${url}')`; on.dataset.url = url;
      on.classList.add('on'); off.classList.remove('on'); bgFlip = !bgFlip;
    }
    function figure(id, side, slot, foe) {
      let f = figs[id];
      if (!f) {
        f = document.createElement('figure'); f.className = 'sc-fig'; f.dataset.id = id;
        const img = new Image(); img.alt = ''; img.decoding = 'async';
        f.appendChild(img); cast.appendChild(f); figs[id] = f;
        f.classList.add(side === 'L' ? 'from-l' : 'from-r');
        requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('in')));
      }
      f.dataset.side = side; f.dataset.slot = slot; f.classList.toggle('foe', !!foe);
      return f;
    }
    function layout(b) {
      const want = [];
      if (b.kind === 'brief') {
        b.t1.slice(0, 2).forEach((id, k) => want.push([id, 'L', k, false]));
        b.t2.slice(0, 2).forEach((id, k) => want.push([id, 'R', k, true]));
      } else {
        b.cast.forEach(([id, side, slot]) => want.push([id, side, slot, false]));
      }
      const ids = want.map(w => w[0]);
      Object.keys(figs).forEach(id => { if (!ids.includes(id)) { const f = figs[id]; delete figs[id]; f.classList.remove('in'); setTimeout(() => f.remove(), 450); } });
      want.forEach(([id, side, slot, foe]) => {
        const f = figure(id, side, slot, foe);
        sceneLoadFace(f.firstElementChild, id, sceneFaceSrc(b, id));
        f.classList.toggle('lead', b.kind !== 'say' && !!(SCENE_NARR_FACES[b.title] || {})[id]);   // the one this beat is about stands in front
        f.classList.toggle('talk', b.kind === 'say' ? b.speaker === id : b.kind !== 'say');
        f.classList.toggle('dim', b.kind === 'say' && b.speaker !== id);
      });
      root.classList.toggle('solo', want.length === 1);
    }
    function type(text) {
      full = text; shown = 0; textEl.style.minHeight = ''; textEl.textContent = text; textEl.style.minHeight = textEl.offsetHeight + 'px'; root.style.setProperty('--box-top', (root.clientHeight - box.offsetTop) + 'px');   // v1.46 the box takes its full size at once and the characters stand above it on upright screens
      textEl.textContent = ''; box.classList.remove('done');
      clearInterval(typing);
      typing = setInterval(() => {
        shown = Math.min(full.length, shown + 2);
        textEl.textContent = full.slice(0, shown);
        if (shown >= full.length) finishType();
      }, 28);
    }
    function finishType() {
      clearInterval(typing); typing = 0; textEl.textContent = full; box.classList.add('done');
      clearTimeout(autoT);
      if (auto) autoT = setTimeout(next, 1500 + full.length * 32);
    }
    let filming = false;
    function show(b) {
      setBg(b.bg); root.classList.toggle('flash', !!b.flash);
      if (b.kind === 'film') {
        layout({ ...b, cast: [] }); box.className = 'sc-box'; nameEl.textContent = ''; textEl.textContent = ''; root.dataset.kind = 'film';
        const go = window.CWOpening && window.CWOpening.clip; if (!go) { next(); return; }
        filming = true; go(b.film, () => { filming = false; if (!closed) next(); }, 'SKIP ▸▸'); return;
      }
      if (b.mood && audioSources.music['story_' + b.mood]) startMusic('story_' + b.mood);   // a mood with no track yet keeps the current one
      if (b.first) {
        $('.sc-chap').textContent = b.chapter || 'STORY';
        $('.sc-title').textContent = b.title || '';
        $('.sc-where').textContent = b.where || '';
        const h = $('.sc-head'); h.classList.remove('in'); void h.offsetWidth; h.classList.add('in');
        markSceneSeen(b.chapter);
      }
      root.dataset.kind = b.kind;
      layout(b);
      if (b.kind === 'say') {
        const sid = b.speaker;
        nameEl.textContent = sid ? sceneName(sid) : (b.who || '').toUpperCase();
        nameEl.style.setProperty('--nc', sid ? sceneColor(sid) : '#d6ae68');
        box.className = 'sc-box say';
        type(`“${b.text}”`);
      } else if (b.kind === 'system') {
        nameEl.textContent = ''; box.className = 'sc-box system'; type(b.text);
      } else if (b.kind === 'brief') {
        nameEl.textContent = 'BRIEFING'; nameEl.style.setProperty('--nc', '#e8463a'); box.className = 'sc-box brief';
        type(b.text);
      } else {
        nameEl.textContent = b.flash ? 'FLASHBACK' + (b.flashOf ? ' · ' + b.flashOf : '') : ''; nameEl.style.setProperty('--nc', '#e6c48a'); box.className = 'sc-box narr' + (b.flash ? ' mem' : ''); type(b.text);
      }
    }
    function next() {
      if (closed) return;
      clearTimeout(autoT);
      if (typing) { finishType(); return; }
      i += 1;
      if (i >= beats.length) { close(false); return; }
      if (i > 0) playSfx('characterLock', .35);
      show(beats[i]);
    }
    function close(silent) {
      if (closed) return; closed = true;
      clearInterval(typing); clearTimeout(autoT);
      window.removeEventListener('keydown', onKey, true);
      root.classList.add('out');
      setTimeout(() => root.remove(), 380);
      if (scenePlayer === api) scenePlayer = null;
      if (!silent) done();
    }
    function onKey(ev) {
      // typing a name on the scoreboard (it can open over a cutscene, e.g. a tournament clear) must not drive the scene
      if ((window.CWBoards && CWBoards.open()) || /^(INPUT|TEXTAREA|SELECT)$/.test((ev.target && ev.target.tagName) || '')) return;
      if (filming) return;
      const k = ev.key;
      if (k === 'Enter' || k === ' ' || k === 'ArrowRight' || k === 'z' || k === 'Z' || k === 'j' || k === 'J') { ev.preventDefault(); ev.stopImmediatePropagation(); next(); }
      else if (k === 'Escape' || k === 'Backspace') { ev.preventDefault(); ev.stopImmediatePropagation(); close(false); }
      else if (k === 'a' || k === 'A') { ev.preventDefault(); ev.stopImmediatePropagation(); toggleAuto(); }
      else { ev.stopImmediatePropagation(); }
    }
    function toggleAuto() {
      auto = !auto; const b = $('.sc-auto'); b.classList.toggle('on', auto); b.setAttribute('aria-pressed', String(auto));
      if (auto && !typing) { clearTimeout(autoT); autoT = setTimeout(next, 900); }
    }
    window.addEventListener('keydown', onKey, true);
    root.addEventListener('click', ev => { if (!ev.target.closest('.sc-ui')) next(); });
    $('.sc-skip').addEventListener('click', ev => { ev.stopPropagation(); close(false); });
    $('.sc-auto').addEventListener('click', ev => { ev.stopPropagation(); toggleAuto(); });
    $('.sc-menu')?.addEventListener('click', ev => { ev.stopPropagation(); close(true); renderMissions(); showScreen('mission'); });
    $('.sc-save')?.addEventListener('click', ev => { ev.stopPropagation(); close(true); renderSaveSlots(); showScreen('loadGame'); });
    const api = { close, next };
    scenePlayer = api;
    // preload portraits + backgrounds so nothing pops in mid-line
    [...new Set(beats.flatMap(b => [...(b.cast || []).map(c => c[0]), ...(b.t1 || []), ...(b.t2 || [])]))].forEach(id => { const im = new Image(); im.src = sceneCutout(id); });
    [...new Set(beats.filter(b => b.kind === 'say' && b.speaker).map(b => sceneFaceSrc(b, b.speaker)))].forEach(u => { const im = new Image(); im.src = u; });
    [...new Set(beats.map(b => b.bg).filter(Boolean))].forEach(u => { const im = new Image(); im.src = u; });
    requestAnimationFrame(() => { root.classList.add('on'); next(); });
    return api;
  }

  // Gallery replay: one entry per mission chapter, in story order; chapters not reached yet stay locked
  window.CWStoryScenes = {
    list() {
      let seen = [];
      try { seen = JSON.parse(safeStorage.getItem(SCENE_SEEN_KEY) || '[]'); } catch (e) { /* ignore */ }
      const out = [];
      story.forEach(it => {
        let e = out.find(o => o.chapter === it.chapter);
        if (!e) { e = { chapter: it.chapter, arc: it.arc, title: it.title, bg: it.type !== 'scene' ? stageBgUrl(stageOptions.find(st => st.id === it.stage)) : assets[it.bg || 'forest'], seen: seen.includes(it.chapter) }; out.push(e); }
      });
      return out;
    },
    play(chapter, onClose) {
      const items = story.filter(it => it.chapter === chapter);
      const fight = items.find(it => it.type === 'fight' || it.type === 'sports');
      return playStoryScenes(sceneBeats(items.filter(it => it.type === 'scene'), fight || null), { gallery: true }, onClose || (() => {}));
    },
    beats: (index) => { const it = story[index]; return it ? sceneBeats(it.type === 'scene' ? [it] : [], it.type !== 'scene' ? it : null) : []; },
    get open() { return !!scenePlayer; }
  };

  const rosterGrid = document.getElementById('rosterGrid');

  function makeRandomCard(label, onClick) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card random-card random-art-card';
    card.style.setProperty('--c', '#d6ae68');
    card.style.setProperty('--fighter-color', '#d6ae68');
    card.style.setProperty('--portrait-image', safeCssUrl(assets.randomSelectCard || './assets/select_cards/random_card.jpg'));
    card.setAttribute('aria-label', label);
    card.innerHTML = `<span class="portrait-slot random-portrait-slot" aria-hidden="true"></span><strong>${label}</strong><span class="p1 random-badge">AI PICK</span>`;
    card.addEventListener('click', onClick);
    return card;
  }

  function renderRoster() {
    rosterGrid.innerHTML = '';
    rosterGrid.appendChild(makeRandomCard('RANDOM', () => {
      state.selected = randomCharacter();
      updateSelectedPanel(state.selected);
      renderRoster();
      flashSmall(`Random picked ${characters[state.selected].name}.`);
    }));
    roster.forEach(id => {
      const c = characters[id];
      const card = document.createElement('button');
      card.className = 'card' + (id === state.selected ? ' selected' : '') + (isLockedCharacter(id) ? ' locked' : '');
      card.style.setProperty('--c', c.color);
      card.style.setProperty('--fighter-color', c.color);
      card.style.setProperty('--portrait-image', safeCssUrl(selectCardSrc(id)));
      card.innerHTML = `<span class="portrait-slot" data-overlay-role="portrait" data-asset-key="${id}_portrait"></span><strong>${c.name}${isLockedCharacter(id) ? '<br>LOCKED' : ''}</strong>${id === state.selected ? '<span class="p1">P1</span>' : ''}`;
      card.addEventListener('click', () => {
        if (isLockedCharacter(id)) return;
        state.selected = id;
        updateSelectedPanel(id);
        renderRoster();
      });
      rosterGrid.appendChild(card);
    });
  }

  function updateSelectedPanel(id) {
    const c = characters[id];
    document.getElementById('selectedName').textContent = c.name;
    document.getElementById('selectedSubtitle').textContent = c.role;
    const avatar = document.getElementById('selectedAvatar');
    avatar.className = 'big-avatar';
    avatar.style.setProperty('--avatar', c.color);
    avatar.style.setProperty('--portrait-image', `url('${selectCardSrc(id)}')`);
    if (use3DEngine() && window.CW3D.preview) {
      let cv = avatar.querySelector('canvas.cw3d-preview');
      if (!cv) { avatar.innerHTML = ''; cv = document.createElement('canvas'); cv.className = 'cw3d-preview'; avatar.appendChild(cv); }
      avatar.classList.add('has-3d');
      const show = () => window.CW3D.preview(cv, id, { glbId: isTrainingDummyId(id) ? trainingDummyVariantKey() : id, outfit: costumeOutfit('p1', id), portrait: selectCardSrc(id) }); show();
      let fits = document.getElementById('selectedFits'); if (!fits) { fits = document.createElement('div'); fits.id = 'selectedFits'; avatar.insertAdjacentElement('afterend', fits); }
      outfitRows(fits, [{ id, side: 'p1' }], show);
    }
    const labels = ['Attack', 'Speed', 'Defense', 'Technique', 'Power'];
    document.getElementById('selectedStats').innerHTML = labels.map((l, i) => `<div>${l}<span><i style="width:${c.stats[i]}%"></i></span></div>`).join('');
    document.getElementById('selectedBio').textContent = c.bio;
  }

  function flashSmall(text) {
    const box = document.getElementById('fightMessage');
    if (!box || state.screen === 'fight') return;
    box.textContent = text;
  }

  function stageLabel(id) {
    return (stageOptions.find(s => s.id === id) || stageOptions[0]).name;
  }

  function getStageIndex(id = state.battle.stage) {
    const idx = stageOptions.findIndex(s => s.id === id);
    return idx >= 0 ? idx : 0;
  }

  function setStageByIndex(index) {
    const total = stageOptions.length;
    const wrapped = ((Number(index) || 0) % total + total) % total;
    state.stageWheelIndex = wrapped;
    state.battle.stage = stageOptions[wrapped].id;
  }

  function rotateStage(delta) {
    setStageByIndex(getStageIndex() + delta);
    renderStageSelect();
  }

  function selectStage(id) {
    setStageByIndex(getStageIndex(id));
    renderStageSelect();
  }

  function randomizeStageSpin() {
    stopStageHoverPreview(true);
    if (ring.spinning) return;
    const randomBtn = document.getElementById('randomStage');
    const target = Math.floor(Math.random() * stageOptions.length);
    if (randomBtn) randomBtn.disabled = true;
    ring.spinning = true; playSfx('stageWhoosh', .8);
    document.getElementById('stageWheel')?.classList.add('spinning');
    stageRingGoTo(target, 2500, 1);
    setStageByIndex(target);
    setTimeout(() => {
      ring.spinning = false;
      document.getElementById('stageWheel')?.classList.remove('spinning');
      renderStageSelect(false);
      stageRingLand();
      playSfx('characterLock', .8);
      flashSmall(`Random stage: ${stageLabel(state.battle.stage)}.`);
      if (randomBtn) randomBtn.disabled = false;
    }, 2650);
  }

  function startStageHoverPreview() {
    if (state.stageSpinTimer || state.stageHoverTimer) return;
    const randomBtn = document.getElementById('randomStage');
    if (randomBtn) randomBtn.classList.add('preview-spinning');
    state.stageHoverTimer = setInterval(() => {
      setStageByIndex(getStageIndex() + 1);
      renderStageSelect(true);
    }, 85);
  }

  function stopStageHoverPreview(keepCurrent = true) {
    if (!state.stageHoverTimer) return;
    clearInterval(state.stageHoverTimer);
    state.stageHoverTimer = null;
    const randomBtn = document.getElementById('randomStage');
    if (randomBtn) randomBtn.classList.remove('preview-spinning');
    if (!keepCurrent) setStageByIndex(getStageIndex());
    renderStageSelect(false);
  }

  function renderGallery() {
    document.getElementById('stageGallery').innerHTML = stageOptions.map(stage => `<div class="stage-card" style="background-image:url('${stageCard(stage.id)}')"><span>${stage.name}</span></div>`).join('');
  }

  // v1.37.0 Aaron's world map (world-map.js): regions with their missions and stages
  function renderWorldMap() {
    const host = document.getElementById('worldMapHost'); if (!host || !window.CWWorldMap) return;
    window.CWWorldMap.render(host, {
      missions: missions.filter(m => m.fight).map(m => ({ index: m.index, title: m.title, chapter: story[m.index] && story[m.index].chapter })), stages: stageOptions, img: stageCard, tone: playMenuTone,
      here: state.storyIndex > 0 && story[state.storyIndex] ? story[state.storyIndex].chapter : '',
      playMission: i => { playMenuTone('confirm'); state.storyPlayer = null; openStory(i); },
      fightAt: id => { setStageByIndex(getStageIndex(id)); playMenuTone('confirm'); document.querySelector('#mainScreen [data-action="pvp"], [data-action="pvp"]').click(); }
    });
  }

  function clearReadyCountdown() {
    if (state.readyTimer) {
      clearInterval(state.readyTimer);
      state.readyTimer = null;
    }
  }

  const battleModeDescriptions = {
    'pvp-local': 'Local multiplayer battle with both Player 1 and Player 2 selectable.',
    'pvp-ai': 'Player 1 fights a CPU-controlled opponent using the chosen difficulty.',
    'cpu-cpu': 'CPU vs CPU watch mode for testing, QA, and chaos.'
  };

  function currentFormatLabel() {
    const f = state.battle.format || '1v1';
    if (f === '1v1') return '1v1 Single Battle';
    if (f === '2v2') return '2v2 Team Battle';
    if (f === '3v3') return '3v3 Team Battle';
    return `${getBattleTeam('p1').length}v${getBattleTeam('p2').length} Custom Battle`;
  }

  function applyBattleFormat(format, shouldRender = true) {
    state.battle.format = format;
    if (format === '1v1') {
      state.battle.type = 'single';
      setTeamSize('p1', 1, false);
      setTeamSize('p2', 1, false);
    } else if (format === '2v2') {
      state.battle.type = 'team';
      setTeamSize('p1', 2, false);
      setTeamSize('p2', 2, false);
    } else if (format === '3v3') {
      state.battle.type = 'team';
      setTeamSize('p1', 3, false);
      setTeamSize('p2', 3, false);
    } else {
      state.battle.type = 'team';
      state.battle.format = 'custom';
    }
    if (shouldRender) renderBattleModeSetup();
  }

  function renderBattleModeSetup() {
    const mode = state.battle.mode || 'pvp-local';
    const type = state.battle.type || 'single';
    const format = state.battle.format || '1v1';
    const p1Size = getBattleTeam('p1').length;
    const p2Size = getBattleTeam('p2').length;
    const modeText = document.getElementById('battleModeText');
    const typeText = document.getElementById('battleTypeText');
    const p2Row = document.getElementById('setupP2Row');
    if (modeText) modeText.textContent = battleModeDescriptions[mode] || battleModeDescriptions['pvp-local'];
    if (typeText) typeText.textContent = format === '1v1'
      ? '1v1 uses the single-battle select screen with one large P1 and P2 preview.'
      : format === '2v2'
        ? '2v2 uses the team select screen with two locked team slots per side.'
        : format === '3v3'
          ? '3v3 uses the full team select screen with leader/partner/support slots.'
          : 'Custom keeps the old chaos option: any 1–3 fighter combination per side.';
    document.querySelectorAll('#battleModeButtons [data-battle-mode]').forEach(btn => btn.classList.toggle('active', btn.dataset.battleMode === mode));
    document.querySelectorAll('#battleFormatButtons [data-battle-format]').forEach(btn => btn.classList.toggle('active', btn.dataset.battleFormat === format));
    const custom = format === 'custom';
    document.querySelectorAll('[data-setup-size="p1"]').forEach(btn => {
      const active = Number(btn.dataset.size) === p1Size;
      btn.classList.toggle('active', active);
      btn.disabled = !custom;
    });
    document.querySelectorAll('[data-setup-size="p2"]').forEach(btn => {
      const active = Number(btn.dataset.size) === p2Size;
      btn.classList.toggle('active', active);
      btn.disabled = !custom;
    });
    if (p2Row) p2Row.querySelector('span').textContent = t('p2Fighters');
    renderCwBattleMode();
  }

  // v0.99 Settings screen (target art IMG_0491): category tabs on the left, rows on the right. The existing controls are
  // moved (not copied) into the rows, so every listener and saved setting keeps working. Only real settings appear.
  function buildCwSettings() {
    const scr = document.getElementById('optionsScreen'), card = scr && scr.querySelector('.options-card');
    if (!card || scr.querySelector('.cw-set')) return;
    const $ = id => document.getElementById(id);
    const labelOf = id => { const e = $(id); return e ? e.closest('label') : null; };
    const TABS = [
      { key: 'gameplay', label: 'GAMEPLAY', ico: '⚔', groups: [
        ['ROUNDS', [['block', '.round-time-setting', 'Round Time'], ['block', '.health-layer-setting', 'Health Bars']]],
        ['MATCH', [['select', 'handicapSelect', 'Handicap'], ['select', 'languageSelect', 'Language']]] ] },
      { key: 'controls', label: 'CONTROLS', ico: '⌨', groups: [
        ['KEYBOARD', [['block', '.fight-keys-setting', 'Fights'], ['block', '.dance-keys-setting', 'Dance Battle']]] ] },
      { key: 'audio', label: 'AUDIO', ico: '🔊', groups: [
        ['VOLUME', [['range', 'gameVolumeSlider', 'Game Volume', 'gameVolumeReadout']]],
        ['SOUND', [['toggle', 'toggleMenuMute', 'Mute Menu Sounds'], ['toggle', 'toggleAnnouncerVoice', 'Announcer Voice']]] ] },
      { key: 'video', label: 'VIDEO', ico: '🖥', groups: [
        ['GRAPHICS', [['toggle', 'toggle3DEngine', '3D Fight Engine'], ['select', 'graphicsQuality', 'Graphics Quality'], ['select', 'physicsLevel', 'Character Physics'], ['toggle', 'toggleCalmCamera', 'Gentle Camera (less shake and zoom)'], ['toggle', 'toggleBlood', 'Blood Effects'], ['toggle', 'toggleStageCrowd', 'Stadium Audience'], ['toggle', 'toggleUnlockAll', 'Unlock All Transformations (testing)']]],
        ['EXPERIMENTAL', [['toggle', 'toggle3DModels', 'Turnaround Models (Rai, Nico)']]] ] },
      { key: 'access', label: 'ACCESSIBILITY', ico: '♿', groups: [
        ['ASSISTS', [['toggle', 'toggleAssist', 'Story Assist Hints'], ['toggle', 'toggleDebug', 'Show Hitboxes']]] ] }
    ];
    const wrap = document.createElement('div'); wrap.className = 'cw-set';
    wrap.innerHTML = '<div class="cw-set-title">SETTINGS</div><nav class="cw-set-nav"></nav><div class="cw-set-panel"></div>' +
      '<div class="cw-set-hints"><span><kbd>↵</kbd>Confirm</span><span><kbd>Esc</kbd>Back</span></div>';
    const nav = wrap.querySelector('.cw-set-nav'), panel = wrap.querySelector('.cw-set-panel');
    const pages = {};
    for (const T of TABS) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.tab = T.key; b.innerHTML = `<i>${T.ico}</i>${T.label}`; nav.appendChild(b);
      const pg = document.createElement('div'); pg.className = 'cw-set-page'; pg.dataset.tab = T.key; panel.appendChild(pg); pages[T.key] = pg;
      for (const [title, items] of T.groups) {
        const h = document.createElement('h3'); h.textContent = title; pg.appendChild(h);
        for (const [kind, ref, text, extra] of items) {
          const row = document.createElement('div'); row.className = 'cw-set-row ' + kind;
          const name = document.createElement('span'); name.className = 'nm'; name.textContent = text; row.appendChild(name);
          const ctl = document.createElement('div'); ctl.className = 'ctl'; row.appendChild(ctl);
          if (kind === 'block') { const blk = card.querySelector(ref); if (!blk) continue; blk.querySelector('h2')?.remove(); ctl.appendChild(blk); row.classList.add('wide'); }
          else {
            const input = $(ref); if (!input) continue; const lab = input.closest('label');
            if (kind === 'toggle') {
              const tg = document.createElement('div'); tg.className = 'cw-tog';
              tg.innerHTML = '<button type="button" data-d="-1">‹</button><b></b><button type="button" data-d="1">›</button>';
              const sync = () => { tg.querySelector('b').textContent = input.checked ? 'ON' : 'OFF'; tg.classList.toggle('on', input.checked); };
              tg.addEventListener('click', ev => { if (ev.target.closest('button') || ev.target.tagName === 'B') { input.click(); sync(); } });
              input.addEventListener('change', sync); input.classList.add('cw-hidden-input'); ctl.appendChild(input); ctl.appendChild(tg); sync();
            } else if (kind === 'select') { ctl.appendChild(input); }
            else if (kind === 'range') { ctl.appendChild(input); const ro = $(extra); if (ro) ctl.appendChild(ro); }
            if (lab) lab.remove();
          }
          pg.appendChild(row);
        }
      }
    }
    const back = document.createElement('button'); back.type = 'button'; back.className = 'back'; back.innerHTML = '<i>↶</i>BACK';
    back.addEventListener('click', () => scr.querySelector('.back-btn')?.click()); nav.appendChild(back);
    const show = key => { nav.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === key)); Object.entries(pages).forEach(([k, p]) => p.classList.toggle('on', k === key)); };
    nav.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });
    // public beta: the page to turn statistics off again, Privacy and feedback (each only while it is switched on in beta-config.js)
    const B = window.CWBeta;
    if (B && (B.statsOn || B.privacyOn || B.feedbackOn)) {
      const b = document.createElement('button'), pg = document.createElement('div'), h = document.createElement('h3'); b.type = 'button'; b.dataset.tab = 'beta'; b.innerHTML = '<i>✦</i>PRIVACY'; nav.insertBefore(b, back); pg.className = 'cw-set-page'; pg.dataset.tab = 'beta'; h.textContent = 'PUBLIC BETA'; pg.appendChild(h); panel.appendChild(pg); pages.beta = pg;
      if (B.statsOn) pg.appendChild(B.toggle());
      [['privacyOn', 'Privacy', 'privacy'], ['feedbackOn', 'Send Feedback', 'feedback']].forEach(([on, text, k]) => { if (!B[on]) return; const x = document.createElement('button'); x.type = 'button'; x.className = 'cwbeta-set'; x.textContent = text; x.onclick = () => B.open(k); pg.appendChild(x); });
    }
    // anything left in the old card (notes) stays reachable but out of the way
    scr.appendChild(wrap); card.classList.add('cw-set-legacy'); show('gameplay');
  }
  setTimeout(() => {
    buildCwSettings();
    const v = document.getElementById('gameVolumeSlider');
    if (v) { const f = () => v.style.setProperty('--fill', v.value + '%'); v.addEventListener('input', f); f(); }
  }, 0);

  // v0.99 Battle Mode screen (target art IMG_0489): rows mirror and drive the same state as the classic setup panel
  function renderCwBattleMode() {
    const root = document.querySelector('#pvpScreen .cw-bm'); if (!root) return;
    const mode = state.battle.mode || 'pvp-local', team = (state.battle.format || '1v1') !== '1v1';
    const n1 = getBattleTeam('p1').length || 1, n2 = getBattleTeam('p2').length || 1;
    const c1 = mode === 'cpu-cpu' || (mode === 'pvp-ai' && state.battle.cpuSide === 'p1') ? 'cpu' : 'player';
    const c2 = mode === 'online' ? 'online' : mode === 'cpu-cpu' || (mode === 'pvp-ai' && state.battle.cpuSide !== 'p1') ? 'cpu' : 'player';
    const on = { type: team ? 'team' : 'single', p1: String(n1), p2: String(n2), c1, c2, diff: state.cpuDifficulty || 'normal', rnd: state.battle.randomizeMatch ? 'on' : 'off' };
    root.querySelectorAll('[data-bm][data-v]').forEach(b => b.classList.toggle('active', on[b.dataset.bm] === b.dataset.v));
    root.querySelectorAll('[data-needs="team"]').forEach(r => r.classList.toggle('off', !team));
    root.querySelectorAll('[data-needs="cpu"]').forEach(r => r.classList.toggle('off', c1 !== 'cpu' && c2 !== 'cpu'));
    const fig = n => Array.from({ length: n }, () => '<i class="fig"></i>').join('');
    document.getElementById('cwBmP1').innerHTML = fig(n1); document.getElementById('cwBmP2').innerHTML = fig(n2);
    const combos = []; for (let a = 1; a <= 3; a++) for (let b = 1; b <= 3; b++) combos.push(`<span class="${a === n1 && b === n2 ? 'on' : ''}">${a}v${b}</span>`);
    document.getElementById('cwBmCombos').innerHTML = combos.join('');
  }
  // v1.41.1 (Aaron couldn't get to the party link): ONLINE opens the room screen itself. It used to only light up, and Continue
  // then started a same-screen fight; nothing in the menus had led to the lobby since the v0.99 Battle Mode redesign
  function openOnline(create) {
    const go = () => { window.CWOnline.open(); if (create && !window.CWOnline.state.connected && window.CWOnline.state.role !== 'host') window.CWOnline.host(); };
    if (state.battle.mode === 'online') state.battle.mode = 'pvp-local';
    if (window.CWOnline) return go();
    let n = 0; const wait = setInterval(() => { if (window.CWOnline) { clearInterval(wait); go(); } else if (++n > 40) { clearInterval(wait); window.CWEngine && window.CWEngine.trouble(); } }, 250);
  }
  function cwBattleModeClick(b) {
    const k = b.dataset.bm, v = b.dataset.v;
    if (k === 'friend' || v === 'online') return openOnline(false);
    const n1 = getBattleTeam('p1').length || 1, n2 = getBattleTeam('p2').length || 1;
    const sizes = (a, c) => { if (a === c) applyBattleFormat(a === 1 ? '1v1' : `${a}v${c}`, false); else { applyBattleFormat('custom', false); setTeamSize('p1', a, false); setTeamSize('p2', c, false); } };
    if (k === 'type') { if (v === 'single') applyBattleFormat('1v1', false); else if ((state.battle.format || '1v1') === '1v1') applyBattleFormat('3v3', false); }
    else if (k === 'p1' || k === 'p2') { if ((state.battle.format || '1v1') === '1v1') return; sizes(k === 'p1' ? +v : n1, k === 'p2' ? +v : n2); }
    else if (k === 'c1' || k === 'c2') {
      const other = document.querySelector('#pvpScreen .cw-bm [data-bm="' + (k === 'c1' ? 'c2' : 'c1') + '"].active');
      const c1 = k === 'c1' ? v : (other ? other.dataset.v : 'player'), c2 = k === 'c2' ? v : (other ? other.dataset.v : 'cpu');
      if (c1 === 'cpu' && c2 === 'cpu') state.battle.mode = 'cpu-cpu';
      else if (c1 === 'player' && c2 === 'player') state.battle.mode = 'pvp-local';
      else { state.battle.mode = 'pvp-ai'; state.battle.cpuSide = c1 === 'cpu' ? 'p1' : 'p2'; }
    }
    else if (k === 'diff') document.querySelector(`#cpuDifficultyButtons [data-difficulty="${v}"]`)?.click();
    else if (k === 'rnd') state.battle.randomizeMatch = v === 'on';
    else if (k === 'back') return void document.querySelector('#pvpScreen .back-btn')?.click();
    else if (k === 'go') {
      document.querySelector('#pvpScreen .mode-card [data-action="battle-open-select"]')?.click();
      if (state.battle.randomizeMatch) setTimeout(() => document.getElementById('randomBoth')?.click(), 60);
      return;
    }
    renderBattleModeSetup();
  }
  document.addEventListener('click', e => { const b = e.target.closest('#pvpScreen .cw-bm [data-bm]'); if (b) cwBattleModeClick(b); });

  function setBattleSetupMode(mode) {
    state.battle.mode = mode;
    if (mode === 'pvp-ai' && !state.battle.cpuSide) state.battle.cpuSide = 'p2';
    renderBattleModeSetup();
  }

  function setBattleFormat(format) {
    applyBattleFormat(format, true);
  }

  function setSetupSize(side, size) {
    if (state.battle.format !== 'custom') return;
    setTeamSize(side, size, false);
    renderBattleModeSetup();
  }

  function battleModeLabel(mode = state.battle.mode) {
    if (mode === 'pvp-local') return 'BATTLE MODE · PLAYER VS PLAYER';
    if (mode === 'pvp-ai') return 'BATTLE MODE · PLAYER VS CPU';
    if (mode === 'cpu-cpu') return 'BATTLE MODE · CPU VS CPU';
    if (mode === 'training') return 'TRAINING MODE';
    if (mode === 'tournament') return 'TOURNAMENT MODE';
    return 'BATTLE SETUP';
  }

  function battleSideController(side) {
    const mode = state.battle.mode;
    if (mode === 'cpu-cpu') return 'CPU';
    if (mode === 'training') return side === 'p1' ? 'PLAYER' : (trainingDummyType() === 'kekkushin' ? 'KEKKUSHIN' : 'DUMMY');   // v1.28.7 Amber: the Kekkushin is named Kekkushin everywhere
    if (mode === 'pvp-ai') return state.battle.cpuSide === side ? 'CPU' : 'PLAYER';
    return side === 'p1' ? 'PLAYER 1' : 'PLAYER 2';
  }

  function battleSideSlotLabel(side) {
    return side === 'p1' ? t('player1').toUpperCase() : t('player2').toUpperCase();
  }

  function setBattleCpuSide(side) {
    if (state.battle.mode !== 'pvp-ai') return;
    state.battle.cpuSide = side === 'p1' ? 'p1' : 'p2';
    // Move the active cursor to the human-controlled side so character picking feels natural.
    state.battle.activeSide = state.battle.cpuSide === 'p1' ? 'p2' : 'p1';
    state.battle.activeSlot = 0;
    renderBattleCharacters();
  }

  function defaultTeam(side, size) {
    const defaults = side === 'p2'
      ? ['nico', 'shanti', 'adrian']
      : ['rai', 'nico', 'shanti'];
    const output = [];
    defaults.forEach(id => {
      if (output.length < size && characters[id] && !isLockedCharacter(id)) output.push(id);
    });
    roster.forEach(id => {
      if (output.length < size && characters[id] && !isLockedCharacter(id) && !output.includes(id)) output.push(id);
    });
    return output.slice(0, size);
  }


  function shuffled(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function tournamentDifficultyFor(index) {
    if (index < 3) return 'easy';
    if (index < 7) return 'normal';
    if (index < 10) return 'hard';
    return 'extreme';
  }

  // v1.28 (Amber): Tournament mode is the Badge Trials bracket. Sixteen fighters; you play four best-of-3 rounds (Round of
  // 16, Quarterfinal, Semifinal, Final), all on the one tournament stage you pick (v1.30). The other matches of each round are decided off
  // screen (weighted by the fighters' stats) and the bracket screen shows the whole draw between your fights.
  const TOUR_ROUNDS = ['Round of 16', 'Quarterfinal', 'Semifinal', 'Final'];
  const TOUR_DIFF = ['easy', 'normal', 'hard', 'extreme'];
  // v1.30 (Aaron: "like Dragon Ball Z, so only use a tournament stage"; Amber: pick your fighter, then pick which tournament):
  // one stage for the whole bracket, and going over the edge of the ring loses the round
  const TOUR_STAGES = [
    { id: 'badgeTrials', name: 'Badge Trials', place: 'Terra Tournament Ring', note: 'The raised stone ring under an open sky, with the whole city watching.' },
    { id: 'finalArena', name: 'Zenith Tournament', place: 'Badge Trials Final Arena', note: 'The packed dome, the compass ring and the big screen.' }
  ];
  const tourStage = id => TOUR_STAGES.find(x => x.id === id) || TOUR_STAGES[0];
  const isRingStage = id => TOUR_STAGES.some(x => x.id === id);
  function showTournamentPicker() {
    let el = document.getElementById('tourPick'); if (el) el.remove();
    el = document.createElement('div'); el.id = 'tourPick'; document.body.appendChild(el);
    let cur = Math.max(0, TOUR_STAGES.findIndex(x => x.id === state.tourStageId)), padHeld = true;
    el.innerHTML = `<style>
      #tourPick{position:fixed;inset:0;z-index:9000;background:radial-gradient(ellipse at 50% 15%,#2a1450 0%,#0c0816 72%);color:#f4ecff;font-family:inherit;display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:14px;padding:22px 18px;overflow:auto}
      #tourPick h2{margin:0;letter-spacing:.12em;font-size:clamp(20px,3vw,32px);color:#e8c25a;text-align:center}
      #tourPick p{margin:0;opacity:.85;font-size:14px;text-align:center}
      #tourPick .tp-row{display:flex;gap:18px;width:100%;max-width:1060px;justify-content:center}
      #tourPick .tp-card{flex:1;max-width:510px;min-width:0;padding:0;text-align:left;font:inherit;color:inherit;cursor:pointer;border-radius:12px;overflow:hidden;background:#150d26;border:2px solid rgba(255,255,255,.14)}
      #tourPick .tp-card.on{border-color:#e8c25a;box-shadow:0 0 34px rgba(232,194,90,.35)}
      #tourPick .tp-card img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
      #tourPick .tp-card div{padding:12px 16px 14px}
      #tourPick .tp-card b{display:block;font-size:20px;letter-spacing:.06em;color:#e8c25a}
      #tourPick .tp-card i{display:block;font-style:normal;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#c8a0ff;margin:2px 0 6px}
      #tourPick .tp-card span{font-size:13px;opacity:.85}
      #tourPick .tp-go{display:flex;gap:12px}
      #tourPick .tp-go button{font:inherit;font-weight:700;letter-spacing:.08em;min-height:44px;padding:10px 24px;border-radius:8px;border:0;background:linear-gradient(180deg,#e8c25a,#b8902a);color:#1a1028;cursor:pointer}
      #tourPick .tp-go button.ghost{background:transparent;color:#f4ecff;border:1px solid rgba(255,255,255,.35)}
      @media (max-width:640px){#tourPick{justify-content:flex-start}#tourPick .tp-row{flex-direction:column;align-items:center}#tourPick .tp-card{width:100%;flex:none}#tourPick .tp-card img{aspect-ratio:2/1}}
    </style>
    <h2>CHOOSE YOUR TOURNAMENT</h2>
    <p>Every round is fought on this stage. Get knocked out of the ring and you lose the match.</p>
    <div class="tp-row">${TOUR_STAGES.map((x, i) => `<button type="button" class="tp-card" data-tp="${i}"><img src="./assets/tour_${x.id}.jpg" alt=""><div><b>${x.name}</b><i>${x.place}</i><span>${x.note}</span></div></button>`).join('')}</div>
    <div class="tp-go"><button type="button" data-tp="go">ENTER</button><button type="button" class="ghost" data-tp="back">Back</button></div>`;
    const cards = [...el.querySelectorAll('.tp-card')], mark = () => cards.forEach((c, i) => { c.classList.toggle('on', i === cur); c.setAttribute('aria-pressed', i === cur); });
    const move = d => { cur = (cur + d + cards.length) % cards.length; mark(); playMenuTone('move'); };
    const close = () => { el.remove(); removeEventListener('keydown', key, true); clearInterval(poll); };
    const go = () => { close(); playMenuTone('confirm'); state.tourStageId = TOUR_STAGES[cur].id; startTournamentMode(state.tourStageId); };
    const back = () => { close(); };   // the fighter select is still open underneath
    const key = e => { const k = e.key.toLowerCase(); if (['arrowleft', 'a', 'arrowup', 'w'].includes(k)) move(-1); else if (['arrowright', 'd', 'arrowdown', 's'].includes(k)) move(1); else if (k === 'enter' || k === 'j' || k === ' ') go(); else if (k === 'escape') back(); else return; e.preventDefault(); e.stopImmediatePropagation(); };
    const poll = setInterval(() => { const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!g) { padHeld = false; return; } const b = i => !!(g.buttons[i] && g.buttons[i].pressed), x = g.axes[0] || 0, L = b(14) || x < -.5, R = b(15) || x > .5, any = L || R || b(0) || b(1); if (any && !padHeld) { if (L) move(-1); else if (R) move(1); else if (b(0)) go(); else back(); } padHeld = any; }, 50);
    addEventListener('keydown', key, true); mark();
    cards.forEach((c, i) => c.addEventListener('click', () => { if (cur === i) return go(); cur = i; mark(); playMenuTone('move'); }));
    el.querySelector('[data-tp="go"]').addEventListener('click', go); el.querySelector('[data-tp="back"]').addEventListener('click', back);
  }
  // v1.54 (Aaron, Dec 28): win the final and somebody may still be waiting. Badge Trials: Dante, at random for most fighters, always for Awar (his
  // son). Zenith Tournament: Malachai, at random but never twice in a row. They are kept out of that tournament's own bracket, so it stays a surprise
  const TOUR_BOSS = { badgeTrials: { id: 'dante_aries', odds: 1 / 3, always: ['awar_aries', 'awar'] }, finalArena: { id: 'malachai', odds: 1 / 3, noRepeat: true } };
  const BOSS_LAST_KEY = 'cw.tourBossLast.v1';
  function rollTourBoss(stage, player) {
    const B = TOUR_BOSS[stage]; if (!B || canonId(player) === B.id) return null;
    let last = false; if (B.noRepeat) try { last = localStorage.getItem(BOSS_LAST_KEY) === B.id; } catch (e) {}
    const hit = (B.always || []).includes(player) || (!last && Math.random() < B.odds);
    if (B.noRepeat) try { localStorage.setItem(BOSS_LAST_KEY, hit ? B.id : ''); } catch (e) {}
    return hit ? B.id : null;
  }
  function startTournamentMode(stageId) {
    const player = (state.selected && characters[state.selected] && !isLockedCharacter(state.selected)) ? state.selected : 'rai';
    const hidden = (TOUR_BOSS[tourStage(stageId || state.tourStageId).id] || {}).id, others = shuffled(playableCharacters().filter(id => id !== player && id !== 'kekkushin' && id !== hidden));
    const field = [player, ...others.slice(0, 15)];
    while (field.length < 16) field.push(others[field.length % Math.max(1, others.length)] || 'kekkushin');
    const draw = shuffled(field.slice(1)); draw.splice(Math.floor(Math.random() * 8) * 2, 0, player);   // the player lands in a random first-round pair
    state.tournament = { format: 'bracket', stage: tourStage(stageId || state.tourStageId).id, player, rounds: [draw], index: 0, total: TOUR_ROUNDS.length, results: [] };
    showTournamentBracket();
  }
  const tourPower = id => { const c = characters[id] || {}; const st = c.stats || [60, 60, 60, 60, 60]; return st.reduce((a, b) => a + b, 0) + (c.hp || 100) * .3; };
  // decide every match of the current round except the player's (the player's result arrives from the fight)
  function tourAdvance(playerWon) {
    const t = state.tournament, cur = t.rounds[t.index], next = [];
    for (let i = 0; i < cur.length; i += 2) {
      const a = cur[i], b = cur[i + 1];
      if (a === t.player || b === t.player) { next.push(playerWon ? t.player : (a === t.player ? b : a)); continue; }
      const pa = tourPower(a), pb = tourPower(b); next.push(Math.random() < pa / (pa + pb) ? a : b);
    }
    t.rounds.push(next); t.index += 1;
  }
  function tourOpponent() { const t = state.tournament, cur = t.rounds[t.index] || [], i = cur.indexOf(t.player); return i < 0 ? null : cur[i ^ 1]; }
  // the bracket, the call-out and the champion screen are drawn by tournament-bracket.js
  function showTournamentBracket() {
    const t = state.tournament; if (!t) return;
    const key = id => { const k = SELECT_CARD_OVERRIDES[id] || id; return k === 'handler' ? 'tenganisha' : k; }, boss = t.index >= t.total && t.boss || null, champion = t.index >= t.total && !boss ? t.rounds[t.total][0] : null, st = tourStage(t.stage);
    window.CWTourBracket.show({ t, champion, boss, beaten: t.bossBeaten || null, opp: champion ? null : boss || tourOpponent(), stage: st, rounds: TOUR_ROUNDS, level: difficultyLabel(boss ? 'extreme' : TOUR_DIFF[t.index] || 'normal'), names: id => (characters[id] || {}).name || id, key, cut: id => `./assets/cutouts/${key(id)}.webp`,
      L: { champion: 'Champion', wins: 'wins the tournament', fight: 'Fight', quit: 'Quit', menu: 'Main Menu', rule: 'Best of 3. A ring out loses the match.', boss: 'Secret Boss', beat: 'Secret boss defeated' },
      tone: k => playMenuTone(k), sfx: k => playSfx(k, .8), go: () => startTournamentFight(), quit: () => { state.tournament = null; showScreen('main'); } });
  }

  function startTournamentFight() {
    const t = state.tournament;
    if (!t || t.format !== 'bracket') return startTournamentMode();
    if (t.index >= t.total && !t.boss) return showTournamentBracket();
    const boss = t.index >= t.total ? t.boss : null, enemy = boss || tourOpponent() || randomCharacter(t.player);
    const stage = tourStage(t.stage).id, cup = tourStage(t.stage).name;   // v1.30 the same ring from the first round to the final
    state.cpuDifficulty = boss ? 'extreme' : TOUR_DIFF[t.index] || 'normal';
    if (boss) return startFight({ player: t.player, enemy, stage, secretBoss: { hp: 1.2, dmg: 1.05, ki: 85, tune: { ultFirst: true } }, title: `${cup} Secret Boss: ${characters[t.player].name} vs ${characters[enemy].name}`, chapter: `${cup.toUpperCase()} · SECRET BOSS`, intro: `You won the ${cup}. ${characters[enemy].name} isn’t finished with you. Win best 2 out of 3. A ring out loses the whole match.` }, 'tournament');
    startFight({
      player: t.player,
      enemy,
      stage,
      title: `${cup} ${TOUR_ROUNDS[t.index]}: ${characters[t.player].name} vs ${characters[enemy].name}`,
      chapter: `${cup.toUpperCase()} · ${TOUR_ROUNDS[t.index].toUpperCase()}`,
      intro: `${cup}. Difficulty: ${difficultyLabel(state.cpuDifficulty)}. Win best 2 out of 3 to advance. A ring out loses the whole match.`
    }, 'tournament');
  }

  function beginStoryCharacterSelect() {
    // Show the battle character select UI for story mode.
    // P1 picks their fighter; P2 is locked to the story-defined enemy.
    state.battle.mode = 'story';
    state.battle.type = 'single';
    state.battle.format = '1v1';
    state.battle.activeSide = 'p1';
    state.battle.activeSlot = 0;
    state.battle.cpuSide = 'p2';

    // Default P1 to rai (story protagonist) or previously selected
    const p1Default = state.storyPlayer || state.selected || 'rai';
    setBattleTeam('p1', [p1Default]);
    setBattleTeam('p2', ['nico']); // placeholder, will be overridden per-fight

    renderBattleCharacters();

    // Customize header for story mode
    const title = document.getElementById('battleRosterTitle');
    if (title) title.textContent = 'STORY MODE — SELECT YOUR FIGHTER';
    const target = document.getElementById('battleActiveTarget');
    if (target) target.textContent = 'Choose your character for Story Mode';
    const p2Label = document.querySelector('.ready-team-p2 h2');
    // Hide P2 side controls in story mode — enemy is story-defined
    const p2Panel = document.getElementById('battleP2Preview');
    if (p2Panel) p2Panel.style.opacity = '0.3';
    const p2Controls = document.getElementById('battleP2SlotControls');
    if (p2Controls) p2Controls.innerHTML = '<div style="text-align:center;padding:1rem;color:#8a7a6a;font-size:.7rem">Opponents are drawn as you climb the ladder</div>';
    const randomP2Btn = document.getElementById('randomP2');
    if (randomP2Btn) randomP2Btn.style.display = 'none';
    const randomBothBtn = document.getElementById('randomBoth');
    if (randomBothBtn) randomBothBtn.style.display = 'none';

    showScreen('battleCharacters');

    // Update back button text for story mode
    const backBtn = document.getElementById('battleCharBackBtn');
    if (backBtn) backBtn.textContent = '← Story Setup';
  }

  function beginTournamentCharacterSelect() {
    // Tournament: pick your fighter first, then which tournament (the stage), then the bracket.
    beginStoryCharacterSelect();
    state.battle.mode = 'tournament';
    const title = document.getElementById('battleRosterTitle');
    if (title) title.textContent = 'TOURNAMENT — SELECT YOUR FIGHTER';
    const target = document.getElementById('battleActiveTarget');
    if (target) target.textContent = '4 rounds · best 2 of 3 · one tournament ring';
    const p2Controls = document.getElementById('battleP2SlotControls');
    if (p2Controls) p2Controls.innerHTML = '<div style="text-align:center;padding:1rem;color:#8a7a6a;font-size:.7rem">Opponents are drawn at random</div>';
    const backBtn = document.getElementById('battleCharBackBtn');
    if (backBtn) { backBtn.textContent = '← Main Menu'; }
    const confirm = document.getElementById('confirmBattleCharacters');
    if (confirm) confirm.textContent = 'Choose Tournament';
  }

  function beginBattleSetup(mode = state.battle.mode) {
    const confirmBtn = document.getElementById('confirmBattleCharacters');
    // v1.46.6 the big button says what is still missing instead of doing nothing
    labelContinue();
    state.battle.mode = mode;
    if (mode === 'pvp-ai' && !state.battle.cpuSide) state.battle.cpuSide = 'p2';
    state.battle.activeSide = 'p1';
    state.battle.activeSlot = 0;

    // Restore UI elements that may have been hidden by story mode
    const p2Panel = document.getElementById('battleP2Preview');
    if (p2Panel) p2Panel.style.opacity = '';
    const randomP2Btn = document.getElementById('randomP2');
    if (randomP2Btn) randomP2Btn.style.display = '';
    const randomBothBtn = document.getElementById('randomBoth');
    if (randomBothBtn) randomBothBtn.style.display = '';
    const backBtn = document.getElementById('battleCharBackBtn');
    if (backBtn) backBtn.textContent = '← ' + t('battleSetupBack');

    if (!state.battle.format) state.battle.format = state.battle.type === 'single' ? '1v1' : '2v2';
    applyBattleFormat(state.battle.format, false);
    state.battle.activeSide = mode === 'cpu-cpu' ? 'p2' : (mode === 'pvp-ai' && state.battle.cpuSide === 'p1' ? 'p2' : 'p1');
    state.battle.activeSlot = 0;

    const p1Size = Math.max(1, Math.min(3, getBattleTeam('p1').length || 1));
    const p2Size = mode === 'training' ? 1 : Math.max(1, Math.min(3, getBattleTeam('p2').length || 1));

    const p1Team = clampTeam(getBattleTeam('p1'), 'rai').slice(0, p1Size);
    const p1Defaults = defaultTeam('p1', p1Size);
    while (p1Team.length < p1Size) p1Team.push(p1Defaults[p1Team.length] || randomCharacter());
    // v1.07: a fresh Battle Mode setup always starts on Rai (P1) and Nico (P2), unlocked; it never inherits the last
    // match's picks (Character Select from Results does that instead, see returnToBattleCharacterSelect)
    resetBattleLocks(); state.battle.retainedBench = false;
    if (needsLocks()) { p1Team[0] = 'rai'; for (let i = 1; i < p1Team.length; i++) if (p1Team[i] === 'rai') p1Team[i] = p1Defaults[i] && p1Defaults[i] !== 'rai' ? p1Defaults[i] : randomCharacter('rai'); }
    else if (state.selected && characters[state.selected] && !isLockedCharacter(state.selected)) p1Team[0] = state.selected;
    setBattleTeam('p1', p1Team);

    if (mode === 'training') {
      setBattleTeam('p2', ['dummy']);
    } else {
      const p2Team = clampTeam(getBattleTeam('p2'), 'nico').slice(0, p2Size);
      const p2Defaults = defaultTeam('p2', p2Size);
      while (p2Team.length < p2Size) p2Team.push(p2Defaults[p2Team.length] || randomCharacter(p1Team[0]));
      if (needsLocks()) { p2Team[0] = 'nico'; for (let i = 1; i < p2Team.length; i++) if (p2Team[i] === 'nico') p2Team[i] = p2Defaults[i] || randomCharacter('nico'); }
      setBattleTeam('p2', p2Team);
    }

    state.battle.stage = state.battle.stage || 'forest';
    renderBattleCharacters();
    showScreen('battleCharacters');
  }

  function setBattleSide(side, slot=0) {
    if (state.battle.mode === 'training' && side === 'p2') return;
    state.battle.activeSide = side;
    state.battle.activeSlot = Math.max(0, Math.min(getBattleTeam(side).length - 1, Number(slot) || 0));
    renderBattleCharacters();
  }

  // v1.07 Character Select: in Battle Mode every slot starts open (the starting fighters are only hovered). Clicking a
  // card, or Enter on the cursor, locks the slot being picked and moves on to the next open slot; Continue needs every
  // slot on both sides locked. Story, Tournament and Training keep their one-click flow. Each side keeps its own cursor.
  const LOCK_MODES = new Set(['pvp-local', 'pvp-ai', 'cpu-cpu']);
  function needsLocks() { return LOCK_MODES.has(state.battle.mode); }
  function battleLocks() { return state.battle.locked || (state.battle.locked = { p1: [], p2: [] }); }
  function isSlotLocked(side, i) { return !needsLocks() || !!battleLocks()[side][i]; }
  // v1.16 (Shun: in 3v3 the last bench pick replaced the lead in the showcase): once a side's every slot is locked the
  // cursor stops previewing - the showcase and bio go back to slot 1, the bench shows as framed cards
  function sideLocked(side) { const tm = getBattleTeam(side); return needsLocks() && tm.length > 0 && tm.every((_, i) => !!battleLocks()[side][i]); }
  function sideHover(side) { return sideLocked(side) ? null : (state.battle.hover?.[side] || null); }
  function resetBattleLocks() { state.battle.locked = { p1: [], p2: [] }; state.battle.hover = { p1: null, p2: null }; }
  function openBattleSlots() {
    if (!needsLocks()) return [];
    const out = []; ['p1', 'p2'].forEach(side => getBattleTeam(side).forEach((_, i) => { if (!battleLocks()[side][i]) out.push([side, i]); }));
    return out;
  }
  function labelContinue() { const b = document.getElementById('confirmBattleCharacters'); if (!b) return; const op = state.screen === 'battleCharacters' ? openBattleSlots()[0] : null; b.textContent = op ? tf('selectSide', { side: t(op[0] === 'p2' ? 'player2' : 'player1') }) : t('continueBattleStage'); b.classList.toggle('cw-need', !!op); }
  function lockBattleSlot(side, i) { if (needsLocks()) battleLocks()[side][i] = true; }
  function lockWholeSide(side) { getBattleTeam(side).forEach((_, i) => lockBattleSlot(side, i)); }
  function advanceToOpenSlot() {
    const open = openBattleSlots(); if (!open.length) return false;
    const mine = open.find(([s]) => s === state.battle.activeSide) || open[0];
    state.battle.activeSide = mine[0]; state.battle.activeSlot = mine[1]; return true;
  }

  function setBattleCharacter(id) {
    id = canonId(id);
    if (isLockedCharacter(id)) return;
    const side = state.battle.activeSide;
    if (side === 'p2' && state.battle.mode === 'training') return;
    const team = getBattleTeam(side).slice();
    const slot = Math.max(0, Math.min(team.length - 1, state.battle.activeSlot || 0));
    // v1.27: one copy per team, except the Kekkushin (Aaron)
    // v1.44 (Aaron: "Shanti is unclickable"): slots nobody has picked yet hold stand-ins (Rai, Nico, Shanti). Only a real pick blocks; a stand-in swaps out
    if (!MULTI_PICK.has(id)) {
      const at = team.findIndex((t, i) => i !== slot && t === id);
      if (at >= 0 && needsLocks() && isSlotLocked(side, at)) { playSfx('menuError', .5); return; }
      if (at >= 0) team[at] = team[slot] !== id && !team.some((t, i) => i !== slot && i !== at && t === team[slot]) ? team[slot] : randomTeam(1, team.concat(id))[0];
    }
    team[slot] = id;
    setBattleTeam(side, team);
    if (side === 'p1') state.selected = id;
    if (needsLocks()) {
      lockBattleSlot(side, slot); if (state.battle.hover) state.battle.hover[side] = null;
      playSfx('menuConfirm', .5);
      advanceToOpenSlot();
    }
    renderBattleCharacters();
  }

  function randomizeBattleCharacter(side=state.battle.activeSide) {
    if (side === 'p2' && state.battle.mode === 'training') return;
    playSfx('randomRoll', 0.88);
    const team = getBattleTeam(side).slice();
    const slot = side === state.battle.activeSide ? (state.battle.activeSlot || 0) : 0;
    const avoid = team.filter((_, i) => i !== slot);
    const pick = randomTeam(1, avoid)[0];
    team[Math.max(0, Math.min(team.length - 1, slot))] = pick;
    setBattleTeam(side, team);
    if (side === 'p1') state.selected = pick;
    lockBattleSlot(side, Math.max(0, Math.min(team.length - 1, slot)));
    renderBattleCharacters();
  }

  function randomizeTeam(side) {
    if (side === 'p2' && state.battle.mode === 'training') return;
    const size = getBattleTeam(side).length;
    const picks = randomTeam(size);
    setBattleTeam(side, picks);
    if (side === 'p1') state.selected = picks[0];
    lockWholeSide(side);
    renderBattleCharacters();
  }

  function randomizeBattleBoth() {
    playSfx('randomRoll', 0.95);
    randomizeTeam('p1');
    if (state.battle.mode !== 'training') randomizeTeam('p2');
    renderBattleCharacters();
  }

  function renderTeamSizeButtons(side, label) {
    const lockedByFormat = state.battle.mode !== 'training' && state.battle.format !== 'custom';
    const disabled = (state.battle.mode === 'training' && side === 'p2') || lockedByFormat;
    const size = getBattleTeam(side).length;
    return `<div class="team-size-row ${disabled ? 'disabled' : ''}"><span>${label}</span>${[1,2,3].map(n => `<button type="button" data-team-size="${side}" data-size="${n}" class="${n === size ? 'active' : ''}" ${disabled ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
  }

  function renderTeamSlots(side, label) {
    const team = getBattleTeam(side);
    const disabled = state.battle.mode === 'training' && side === 'p2';
    return `<div class="team-slot-group"><h3>${label}</h3>${team.map((id, i) => `<button type="button" class="slot-card team-slot ${state.battle.activeSide === side && state.battle.activeSlot === i ? 'active' : ''}" data-team-slot="${side}" data-slot="${i}" ${disabled ? 'disabled' : ''}><span>${label} ${i + 1}</span><strong>${characters[id].name}</strong></button>`).join('')}</div>`;
  }

  function renderSideSlotControls(side, label) {
    const team = getBattleTeam(side);
    const disabled = state.battle.mode === 'training' && side === 'p2';
    const sideName = side === 'p1' ? t('player1') : t('player2');
    if (disabled) {
      return `<button type="button" class="side-select-main disabled" disabled>${trainingDummyDisplayName()}</button>`;
    }
    const slotButtons = team.map((id, i) => {
      const c = characters[id] || characters.rai;
      const active = state.battle.activeSide === side && state.battle.activeSlot === i;
      const locked = isSlotLocked(side, i);
      const label = locked ? c.name : i === 0 || state.battle.retainedBench ? `${c.name}?` : t('slotOpen');
      return `<button type="button" class="side-slot-pick ${active ? 'active' : ''} ${locked ? 'locked-in' : 'open'}" data-team-slot="${side}" data-slot="${i}"><span>${sideName} ${i + 1}</span><strong>${label}</strong></button>`;
    }).join('');
    return `<button type="button" class="side-select-main ${state.battle.activeSide === side ? 'active' : ''}" data-side-focus="${side}">${tf('selectSide', { side: sideName })}</button><div class="side-slot-list">${slotButtons}</div>`;
  }

  // v1.07: the big 3D model is the lead (slot 1); slots 2 and 3 sit under it as small cards once they're locked. 1v1 has
  // no bench. An open slot is an empty frame, never a card that looks like a confirmed teammate.
  function renderBenchStrip(side) {
    const team = side === 'p2' && state.battle.mode === 'training' ? [] : getBattleTeam(side);
    return team.slice(1).map((id, k) => {
      const i = k + 1, picking = state.battle.activeSide === side && state.battle.activeSlot === i;
      if (isSlotLocked(side, i)) return renderCharacterMiniCard(id, i + 1, side);
      // back from Results the last match's bench returns as editable suggestions (dimmed, with a ?), never locked
      const kept = state.battle.retainedBench && characters[id] ? `${characters[id].name}?` : null;
      return `<div class="team-mini-card open ${side} ${picking ? 'picking' : ''}"><span class="slot-number">${i + 1}</span><strong>${kept || (picking ? t('slotPicking') : t('slotOpen'))}</strong><em>${tf('slotN', { n: i + 1 })}</em></div>`;
    }).join('');
  }
  function previewStateText(side) {
    if (!needsLocks() && !state.battle.hover?.[side]) return '';
    const team = getBattleTeam(side), active = state.battle.activeSide === side, slot = active ? (state.battle.activeSlot || 0) : 0;
    const hov = sideHover(side);
    if (hov && (hov !== team[slot] || !isSlotLocked(side, slot))) return slot > 0 ? 'previewSlot:' + (slot + 1) : (isSlotLocked(side, 0) ? 'preview' : 'choosing');
    if (!needsLocks()) return '';
    if (isSlotLocked(side, 0)) return 'locked';
    return active ? 'choosing' : 'notLocked';
  }
  function setPreviewState(art, side) {
    if (!art) return; const panel = art.closest('.battle-preview, [id$=Preview]') || art.parentElement;
    let tag = panel.querySelector(':scope > .pv-state'); if (!tag) { tag = document.createElement('div'); tag.className = 'pv-state'; panel.appendChild(tag); }
    const code = previewStateText(side), [k, n] = code.split(':');
    const txt = !code ? '' : k === 'previewSlot' ? tf('pvPreviewSlot', { n }) : t({ preview: 'pvPreview', choosing: 'pvChoosing', locked: 'pvLocked', notLocked: 'pvNotLocked' }[k]);
    tag.textContent = txt; tag.hidden = !txt;
    tag.className = 'pv-state ' + side + (k === 'locked' ? ' locked' : k.startsWith('preview') ? ' previewing' : '');
  }
  // the side's cursor: hover / focus / arrow keys move it; it previews without changing the roster
  function setBattleHover(side, id) {
    if (!state.battle.hover) state.battle.hover = { p1: null, p2: null };
    if (side === 'p2' && state.battle.mode === 'training') return;
    state.battle.hover[side] = id;
    const art = document.getElementById(side === 'p2' ? 'battleSidePreviewArt' : 'battleP1PreviewArt');
    const team = getBattleTeam(side), slot = state.battle.activeSide === side ? (state.battle.activeSlot || 0) : 0;
    const shown = sideLocked(side) ? null : id;
    fillPreviewArt(art, shown || team[0]); setPreviewState(art, side);
    renderBattleInfoCard(shown || undefined);
    document.querySelectorAll('#battleRosterGrid .roster-card').forEach(c => c.classList.toggle('cursor-' + side, !!id && c.dataset.characterId === id));
  }

  function renderCharacterMiniCard(id, slotLabel, side='p1') {
    const c = characters[id] || characters.rai;
    return `<div class="team-mini-card ${side}" data-character-id="${id}" data-overlay-role="team-slot" style="--fighter-color:${c.color};--portrait-image:${safeCssUrl(selectCardSrc(id))}">
      <span class="slot-number">${slotLabel}</span>
      <span class="portrait-slot" data-overlay-role="portrait" data-asset-key="${id}_portrait"></span>
      <strong>${c.name}</strong>
      <em>${c.style}</em>
    </div>`;
  }

  // v1.28 Aaron's transformation unlocks. Story mode unlocks a fighter's transformation (clear a story fight with them on
  // your side); Adrian's comes from beating Calamity Sports (a win in Basketball, Tennis and Soccer); Malachai's from
  // beating the Dance Battle with 5 different characters. Once unlocked, Versus can start the fighter transformed.
  const UNLOCK_KEY = 'cw.unlocks.v1';
  function unlocks() { try { return state.unlocks || (state.unlocks = Object.assign({ tf: {}, sports: {}, dance: [], all: false }, JSON.parse(localStorage.getItem(UNLOCK_KEY) || '{}'))); } catch (e) { return (state.unlocks = { tf: {}, sports: {}, dance: [], all: false }); } }
  function saveUnlocks() { try { localStorage.setItem(UNLOCK_KEY, JSON.stringify(unlocks())); } catch (e) {} }
  function tfUnlocked(id) { const u = unlocks(); return !!(u.all || u.tf[id]); }
  function unlockTf(id, why) { const u = unlocks(); if (u.tf[id] || !window.CW3D || !window.CW3D.transformFor || !window.CW3D.transformFor(id)) return; u.tf[id] = true; saveUnlocks();
    flashSmall(`TRANSFORMATION UNLOCKED · ${((characters[id] || {}).name || id).toUpperCase()}${why ? ' · ' + why : ''}`); }
  function tfHowTo(id) { return id === 'adrian' ? 'Win a match in Basketball, Tennis and Soccer' : id === 'malachai' ? 'Win the Dance Battle with 5 different characters' : 'Clear a Story Mode fight with them on your side'; }
  function recordSportsWin(kind) { const u = unlocks(); u.sports[kind] = true; saveUnlocks(); if (['basketball', 'tennis', 'soccer'].every(k => u.sports[k])) unlockTf('adrian', 'CALAMITY SPORTS CLEARED'); }
  function recordDanceWin(id) { const u = unlocks(), base = String(id).replace(/_.*/, ''); if (!u.dance.includes(base)) { u.dance.push(base); saveUnlocks(); } if (u.dance.length >= 5) unlockTf('malachai', 'DANCE BATTLE · 5 CHARACTERS'); }
  function startForms() { try { return state.startForms || (state.startForms = JSON.parse(localStorage.getItem('cw.startForms') || '{}')); } catch (e) { return (state.startForms = {}); } }
  function startForm(side, id) { const c = startForms(); return !!(c[side] && c[side][id]) && tfUnlocked(id); }
  function setStartForm(side, id, on) { const c = startForms(); (c[side] || (c[side] = {}))[id] = !!on; try { localStorage.setItem('cw.startForms', JSON.stringify(c)); } catch (e) {} }

  // Costume colors per side and fighter (slot 0 = canon). Saved between sessions.
  function costumePalettes() { try { return state.costumes || (state.costumes = JSON.parse(localStorage.getItem('cw.costumes') || '{}')); } catch (e) { return (state.costumes = {}); } }
  function costumePalette(side, id) { const c = costumePalettes(); return (c[side] && c[side][id]) || 0; }
  // v1.28 alternate outfits (separate from colour): 0 = main model, n = the n-th alternate (Semuda's ponytail)
  function costumeOutfits() { try { return state.outfits || (state.outfits = JSON.parse(localStorage.getItem('cw.outfits') || '{}')); } catch (e) { return (state.outfits = {}); } }
  function costumeOutfit(side, id) { const c = costumeOutfits(); return (c[side] && c[side][id]) || 0; }
  function setCostumeOutfit(side, id, idx) { const c = costumeOutfits(); (c[side] || (c[side] = {}))[id] = idx; try { localStorage.setItem('cw.outfits', JSON.stringify(c)); } catch (e) {} }
  function setCostumePalette(side, id, idx) { const c = costumePalettes(); (c[side] || (c[side] = {}))[id] = idx; try { localStorage.setItem('cw.costumes', JSON.stringify(c)); } catch (e) {} }

  // v1.57 (Amber: "They should be selectable in Character select. For all character select screens"): one outfit row for every screen that
  // picks fighters. list = [{ id, side, base }]: side is where the choice is remembered, base names the first choice ("Team Uniform" in Sports)
  function outfitRows(box, list, onChange) {
    if (!box) return; const C = window.CW3D; box.classList.add('cw-fits'); box.innerHTML = '';
    if (!C || !C.outfitsFor) { window.addEventListener('cw3d-ready', () => outfitRows(box, list, onChange), { once: true }); return; }
    if (!C.known) { C.modelsKnown.then(() => { C.known = true; outfitRows(box, list, onChange); }); return; }
    const seen = new Set();
    for (const { id, side, base } of list) { if (!id || !C.hasOutfits(id) || seen.has(side + id)) continue; seen.add(side + id);
      const names = C.outfitsFor(id).slice(); if (base) names[0] = base; const row = document.createElement('div'); row.className = 'cw-fit'; const n = () => costumeOutfit(side, id) % names.length;
      row.innerHTML = '<b></b><button type="button" data-d="-1">◀</button><span aria-live="polite"></span><button type="button" data-d="1">▶</button>'; const [who, , what] = row.children; who.textContent = (characters[id] || {}).name || id;
      const paint = () => { what.textContent = names[n()]; }; paint();
      row.querySelectorAll('button').forEach(b => { b.setAttribute('aria-label', (b.dataset.d === '1' ? 'Next outfit for ' : 'Previous outfit for ') + who.textContent); b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); playMenuTone('move'); setCostumeOutfit(side, id, (n() + +b.dataset.d + names.length) % names.length); paint(); onChange && onChange(id, n()); }; });
      box.appendChild(row); }
  }
  // the models Sports and the Dance Studio should wear: { fighter: model id } for one side
  function fitModels(side, ids) { const m = {}; for (const id of ids) { const n = costumeOutfit(side, id); if (n && window.CW3D && window.CW3D.outfitModel) { const g = window.CW3D.outfitModel(id, n); if (g !== id) m[id] = g; } } return m; }
  // v1.59.3: a small shirt and a number on the card of everyone who has more than one outfit
  function markOutfits(card, id) {
    const C = window.CW3D; if (!C || !C.modelsKnown) { window.addEventListener('cw3d-ready', () => markOutfits(card, id), { once: true }); return; }
    C.modelsKnown.then(() => { if (!C.hasOutfits(id) || card.querySelector('.fit-tag')) return; const n = C.outfitsFor(id).length, t = document.createElement('span'); t.className = 'fit-tag';
      t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3 2 6.5 4.2 11 6.5 10V21h11V10l2.3 1L22 6.5 16 3a4 4 0 0 1-8 0z"/></svg>'; t.append(String(n)); t.setAttribute('aria-hidden', 'true'); card.append(t); card.setAttribute('aria-label', (card.getAttribute('aria-label') || '') + `, ${n} outfits`); });
  }
  function fillPreviewArt(el, id) {
    if (!el) return;
    if (use3DEngine() && window.CW3D.preview) {
      // Live 3D fighter preview — matches exactly what you fight with.
      let cv = el.querySelector('canvas.cw3d-preview');
      if (!cv) { el.innerHTML = ''; el.style.backgroundImage = ''; cv = document.createElement('canvas'); cv.className = 'cw3d-preview'; el.appendChild(cv); }
      const c3 = characters[id] || characters.rai;
      el.style.setProperty('--fighter-color', c3.color);
      el.dataset.characterId = id;
      // Costume color picker (battle setup previews only): ◀ ▶ cycles the fighter's color slot for that side
      const side = el.id === 'battleP1PreviewArt' ? 'p1' : el.id === 'battleSidePreviewArt' ? 'p2' : null;
      const pal = side ? costumePalette(side, id) : 0;
      const outfit = side ? costumeOutfit(side, id) : 0;
      window.CW3D.preview(cv, isTrainingDummyId(id) ? 'dummy' : id, { mirror: el.id === 'battleSidePreviewArt', palette: pal, outfit, side, name: isTrainingDummyId(id) ? trainingDummyDisplayName() : c3.name,
        glbId: isTrainingDummyId(id) ? trainingDummyVariantKey() : id, portrait: isTrainingDummyId(id) ? null : selectCardSrc(id) });
      if (side && !isTrainingDummyId(id) && window.CW3D.palettes) {
        let pick = el.querySelector('.cw3d-colorpick');
        if (!pick) {
          pick = document.createElement('div'); pick.className = 'cw3d-colorpick';
          pick.innerHTML = '<button type="button" data-d="-1" aria-label="Previous color">◀</button><span></span><button type="button" data-d="1" aria-label="Next color">▶</button>';
          pick.addEventListener('click', ev => {
            const b = ev.target.closest('button'); ev.stopPropagation(); if (!b) return;
            const cid = el.dataset.characterId, n = (window.CW3D.palettesFor ? window.CW3D.palettesFor(cid) : window.CW3D.palettes).length;
            setCostumePalette(side, cid, (costumePalette(side, cid) + Number(b.dataset.d) + n) % n);
            fillPreviewArt(el, cid);
          });
          el.appendChild(pick);
        }
        // v1.28: every fighter has colours (3D models shift their outfit / hair / trim colours, skin stays); the training
        // dummy keeps its own look
        pick.style.display = '';
        // v1.28 outfit picker (only for fighters with an alternate model) above the colour picker
        let opick = el.querySelector('.cw3d-outfitpick');
        if (!opick) {
          opick = document.createElement('div'); opick.className = 'cw3d-colorpick cw3d-outfitpick';
          opick.innerHTML = '<button type="button" data-d="-1" aria-label="Previous outfit">◀</button><span></span><button type="button" data-d="1" aria-label="Next outfit">▶</button>';
          opick.addEventListener('click', ev => {
            const b = ev.target.closest('button'); ev.stopPropagation(); if (!b) return;
            const cid = el.dataset.characterId, n = window.CW3D.outfitsFor(cid).length;
            setCostumeOutfit(side, cid, (costumeOutfit(side, cid) + Number(b.dataset.d) + n) % n);
            fillPreviewArt(el, cid);
          });
          el.appendChild(opick);
        }
        // v1.59.3: the list of outfits can arrive after this screen opened; the picker shows itself then, not only after another pick
        if (!window.CW3D.known && !el.dataset.waitFits && window.CW3D.modelsKnown) { el.dataset.waitFits = '1'; window.CW3D.modelsKnown.then(() => { window.CW3D.known = true; delete el.dataset.waitFits; if (el.isConnected && el.dataset.characterId) fillPreviewArt(el, el.dataset.characterId); }); }
        const outfits = window.CW3D.hasOutfits && window.CW3D.hasOutfits(id) ? window.CW3D.outfitsFor(id) : null;
        opick.style.display = outfits ? '' : 'none';
        if (outfits) opick.querySelector('span').textContent = `OUTFIT ${(outfit % outfits.length) + 1}/${outfits.length} · ${String(outfits[outfit % outfits.length]).toUpperCase()}`;
        const names = window.CW3D.palettesFor ? window.CW3D.palettesFor(id) : window.CW3D.palettes;
        pick.querySelector('span').textContent = `COLOR ${(pal % names.length) + 1} · ${String(names[pal % names.length]).toUpperCase()}`;
        // v1.28 Aaron: start transformed (Budokai / Tenkaichi style), once the transformation is unlocked
        let fpick = el.querySelector('.cw3d-formpick');
        if (!fpick) {
          fpick = document.createElement('div'); fpick.className = 'cw3d-colorpick cw3d-formpick';
          fpick.innerHTML = '<button type="button" data-d="-1" aria-label="Base form">◀</button><span></span><button type="button" data-d="1" aria-label="Transformed">▶</button>';
          fpick.addEventListener('click', ev => {
            const b = ev.target.closest('button'); ev.stopPropagation(); if (!b) return;
            const cid = el.dataset.characterId; if (!tfUnlocked(cid)) return;
            setStartForm(side, cid, !startForm(side, cid)); fillPreviewArt(el, cid);
          });
          el.appendChild(fpick);
        }
        const tfm = window.CW3D.transformFor && window.CW3D.transformFor(id);
        fpick.style.display = tfm ? '' : 'none';
        if (tfm) { const ok = tfUnlocked(id), on = ok && startForm(side, id);
          fpick.classList.toggle('locked', !ok); fpick.querySelectorAll('button').forEach(x => { x.disabled = !ok; });
          fpick.querySelector('span').textContent = ok ? `START: ${on ? String(tfm.label).toUpperCase() : 'BASE FORM'}` : `🔒 ${tfHowTo(id).toUpperCase()}`; }
      }
      return;
    }
    const visualId = isTrainingDummyId(id) ? trainingDummyVariantKey() : id;
    const c = isTrainingDummyId(id) ? { ...(characters.dummy || characters.rai), name: trainingDummyDisplayName(), color: trainingDummyColor() } : (characters[id] || characters.rai);
    el.dataset.characterId = visualId;
    el.style.setProperty('--fighter-color', c.color);
    el.style.backgroundImage = '';
    el.style.backgroundSize = '';
    el.style.backgroundPosition = '';
    el.innerHTML = '';
    const img = document.createElement('img');
    img.className = 'idle-sprite-preview';
    img.alt = `${c.name} idle sprite`;
    img.src = spritePreviewSrc(visualId, 'idle');
    img.addEventListener('error', () => {
      img.remove();
      el.style.backgroundImage = isTrainingDummyId(id)
        ? 'radial-gradient(circle at 50% 30%, rgba(255,255,255,.12), transparent 34%), linear-gradient(180deg, rgba(0,0,0,.10), rgba(0,0,0,.76))'
        : `linear-gradient(180deg, rgba(0,0,0,.08), rgba(0,0,0,.70)), url('${selectCardSrc(id)}')`;
      el.style.backgroundSize = 'cover';
      el.style.backgroundPosition = 'center 20%';
    }, { once: true });
    el.appendChild(img);
  }

  function updateBattlePrimaryPreview() {
    const panel = document.getElementById('battleP1Preview');
    const art = document.getElementById('battleP1PreviewArt');
    const strip = document.getElementById('battleP1PreviewTeam');
    const kicker = document.getElementById('battleSetupKicker');
    const title = document.getElementById('battleSetupTitle');
    const copy = document.getElementById('battleSetupCopy');
    const team = getBattleTeam('p1');
    const lead = team[0] || 'rai';
    const c = characters[lead] || characters.rai;
    if (panel) {
      panel.dataset.side = 'p1';
      panel.dataset.characterId = lead;
      panel.classList.toggle('active-side', state.battle.activeSide === 'p1');
      panel.style.setProperty('--fighter-color', c.color);
    }
    if (kicker) kicker.textContent = battleSideController('p1');
    if (title) title.textContent = state.battle.activeSide === 'p1'
      ? `PICK ${t('player1').toUpperCase()} • ${c.name}`
      : `${t('player1').toUpperCase()} • ${c.name}`;
    if (copy) copy.textContent = state.battle.activeSide === 'p1'
      ? `Selecting slot ${(state.battle.activeSlot || 0) + 1}.`
      : 'Click this side to pick Player 1.';
    fillPreviewArt(art, sideHover('p1') || lead); setPreviewState(art, 'p1');
    if (strip) strip.innerHTML = renderBenchStrip('p1');
    renderBattleInfoCard();
  }

  // v0.99 Character Select info card (target art IMG_0490): name, title, age, style, the five stats and bio of the fighter
  // on the side being picked (or the card under the cursor). Only data from characters.json; nothing invented.
  document.addEventListener('click', e => {
    const h = e.target.closest('.cw-hints [data-hint]'); if (!h) return;
    const scr = h.closest('.screen'); const q = sel => (scr && scr.querySelector(sel)) || document.querySelector(sel);
    const act = h.dataset.hint;
    if (act === 'confirm') q('#confirmBattleCharacters')?.click();
    else if (act === 'back') q('#battleCharBackBtn')?.click();
    else if (act === 'random') q(state.battle.activeSide === 'p2' ? '#randomP2' : '#randomP1')?.click();
    else if (act === 'options') q('[data-action="options"]')?.click();
  });
  function renderBattleInfoCard(hoverId) {
    const box = document.getElementById('battleInfoCard'); if (!box) return;
    const side = state.battle.activeSide === 'p2' && state.battle.mode !== 'training' ? 'p2' : 'p1';
    const id = hoverId || getBattleTeam(side)[0] || (side === 'p2' ? 'nico' : 'rai');
    const c = characters[id]; if (!c) { box.innerHTML = ''; return; }
    const labels = ['statAttack', 'statSpeed', 'statDefense', 'statTechnique', 'statPower'].map(k => t(k)), cls = ['atk', 'spd', 'def', 'tec', 'pow'];
    const seg = v => { const n = Math.round((v || 0) / 10); return Array.from({ length: 10 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); };
    box.dataset.side = side; box.style.setProperty('--c', c.color || '#d2202f');
    box.innerHTML = `<h3><span class="glyph"></span>${c.name}</h3><div class="role">${c.role || ''}</div>
      <dl>${c.age ? `<dt>${t('infoAge')}:</dt><dd>${c.age}</dd>` : ''}${c.style ? `<dt>${t('infoStyle')}:</dt><dd>${c.style}</dd>` : ''}${c.special ? `<dt>${t('infoSpecial')}:</dt><dd>${c.special}</dd>` : ''}</dl>
      ${Array.isArray(c.stats) ? `<div class="stats">${labels.map((l, i) => `<div class="st ${cls[i]}"><span>${l}</span><b>${seg(c.stats[i])}</b></div>`).join('')}</div>` : ''}
      ${c.bio ? `<p>${c.bio}</p>` : ''}`;
  }

  function updateBattleSidePreview() {
    const panel = document.getElementById('battleP2Preview');
    const title = document.getElementById('battleSidePreviewTitle');
    const art = document.getElementById('battleSidePreviewArt');
    const strip = document.getElementById('battleSidePreviewTeam');
    if (!panel || !title || !art || !strip) return;
    const training = state.battle.mode === 'training';
    const team = training ? ['dummy'] : getBattleTeam('p2');
    const lead = team[0] || 'nico';
    const c = characters[lead] || characters.nico;
    panel.dataset.side = training ? 'dummy' : 'p2';
    panel.dataset.characterId = lead;
    panel.classList.toggle('active-side', state.battle.activeSide === 'p2');
    panel.classList.toggle('disabled-side', training);
    panel.style.setProperty('--fighter-color', c.color);
    title.textContent = training
      ? trainingDummyDisplayName()
      : (state.battle.activeSide === 'p2' ? `PICK ${t('player2').toUpperCase()} • ${c.name}` : `${t('player2').toUpperCase()} • ${c.name}`);
    fillPreviewArt(art, (!training && sideHover('p2')) || lead); if (!training) setPreviewState(art, 'p2');
    strip.innerHTML = training ? '' : renderBenchStrip('p2');
  }


  function ensureBattleActionBar() {
    const rosterPanel = document.querySelector('.battle-roster-panel');
    const grid = document.getElementById('battleRosterGrid');
    const randoms = document.querySelector('.battle-randoms');
    const continueBtn = document.getElementById('confirmBattleCharacters');
    if (!rosterPanel || !grid || !randoms || !continueBtn) return;
    let bar = document.getElementById('battleActionBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'battleActionBar';
      bar.className = 'battle-action-bar';
    }
    let trainingPanel = document.getElementById('trainingDummyConfigPanel');
    if (!trainingPanel) {
      trainingPanel = document.createElement('div');
      trainingPanel.id = 'trainingDummyConfigPanel';
      trainingPanel.className = 'training-dummy-config-panel hidden';
    }
    if (!bar.contains(randoms)) bar.appendChild(randoms);
    if (!bar.contains(trainingPanel)) bar.appendChild(trainingPanel);
    if (!bar.contains(continueBtn)) bar.appendChild(continueBtn);
    if (grid.nextElementSibling !== bar) grid.insertAdjacentElement('afterend', bar);
  }

  function snapshotBattleRandomState(kind) {
    return {
      p1Team: getBattleTeam('p1').slice(),
      p2Team: getBattleTeam('p2').slice(),
      activeSide: state.battle.activeSide,
      activeSlot: state.battle.activeSlot,
      locked: JSON.parse(JSON.stringify(battleLocks()))
    };
  }

  function restoreBattleRandomSnapshot(snapshot) {
    if (!snapshot) return;
    state.battle.p1Team = snapshot.p1Team.slice();
    state.battle.p2Team = snapshot.p2Team.slice();
    state.battle.activeSide = snapshot.activeSide;
    state.battle.activeSlot = snapshot.activeSlot;
    if (snapshot.locked) state.battle.locked = snapshot.locked;
  }

  function characterRandomPreviewAction(kind) {
    if (kind === 'p1') return randomizeBattleCharacter('p1');
    if (kind === 'p2') return randomizeBattleCharacter('p2');
    return randomizeBattleBoth();
  }

  function startCharacterRandomHover(kind) {
    if (state.randomHoverTimers[kind]) return;
    const btn = document.querySelector(`[data-random-kind="${kind}"]`) || document.getElementById(kind === 'p1' ? 'randomP1' : kind === 'p2' ? 'randomP2' : 'randomBoth');
    if (btn?.disabled) return;
    state.randomHoverSnapshots[kind] = snapshotBattleRandomState(kind);
    btn?.classList.add('preview-spinning');
    state.randomHoverTimers[kind] = setInterval(() => characterRandomPreviewAction(kind), 88);
  }

  function stopCharacterRandomHover(kind, keepCurrent = false) {
    if (!state.randomHoverTimers[kind]) return;
    clearInterval(state.randomHoverTimers[kind]);
    state.randomHoverTimers[kind] = null;
    const btn = document.querySelector(`[data-random-kind="${kind}"]`) || document.getElementById(kind === 'p1' ? 'randomP1' : kind === 'p2' ? 'randomP2' : 'randomBoth');
    btn?.classList.remove('preview-spinning');
    if (!keepCurrent) restoreBattleRandomSnapshot(state.randomHoverSnapshots[kind]);
    state.randomHoverSnapshots[kind] = null;
    renderBattleCharacters();
  }

  function commitCharacterRandom(kind) {
    if (state.randomHoverTimers[kind]) {
      stopCharacterRandomHover(kind, true);
      flashSmall(kind === 'both' ? 'Random matchup locked.' : `${kind.toUpperCase()} random selection locked.`);
      return;
    }
    characterRandomPreviewAction(kind);
  }

  function wireCharacterRandomButton(id, kind) {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.dataset.randomKind = kind;
    btn.addEventListener('click', () => commitCharacterRandom(kind));
    btn.addEventListener('mouseenter', () => startCharacterRandomHover(kind));
    btn.addEventListener('mouseleave', () => stopCharacterRandomHover(kind, false));
    btn.addEventListener('focus', () => startCharacterRandomHover(kind));
    btn.addEventListener('blur', () => stopCharacterRandomHover(kind, false));
  }


  function renderTrainingDummyConfigPanel(training = state.battle.mode === 'training') {
    const panel = document.getElementById('trainingDummyConfigPanel');
    if (!panel) return;
    panel.classList.toggle('hidden', !training);
    if (!training) {
      panel.innerHTML = '';
      return;
    }
    const type = trainingDummyType();
    const behavior = ['idle','block','attack'].includes(state.settings.trainingDummyBehavior) ? state.settings.trainingDummyBehavior : 'idle';
    const diff = ['easy','normal','hard','extreme','crazy'].includes(state.settings.trainingDummyDifficulty) ? state.settings.trainingDummyDifficulty : 'normal';
    const button = (kind, value, label, active) => `<button type="button" data-training-${kind}="${value}" class="${active ? 'active' : ''}">${label}</button>`;
    panel.innerHTML = `
      <div class="training-dummy-config-header">
        <strong>Training Opponent</strong>
        <span>${trainingDummyDisplayName()} · ${trainingDummyBehaviorLabel(behavior)}${behavior === 'attack' ? ` · CPU ${difficultyLabel(diff)}` : ''}</span>
      </div>
      <div class="training-dummy-config-row">
        <span>Opponent</span>
        <div class="training-dummy-choice-buttons">
          ${button('type','kekkushin','Kekkushin', type === 'kekkushin')}
          ${button('type','ninja','Ninja', type === 'ninja')}
          ${button('type','stationary','Stationary', type === 'stationary')}
        </div>
      </div>
      <div class="training-dummy-config-row">
        <span>Action</span>
        <div class="training-dummy-choice-buttons">
          ${button('behavior','idle','Idle', behavior === 'idle')}
          ${button('behavior','block','Block', behavior === 'block')}
          ${button('behavior','attack','Attack', behavior === 'attack')}
        </div>
      </div>
      <div id="trainingCpuConfigRow" class="training-dummy-config-row ${behavior === 'attack' ? '' : 'disabled'}">
        <span>CPU Mode</span>
        <div class="training-dummy-choice-buttons">
          ${button('difficulty','easy','Easy', diff === 'easy')}
          ${button('difficulty','normal','Normal', diff === 'normal')}
          ${button('difficulty','hard','Hard', diff === 'hard')}
          ${button('difficulty','extreme','Extreme', diff === 'extreme')}
          ${button('difficulty','crazy','Crazy ahh mf', diff === 'crazy')}
        </div>
      </div>
    `;
    panel.querySelectorAll('[data-training-type]').forEach(btn => {
      btn.onclick = () => {
        state.settings.trainingDummyType = trainingDummyType(btn.dataset.trainingType);
        renderBattleCharacters();
      };
    });
    panel.querySelectorAll('[data-training-behavior]').forEach(btn => {
      btn.onclick = () => {
        const value = btn.dataset.trainingBehavior;
        state.settings.trainingDummyBehavior = ['idle','block','attack'].includes(value) ? value : 'idle';
        renderBattleCharacters();
      };
    });
    panel.querySelectorAll('[data-training-difficulty]').forEach(btn => {
      btn.disabled = behavior !== 'attack';
      btn.onclick = () => {
        if (state.settings.trainingDummyBehavior !== 'attack') return;
        const value = btn.dataset.trainingDifficulty;
        state.settings.trainingDummyDifficulty = ['easy','normal','hard','extreme','crazy'].includes(value) ? value : 'normal';
        renderBattleCharacters();
      };
    });
  }

  function renderBattleCharacters() {
    if (needsLocks()) labelContinue();
    const mode = state.battle.mode;
    const training = mode === 'training';
    const p1Team = getBattleTeam('p1');
    const p2Team = training ? ['dummy'] : getBattleTeam('p2');
    const format = training ? `${p1Team.length}vDummy` : currentFormatLabel();
    state.battle.p1 = p1Team[0];
    state.battle.p2 = p2Team[0];

    const screen = document.getElementById('battleCharacterScreen');
    if (screen) {
      screen.dataset.battleFormat = state.battle.format || '1v1';
      screen.dataset.battleType = state.battle.type || 'single';
      screen.dataset.battleMode = mode;
      screen.dataset.template = state.battle.format === '1v1' ? 'single' : 'team';
      screen.style.setProperty('--character-template-bg', `url('${state.battle.format === '1v1' ? assets.select1v1Template : assets.selectTeamTemplate}')`);
    }

    ensureBattleActionBar();
    renderTrainingDummyConfigPanel(training);

    document.getElementById('battleRandomNote').textContent = '';
    document.getElementById('battleP1Name').textContent = teamNames(p1Team);
    document.getElementById('battleP2Label').textContent = training ? 'OPPONENT' : 'PLAYER 2 TEAM';
    document.getElementById('battleP2Name').textContent = training ? trainingDummyDisplayName() : teamNames(p2Team);
    document.getElementById('randomP1').textContent = t('randomP1');
    document.getElementById('randomP2').textContent = training ? (trainingDummyType() === 'kekkushin' ? 'Kekkushin Locked' : t('dummyLocked')) : t('randomP2');
    document.getElementById('randomP2').disabled = training;
    document.getElementById('randomBoth').textContent = training ? t('randomTrainingTeam') : t('randomBoth');

    const p1Controls = document.getElementById('battleP1SlotControls');
    const p2Controls = document.getElementById('battleP2SlotControls');
    if (p1Controls) p1Controls.innerHTML = renderSideSlotControls('p1', battleSideSlotLabel('p1'));
    if (p2Controls) p2Controls.innerHTML = training
      ? `<button type="button" class="side-select-main disabled" disabled>${trainingDummyDisplayName()}</button>`
      : renderSideSlotControls('p2', battleSideSlotLabel('p2'));

    document.querySelectorAll('[data-side-focus]').forEach(el => {
      const side = el.dataset.sideFocus;
      if (!side || (side === 'p2' && training)) return;
      el.onclick = e => {
        if (e.target.closest('[data-team-slot]')) return;
        setBattleSide(side, state.battle.activeSide === side ? state.battle.activeSlot : 0);
      };
    });
    document.querySelectorAll('[data-team-slot]').forEach(btn => {
      btn.onclick = () => setBattleSide(btn.dataset.teamSlot, btn.dataset.slot);
    });

    const activeId = activeBattleId();
    const activeLabel = state.battle.activeSide === 'p1' ? battleSideSlotLabel('p1') : battleSideSlotLabel('p2');
    const activeTarget = document.getElementById('battleActiveTarget');
    { const rt = document.getElementById('battleRosterTitle'); rt.textContent = state.battle.mode === 'tournament' ? rt.textContent : t('characterSelect').toUpperCase(); rt.dataset.label = rt.textContent; }
    if (activeTarget) activeTarget.textContent = training
      ? `Selecting training fighter ${(state.battle.activeSlot || 0) + 1}`
      : `${activeLabel} • Slot ${(state.battle.activeSlot || 0) + 1}`;

    const grid = document.getElementById('battleRosterGrid');
    grid.innerHTML = '';
    // leaving the grid with the mouse drops the mouse preview and the lead comes back (keyboard cursors stay)
    if (!grid.dataset.hoverWired) { grid.dataset.hoverWired = '1'; grid.addEventListener('mouseleave', () => { if (state.battle.keyCursor) return; const s = state.battle.activeSide; if (state.battle.hover && state.battle.hover[s]) setBattleHover(s, null); }); grid.addEventListener('mousemove', () => { state.battle.keyCursor = false; }); }
    grid.appendChild(makeRandomCard(state.battle.type === 'single' ? 'RANDOM' : 'RANDOM SLOT', () => randomizeBattleCharacter(state.battle.activeSide)));
    roster.forEach((id, rosterIndex) => {
      const c = characters[id];
      if (!c) return;
      const p1Slot = p1Team.indexOf(id);
      const p2Slot = p2Team.indexOf(id);
      const selected = id === activeId;
      const locked = isLockedCharacter(id);
      const card = document.createElement('button');
      card.className = [
        'card',
        'roster-card',
        selected ? 'selected' : '',
        locked ? 'locked' : '',
        p1Slot >= 0 ? 'selected-p1' : '',
        p2Slot >= 0 ? 'selected-p2' : ''
      ].filter(Boolean).join(' ');
      card.style.setProperty('--c', c.color);
      card.style.setProperty('--fighter-color', c.color);
      card.style.setProperty('--portrait-image', safeCssUrl(selectCardSrc(id)));
      card.dataset.characterId = id;
      card.dataset.rosterIndex = String(rosterIndex + 1);
      card.dataset.assetKey = `${id}_portrait`;
      const p1Lock = p1Slot >= 0 && isSlotLocked('p1', p1Slot), p2Lock = p2Slot >= 0 && isSlotLocked('p2', p2Slot);
      const showP1 = p1Slot === 0 || p1Lock, showP2 = p2Slot === 0 || p2Lock;   // open bench defaults don't get a badge
      const badges = `${p1Slot >= 0 && showP1 ? `<span class="slot-badge p1-badge ${p1Lock ? '' : 'tentative'}" aria-hidden="true">P1${p1Team.length > 1 ? '-' + (p1Slot + 1) : ''}</span>` : ''}${p2Slot >= 0 && showP2 ? `<span class="slot-badge p2-badge ${p2Lock ? '' : 'tentative'}" aria-hidden="true">P2${p2Team.length > 1 ? '-' + (p2Slot + 1) : ''}</span>` : ''}${selected && isSlotLocked(state.battle.activeSide, state.battle.activeSlot || 0) ? '<span class="p1 active-slot" aria-hidden="true">ACTIVE</span>' : ''}`;
      if (state.battle.hover?.p1 === id) card.classList.add('cursor-p1');
      if (state.battle.hover?.p2 === id) card.classList.add('cursor-p2');
      // v1.01: the card art carries the fighter's name; the full name (and state) stays in the accessible label
      card.type = 'button';
      card.setAttribute('aria-label', [c.name, locked ? 'locked' : '', p1Lock ? `Player 1 pick ${p1Slot + 1}` : p1Slot === 0 ? 'Player 1 cursor' : '', p2Lock ? `Player 2 pick ${p2Slot + 1}` : p2Slot === 0 ? 'Player 2 cursor' : ''].filter(Boolean).join(', '));
      if (locked) card.setAttribute('aria-disabled', 'true');
      if (CARD_NEEDS_NAMEPLATE.has(id)) card.classList.add('needs-plate');
      const lockSvg = locked ? '<span class="lock-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 10V7a5 5 0 0 1 10 0v3h1.5A1.5 1.5 0 0 1 20 11.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20.5v-9A1.5 1.5 0 0 1 5.5 10H7zm2.5 0h5V7a2.5 2.5 0 0 0-5 0v3z"/></svg></span>' : '';
      card.innerHTML = `<span class="portrait-slot" data-overlay-role="portrait" data-asset-key="${id}_portrait"></span><strong>${c.name}</strong>${badges}${lockSvg}`;
      // art that fails to load falls back to the gold nameplate, so a fighter is never a blank card
      { const probe = new Image(); probe.onerror = () => card.classList.add('needs-plate'); probe.src = selectCardSrc(id); }
      markOutfits(card, id);
      card.addEventListener('click', () => setBattleCharacter(id));
      // v1.07: hover or keyboard focus previews that fighter on the side being picked (that side only; the other side's
      // cursor and model stay put). It never changes a pick; click / Enter does.
      const hoverIn = () => { if (!isLockedCharacter(id)) setBattleHover(state.battle.activeSide, id); };
      card.addEventListener('mouseenter', hoverIn);
      card.addEventListener('focus', hoverIn);
      grid.appendChild(card);
    });

    updateBattlePrimaryPreview();
    updateBattleSidePreview();
    const sub = document.getElementById('battleFormatSub');
    if (sub) { const n1 = getBattleTeam('p1').length || 1, n2 = state.battle.mode === 'training' ? 1 : (getBattleTeam('p2').length || 1);
      sub.textContent = state.battle.mode === 'training' ? t('trainingMode').toUpperCase() : `${n1}V${n2} ${t(n1 === 1 && n2 === 1 ? 'singleBattle' : 'teamBattle')}`; }
    renderBattleInfoCard();
  }

  function renderStageSelect(spinning=false) {
    const p1Team = getBattleTeam('p1');
    const p2Team = state.battle.mode === 'training' ? ['dummy'] : getBattleTeam('p2');
    const selectedIndex = getStageIndex();
    state.stageWheelIndex = selectedIndex;
    const selectedStage = stageOptions[selectedIndex];
    const kicker = document.getElementById('stageSetupKicker');
    if (kicker) kicker.textContent = battleModeLabel();
    const setupCopy = document.getElementById('stageSetupCopy');
    if (setupCopy) setupCopy.textContent = state.battle.mode === 'training'
      ? `${teamNames(p1Team)} will train on ${stageLabel(state.battle.stage)}. Rotate the wheel, hit Random, or press Start.`
      : `${teamNames(p1Team)} vs ${teamNames(p2Team)} at ${stageLabel(state.battle.stage)}. Format: ${p1Team.length}v${p2Team.length}. Rotate the stage wheel or let AI randomize it.`;
    const readout = document.getElementById('chosenStageReadout');
    if (readout) readout.textContent = spinning ? `${t('aiShuffling')}: ${selectedStage.name}` : `${t('selected')}: ${selectedStage.name}`;


    // v0.74: ring of stage panels facing the player (see stageRing* below)
    stageRingShow(selectedIndex, spinning);

    // Render 5 stylized pips (progress cluster, not 16 individual dots)
    const pipsContainer = document.getElementById('stageSelectGrid');
    if (pipsContainer) {
      pipsContainer.innerHTML = '';
      pipsContainer.className = 'stage-pips';
      // Show 5 pips centered on current position
      const totalStages = stageOptions.length;
      const pipCount = Math.min(5, totalStages);
      const startIdx = Math.max(0, selectedIndex - Math.floor(pipCount / 2));
      const endIdx = Math.min(totalStages, startIdx + pipCount);
      const actualStart = endIdx - pipCount < 0 ? 0 : endIdx - pipCount;
      for (let i = 0; i < pipCount; i++) {
        const stageIdx = actualStart + i;
        if (stageIdx >= totalStages) break;
        const pip = document.createElement('span');
        pip.className = 'stage-pip' + (stageIdx === selectedIndex ? ' active' : '');
        pip.addEventListener('click', () => selectStage(stageOptions[stageIdx].id));
        pipsContainer.appendChild(pip);
      }
    }
  }

  // ===================================================================== v0.77 STAGE SELECT (Amber's mockup is the skin)
  // assets/ui/stage_select_skin.webp is Amber's "Select Battle Stage" mockup with the picture areas cut out and the
  // background made see-through. Live stage art slides through the frames like reels, the highlighted stage fills the
  // big arched frame with its name and description, and the real 3D arena flies by behind everything.
  const SS_W = 2080, SS_H = 1170;
  const SS_SLOTS = [ // [offset from the selected stage, picture-area polygon in mockup pixels]
    [-4, [[60, 362], [204, 336], [204, 694], [60, 676]]],
    [-3, [[220, 312], [404, 282], [404, 738], [220, 708]]],
    [-2, [[424, 296], [574, 282], [574, 766], [424, 742]]],
    [-1, [[592, 282], [744, 280], [744, 770], [592, 768]]],
    [0, [[772, 252], [1040, 226], [1258, 250], [1258, 780], [772, 780]]],
    [1, [[1286, 272], [1432, 272], [1432, 764], [1286, 766]]],
    [2, [[1454, 282], [1588, 284], [1588, 752], [1454, 756]]],
    [3, [[1610, 300], [1734, 304], [1734, 736], [1610, 740]]],
    [4, [[1752, 318], [1864, 324], [1864, 720], [1752, 726]]],
    [5, [[1884, 342], [2010, 352], [2010, 692], [1884, 700]]],
  ];
  const SS_HITS = { // clickable areas over the keys and ornaments painted into the skin
    prevStage: [212, 1008, 450, 1062], nextStage: [526, 1008, 777, 1062], randomStage: [922, 1008, 1119, 1062],
    stageBackInline: [1308, 1008, 1454, 1062], startConfiguredBattle: [1536, 1003, 1842, 1068], randomStagePlaque: [909, 838, 1164, 975],
  };
  const ring = { pos: 0, built: false, bolts: null, spinning: false, locking: false, embers: null, slots: [], token: 0, front: -1, t3d: 0 };
  const ssN = () => stageOptions.length;
  const ssAt = i => stageOptions[((i % ssN()) + ssN()) % ssN()];
  const wrapD = (d, n) => ((d % n) + n * 1.5) % n - n / 2;
  const pct = (v, of) => (v / of * 100).toFixed(3) + '%';
  function ssFill(lay, stage, k) {
    lay.querySelector('.img').style.backgroundImage = `url('${stageCard(stage.id)}')`;
    if (k === 0) { lay.querySelector('small').textContent = stage.tag; lay.querySelector('strong').textContent = stage.name; lay.querySelector('em').textContent = stage.desc; }
    else lay.querySelector('.nm').textContent = stage.name;
  }
  function stageRingBuild() {
    const scr = document.getElementById('stageSelectScreen'); if (!scr) return null;
    if (ring.built && scr.querySelector('.cw-ss')) return scr.querySelector('.cw-ss');
    const ss = document.createElement('div'); ss.className = 'cw-ss';
    ss.innerHTML = `<canvas class="cw-ss-3d"></canvas><div class="cw-ss-dim"></div><canvas class="cw-embers"></canvas>
      <div class="cw-ss-frame"><img class="cw-ss-skin" src="./assets/ui/stage_select_skin.webp" alt="" draggable="false">
        <svg class="cw-ss-glow" viewBox="0 0 ${SS_W} ${SS_H}" preserveAspectRatio="none" aria-hidden="true"><defs><filter id="cwSsBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter></defs></svg>
        <div class="cw-ss-pips"></div>
        <canvas class="cw-ring-bolts"></canvas><div class="cw-shock"></div><div class="cw-lock"><b>STAGE LOCKED</b></div>
        <button type="button" class="cw-ss-dia prev" aria-label="Previous stage"></button><button type="button" class="cw-ss-dia next" aria-label="Next stage"></button>
      </div><b class="cw-stage-flash"></b>`;
    scr.appendChild(ss);
    const frame = ss.querySelector('.cw-ss-frame'), skin = ss.querySelector('.cw-ss-skin'), svg = ss.querySelector('.cw-ss-glow');
    ring.slots = SS_SLOTS.map(([k, q]) => {
      const xs = q.map(p => p[0]), ys = q.map(p => p[1]);
      const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0;
      const el = document.createElement('div'); el.className = 'cw-ss-slot' + (k === 0 ? ' c0' : k === -1 ? ' near l' : k === 1 ? ' near r' : '');
      Object.assign(el.style, { left: pct(x0, SS_W), top: pct(y0, SS_H), width: pct(w, SS_W), height: pct(h, SS_H),
        clipPath: `polygon(${q.map(p => `${pct(p[0] - x0, w)} ${pct(p[1] - y0, h)}`).join(',')})` });
      const lay = () => k === 0 ? `<div class="lay"><div class="img"></div><div class="veil"></div><div class="info"><small></small><strong></strong><em></em><i class="sig"></i></div></div>`
        : `<div class="lay"><div class="img"></div><div class="veil"></div><span class="nm"></span></div>`;
      el.innerHTML = lay() + lay();
      const lays = el.querySelectorAll('.lay');
      frame.insertBefore(el, skin);
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      poly.setAttribute('points', q.map(p => p.join(',')).join(' ')); poly.setAttribute('class', k === 0 ? 'c0' : 'hl'); svg.appendChild(poly);
      if (k === 0) { const spark = poly.cloneNode(); spark.setAttribute('class', 'spark'); svg.appendChild(spark); const sp2 = poly.cloneNode(); sp2.setAttribute('class', 'spark s2'); svg.appendChild(sp2); }
      const s = { k, el, cur: lays[0], other: lays[1], poly };
      if (k !== 0) {
        el.addEventListener('mouseenter', () => { poly.classList.add('on'); if (!ring.spinning) playSfx('menuCursor', .12); });
        el.addEventListener('mouseleave', () => poly.classList.remove('on'));
        el.addEventListener('click', () => { if (!ring.spinning && !ring.locking) selectStage(ssAt(ring.pos + k).id); });
      }
      return s;
    });
    // move the real buttons over the keys painted in the skin (their handlers stay as they are)
    Object.entries(SS_HITS).forEach(([id, r]) => {
      const b = document.getElementById(id); if (!b) return;
      b.classList.add('cw-ss-hit'); frame.appendChild(b);
      Object.assign(b.style, { left: pct(r[0], SS_W), top: pct(r[1], SS_H), width: pct(r[2] - r[0], SS_W), height: pct(r[3] - r[1], SS_H) });
    });
    const dia = (sel, r) => { const b = frame.querySelector(sel); Object.assign(b.style, { left: pct(r[0], SS_W), top: pct(r[1], SS_H), width: pct(r[2] - r[0], SS_W), height: pct(r[3] - r[1], SS_H) }); return b; };
    dia('.cw-ss-dia.prev', [712, 440, 790, 555]).addEventListener('click', () => { if (!ring.spinning && !ring.locking) rotateStage(-1); });
    dia('.cw-ss-dia.next', [1246, 440, 1322, 555]).addEventListener('click', () => { if (!ring.spinning && !ring.locking) rotateStage(1); });
    const pips = frame.querySelector('.cw-ss-pips'); pips.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
    Object.assign(pips.style, { left: pct(930, SS_W), top: pct(1122, SS_H), width: pct(220, SS_W), height: pct(30, SS_H) });
    let wheelLock = 0;
    frame.addEventListener('wheel', ev => { ev.preventDefault(); const now = performance.now(); if (ring.spinning || ring.locking || now - wheelLock < 140) return; wheelLock = now; rotateStage(ev.deltaY > 0 || ev.deltaX > 0 ? 1 : -1); }, { passive: false });
    let tx = null;
    frame.addEventListener('touchstart', ev => { tx = ev.touches[0].clientX; }, { passive: true });
    frame.addEventListener('touchend', ev => { if (tx == null || ring.spinning || ring.locking) return; const d = ev.changedTouches[0].clientX - tx; if (Math.abs(d) > 40) rotateStage(d < 0 ? 1 : -1); tx = null; });
    ring.embers = startEmbers(ss.querySelector('.cw-embers'));
    if (window.CWBolts) ring.bolts = window.CWBolts.attach(frame.querySelector('.cw-ring-bolts'), { rate: 2.4, colors: ['#b44dff', '#d98cff', '#ff4fd8', '#7b2cff', '#ffffff', '#ff4a5a'], targets: stageRingTargets, onFlash: () => stageFlash(.18) });
    ring.built = true;
    return ss;
  }
  function startEmbers(cv) {
    // rising embers and spirit sparks over the whole screen (red from the lava below, violet from the void)
    const ctx = cv.getContext('2d'), P = [];
    let raf = 0, last = 0;
    const tick = now => {
      raf = requestAnimationFrame(tick);
      const scr = document.getElementById('stageSelectScreen'); if (!scr || !scr.classList.contains('active')) return;
      if (now - last < 30) return; last = now;
      const w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
      if (cv.width !== w) { cv.width = w; cv.height = h; }
      ctx.clearRect(0, 0, w, h);
      if (P.length < 80) P.push({ x: Math.random() * w, y: h + 10, vx: (Math.random() - .5) * .6, vy: -(.5 + Math.random() * 1.6), s: .7 + Math.random() * 2, life: 0, max: 160 + Math.random() * 220, red: Math.random() < .6 });
      ctx.globalCompositeOperation = 'lighter';
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.life++; p.x += p.vx + Math.sin((p.life + i * 13) / 22) * .45; p.y += p.vy * (ring.spinning ? 2.2 : 1);
        const a = Math.sin(Math.PI * Math.min(1, p.life / p.max));
        if (p.life > p.max || p.y < -10) { P.splice(i, 1); continue; }
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s * 4);
        g.addColorStop(0, p.red ? `rgba(255,170,90,${a})` : `rgba(230,190,255,${a})`); g.addColorStop(.35, p.red ? `rgba(255,60,30,${a * .6})` : `rgba(160,70,255,${a * .55})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 4, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    };
    raf = requestAnimationFrame(tick);
    return { stop: () => cancelAnimationFrame(raf) };
  }
  let stageFlashAt = 0;
  function stageFlash(strength = 1) {
    const f = document.querySelector('#stageSelectScreen .cw-stage-flash'); if (!f) return;
    const now = performance.now(); if (strength < .5 && now - stageFlashAt < 2600) return; stageFlashAt = now; // ambient flashes are throttled
    f.style.setProperty('--fs', strength); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  }
  // frame-local pixel geometry: mockup coords -> pixels inside .cw-ss-frame
  function stageRingGeom() {
    const frame = document.querySelector('#stageSelectScreen .cw-ss-frame'); if (!frame) return null;
    const w = frame.clientWidth, h = frame.clientHeight; if (!w) return null;
    return { frame, w, h, sx: w / SS_W, sy: h / SS_H, P: (x, y) => [x * w / SS_W, y * h / SS_H] };
  }
  function stageRingPanelPos(g, i) { const s = ring.slots.find(s => s.k === wrapD(i - ring.pos, ssN())) || ring.slots[4]; const r = s.el.getBoundingClientRect(), f = g.frame.getBoundingClientRect(); return { x: r.left - f.left + r.width / 2, y: r.top - f.top + r.height / 2, vis: 1 }; }
  function stageRingTargets() {
    const g = stageRingGeom(); if (!g) return [];
    const out = [], tops = SS_SLOTS.map(([, q]) => q);
    const i = Math.floor(Math.random() * (tops.length - 1)), a = tops[i], b = tops[i + 1];
    out.push({ from: g.P(a[1][0], a[1][1] - 6), to: g.P(b[0][0], b[0][1] - 6), jag: .6, depth: 4, width: .8, flash: false }); // arcs between frames along the band
    const side = Math.random() < .5;
    out.push({ from: g.P(side ? 750 : 1284, 497), to: g.P(side ? 560 - Math.random() * 300 : 1480 + Math.random() * 300, 300 + Math.random() * 450), width: 1, depth: 5 }); // crackle off the diamonds
    if (Math.random() < .3) out.push({ from: g.P(1040, 170), to: g.P(1000 + Math.random() * 80, 232), width: 1.4, depth: 4, flash: false }); // the title gem feeds the frame
    if (Math.random() < .25) out.push({ from: g.P(600 + Math.random() * 880, -20), to: g.P(900 + Math.random() * 280, 300 + Math.random() * 300), width: 1.8 }); // a real strike into the stage
    return out;
  }
  function ssStep(dir, dur) {
    ring.pos += dir;
    const fast = dur < 110;
    ring.slots.forEach(s => {
      const nxt = s.other, cur = s.cur;
      ssFill(nxt, ssAt(ring.pos + s.k), s.k);
      nxt.style.transition = cur.style.transition = 'none';
      nxt.style.transform = `translateX(${dir * 110}%)`; cur.style.transform = 'translateX(0)';
      void nxt.offsetWidth;
      const tr = `transform ${dur}ms cubic-bezier(.25,.75,.3,1)`;
      nxt.style.transition = cur.style.transition = tr;
      nxt.style.transform = 'translateX(0)'; cur.style.transform = `translateX(${-dir * 110}%)`;
      s.cur = nxt; s.other = cur;
      nxt.classList.add('live'); cur.classList.remove('live');
    });
    const frame = document.querySelector('#stageSelectScreen .cw-ss-frame');
    if (frame) frame.classList.toggle('fast', fast);
    playSfx('menuCursor', fast ? .14 : .28);
    ssPips();
  }
  function ssPips() {
    const pips = document.querySelectorAll('#stageSelectScreen .cw-ss-pips i'); const n = ssN(), i = ((ring.pos % n) + n) % n;
    pips.forEach((p, k) => p.classList.toggle('on', k === Math.floor(i / n * 5)));
  }
  function ssFillAll() {
    ring.slots.forEach(s => { ssFill(s.cur, ssAt(ring.pos + s.k), s.k); s.cur.style.transition = 'none'; s.cur.style.transform = 'translateX(0)'; s.other.style.transform = 'translateX(110%)'; s.cur.classList.add('live'); s.other.classList.remove('live'); });
    ssPips();
  }
  function ss3D() {
    // the live arena behind the skin follows the selected stage (debounced so spins don't rebuild it every step)
    clearTimeout(ring.t3d);
    ring.t3d = setTimeout(() => {
      const cv = document.querySelector('#stageSelectScreen .cw-ss-3d'); if (!cv || !window.CW3D || !window.CW3D.stagePreview) { if (cv) ring.t3d = setTimeout(ss3D, 600); return; }
      const st = ssAt(ring.pos), url = stageCard(st.id);
      if (cv.dataset.url === url) { window.CW3D.stagePreview(cv, url, null, st.id); return; }
      cv.classList.add('swap');
      setTimeout(() => { cv.dataset.url = url; window.CW3D.stagePreviewZoom && window.CW3D.stagePreviewZoom(0); window.CW3D.stagePreview(cv, url, () => cv.classList.remove('swap'), st.id); }, 220);
    }, 240);
  }
  function stageRingGoTo(index, dur, extraTurns = 0) {
    const n = ssN(), tok = ++ring.token;
    let d = Math.round(wrapD(index - ring.pos, n)); if (extraTurns) d += n * extraTurns * (d >= 0 ? 1 : -1);
    const steps = Math.abs(d), dir = Math.sign(d);
    if (!steps) { ss3D(); return; }
    // ease-out schedule: quick steps first, slowing into the landing (uniform for short moves)
    const T = i => steps <= 4 ? Math.min(dur, steps * 150) * i / steps : dur * (1 - Math.pow(1 - i / steps, 1 / 2.6));
    for (let i = 0; i < steps; i++) {
      const t0 = T(i), t1 = T(i + 1), slide = Math.max(60, Math.min(360, (t1 - t0) * (steps <= 4 ? 1.4 : .95)));
      setTimeout(() => { if (tok !== ring.token) return; ssStep(dir, slide); if (i === steps - 1) { const f = document.querySelector('#stageSelectScreen .cw-ss-frame'); setTimeout(() => f && f.classList.remove('fast'), slide); ss3D(); } }, t0);
    }
  }
  function stageRingLand() {
    const g = stageRingGeom(); if (!g) return;
    const sh = g.frame.querySelector('.cw-shock'); const c = g.P(1015, 515); sh.style.left = c[0] + 'px'; sh.style.top = c[1] + 'px';
    sh.classList.remove('on'); void sh.offsetWidth; sh.classList.add('on');
    if (ring.bolts) for (let i = 0; i < 5; i++) ring.bolts.strike(g.P(700 + Math.random() * 680, -20), g.P(900 + Math.random() * 230, 330 + Math.random() * 250), { width: 1.8 });
    stageFlash(.8);
    const c0 = g.frame.querySelector('.cw-ss-slot.c0'); c0.classList.remove('landed'); void c0.offsetWidth; c0.classList.add('landed');
  }
  function stageRingShow(index, spinning) {
    const fresh = !ring.built || !document.querySelector('#stageSelectScreen .cw-ss');
    const ss = stageRingBuild(); if (!ss) return;
    const scr = document.getElementById('stageSelectScreen');
    if (fresh || !scr.classList.contains('active')) {
      ring.token++; ring.pos = index; ring.locking = false; ssFillAll();
      ss.classList.remove('intro', 'locking'); void ss.offsetWidth; ss.classList.add('intro');
      if (window.CW3D && window.CW3D.stagePreviewZoom) window.CW3D.stagePreviewZoom(0);
      ss3D();
      return;
    }
    if (!ring.spinning) stageRingGoTo(index, spinning ? 80 : 300);
  }
  function stageLockIn(done) {
    // Confirm: the arena dollies in, the big frame punches, STAGE LOCKED stamps in, then the versus screen
    const ss = document.querySelector('#stageSelectScreen .cw-ss');
    if (ring.locking) return;
    if (!ss || state.screen !== 'stageSelect') { done(); return; }
    ring.locking = true; ss.classList.add('locking');
    if (window.CW3D && window.CW3D.stagePreviewZoom) window.CW3D.stagePreviewZoom(1);
    playSfx('characterLock', .9); stageFlash(1);
    const g = stageRingGeom(); if (ring.bolts && g) for (let i = 0; i < 6; i++) ring.bolts.strike(g.P(Math.random() * SS_W, -20), g.P(1015, 515), { width: 2.2 });
    setTimeout(() => { ring.locking = false; ss.classList.remove('locking'); done(); }, 900);
  }

  function showBattleStageSelect() {
    if (state.screen === 'battleCharacters' && needsLocks() && openBattleSlots().length) {
      // v1.07: Continue with open slots jumps the cursor to the first one instead of starting with unconfirmed fighters
      advanceToOpenSlot(); renderBattleCharacters();
      const note = document.getElementById('battleRandomNote');
      if (note) note.textContent = tf('lockFirst', { side: state.battle.activeSide === 'p2' ? 'P2' : 'P1', n: (state.battle.activeSlot || 0) + 1 });
      flashSmall(tf('lockFirst', { side: state.battle.activeSide === 'p2' ? 'P2' : 'P1', n: (state.battle.activeSlot || 0) + 1 }));
      playSfx('menuCursor', .3); return;
    }
    if (state.battle.mode === 'tournament') {
      state.selected = getBattleTeam('p1')[0] || state.selected || 'rai';
      showTournamentPicker();
      return;
    }
    if (state.battle.mode === 'story') {
      // Story mode: skip stage select, store selected P1 character, start story
      state.storyPlayer = getBattleTeam('p1')[0] || state.selected || 'rai';
      const startIndex = state.storyPendingIndex != null ? state.storyPendingIndex : 0;
      state.storyPendingIndex = null;
      openStory(startIndex);
      return;
    }
    if (state.battle.mode === 'training') setBattleTeam('p2', ['dummy']);
    try { renderStageSelect(); } catch (e) { console.error('[stage select]', e); }   // v1.46.6 a picture that fails never keeps you out of the stage screen
    showScreen('stageSelect');
  }

  function renderReadyTeam(containerId, ids, side = 'p1') {
    // v0.74: the versus poster is built by renderVersusPoster(); keep the plain team list for accessibility
    const el = document.getElementById(containerId); if (!el) return;
    el.innerHTML = clampTeam(ids).map((id, i) => `<div class="ready-fighter-card"><div class="num">${i + 1}</div><div><strong>${(characters[id] || {}).name || id}</strong></div></div>`).join('');
  }

  // ===================================================================== v0.74 VERSUS POSTER
  // Marvel-vs-Capcom style: P1 on the left facing right, P2 on the right facing left. Each team's lead is shown
  // full body; teammates' faces sit behind. Lightning everywhere; VS slams in; countdown launches the fight.
  let vsBolts = null;
  function versusPalettes(p1, p2) {
    const a = p1.map(id => costumePalette('p1', id)), b = p2.map(id => costumePalette('p2', id));
    const n = (window.CW3D && window.CW3D.palettes) ? window.CW3D.palettes.length : 8;
    b.forEach((pal, i) => { const used = p1.map((x, j) => x === p2[i] ? a[j] : -1).filter(x => x >= 0); if (used.includes(pal)) { let k = 1; while (used.includes(k) && k < n - 1) k++; b[i] = k; } });
    return [a, b];
  }
  function renderVersusPoster(p1Team, p2Team, mode) {
    // v0.78: built from Amber's READY? mockup. The Calamity War logo, the chrome READY?, the stage plate, the cracked
    // red/purple VS, the 3 · 2 · 1 countdown and the player emblems are cut from the mockup itself; the fighters are
    // cut out of their select art (assets/cutouts) so they come out of the darkness with their aura, like the mockup.
    const scr = document.getElementById('readyScreen'); if (!scr) return;
    scr.classList.add('vs2-on'); scr.classList.toggle('story-vs', mode === 'story');   // v1.49.3 (Aaron): no Battle Stage button in Story Mode, its fighters and stage are set
    scr.querySelector('.vs2')?.remove();
    const v = document.createElement('div'); v.className = 'vs2 vs4';
    const stageSrc = assets[state.battle.stage] || '';
    const U = './assets/ui/vs/';
    const SHADOW = {}; // named characters without art yet: neutral 'pending' bust
    const cut = id => { const k = SELECT_CARD_OVERRIDES[id] || id; if (SHADOW[k]) return `./assets/cutouts/${SHADOW[k]}.svg`; return isTrainingDummyId(id) ? `./assets/cutouts/${trainingDummyVariantKey()}.webp` : `./assets/cutouts/${k}.webp`; };   // v1.16 the chosen dummy, not the RANDOM card
    const nm = id => isTrainingDummyId(id) ? trainingDummyDisplayName() : ((characters[id] || {}).name || id);
    // face height inside the cut-out (the cut-outs are the select card's inner art: 3.5%..80% of the card height)
    const faceIn = id => { const fy = window.CWFaceY ? window.CWFaceY(isTrainingDummyId(id) ? trainingDummyVariantKey() : (SELECT_CARD_OVERRIDES[id] || id)) : .45; return Math.max(.2, Math.min(.8, (fy - .035) / .765)); };
    const ASPECT = 1.29; // cut-out height / width
    // v1.17 (Shun): the two leads face each other. Which way each approved bust looks (L/R = toward the viewer's left/right;
    // unlisted busts are frontal). A bust that looks outward is mirrored only when its design survives a mirror; busts with
    // a one-sided design detail keep the approved art and are listed as needing inward-facing art (VS_NEEDS_ART).
    const VS_LOOKS = { akira: 'L', baburu: 'L', diego: 'L', machai: 'L', machi: 'L', nikki: 'L', nox_aries: 'L', mahje: 'R' };   // Dammo and the Kekkushin face front (Aaron's art, Dec 24)
    const VS_NEEDS_ART = { akira: 'side-swept fringe over one eye', diego: 'one-sided undercut', nox_aries: 'fringe over one eye' };
    const inward = (id, p1) => { const k = SELECT_CARD_OVERRIDES[id] || id, l = VS_LOOKS[k]; if (!l || VS_NEEDS_ART[k]) return ''; return (p1 ? l === 'L' : l === 'R') ? ' mirror' : ''; };
    const fig = (id, cls, cx, w, faceY, p1) => { // cx, w in % of frame width; faceY in % of frame height
      const top = faceY * 56.25 / 100 - faceIn(id) * w * ASPECT; // in cqw (frame height = 56.25cqw)
      if (cls === 'lead') cls += inward(id, p1);
      return `<img class="vs4-fig ${cls}" src="${cut(id)}" alt="" draggable="false" style="left:${(cx - w / 2).toFixed(2)}cqw;width:${w}cqw;top:${top.toFixed(2)}cqw" onerror="this.onerror=null;this.src='${selectCardSrc(isTrainingDummyId(id) ? 'random' : id)}'">`;
    };
    const solo = p1Team.length === 1 && p2Team.length === 1;
    const fit = (name, base, chars) => (base * Math.min(1, chars / Math.max(1, name.length))).toFixed(2); // long names shrink to fit their slot
    const side = (s, team) => {
      const p1 = s === 'p1', lead = team[0], c = characters[lead] || {};
      const label = p1 ? t('player1').toUpperCase() : (mode === 'training' ? t('trainingDummy').toUpperCase() : t('player2').toUpperCase());
      const sub = team.length > 1 ? `TEAM ${nm(lead).split(' ')[0]}` : (c.style || '');
      const lw = solo ? 40 : 36, lcx = p1 ? (solo ? 24 : 23) : (solo ? 76 : 77);
      const sups = team.slice(1);
      const supCx = sups.length === 1 ? [p1 ? 16 : 84] : (p1 ? [11.5, 29.5] : [70.5, 88.5]);
      return `<div class="vs4-side ${s}">
        <div class="vs4-aura"></div>
        ${fig(lead, 'lead', lcx, lw, solo ? 31 : 25, p1)}
        <div class="vs4-name lead" style="left:${(lcx + (p1 ? -4 : 4)).toFixed(1)}%;top:${solo ? 62 : 45.5}%"><b style="font-size:${fit(nm(lead), solo ? 7 : 6, 8)}cqw">${nm(lead)}</b></div>
        ${sups.map((id, i) => fig(id, 'sup s' + (i + 1), supCx[i], 16, 77)).join('')}
        ${sups.map((id, i) => `<div class="vs4-name sup s${i + 1}" style="left:${supCx[i]}%;top:91%"><b style="font-size:${fit(nm(id), 3.1, 7)}cqw">${nm(id)}</b></div>`).join('')}
        <div class="vs4-tag"><img src="${U}emb${p1 ? 1 : 2}.webp" alt=""><img class="rule" src="${U}rule${p1 ? 1 : 2}.webp" alt=""><b>${label}</b><small>${sub}</small></div>
      </div>`;
    };
    v.innerHTML = `<div class="vs4-stage" style="background-image:url('${stageSrc}')"></div><div class="vs4-shade"></div><canvas class="vs4-motes"></canvas>
      <div class="vs4-frame">
        ${side('p1', p1Team)}${side('p2', p2Team)}
        <img class="vs4-logo" src="${U}logo.webp" alt="Calamity War">
        <div class="vs4-ready"><img src="${U}ready.webp" alt="READY?"><b>FIGHT!</b></div>
        <div class="vs4-plate"><img src="${U}plate.webp" alt=""><span>${stageLabel(state.battle.stage)}</span></div>
        <div class="vs4-vs"><img src="${U}vs.webp" alt="VS"><i class="shock"></i></div>
        <div class="vs4-count"><span data-n="3"><img src="${U}n3.webp" alt="3"></span><img class="dia" src="${U}dia.webp" alt=""><span data-n="2"><img src="${U}n2.webp" alt="2"></span><img class="dia" src="${U}dia.webp" alt=""><span data-n="1"><img src="${U}n1.webp" alt="1"></span><img class="line" src="${U}line.webp" alt=""></div>
        <div class="vs4-mode">${battleModeLabel(mode)}</div>
        <canvas class="vs2-bolts"></canvas>
      </div>`;
    scr.appendChild(v);
    if (vsBolts) vsBolts.stop();
    let lastFlash = 0;
    const flash = col => { const now = performance.now(); if (now - lastFlash < 2200) return; lastFlash = now; v.style.setProperty('--flash', col); v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash'); }; // throttled: no strobing
    const frame = v.querySelector('.vs4-frame');
    if (window.CWBolts) vsBolts = window.CWBolts.attach(v.querySelector('.vs2-bolts'), { rate: 3.2, width: 1, colors: ['#ffffff', '#b44dff', '#ff4fd8', '#5aa8ff', '#ff3a3a'], onFlash: flash, targets: () => {
      const w = frame.clientWidth, h = frame.clientHeight, out = [];
      const r = (a, b) => a + Math.random() * (b - a);
      out.push({ from: [w * r(.02, .2), h * r(.1, .55)], to: [w * r(.08, .36), h * r(.05, .6)], color: '#5aa8ff', width: 1, depth: 5, flash: false }); // P1 blue storm
      out.push({ from: [w * r(.8, .98), h * r(.1, .55)], to: [w * r(.64, .92), h * r(.05, .6)], color: '#b44dff', width: 1, depth: 5, flash: false }); // P2 violet storm
      if (Math.random() < .5) out.push({ from: [w * r(.4, .6), 0], to: [w * .5, h * .45], width: 1.5 }); // into the VS
      return out;
    } });
    motes(v.querySelector('.vs4-motes'));
    requestAnimationFrame(() => v.classList.add('go'));
    setTimeout(() => { if (vsBolts) for (let i = 0; i < 4; i++) vsBolts.strike(null, [frame.clientWidth * .5, frame.clientHeight * .45], { width: 2 }); }, 620);
    v.dataset.t0 = String(performance.now());
  }
  function motes(cv) {
    // drifting sparks: blue on P1's side, violet on P2's (the speckled storm light in the mockup)
    const ctx = cv.getContext('2d'), P = []; let raf = 0;
    const tick = () => {
      if (!cv.isConnected) return; raf = requestAnimationFrame(tick);
      const w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
      if (cv.width !== w) { cv.width = w; cv.height = h; }
      ctx.clearRect(0, 0, w, h);
      while (P.length < 110) { const left = Math.random() < .5; P.push({ x: left ? Math.random() * w * .45 : w * .55 + Math.random() * w * .45, y: Math.random() * h, vx: (Math.random() - .5) * .5, vy: -(.2 + Math.random() * .7), s: .6 + Math.random() * 1.8, life: 0, max: 120 + Math.random() * 200, c: left ? (Math.random() < .25 ? '255,120,80' : '110,170,255') : (Math.random() < .25 ? '255,120,220' : '190,120,255') }); }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.life++; p.x += p.vx; p.y += p.vy;
        if (p.life > p.max) { P.splice(i, 1); continue; }
        const a = Math.sin(Math.PI * p.life / p.max) * .9;
        ctx.fillStyle = `rgba(${p.c},${a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    };
    raf = requestAnimationFrame(tick);
  }
  function versusCount(n) {
    const v = document.querySelector('#readyScreen .vs4'); if (!v) return;
    v.classList.add('counting');
    v.querySelectorAll('.vs4-count span').forEach(s => { const k = Number(s.dataset.n); s.classList.toggle('on', k === n); s.classList.toggle('done', k > n); });
    if (n === 0) v.classList.add('cut');
  }

  function startActualConfiguredBattle() {
    if (state.prepBusy && state.screen === 'ready') return;   // v1.47 still loading: starting now showed the black stand-in bodies
    clearReadyCountdown();
    if (state.storyVersus) { const it = state.storyVersus; state.storyVersus = null; return startFight(it, 'story'); }
    const mode = state.battle.mode;
    const p1Team = getBattleTeam('p1');
    const p2Team = mode === 'training' ? ['dummy'] : getBattleTeam('p2');
    const title = mode === 'training' ? 'Training Mode' : mode === 'pvp-local' ? `Battle Mode ${p1Team.length}v${p2Team.length}` : mode === 'pvp-ai' ? `Battle Mode ${battleSideSlotLabel(state.battle.cpuSide)} ${p1Team.length}v${p2Team.length}` : `CPU vs CPU ${p1Team.length}v${p2Team.length}`;
    const chapter = mode === 'training' ? 'TRAINING MODE' : mode === 'cpu-cpu' ? 'BATTLE WATCH MODE' : 'BATTLE MODE';
    const intro = mode === 'training'
      ? `Practice with ${teamNames(p1Team)} at ${stageLabel(state.battle.stage)}. Infinite health, full meter, dummy opponent. Press Q/E to switch teammates; R resets.`
      : `${teamNames(p1Team)} vs ${teamNames(p2Team)} at ${stageLabel(state.battle.stage)}.${mode === 'pvp-local' ? ' Local battle.' : ' CPU difficulty: ' + difficultyLabel(state.cpuDifficulty) + '.'}`;
    startFight({ stage: state.battle.stage, player: p1Team[0], enemy: p2Team[0], team1: p1Team, team2: p2Team, cpuSide: state.battle.cpuSide, title, chapter, intro }, mode);
  }

  function startReadyCountdown() {
    clearReadyCountdown();
    if (window.CWHoldVersus) return; // test hook: keep the versus screen up for screenshots
    playSfx('roundStart', 0.9);
    const countdownEl = document.getElementById('readyCountdown');
    let count = 3;
    if (countdownEl) countdownEl.textContent = String(count);
    // warm the arena (stage textures) while the count runs, so the cut into the fight doesn't hitch
    try { if (window.CW3D && window.CW3D.preloadStage) window.CW3D.preloadStage(assets[state.battle.stage]); } catch (e) {}
    const tick = () => playSfx('characterLock', .55);
    // clock-based beats (a busy frame can delay a tick but never stretches one number longer than another):
    // 0.8s entrance, then 3 · 2 · 1 every 0.8s, then the cut; FIGHT! is called in the arena on the first actionable frame
    const t0 = performance.now(), BEAT = window.CWVersusBeat || 800; let shown = 4;   // CWVersusBeat: QA hook to slow the count for screenshots
    state.readyTimer = setInterval(() => {
      const beat = Math.floor((performance.now() - t0) / BEAT); // 1 → "3", 2 → "2", 3 → "1", 4 → cut, 5 → arena
      const want = 4 - beat;
      if (want >= shown) return;
      shown = want;
      if (want > 0) { if (countdownEl) countdownEl.textContent = String(want); versusCount(want); tick(); return; }
      if (want === 0) { versusCount(0); playSfx('stageWhoosh', .8); return; }
      clearReadyCountdown();
      startActualConfiguredBattle();
    }, 30);
  }

  function showReadyScreen() {
    const mode = state.battle.mode;
    const p1Team = getBattleTeam('p1');
    const p2Team = mode === 'training' ? ['dummy'] : getBattleTeam('p2');
    document.getElementById('readyModeKicker').textContent = battleModeLabel(mode);
    document.getElementById('readyTitle').textContent = 'READY?';
    document.getElementById('readyStageName').textContent = stageLabel(state.battle.stage);
    const p2Header = document.querySelector('.ready-team-p2 h2');
    if (p2Header) p2Header.textContent = mode === 'training' ? t('trainingDummy').toUpperCase() : t('player2').toUpperCase();
    renderReadyTeam('readyP1Team', p1Team, 'p1');
    renderReadyTeam('readyP2Team', p2Team, 'p2');
    showScreen('ready');
    renderVersusPoster(p1Team, p2Team, mode);
    prepareThenCount(p1Team, p2Team, () => showScreen('battleCharacters'));
  }

  // v0.98: the countdown only starts once the fighters' 3D models are downloaded and uploaded to the GPU (bench and
  // transformation forms included), so the arena never opens on stand-ins. A warm (cached) match shows nothing extra;
  // a slow one shows LOADING FIGHTERS n / m; a failure says which fighter and why, with Retry and Back.
  function prepareThenCount(p1, p2, back) {
    if (state.settings.engine3d !== false && !window.CW3D && window.CWEngine) return window.CWEngine.need(() => prepareThenCount(p1, p2, back), back);
    if (!(use3DEngine() && window.CW3D && window.CW3D.prepareFight)) return startReadyCountdown();
    const v = document.querySelector('#readyScreen .vs4');
    let box = v && v.querySelector('.vs4-load');
    if (v && !box) { box = document.createElement('div'); box.className = 'vs4-load'; v.appendChild(box); }
    const token = state.prepToken = (state.prepToken || 0) + 1;
    const live = () => token === state.prepToken && screens.ready.classList.contains('active');
    const show = (html, cls) => { if (box) { box.className = 'vs4-load' + (cls ? ' ' + cls : ''); box.innerHTML = html; } };
    let settled = false, n = 0, total = 0; state.prepBusy = true;
    const slow = setTimeout(() => { if (!settled && live()) show(`<b>LOADING FIGHTERS</b><i>${n} / ${total}</i>`, 'on'); }, 250);
    // v1.16 (Shun: a six-fighter cold load stopped at 8 / 11 when the renderer crashed): a load that makes no progress for
    // 40 s, or loses the graphics context, fails into the same Retry / Back panel instead of waiting forever
    let stall = 0; const fail = err => { if (settled) return; settled = true; state.prepBusy = false; clearTimeout(slow); clearTimeout(stall); removeEventListener('webglcontextlost', lost, true); if (!live()) return; onFail(err); };
    const arm = () => { clearTimeout(stall); stall = setTimeout(() => fail(Object.assign(new Error(`Loading stopped at ${n} / ${total}. Retry keeps what already loaded.`), { failures: [] })), 40000); };
    const lost = () => fail(Object.assign(new Error('The graphics renderer was reset while loading. Retry reloads it.'), { failures: [] }));
    addEventListener('webglcontextlost', lost, true); arm();
    window.CW3D.prepareFight({ teams: [p1, p2], outfits: [p1.map(x => costumeOutfit('p1', x)), p2.map(x => costumeOutfit('p2', x))], dummyType: trainingDummyType(), stageId: state.battle.stage }, (d, t) => {
      n = d; total = t; arm(); const i = box && box.querySelector('i'); if (i) i.textContent = `${d} / ${t}`;
    }).then(() => {
      if (settled) return; settled = true; state.prepBusy = false; clearTimeout(slow); clearTimeout(stall); removeEventListener('webglcontextlost', lost, true); if (!live()) return;
      show('', ''); startReadyCountdown();
    }).catch(fail);
    function onFail(err) {
      const fails = err.failures || [];
      const who = fails.map(f => (characters[f.id] ? characters[f.id].name : f.id) + (f.variant !== 'base' ? ` (${f.variant})` : '')).join(', ') || 'FIGHTERS';
      show(`<b>COULDN'T LOAD ${who}</b><small>${(fails[0] && fails[0].reason) || err.message}</small><div><button type="button" data-a="retry">Retry</button><button type="button" data-a="back">Back</button></div>`, 'on fail');
      box.querySelector('[data-a="retry"]').onclick = () => prepareThenCount(p1, p2, back);
      box.querySelector('[data-a="back"]').onclick = () => { state.prepToken++; state.storyVersus = null; back(); };
    }
  }

  function startConfiguredBattle() {
    stageLockIn(() => showReadyScreen());
  }



  function showGalleryHub(message = t('galleryChoose')) {
    const msg = document.getElementById('galleryPlaceholderMessage');
    if (msg) msg.textContent = message;
    showScreen('gallery');
  }

  function showGalleryPlaceholder(kind) {
    const labels = {
      cutscenes: 'Theater: the opening cinematic lives here.',
      extras: 'Extras: bonus art, credits and the world map.'
    };
    showGalleryHub(labels[kind] || t('galleryChoose'));
  }

  let menuAudioCtx = null;
  function getMenuAudioContext() {
    if (state.settings?.mute) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!menuAudioCtx) menuAudioCtx = new Ctx();
      if (menuAudioCtx.state === 'suspended') menuAudioCtx.resume().catch(() => {});
      return menuAudioCtx;
    } catch (_) {
      return null;
    }
  }

  function playMenuTone(kind = 'move') {
    if (state.settings?.mute) return;
    unlockAudioForCurrentScreen();
    const fileKey = kind === 'confirm' ? 'menuConfirm' : kind === 'back' ? 'menuBack' : kind === 'error' ? 'menuError' : 'menuCursor';
    if (playSfx(fileKey, 0.92)) return;
    const ctx = getMenuAudioContext();
    if (!ctx) return;
    const volume = Math.max(0, Math.min(1, state.settings?.volume ?? 0.7));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const freq = kind === 'confirm' ? 260 : kind === 'back' ? 160 : 520;
    osc.type = kind === 'confirm' ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    if (kind === 'confirm') osc.frequency.exponentialRampToValueAtTime(420, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.052 * volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'move' ? 0.045 : 0.075));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (kind === 'move' ? 0.055 : 0.09));
  }

  let cachedAnnouncerVoice = null;
  function getAnnouncerVoice() {
    const synth = window.speechSynthesis;
    if (!synth) return null;
    const voices = synth.getVoices ? synth.getVoices() : [];
    if (!voices.length) return null;
    if (cachedAnnouncerVoice && voices.includes(cachedAnnouncerVoice)) return cachedAnnouncerVoice;
    cachedAnnouncerVoice = voices.find(v => /david|mark|guy|male|alex|daniel|george|english/i.test(v.name)) || voices.find(v => /^en[-_]/i.test(v.lang)) || voices[0];
    return cachedAnnouncerVoice;
  }
  if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => { cachedAnnouncerVoice = null; getAnnouncerVoice(); };
  }

  function speakAnnouncer(line, opts = {}) {
    if (state.settings?.mute || state.settings?.announcer === false) return;
    const synth = window.speechSynthesis;
    if (!synth || !line) return;
    try {
      const u = new SpeechSynthesisUtterance(String(line));
      u.lang = 'en-US';
      u.volume = Math.max(0, Math.min(1, state.settings?.volume ?? 0.7));
      u.rate = opts.rate ?? 0.88;
      u.pitch = opts.pitch ?? 0.72;
      const voice = getAnnouncerVoice();
      if (voice) u.voice = voice;
      if (opts.interrupt) synth.cancel();
      synth.speak(u);
    } catch (_) {}
  }

  function playEvilGameOverLaugh() {
    speakAnnouncer('Mwah ha ha ha ha.', { pitch: 0.45, rate: 0.7, interrupt: true });
    window.setTimeout(() => speakAnnouncer('Game over', { pitch: 0.62, rate: 0.76 }), 1250);
  }


  function mainMenuButtons() {
    return Array.from(document.querySelectorAll('.main-menu .main-buttons button'));
  }

  function selectMainMenuIndex(index, sound = true) {
    const buttons = mainMenuButtons();
    if (!buttons.length) return;
    const wrapped = (index + buttons.length) % buttons.length;
    state.menuIndex = wrapped;
    buttons.forEach((btn, i) => btn.classList.toggle('selected', i === wrapped));
    if (sound) playMenuTone('move');
  }

  function activateMainMenuSelection() {
    const buttons = mainMenuButtons();
    const btn = buttons[state.menuIndex || 0] || buttons[0];
    if (btn) {
      // Defer so the same Enter keypress doesn't also confirm the next screen (e.g. skip Character Select)
      setTimeout(() => btn.click(), 0);
    }
  }

  function wireMainMenuSelection() {
    decorateMainMenuButtons();
    mainMenuButtons().forEach((btn, i) => {
      btn.addEventListener('mouseenter', () => selectMainMenuIndex(i));
      btn.addEventListener('focus', () => selectMainMenuIndex(i));
      btn.addEventListener('click', () => selectMainMenuIndex(i, false));
    });
    selectMainMenuIndex(0, false);
  }

  function showCalamitySports() {
    renderSportsHub();
    const msg = document.getElementById('sportsPlaceholderMessage');
    if (msg) msg.textContent = t('sportsChoose');
    showScreen('calamitySports');
  }

  // v1.08 Calamity Basketball: Sports -> Basketball -> pick two rigged fighters -> half-court match -> results -> rematch
  // or back to the Sports hub. Its own module (engine3d/sports/basketball.js); it shares rigs, not fighting rules.
  const SPORTS_RIGGED = ['rai', 'nico', 'shanti', 'adrian', 'malachai', 'rikku', 'mani', 'diego', 'akila', 'akira', 'shinichi', 'yuta', 'daisuke', 'michelle', 'nikki', 'rose', 'pierre', 'goro', 'mammon', 'diastre', 'roger', 'dammo', 'baburu', 'mahje', 'raijin', 'semuda', 'awar_aries', 'esther', 'danpen_tokei', 'danpen_shikake', 'miwa', 'dante_aries', 'machai', 'kekkushin'];   // v1.28: the Danpens play in Calamity Sports (still locked in the fighter)
  // v1.29.3 camera views: names for the button and the pause menu, and one line in each How to Play list
  function camStrings(o) { ['cam', 'cam_broadcast', 'cam_bird', 'cam_close', 'cam_pov'].forEach(k => o[k] = t(k)); o.camHelp = t('spSuperKey') + ' · ' + t('camKey'); o.padControls += ' · ' + tf('spSuperPad', padGlyphs()); o.touchControls += ' · ' + t('spSuperTouch'); o.padControls += ' · ' + t('camPad'); o.touchControls += ' · ' + t('camTouch'); return o; }
  function basketballStrings() {
    const o = {}; ['bbTitle', 'bbFirstTo', 'bbRules', 'bbControls', 'bbCheck', 'bbMake', 'bbMakeTwo', 'bbMiss', 'bbSteal', 'bbBlock', 'bbOut', 'bbTakeBack', 'bbPerfect', 'bbGood', 'bbEarly', 'bbLate', 'bbTooHard', 'bbContested', 'bbOpen', 'bbRebound', 'bbYouBall', 'bbCpuBall', 'bbWins', 'bbScore', 'rematch', 'bbExit', 'paused', 'resume', 'bbRestart', 'bbLoading', 'bbCleared', 'bbYou', 'bbCpu']
      .forEach(k => { const key = k === 'rematch' || k === 'paused' || k === 'resume' ? k : k.replace(/^bb/, '').replace(/^./, c => c.toLowerCase()); o[key] = t(k); });
    o.title = t('bbTitle'); o.paused = t('paused').toUpperCase(); o.exit = t('bbExit'); o.restart = t('bbRestart'); o.firstTo = t('bbFirstTo');
    Object.assign(o, { howToPlay: t('howToPlay'), htpRules: t('htpRules'), htpKeyboard: t('htpKeyboard'), htpPad: t('htpPad'), htpTouch: t('htpTouch'), padControls: tf('bbHtpPad', padGlyphs()), touchControls: t('bbHtpTouch'), back: '← ' + t('resume') });
    return camStrings(o);
  }
  function tennisStrings() {
    const o = {}; const map = { title: 'tnTitle', sub: 'tnSub', proto: 'tnProto', controls: 'tnControls', serve: 'tnServe', fault: 'tnFault', double: 'tnDouble', out: 'tnOut', net: 'tnNet', ace: 'tnAce', winner: 'tnWinner', point: 'tnPoint',
      early: 'bbEarly', late: 'bbLate', good: 'bbGood', perfect: 'tnPerfect', whiff: 'tnWhiff', wins: 'tnWins', score: 'bbScore', rematch: 'rematch', exit: 'bbExit', resume: 'resume', restart: 'bbRestart', loading: 'bbLoading', you: 'bbYou', cpu: 'bbCpu', matchPoint: 'tnMatchPoint' };
    for (const k in map) o[k] = t(map[k]); o.paused = t('paused').toUpperCase(); o.rules = t('tnRules');
    Object.assign(o, { howToPlay: t('howToPlay'), htpRules: t('htpRules'), htpKeyboard: t('htpKeyboard'), htpPad: t('htpPad'), htpTouch: t('htpTouch'), padControls: tf('tnHtpPad', padGlyphs()), touchControls: t('tnHtpTouch'), back: '← ' + t('resume') });
    return camStrings(o);
  }
  function soccerStrings() {
    const o = {}; const map = { title: 'scTitle', sub: 'scSub', proto: 'scProto', controls: 'scControls', kickoff: 'scKickoff', goal: 'scGoal', scorer: 'scScorer', saved: 'scSaved', tackle: 'scTackle', steal: 'scSteal', red: 'scRed', blue: 'scBlue',
      wins: 'scWins', draw: 'scDraw', score: 'bbScore', rematch: 'rematch', exit: 'bbExit', resume: 'resume', restart: 'bbRestart', loading: 'bbLoading', you: 'bbYou', cpu: 'bbCpu', fulltime: 'scFulltime', standin: 'scStandin' };
    for (const k in map) o[k] = t(map[k]); o.paused = t('paused').toUpperCase(); o.rules = t('scRules');
    Object.assign(o, { howToPlay: t('howToPlay'), htpRules: t('htpRules'), htpKeyboard: t('htpKeyboard'), htpPad: t('htpPad'), htpTouch: t('htpTouch'), padControls: tf('scHtpPad', padGlyphs()), touchControls: t('scHtpTouch'), back: '← ' + t('resume') });
    return camStrings(o);
  }
  // v1.09: the same screen hosts each sport; the sport decides the module, the defaults and the copy.
  // v1.16 (Shun): one shared sport list drives the hub cards too - a sport is added here, once.
  const SPORTS = {
    basketball: { mod: './engine3d/sports/basketball.js', p1: 'rai', p2: 'akira',   // Ch. 44: Red (Rai) vs Blue (Akira)
      title: () => t('basketball'), rules: () => t('bbRules'), controls: () => t('bbControls'), strings: () => basketballStrings() },
    tennis: { mod: './engine3d/sports/tennis.js', p1: 'akila', p2: 'goro', title: () => t('tnTitle'), rules: () => t('tnRules'), controls: () => t('tnControls'), strings: () => tennisStrings() },
    // Ch. 44: Red Team (Diego #9, Michelle #7, Nikki #11) vs Blue Team (Rikku #11, Nico #10, Miwa #7); your pick captains Red
    soccer: { mod: './engine3d/sports/soccer.js', p1: 'diego', p2: 'rikku', title: () => t('scTitle'), rules: () => t('scRules'), controls: () => t('scControls'), strings: () => soccerStrings() },
    // v1.47 (Aaron: 6v6, normal rules plus superpowers); Ch. 44's kickball six are Red
    kickball: { mod: './engine3d/sports/kickball.js', p1: 'rikku', p2: 'akira', title: () => t('kbTitle'), rules: () => t('kbRules'), controls: () => t('kbControls'), strings: () => kickballStrings(),
      teams: { min: 6, max: 6, red: ['rikku', 'shinichi', 'yuta', 'daisuke', 'pierre', 'rose'], blue: ['akira', 'nico', 'michelle', 'diego', 'mani', 'nikki'] } }
  };
  SPORTS.basketball.teams = { min: 1, max: 5, size: [1, 1], red: ['rai', 'diastre', 'shanti', 'diego', 'michelle'], blue: ['akira', 'awar_aries', 'nico', 'mahje', 'yuta'] };   // v1.47 Aaron: 1v1 up to 5v5 and anything in between; Ch. 44's players lead each side
  function kickballStrings() {
    const o = {}; ['title', 'sub', 'proto', 'controls', 'rules', 'top', 'bottom', 'outs', 'strikes', 'ballsC', 'out', 'strike', 'strikeout', 'ball', 'walk', 'foul', 'homer', 'grand', 'caught', 'force', 'tag', 'peg', 'run', 'perfect', 'early', 'late', 'miss', 'change', 'youKick', 'youField', 'b1', 'b2', 'b3', 'b4', 'straight', 'curve', 'bounce', 'extra', 'tipKick', 'tipRun', 'tipPitch', 'tipField'].forEach(k => { o[k] = t('kb' + k[0].toUpperCase() + k.slice(1)); });
    const map = { red: 'scRed', blue: 'scBlue', wins: 'scWins', draw: 'scDraw', score: 'bbScore', rematch: 'rematch', exit: 'bbExit', resume: 'resume', restart: 'bbRestart', loading: 'bbLoading' }; for (const k in map) o[k] = t(map[k]); o.paused = t('paused').toUpperCase();
    if (document.body.classList.contains('cw-touch-on') || matchMedia('(pointer: coarse)').matches) ['tipKick', 'tipRun', 'tipPitch', 'tipField'].forEach(k => { o[k] = t('kb' + k[0].toUpperCase() + k.slice(1) + 'T'); });   // on a phone the hints name the buttons on the screen
    Object.assign(o, { howToPlay: t('howToPlay'), htpRules: t('htpRules'), htpKeyboard: t('htpKeyboard'), htpPad: t('htpPad'), htpTouch: t('htpTouch'), padControls: tf('kbHtpPad', padGlyphs()), touchControls: t('kbHtpTouch'), back: '← ' + t('resume') });
    return camStrings(o);
  }
  // v1.47 team picker: how many on each side (when the sport allows it), and a card for every spot
  function sportTeams(kind, SP) {
    const box = document.getElementById('bbTeams'), picks = document.querySelector('#basketballSetup .cwb-picks'), T = SP.teams; box.innerHTML = ''; box.hidden = !T; picks.hidden = !!T; if (!T) return null;
    const all = SPORTS_RIGGED.filter(id => characters[id]), st = (state.sportTeams || (state.sportTeams = {}))[kind] || (state.sportTeams[kind] = { size: (T.size || [T.max, T.max]).slice(), ids: [T.red.slice(), T.blue.slice()] });
    const mk = (tag, cls, par, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (tag === 'button') e.type = 'button'; par.appendChild(e); return e; };
    const face = id => `url(./assets/${id === 'kekkushin' ? 'cutouts/training_dummy_kekkushin' : 'select_cards/web/' + id}.webp)`, nameOf = id => characters[id].name; let open = null;
    const paint = () => {
      box.innerHTML = '';
      if (T.max > T.min) { const q = mk('div', 'cwt-quick', box); for (let n = T.min; n <= T.max; n++) { const b = mk('button', '', q, n + 'v' + n); b.setAttribute('aria-pressed', String(st.size[0] === n && st.size[1] === n)); b.onclick = () => { playMenuTone('move'); st.size = [n, n]; open = null; paint(); }; } }
      mk('p', 'cwt-tip', box, t('bbTapPick'));
      const row = mk('div', 'cwt-row', box);
      [0, 1].forEach(s => { const side = mk('div', 'cwt-side s' + s, row), h = mk('div', 'cwt-head', side); mk('b', '', h, t(s ? 'bbCpu' : 'bbYou'));
        if (T.max > T.min) { const step = d => { const n = Math.max(T.min, Math.min(T.max, st.size[s] + d)); if (n === st.size[s]) return; playMenuTone('move'); st.size[s] = n; open = null; paint(); }; const a = mk('button', 'cwt-step', h, '−'); a.setAttribute('aria-label', t('bbFewer')); a.onclick = () => step(-1); mk('span', '', h, String(st.size[s])); const b = mk('button', 'cwt-step', h, '+'); b.setAttribute('aria-label', t('bbMore')); b.onclick = () => step(1); }
        const cards = mk('div', 'cwt-cards', side); for (let i = 0; i < st.size[s]; i++) { const id = st.ids[s][i], c = mk('button', 'cwt-card' + (open && open[0] === s && open[1] === i ? ' on' : ''), cards); const im = mk('i', '', c); im.style.backgroundImage = face(id); mk('span', '', c, nameOf(id).split(' ')[0]); c.setAttribute('aria-label', nameOf(id)); c.onclick = () => { playMenuTone('move'); open = open && open[0] === s && open[1] === i ? null : [s, i]; paint(); }; } });
      if (open) { const [s, i] = open; outfitRows(mk('div', '', box), [{ id: st.ids[s][i], side: 'sports' + (s + 1), base: 'Team Uniform' }]); const g = mk('div', 'cwt-pool', box); for (const id of all) { const c = mk('button', 'cwt-card' + (st.ids[s][i] === id ? ' on' : ''), g), im = mk('i', '', c); im.style.backgroundImage = face(id); mk('span', '', c, nameOf(id).split(' ')[0]); c.setAttribute('aria-label', nameOf(id)); c.onclick = () => { playMenuTone('confirm'); for (const q of [0, 1]) { const at = st.ids[q].indexOf(id); if (at >= 0) st.ids[q][at] = st.ids[s][i]; } st.ids[s][i] = id; open = null; paint(); }; } g.scrollIntoView({ block: 'nearest' }); }
    };
    paint(); return () => ({ team1: st.ids[0].slice(0, st.size[0]), team2: st.ids[1].slice(0, st.size[1]) });
  }
  // hub cards, in order: icon, name, one-line status (each sport says what state it is in)
  const SPORT_LIST = [['basketball', '🏀', 'basketball', 'basketballCopy'], ['tennis', '🎾', 'tennis', 'tennisCopy'], ['soccer', '⚽', 'soccer', 'soccerCopy'], ['kickball', '🔴', 'kickball', 'kickballCopy']];
  function renderSportsHub() {
    const grid = document.querySelector('#calamitySportsScreen .sports-grid'); if (!grid) return;
    // v1.28 illustrated tiles (assets/menu-tiles); a sport without a picture keeps its icon
    const ART = { basketball: 1, tennis: 1, soccer: 1, kickball: 1 };
    grid.innerHTML = SPORT_LIST.map(([k, icon, nm, copy]) => `<button class="sports-card${ART[k] ? ' cw-art' : ''}" data-sport="${k}" type="button"${ART[k] ? ` style="--art:url(./assets/menu-tiles/${k}.webp)"` : ''}><span class="sports-icon">${icon}</span><strong>${t(nm)}</strong><em>${t(copy)}</em></button>`).join('')
      + `<button class="sports-card cw-art" data-dance type="button" style="--art:url(./assets/menu-tiles/freestyle.webp)"><span class="sports-icon">💃</span><strong>${t('danceStudio')}</strong><em>${t('dzFreestyle')} · ${t('dzRhythm')}</em></button>`;
    grid.querySelector('[data-dance]').addEventListener('click', () => { playMenuTone('confirm'); showDanceHub(); });
    grid.querySelectorAll('[data-sport]').forEach(b => b.addEventListener('click', () => { playMenuTone('confirm'); openBasketball(b.dataset.sport); }));
  }
  function openBasketball(kind = 'basketball') {
    window.CWSport = kind;
    const SP = SPORTS[kind];
    showScreen('basketball');
    const setup = document.getElementById('basketballSetup'), root = document.getElementById('basketballRoot');
    setup.classList.remove('hidden'); root.innerHTML = '';
    const opts = ids => ids.filter(id => characters[id]).map(id => `<option value="${id}">${characters[id].name}</option>`).join('');
    const p1 = document.getElementById('bbP1'), p2 = document.getElementById('bbP2');
    p1.innerHTML = opts(SPORTS_RIGGED); p2.innerHTML = opts(SPORTS_RIGGED);
    const picks = (state.sportPicks || (state.sportPicks = {}))[kind] || [SP.p1, SP.p2];
    p1.value = picks[0]; p2.value = picks[1];
    const fitP = [p1, p2].map((sel, i) => { const lab = sel.closest('label'); let d = lab.parentElement.querySelector('.cw-fits[data-s="' + i + '"]'); if (!d) { d = document.createElement('div'); d.dataset.s = i; const w = document.createElement('div'); w.className = 'cwb-pick'; lab.replaceWith(w); w.append(lab, d); } const draw = () => outfitRows(d, [{ id: sel.value, side: 'sports' + (i + 1), base: 'Team Uniform' }]); sel.onchange = draw; draw(); return d; }); const teamsOf = sportTeams(kind, SP);
    // v1.17 crowd on/off, remembered between visits
    let crowdOn = true; try { crowdOn = localStorage.getItem('cw.sportsCrowd') !== 'off'; } catch (e) {}
    const crowdBtns = [...document.querySelectorAll('#basketballSetup [data-crowd]')], crowdNote = document.querySelector('#basketballSetup [data-bb="crowdNote"]');
    const setCrowd = on => { crowdOn = on; crowdBtns.forEach(b => b.setAttribute('aria-pressed', String((b.dataset.crowd === 'on') === on))); if (crowdNote) crowdNote.textContent = t(on ? 'spCrowdNoteOn' : 'spCrowdNoteOff'); try { localStorage.setItem('cw.sportsCrowd', on ? 'on' : 'off'); } catch (e) {} };
    crowdBtns.forEach(b => { b.onclick = () => { playMenuTone('move'); setCrowd(b.dataset.crowd === 'on'); }; });
    document.querySelectorAll('#basketballSetup [data-bb]').forEach(e => { const k = e.dataset.bb; if (k === 'crowd' || k === 'crowdOn' || k === 'crowdOff') { e.textContent = t(k === 'crowd' ? 'spCrowd' : k === 'crowdOn' ? 'spCrowdOn' : 'spCrowdOff'); return; } if (k === 'crowdNote') return; e.textContent = k === 'back' ? '← ' + t('calamitySports') : k === 'p1' ? t('player1') : k === 'p2' ? t('bbCpu') : k === 'kicker' ? t('calamitySports').toUpperCase() : k === 'title' ? SP.title() : k === 'rules' ? SP.rules() : k === 'controls' ? SP.controls() : k === 'play' ? t('bbPlay') : e.textContent; });
    setCrowd(crowdOn);
    // v1.28 team colours (one rig each; a palette slot recolours the marked fabric) and Powers On/Off, both remembered
    const COLS = ['red', 'blue', 'green', 'purple'], c1 = document.getElementById('bbCol1'), c2 = document.getElementById('bbCol2');
    [c1, c2].forEach(sel => { sel.innerHTML = COLS.map(c => `<option value="${c}">${t('teamCol_' + c)}</option>`).join(''); });
    const cols = (state.sportCols || (state.sportCols = {}))[kind] || ['red', 'blue']; c1.value = cols[0]; c2.value = cols[1];
    c1.onchange = () => { if (c2.value === c1.value) c2.value = COLS.find(c => c !== c1.value); }; c2.onchange = () => { if (c1.value === c2.value) c1.value = COLS.find(c => c !== c2.value); };
    let powersOn = true; try { powersOn = localStorage.getItem('cw.sportsPowers') !== 'off'; } catch (e) {}
    const pwBtns = [...document.querySelectorAll('#basketballSetup [data-powers]')], pwNote = document.querySelector('#basketballSetup [data-bb="powersNote"]');
    const setPowers = on => { powersOn = on; pwBtns.forEach(b => b.setAttribute('aria-pressed', String((b.dataset.powers === 'on') === on))); if (pwNote) pwNote.textContent = t(on ? 'spPowersOn' : 'spPowersOff'); try { localStorage.setItem('cw.sportsPowers', on ? 'on' : 'off'); } catch (e) {} };
    pwBtns.forEach(b => { b.onclick = () => { playMenuTone('move'); setPowers(b.dataset.powers === 'on'); }; });
    document.querySelectorAll('#basketballSetup [data-bb="colors"]').forEach(e => e.textContent = t('spTeamCols')); document.querySelectorAll('#basketballSetup [data-bb="powers"]').forEach(e => e.textContent = t('spPowers'));
    setPowers(powersOn);
    document.getElementById('bbStart').onclick = () => {
      state.sportCols[kind] = [c1.value, c2.value];
      state.sportPicks[kind] = [p1.value, p2.value]; setup.classList.add('hidden');
      import(SP.mod).then(m => {
        if (state.screen !== 'basketball') return; window.CWBeta && window.CWBeta.startMatch(kind, [p1.value]);
        const tm = teamsOf ? teamsOf() : null;
        m.start(root, { p1: p1.value, p2: p2.value, ...(tm || {}), fits: [fitModels('sports1', tm ? tm.team1 : [p1.value]), fitModels('sports2', tm ? tm.team2 : [p2.value])], colors: [c1.value, c2.value], powers: powersOn, strings: SP.strings(), crowd: crowdOn, volume: state.settings.volume ?? .7, mute: !!state.settings.mute, onExit: () => { m.stop(); state.basketball = null; showCalamitySports(); },
          onResult: r => { window.CWBeta && window.CWBeta.endMatch('finished'); window.CWBoards && window.CWBoards.record(kind, { score: r.score[0], margin: r.score[0] - r.score[1], detail: `${r.names[0]} ${r.score[0]}–${r.score[1]} ${r.names[1]}` }); if (r.score[0] > r.score[1]) recordSportsWin(kind); } });
        state.basketball = m;
      }).catch(err => { console.error('[basketball]', err); setup.classList.remove('hidden'); });
    };
    document.getElementById('bbBack').onclick = () => showCalamitySports();
    document.getElementById('bbStart').focus();
  }

  // ------------------------------------------------------------------ v1.19 Calamity Dance Studio
  // Hub (Freestyle; Dance Battle, the arrow game - renamed from Rhythm Game per Aaron, 2026-12-12) -> setup on cards, not drop-downs (dancer from the
  // rigged roster with the select-screen art, a battle stage, a song) -> engine3d/dance/studio.js
  const dz = { dancer: null, stage: null, song: null, own: null, songs: null, mode: 'freestyle', n: 1, p: ['rai', null], diff: ['easy', 'easy'], slot: 0 };
  const DZ_DIFFS = ['easy', 'normal', 'hard', 'expert'];
  function dzText() {
    document.querySelectorAll('#danceScreen [data-dz]').forEach(e => { const k = e.dataset.dz, map = { kicker: 'dzMiniGames', title: 'danceStudio', freestyle: 'dzFreestyle', freestyleCopy: 'dzFreestyleCopy', rhythm: 'dzRhythm', rhythmCopy: 'dzRhythmCopy',
      step1: 'dzStep1', step2: 'dzStep2', step3: 'dzStep3', ownSong: 'dzOwnSong', start: 'dzStart', backHub: 'dzBackHub', backMain: 'dzBackMain', clean: 'dzClean' }; if (map[k]) e.textContent = t(map[k]); });
  }
  function showDanceHub() {
    dzPreviewStop(false);
    dzText(); showScreen('dance');
    document.getElementById('danceHub').classList.remove('hidden'); document.getElementById('danceSetup').classList.add('hidden'); document.getElementById('danceRoot').innerHTML = '';
    document.getElementById('danceFreestyle').focus();
  }
  // v1.39 (Amber) hear a song before picking it: tap = pick + play from the first third for 25 s, tap again = stop
  let dzPv = null;
  function dzPreviewStop(resume) {
    if (!dzPv) return; const a = dzPv.a; clearInterval(dzPv.t); dzPv = null; a.onended = a.onerror = a.onplaying = null; a.pause(); a.removeAttribute('src'); a.load();
    dzPreviewMark(); if (resume) updateMusicForScreen(state.screen);
  }
  function dzPreviewMark() {
    document.querySelectorAll('#danceSongs button[data-u]').forEach(b => { const on = !!dzPv && dzPv.url === b.dataset.u; b.classList.toggle('playing', on); b.setAttribute('aria-pressed', on); });
  }
  function dzPreview(song) {
    const again = dzPv && song && dzPv.url === song.url; dzPreviewStop(again || !song); if (again || !song || state.settings.mute) return;
    stopMusic();
    const a = new Audio(song.url), vol = Math.min(1, state.settings.volume ?? .7), pv = dzPv = { a, url: song.url, t: 0 }; let from = 0;
    a.volume = vol;
    a.addEventListener('loadedmetadata', () => { if (isFinite(a.duration) && a.duration > 40) a.currentTime = a.duration * .33; }, { once: true });
    a.onplaying = () => { if (!from) from = performance.now(); };
    a.onended = a.onerror = () => { if (dzPv === pv) dzPreviewStop(true); };
    pv.t = setInterval(() => { if (!from) return; const left = 25 - (performance.now() - from) / 1000; if (left <= 0) a.onended && a.onended(); else a.volume = vol * Math.min(1, left / 2); }, 100);   // counted in listening time: the jump into the song doesn't end it
    a.play().catch(() => { if (dzPv === pv) dzPreviewStop(true); });
    dzPreviewMark();
  }
  // v1.47.1 (Amber: "you should be able to pick through the stages just like a battle stage"): one stage at a time, big, with the arrows, a swipe,
  // the keyboard, Random and a strip of small ones; what is on show is what you dance on
  let dzBrowse = null;
  function dzStageBrowser(box) {
    const L = stageOptions.filter(o => assets[o.id]); let at = Math.max(0, L.findIndex(o => o.id === dz.stage)), roll = 0; box.className = 'cwds-box';
    box.innerHTML = `<div class="cwds"><div class="big" role="group"><div class="pic"></div><div class="pic"></div><span class="n"></span><button type="button" class="pv" aria-label="←">◀</button><button type="button" class="nx" aria-label="→">▶</button><div class="cap"><em></em><h3 aria-live="polite"></h3><p></p></div></div>
      <div class="strip">${L.map((o, i) => `<button type="button" class="th" data-i="${i}" aria-label="${o.name}" style="background-image:url('${assets[o.id]}')"></button>`).join('')}</div>
      <div class="acts"><button type="button" class="rnd">${t('random')}</button><button type="button" class="ok">${t('dzDanceHere')}</button></div></div>`;
    const q = c => box.querySelector(c), pics = box.querySelectorAll('.pic'), th = [...box.querySelectorAll('.th')]; let face = 0;
    const show = (i, dir = 0, quiet) => {
      at = (i + L.length) % L.length; const o = L[at]; dz.stage = o.id; face = 1 - face;
      const on = pics[face], off = pics[1 - face]; on.style.transition = 'none'; on.style.backgroundImage = `url('${assets[o.id]}')`; on.style.transform = `translateX(${dir * 100}%)`; on.style.opacity = dir ? 1 : 0; void on.offsetWidth; on.style.transition = off.style.transition = ''; on.style.transform = 'none'; on.style.opacity = 1; off.style.transform = `translateX(${-dir * 40}%)`; off.style.opacity = 0;
      q('em').textContent = o.tag || ''; q('h3').textContent = o.name; q('.cap p').textContent = o.desc || ''; q('.n').textContent = `${at + 1} / ${L.length}`;
      th.forEach((b, k) => b.classList.toggle('on', k === at)); const strip = q('.strip'), b = th[at]; strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2 + b.offsetWidth / 2, behavior: quiet ? 'auto' : 'smooth' });
      [1, -1].forEach(k => { new Image().src = assets[L[(at + k + L.length) % L.length].id]; }); if (!quiet) playMenuTone('move'); dzSummary();
    };
    const go = d => { if (!roll) show(at + d, d); }, random = () => { if (roll) return; playSfx('randomRoll', .8); let n = 7 + (Math.random() * 4 | 0), end = at; while (end === at && L.length > 1) end = Math.random() * L.length | 0; const tick = () => { roll = --n > 0 ? setTimeout(tick, 60 + (10 - n) * 14) : 0; if (box.isConnected) show(n > 0 ? (Math.random() * L.length | 0) : end, 1, n > 0); }; roll = 1; tick(); };
    q('.pv').onclick = () => go(-1); q('.nx').onclick = () => go(1); q('.rnd').onclick = random; q('.ok').onclick = () => { if (roll) return; playMenuTone('confirm'); dzStep(2); };
    th.forEach(b => b.onclick = () => { const i = +b.dataset.i; if (!roll && i !== at) show(i, i > at ? 1 : -1); });
    let sx = null, sy = 0; const big = q('.big'); big.addEventListener('pointerdown', e => { if (!e.target.closest('button')) { sx = e.clientX; sy = e.clientY; } });
    big.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1); }); big.addEventListener('pointercancel', () => { sx = null; });
    dzBrowse = { go, random, open: () => { show(at, 0, true); }, ok: () => q('.ok').click() };
  }
  const dzStageOpen = () => state.screen === 'dance' && dzBrowse && !document.getElementById('danceSetup').classList.contains('hidden') && !document.querySelector('#danceSetup .cwd-step[data-step="1"]').classList.contains('hidden') && !document.querySelector('.cwo');
  document.addEventListener('keydown', e => {
    if (!dzStageOpen() || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return; const k = e.key.toLowerCase();
    const f = k === 'arrowleft' || k === 'a' ? () => dzBrowse.go(-1) : k === 'arrowright' || k === 'd' ? () => dzBrowse.go(1) : k === 'r' ? dzBrowse.random : k === 'enter' && !(e.target.closest && e.target.closest('button')) ? dzBrowse.ok : null;
    if (f) { e.preventDefault(); e.stopImmediatePropagation(); f(); }
  }, true);
  function dzStep(n) {
    if (n !== 2) dzPreviewStop(true);
    document.querySelectorAll('#danceSetup .cwd-steps button').forEach(b => b.classList.toggle('on', +b.dataset.step === n));
    document.querySelectorAll('#danceSetup .cwd-step').forEach(b => b.classList.toggle('hidden', +b.dataset.step !== n));
    document.getElementById('danceSetup').classList.toggle('on-stage', n === 1); if (n === 1 && dzBrowse) dzBrowse.open();
    dzSummary();
  }
  function dzSummary() {
    const rh = dz.mode === 'rhythm', who = rh ? dz.p.slice(0, dz.n).map((id, i) => (id ? (characters[id] || {}).name || id : '—') + ' (' + dz.diff[i].toUpperCase() + ')').join(' vs ') : null;
    const nm = rh ? who : dz.dancer ? (characters[dz.dancer] || {}).name || dz.dancer : '—', st = dz.stage ? (stageOptions.find(x => x.id === dz.stage) || {}).name : '—';
    outfitRows(document.getElementById('danceFits'), (rh ? dz.p.slice(0, dz.n) : [dz.dancer]).map((id, i) => ({ id, side: 'dance' + (i + 1) })));
    document.getElementById('danceSummary').textContent = `${t('dzStep1').replace(/^1\s*[·・]\s*/, '')}: ${nm}  ·  ${t('dzStep2').replace(/^2\s*[·・]\s*/, '')}: ${st}  ·  ♪ ${dz.song ? dz.song.title : t('dzNoMusic')}`;
    document.getElementById('danceStart').disabled = rh ? !(dz.p.slice(0, dz.n).every(Boolean) && dz.stage && dz.song) : !(dz.dancer && dz.stage);
  }
  function openDanceSetup() {
    dzText();
    document.getElementById('danceHub').classList.add('hidden'); document.getElementById('danceSetup').classList.remove('hidden');
    const chars = document.getElementById('danceChars');
    chars.innerHTML = SPORTS_RIGGED.filter(id => characters[id]).map(id => `<button type="button" class="cwd-card${dz.dancer === id ? ' on' : ''}" data-id="${id}" style="background-image:url('${selectCardSrc(id)}')"><b>${characters[id].name}</b></button>`).join('');
    const rh = dz.mode === 'rhythm';
    document.getElementById('danceScreen').classList.toggle('rhythm', rh);
    document.getElementById('danceSetupKicker').textContent = rh ? t('dzRhythmKicker') : t('dzFreestyle');
    const marks = () => chars.querySelectorAll('.cwd-card').forEach(x => { const id = x.dataset.id; x.querySelector('.slot')?.remove();
      if (rh) { const k = dz.p.slice(0, dz.n).map((p, i) => p === id ? 'P' + (i + 1) : '').filter(Boolean).join('+'); x.classList.toggle('on', !!k); if (k) { const sp = document.createElement('span'); sp.className = 'slot'; sp.textContent = k; x.appendChild(sp); } }
      else x.classList.toggle('on', id === dz.dancer); });
    const drawDiffs = () => { const box = document.getElementById('danceDiffs');
      box.innerHTML = [...Array(dz.n)].map((_, i) => `<span>P${i + 1}</span>` + DZ_DIFFS.map(d => `<button type="button" data-p="${i}" data-d="${d}" class="${dz.diff[i] === d ? 'on' : ''}">${d.toUpperCase()}</button>`).join('')).join('<i style="width:18px"></i>');
      box.querySelectorAll('button').forEach(b => b.onclick = () => { playMenuTone('move'); dz.diff[+b.dataset.p] = b.dataset.d; drawDiffs(); dzSummary(); }); };
    document.querySelectorAll('#dancePlayers button').forEach(b => { b.classList.toggle('on', +b.dataset.n === dz.n); b.onclick = () => { playMenuTone('move'); dz.n = +b.dataset.n; dz.slot = 0; document.querySelectorAll('#dancePlayers button').forEach(x => x.classList.toggle('on', x === b)); drawDiffs(); marks(); dzSummary(); }; });
    drawDiffs();
    chars.querySelectorAll('.cwd-card').forEach(b => b.onclick = () => { playMenuTone('move');
      if (rh) { dz.p[dz.slot] = b.dataset.id; marks(); if (dz.n === 2 && dz.slot === 0) { dz.slot = 1; dzSummary(); return; } dz.slot = 0; dzStep(1); return; }
      dz.dancer = b.dataset.id; marks(); dzStep(1); });
    marks();
    const cl = document.getElementById('danceClean'); try { state.settings.danceClean = localStorage.getItem('cw.danceClean') === '1'; } catch (e) {} cl.checked = !!state.settings.danceClean; cl.onchange = () => { state.settings.danceClean = cl.checked; try { localStorage.setItem('cw.danceClean', cl.checked ? '1' : '0'); } catch (e) {} };
    const stages = document.getElementById('danceStages');
    dzStageBrowser(stages);
    const songs = document.getElementById('danceSongs');
    const drawSongs = () => {
      const list = (dz.songs || []).map((sg, i) => `<button type="button" data-i="${i}" data-u="./assets/dance/${sg.file}" class="${dz.song && dz.song.url === './assets/dance/' + sg.file ? 'on' : ''}"><i aria-hidden="true"></i><span>${sg.title}${sg.artist ? ' — ' + sg.artist : ''}</span></button>`).join('');
      songs.innerHTML = (rh ? '' : `<button type="button" data-i="-1" class="${dz.song ? '' : 'on'}">${t('dzNoMusic')}</button>`) + `${list}${(dz.songs || []).length ? '' : `<p>${t('dzSongsSoon')}</p>`}${dz.own && !rh ? `<button type="button" data-i="own" data-u="${dz.own.url}" class="${dz.song === dz.own ? 'on' : ''}"><i aria-hidden="true"></i><span>${dz.own.title}</span></button>` : ''}`;
      songs.querySelectorAll('button').forEach(b => b.onclick = () => { const i = b.dataset.i, sg = dz.songs && dz.songs[+i]; dz.song = i === '-1' ? null : i === 'own' ? dz.own : { title: sg.title, artist: sg.artist, url: './assets/dance/' + sg.file, bpm: sg.bpm, offset: sg.offset, file: sg.file, chart: sg.chart }; drawSongs(); dzPreview(dz.song); dzPreviewMark(); dzSummary(); });
    };
    if (rh && dz.song && (dz.song === dz.own || !dz.song.url.startsWith('./assets/dance/'))) dz.song = null;   // rhythm plays Aaron's music only
    const autoSong = () => { if (rh && !dz.song && dz.songs && dz.songs.length) { const sg = dz.songs[0]; dz.song = { title: sg.title, artist: sg.artist, url: './assets/dance/' + sg.file, bpm: sg.bpm, offset: sg.offset, file: sg.file, chart: sg.chart }; } };
    if (!dz.songs) fetch('./assets/dance/songs.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : { songs: [] }).catch(() => ({ songs: [] })).then(j => { dz.songs = (j.songs || []).filter(x => x && x.file && x.title); autoSong(); drawSongs(); dzSummary(); });
    autoSong();
    drawSongs();
    document.getElementById('danceOwnSong').onchange = e => { const f = e.target.files && e.target.files[0]; if (!f) return; if (dz.own && dz.own.url) URL.revokeObjectURL(dz.own.url); dz.own = { title: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) }; dz.song = dz.own; drawSongs(); dzPreview(dz.song); dzSummary(); };
    dzStep(rh ? 0 : dz.dancer ? (dz.stage ? 2 : 1) : 0);
  }
  function startRhythm() {
    stopMusic();
    document.getElementById('danceSetup').classList.add('hidden');
    const root = document.getElementById('danceRoot'), st = stageOptions.find(x => x.id === dz.stage) || {};
    import('./engine3d/dance/rhythm.js').then(m => {
      if (state.screen !== 'dance') return; window.CWBeta && window.CWBeta.startMatch('dance-battle', dz.p.slice(0, dz.n));
      m.start(root, { players: dz.p.slice(0, dz.n).map((id, i) => ({ id, diff: dz.diff[i], outfit: fitModels('dance' + (i + 1), [id])[id] || null })), stage: { id: dz.stage, url: assets[dz.stage], name: st.name || dz.stage }, song: dz.song,
        clean: !!state.settings.danceClean, volume: state.settings.volume ?? .7, mute: !!state.settings.mute,
        onExit: () => { state.dance = null; showDanceHub(); }, onChange: () => { state.dance = null; openDanceSetup(); updateMusicForScreen('dance'); },
        onResult: r => { window.CWBeta && window.CWBeta.endMatch('finished'); if (r.battle && r.scores[0] > r.scores[1]) recordDanceWin(r.ids[0]); } });   // v1.28 Malachai's unlock: win with 5 characters
      state.dance = m;
    }).catch(err => { console.error('[rhythm]', err); openDanceSetup(); updateMusicForScreen('dance'); window.CWEngine && window.CWEngine.trouble(); });
  }
  function startDance() {
    dzPreviewStop(false); stopMusic();
    if (dz.mode === 'rhythm') { if (dz.p.slice(0, dz.n).every(Boolean) && dz.stage && dz.song) startRhythm(); return; }
    if (!dz.dancer || !dz.stage) return;
    document.getElementById('danceSetup').classList.add('hidden');
    const root = document.getElementById('danceRoot'), st = stageOptions.find(x => x.id === dz.stage) || {};
    import('./engine3d/dance/studio.js').then(m => {
      if (state.screen !== 'dance') return; window.CWBeta && window.CWBeta.startMatch('dance-studio', [dz.dancer]);
      m.start(root, { dancer: dz.dancer, outfit: fitModels('dance1', [dz.dancer])[dz.dancer] || null, stage: { id: dz.stage, url: assets[dz.stage], name: st.name || dz.stage }, song: dz.song, volume: state.settings.volume ?? .7, mute: !!state.settings.mute,
        onExit: () => { state.dance = null; showDanceHub(); }, onChange: () => { state.dance = null; openDanceSetup(); updateMusicForScreen('dance'); } });
      state.dance = m;
    }).catch(err => { console.error('[dance]', err); openDanceSetup(); updateMusicForScreen('dance'); window.CWEngine && window.CWEngine.trouble(); });
  }
  document.getElementById('danceFreestyle')?.addEventListener('click', () => { playMenuTone('confirm'); dz.mode = 'freestyle'; openDanceSetup(); });
  document.getElementById('danceRhythm')?.addEventListener('click', () => { playMenuTone('confirm'); dz.mode = 'rhythm'; openDanceSetup(); });
  document.getElementById('danceBack')?.addEventListener('click', showCalamitySports);   // the Dance Studio lives inside Calamity Sports
  document.getElementById('danceSetupBack')?.addEventListener('click', () => showDanceHub());
  document.getElementById('openFightKeys')?.addEventListener('click', () => { playMenuTone('confirm'); import('./engine3d/fightKeys.js').then(m => m.open()).catch(err => console.error('[fight keys]', err)); });
  document.querySelectorAll('[data-dance-keys]').forEach(b => b.addEventListener('click', () => { playMenuTone('confirm');
    import('./engine3d/dance/rhythmOptions.js').then(m => m.openRhythmOptions(document.getElementById('optionsScreen'), { players: +b.dataset.danceKeys })).catch(err => console.error('[rhythm options]', err)); }));
  document.getElementById('danceChart')?.addEventListener('click', () => { if (!dz.song || !dz.song.file) return; playMenuTone('confirm');   // Aiden: chart the notes to the vocals
    import('./engine3d/dance/charter.js').then(m => { if (state.screen !== 'dance') return; dzPreviewStop(false); stopMusic(); m.openCharter(document.getElementById('danceScreen'), { song: dz.song, volume: state.settings.mute ? .15 : state.settings.volume ?? .7 }); }).catch(err => console.error('[charter]', err)); });
  document.getElementById('danceKeys')?.addEventListener('click', () => { playMenuTone('confirm');   // Aiden: change your keys and scroll speed
    import('./engine3d/dance/rhythmOptions.js').then(m => { if (state.screen === 'dance' && dz.mode === 'rhythm') m.openRhythmOptions(document.getElementById('danceScreen'), { players: dz.n }); }).catch(err => console.error('[rhythm options]', err)); });
  document.getElementById('danceStart')?.addEventListener('click', () => { playMenuTone('confirm'); startDance(); });
  document.querySelectorAll('#danceSetup .cwd-steps button').forEach(b => b.addEventListener('click', () => dzStep(+b.dataset.step)));

  document.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      playMenuTone('confirm');
      if (action === 'story') { refreshDifficultyUI(); showScreen('storySetup'); }
      if (action === 'world-map') { renderWorldMap(); showScreen('worldMap'); }
      if (action === 'load-game') { renderSaveSlots(); showScreen('loadGame'); }
      if (action === 'story-start') { state.storyPlayer = null; openStory(0); }
      if (action === 'story-missions') { renderMissions(); showScreen('mission'); }
      if (action === 'pvp') { refreshDifficultyUI(); renderBattleModeSetup(); showScreen('pvp'); }
      if (action === 'tournament') beginTournamentCharacterSelect();
      if (action === 'calamity-sports') showCalamitySports();
      if (action === 'dance-studio') showDanceHub();
      if (action === 'sports-basketball') openBasketball();
      if (action === 'sports-tennis') openBasketball('tennis');
      if (action === 'scoreboards') window.CWBoards && window.CWBoards.show('basketball');
      if (action === 'pvp-player') beginBattleSetup('pvp-local');
      if (action === 'pvp-ai') beginBattleSetup('pvp-ai');
      if (action === 'pvp-cpu-cpu') beginBattleSetup('cpu-cpu');
      if (action === 'training') { state.battle.type = 'team'; state.battle.format = 'custom'; setTeamSize('p1', 1, false); setBattleTeam('p2', ['dummy']); beginBattleSetup('training'); }
      if (action === 'battle-back') {
        if (state.battle.mode === 'story') { refreshDifficultyUI(); showScreen('storySetup'); }
        else if (state.battle.mode === 'training' || state.battle.mode === 'tournament') showScreen('main');
        else { renderBattleModeSetup(); showScreen('pvp'); }
      }
      if (action === 'battle-characters') { renderBattleCharacters(); showScreen('battleCharacters'); }
      if (action === 'battle-open-select') beginBattleSetup(state.battle.mode);
      if (action === 'select') { renderRoster(); updateSelectedPanel(state.selected); showScreen('select'); }
      if (action === 'gallery') showGalleryHub();
      if (action === 'extras') showScreen('extras');
      if (action === 'gallery-characters') { renderRoster(); updateSelectedPanel(state.selected); showScreen('select'); }
      if (action === 'gallery-stages') { renderGallery(); showScreen('stageGallery'); }
      if (action === 'gallery-cutscenes') { if (window.CWCutscenes) window.CWCutscenes.show(document.getElementById('galleryScreen')); else showGalleryPlaceholder('cutscenes'); }
      if (action === 'gallery-extras') showGalleryPlaceholder('extras');
      if (action === 'options') showScreen('options');
      if (action === 'stage-back' && !state.storyVersus) { renderStageSelect(); showScreen('stageSelect'); }
      if (action === 'back') showScreen('main');
    });
  });
  document.querySelectorAll('#battleModeButtons [data-battle-mode]').forEach(btn => btn.addEventListener('click', () => setBattleSetupMode(btn.dataset.battleMode)));
  document.querySelectorAll('#battleFormatButtons [data-battle-format]').forEach(btn => btn.addEventListener('click', () => setBattleFormat(btn.dataset.battleFormat)));
  document.querySelectorAll('[data-setup-size]').forEach(btn => btn.addEventListener('click', () => setSetupSize(btn.dataset.setupSize, btn.dataset.size)));
  wireCharacterRandomButton('randomP1', 'p1');
  wireCharacterRandomButton('randomP2', 'p2');
  wireCharacterRandomButton('randomBoth', 'both');
  document.getElementById('confirmBattleCharacters').addEventListener('click', showBattleStageSelect);
  document.getElementById('randomStage').addEventListener('click', randomizeStageSpin);
  document.getElementById('randomStagePlaque')?.addEventListener('click', randomizeStageSpin);
  document.getElementById('prevStage').addEventListener('click', () => rotateStage(-1));
  document.getElementById('nextStage').addEventListener('click', () => rotateStage(1));
  document.getElementById('startConfiguredBattle').addEventListener('click', startConfiguredBattle);
  document.getElementById('retryStoryBattle').addEventListener('click', retryStoryBattle);
  document.getElementById('loadStoryCheckpoint').addEventListener('click', loadStoryCheckpoint);
  document.getElementById('gameOverMainMenu').addEventListener('click', () => showScreen('main'));
  document.getElementById('continueStory').addEventListener('click', continueStory);
  document.getElementById('openSaveSlots').addEventListener('click', () => { renderSaveSlots(); showScreen('loadGame'); });
  document.getElementById('skipToFight').addEventListener('click', skipToFight);
  document.getElementById('toggleDebug').addEventListener('change', e => state.debug = e.target.checked);
  try {
    localStorage.removeItem('cw.engine3d');   // v1.39 every visit starts in 3D; the 2D switch lasts for this visit only
    const savedBlood = localStorage.getItem('cw.blood'); if (savedBlood !== null) state.settings.blood = savedBlood === '1';
  } catch (e) {}
  const toggle3D = document.getElementById('toggle3DEngine');
  if (toggle3D) { toggle3D.checked = state.settings.engine3d !== false; toggle3D.addEventListener('change', e => { state.settings.engine3d = e.target.checked; }); }
  const toggleModels3D = document.getElementById('toggle3DModels');
  try { const v = localStorage.getItem('cw.models3d'); if (v !== null) state.settings.models3d = v === '1'; } catch (err) {}
  const graphicsQuality = document.getElementById('graphicsQuality');
  try { const v = localStorage.getItem('cw.quality'); if (v) state.settings.quality = v; } catch (err) {}
  // v1.03 frame-rate preset: 30 FPS renders every other frame; the game itself (moves, clock, intros) always runs at 60
  try { const v = localStorage.getItem('cw.fps'); if (v) state.settings.fpsCap = Number(v); } catch (err) {}
  { const fr = document.getElementById('frameRate'); if (fr) { fr.value = String(state.settings.fpsCap === 30 ? 30 : 60); fr.addEventListener('change', e => { state.settings.fpsCap = Number(e.target.value); try { localStorage.setItem('cw.fps', e.target.value); } catch (err) {} }); } }
  if (graphicsQuality) { graphicsQuality.value = state.settings.quality || 'auto'; graphicsQuality.addEventListener('change', e => { state.settings.quality = e.target.value; try { localStorage.setItem('cw.quality', e.target.value); } catch (err) {}
    // v1.27.10 a fixed choice sets the performance tier; Auto re-detects this computer and lets the game step down if it lags
    import('./engine3d/perf.js').then(P => { if (e.target.value === 'auto') P.resetPerfTier(); else { const t = { high: 1, medium: 2, low: 3, lowest: 4 }[e.target.value]; P.setPerfTier(t, true, 'fight'); P.setPerfTier(t + 1, true, 'sports'); } }); }); }
  // v1.27.14 Rounds per match (total rounds, best of 1 / 3 / 5), remembered on this device
  try { const v = +localStorage.getItem('cw.rounds'); if ([1, 3, 5].includes(v)) state.settings.roundsTotal = v; } catch (err) {}
  { const pick = document.getElementById('roundsPick'); if (pick) { const sync = () => pick.querySelectorAll('[data-rounds]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.rounds === state.settings.roundsTotal))); sync();
    pick.querySelectorAll('[data-rounds]').forEach(b => b.addEventListener('click', () => { state.settings.roundsTotal = +b.dataset.rounds; try { localStorage.setItem('cw.rounds', b.dataset.rounds); } catch (err) {} playMenuTone('move'); sync(); })); } }
  const physicsLevel = document.getElementById('physicsLevel');
  try { const v = localStorage.getItem('cw.physics'); if (v !== null) state.settings.physics = +v; } catch (err) {}
  if (physicsLevel) { physicsLevel.value = String(state.settings.physics ?? 1); if (!physicsLevel.value) physicsLevel.value = '1'; physicsLevel.addEventListener('change', e => { state.settings.physics = +e.target.value; try { localStorage.setItem('cw.physics', e.target.value); } catch (err) {} }); }
  if (toggleModels3D) { toggleModels3D.checked = state.settings.models3d === true; toggleModels3D.addEventListener('change', e => { state.settings.models3d = e.target.checked; try { localStorage.setItem('cw.models3d', e.target.checked ? '1' : '0'); } catch (err) {} }); }
  // v1.28 (Amber): the stadium audience on or off in fights, like Crowd On/Off in Calamity Sports (presentation only)
  try { const sc = localStorage.getItem('cw.stageCrowd'); if (sc !== null) state.settings.stageCrowd = sc === '1'; } catch (e) {}
  const toggleUnlockAll = document.getElementById('toggleUnlockAll');   // v1.28 testers: every transformation unlocked
  if (toggleUnlockAll) { toggleUnlockAll.checked = !!unlocks().all; toggleUnlockAll.addEventListener('change', e => { unlocks().all = e.target.checked; saveUnlocks(); }); }
  // v1.29.0 for anyone the camera bothers: much less shake, no punch-in zooms, calmer jumps
  const toggleCalmCamera = document.getElementById('toggleCalmCamera');
  try { state.settings.calmCamera = localStorage.getItem('cw.calmCamera') === '1'; } catch (err) {}
  if (toggleCalmCamera) { toggleCalmCamera.checked = !!state.settings.calmCamera; toggleCalmCamera.addEventListener('change', e => { state.settings.calmCamera = e.target.checked; try { localStorage.setItem('cw.calmCamera', e.target.checked ? '1' : '0'); } catch (err) {} }); }
  const toggleStageCrowd = document.getElementById('toggleStageCrowd');
  if (toggleStageCrowd) { toggleStageCrowd.checked = state.settings.stageCrowd !== false; toggleStageCrowd.addEventListener('change', e => { state.settings.stageCrowd = e.target.checked; try { localStorage.setItem('cw.stageCrowd', e.target.checked ? '1' : '0'); } catch (er) {} }); }
  const toggleBlood = document.getElementById('toggleBlood');
  if (toggleBlood) { toggleBlood.checked = state.settings.blood !== false; toggleBlood.addEventListener('change', e => { state.settings.blood = e.target.checked; try { localStorage.setItem('cw.blood', e.target.checked ? '1' : '0'); } catch (err) {} }); }
  document.getElementById('toggleAssist').addEventListener('change', e => state.storyAssist = e.target.checked);
  const muteToggle = document.getElementById('toggleMenuMute');
  if (muteToggle) muteToggle.addEventListener('change', e => {
    state.settings.mute = e.target.checked;
    if (e.target.checked) {
      stopMusic();
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    } else {
      updateMusicForScreen(state.screen);
    }
  });
  const announcerToggle = document.getElementById('toggleAnnouncerVoice');
  if (announcerToggle) announcerToggle.addEventListener('change', e => { state.settings.announcer = e.target.checked; if (!e.target.checked && window.speechSynthesis) window.speechSynthesis.cancel(); });
  const volumeSlider = document.getElementById('gameVolumeSlider');
  const volumeReadout = document.getElementById('gameVolumeReadout');
  if (volumeSlider) volumeSlider.addEventListener('input', e => {
    state.settings.volume = Math.max(0, Math.min(1, Number(e.target.value) / 100));
    if (volumeReadout) volumeReadout.textContent = `${e.target.value}%`;
    refreshAudioVolumes();
  });
  const songSel = document.getElementById('fightSongSelect');
  if (songSel) {   // v1.44 pick the fight music, and hear it while you choose
    try { state.settings.fightSong = localStorage.getItem('cw.fightSong') || ''; } catch (e) {}
    songSel.innerHTML = `<option value="">Shuffle all ${FIGHT_SONGS.length}</option>` + FIGHT_SONGS.map(([f, n]) => `<option value="${f}">${n}</option>`).join(''); songSel.value = state.settings.fightSong || '';
    songSel.addEventListener('change', e => { state.settings.fightSong = e.target.value; try { localStorage.setItem('cw.fightSong', e.target.value); } catch (err) {} stopMusic(); if (e.target.value) startMusic('battle'); else updateMusicForScreen(state.screen); });
  }
  const languageSelect = document.getElementById('languageSelect');
  if (languageSelect) {
    languageSelect.classList.add('language-select-control');
    languageSelect.addEventListener('change', e => setLanguage(e.target.value));
  }

  function clampRoundTime(seconds) {
    if (!Number.isFinite(seconds) || seconds > 600) return Infinity;
    return Math.max(30, Math.min(600, Math.round(seconds)));
  }

  function formatRoundSetting(seconds) {
    if (!Number.isFinite(seconds)) return '∞';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }

  function updateRoundTimeSetting(deltaSeconds = 0) {
    let current = state.settings.roundTimeSeconds;
    if (!Number.isFinite(current)) current = 600;
    current += deltaSeconds;
    state.settings.roundTimeSeconds = clampRoundTime(current);
    const readout = document.getElementById('roundTimeReadout');
    if (readout) readout.textContent = formatRoundSetting(state.settings.roundTimeSeconds);
  }

  function updateHealthBarSetting(side, delta = 0) {
    const key = side === 'p2' ? 'p2HealthBars' : 'p1HealthBars';
    state.settings[key] = Math.max(1, Math.min(5, Number(state.settings[key] || 3) + delta));
    const readout = document.getElementById(side === 'p2' ? 'p2HealthBarsReadout' : 'p1HealthBarsReadout');
    if (readout) readout.textContent = String(state.settings[key]);
  }

  const roundMinDown = document.getElementById('roundMinDown');
  const roundMinUp = document.getElementById('roundMinUp');
  const roundSecDown = document.getElementById('roundSecDown');
  const roundSecUp = document.getElementById('roundSecUp');
  if (roundMinDown) roundMinDown.addEventListener('click', () => updateRoundTimeSetting(-60));
  if (roundMinUp) roundMinUp.addEventListener('click', () => updateRoundTimeSetting(60));
  if (roundSecDown) roundSecDown.addEventListener('click', () => updateRoundTimeSetting(-1));
  if (roundSecUp) roundSecUp.addEventListener('click', () => updateRoundTimeSetting(1));
  const p1BarsDown = document.getElementById('p1HealthBarsDown');
  const p1BarsUp = document.getElementById('p1HealthBarsUp');
  const p2BarsDown = document.getElementById('p2HealthBarsDown');
  const p2BarsUp = document.getElementById('p2HealthBarsUp');
  if (p1BarsDown) p1BarsDown.addEventListener('click', () => updateHealthBarSetting('p1', -1));
  if (p1BarsUp) p1BarsUp.addEventListener('click', () => updateHealthBarSetting('p1', 1));
  if (p2BarsDown) p2BarsDown.addEventListener('click', () => updateHealthBarSetting('p2', -1));
  if (p2BarsUp) p2BarsUp.addEventListener('click', () => updateHealthBarSetting('p2', 1));
  updateRoundTimeSetting(0);
  updateHealthBarSetting('p1', 0);
  updateHealthBarSetting('p2', 0);
  wireMainMenuSelection();

  const handicapSelect = document.getElementById('handicapSelect');
  if (handicapSelect) handicapSelect.addEventListener('change', e => { state.handicap = e.target.value; });
  document.querySelectorAll('#storyDifficultyButtons button').forEach(btn => btn.addEventListener('click', () => { state.storyDifficulty = btn.dataset.difficulty; refreshDifficultyUI(); }));
  document.querySelectorAll('#cpuDifficultyButtons button').forEach(btn => btn.addEventListener('click', () => { state.cpuDifficulty = btn.dataset.difficulty; refreshDifficultyUI(); renderCwBattleMode(); }));

  window.addEventListener('keydown', e => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    unlockAudioForCurrentScreen();
    const key = e.key.toLowerCase();
    state.keys.add(key);
    if (key === 'x' && state.screen === 'select') { state.selected = randomCharacter(); updateSelectedPanel(state.selected); renderRoster(); }
    if (key === 'x' && state.screen === 'battleCharacters') randomizeBattleCharacter(state.battle.activeSide);
    if ((key === 'x' || key === 'r') && state.screen === 'stageSelect') randomizeStageSpin();
    if (key === 'a' && state.screen === 'stageSelect' && !ring.spinning && !ring.locking) rotateStage(-1);
    if (key === 'd' && state.screen === 'stageSelect' && !ring.spinning && !ring.locking) rotateStage(1);
    if (key === 'arrowleft' && state.screen === 'stageSelect') rotateStage(-1);
    if (key === 'arrowright' && state.screen === 'stageSelect') rotateStage(1);
    if (key === 'enter' && state.screen === 'stageSelect') startConfiguredBattle();
    if (key === 'enter' && state.screen === 'ready') startActualConfiguredBattle();
    if ((key === 'arrowdown' || key === 's') && state.screen === 'main') selectMainMenuIndex((state.menuIndex || 0) + 1);
    if ((key === 'arrowup' || key === 'w') && state.screen === 'main') selectMainMenuIndex((state.menuIndex || 0) - 1);
    if (key === 'enter' && state.screen === 'main') activateMainMenuSelection();
    if (state.screen === 'gameOver' && (key === 'arrowdown' || key === 's')) gameOverSelect(gameOverIndex() + 1);
    if (state.screen === 'gameOver' && (key === 'arrowup' || key === 'w')) gameOverSelect(gameOverIndex() - 1);
    if (key === 'enter' && state.screen === 'gameOver') { const b = gameOverButtons()[gameOverIndex()]; if (b) b.click(); else retryStoryBattle(); }
    if ((key === ' ' || key === 'enter') && state.screen === 'story') continueStory();
    if (key === 'escape' && state.screen !== 'basketball' && !(state.screen === 'fight' && window.CW3D && window.CW3D.running)) { if (state.screen === 'dance') showCalamitySports(); else showScreen(state.screen === 'gallery' || state.screen === 'worldMap' ? 'extras' : 'main'); }
    // ===== Character Select keyboard navigation (v0.55) =====
    if (state.screen === 'select' && (key === 'arrowleft' || key === 'arrowright' || key === 'arrowup' || key === 'arrowdown' || key === 'a' || key === 'd' || key === 'w' || key === 's' || key === 'enter')) {
      e.preventDefault();
      const cards = Array.from(rosterGrid.querySelectorAll('.card'));
      const currentIndex = cards.findIndex(c => c.classList.contains('selected'));
      if (key === 'enter') {
        if (currentIndex >= 0) cards[currentIndex].click();
        return;
      }
      // Determine grid layout (assume ~8 columns)
      const gridCols = Math.max(1, Math.floor(rosterGrid.offsetWidth / 130));
      let newIndex = currentIndex < 0 ? 0 : currentIndex;
      if (key === 'arrowright' || key === 'd') newIndex = (currentIndex + 1) % cards.length;
      if (key === 'arrowleft' || (key === 'a' && state.screen === 'select')) newIndex = (currentIndex - 1 + cards.length) % cards.length;
      if (key === 'arrowdown' || key === 's') newIndex = Math.min(cards.length - 1, currentIndex + gridCols);
      if (key === 'arrowup' || key === 'w') newIndex = Math.max(0, currentIndex - gridCols);
      if (newIndex !== currentIndex && cards[newIndex]) {
        cards[newIndex].click();
        cards[newIndex].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    // ===== Battle Character Select keyboard navigation (v0.55) =====
    if (state.screen === 'battleCharacters' && (key === 'arrowleft' || key === 'arrowright' || key === 'arrowup' || key === 'arrowdown' || key === 'enter' || key === 'tab')) {
      if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      e.preventDefault();
      const side = state.battle.activeSide;
      const grid = document.getElementById('battleRosterGrid');
      const cards = grid ? Array.from(grid.querySelectorAll('.roster-card')) : [];
      const cur = state.battle.hover?.[side] || activeBattleId();
      if (key === 'enter') {
        // v1.07: Enter locks the fighter under this side's cursor; once every slot is locked it continues
        if (e.repeat) return;
        const slot = state.battle.activeSlot || 0;
        if (needsLocks() && !isSlotLocked(side, slot)) { setBattleCharacter(cur); return; }
        if (state.battle.hover?.[side] && state.battle.hover[side] !== getBattleTeam(side)[slot]) { setBattleCharacter(state.battle.hover[side]); return; }
        showBattleStageSelect(); return;
      }
      if (key === 'tab') {
        const newSide = side === 'p1' ? 'p2' : 'p1';
        if (state.battle.mode !== 'training') setBattleSide(newSide, 0);
        return;
      }
      if (!cards.length) return;
      // columns from the real layout: cards sharing the first card's row
      const top0 = cards[0].offsetTop, gridCols = Math.max(1, cards.filter(c => c.offsetTop === top0).length);
      const currentIndex = Math.max(0, cards.findIndex(c => c.dataset.characterId === cur));
      let newIndex = currentIndex;
      if (key === 'arrowright') newIndex = (currentIndex + 1) % cards.length;
      if (key === 'arrowleft') newIndex = (currentIndex - 1 + cards.length) % cards.length;
      if (key === 'arrowdown') newIndex = Math.min(cards.length - 1, currentIndex + gridCols);
      if (key === 'arrowup') newIndex = Math.max(0, currentIndex - gridCols);
      if (cards[newIndex]) {
        state.battle.keyCursor = true;
        const charId = cards[newIndex].dataset.characterId;
        if (charId && !isLockedCharacter(charId)) { setBattleHover(side, charId); playSfx('menuCursor', .12); }
        cards[newIndex].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
  });
  window.addEventListener('keyup', e => state.keys.delete(e.key.toLowerCase()));

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const floorY = 430;
  let raf = null;

  // ===== Combat data table (v0.55) =====
  // Centralized attack properties for tuning. Startup = frames before active,
  // active = frames the hitbox is live, recovery = frames after active before next action.
  const ATTACK_DATA = {
    light:  { startup: 4, active: 6,  recovery: 4,  damage: 8,  range: 54,  height: 54,  knockback: 9,  launch: -2.2, meterGain: 12, hitstun: 18, blockstun: 10, chipDmg: 0.28 },
    heavy:  { startup: 8, active: 8,  recovery: 7,  damage: 15, range: 72,  height: 54,  knockback: 13, launch: -3.8, meterGain: 12, hitstun: 22, blockstun: 12, chipDmg: 0.28 },
    special:{ startup: 12,active: 12, recovery: 7,  damage: 22, range: 105, height: 78,  knockback: 16, launch: -4.5, meterGain: 7,  hitstun: 28, blockstun: 14, chipDmg: 0.35 }
  };
  const HITSTOP_LIGHT = 3;   // freeze frames on light hit
  const HITSTOP_HEAVY = 6;   // freeze frames on heavy hit
  const HITSTOP_SPECIAL = 10; // freeze frames on special hit
  const CAMERA_SHAKE_LIGHT = 3;
  const CAMERA_SHAKE_HEAVY = 6;
  const CAMERA_SHAKE_SPECIAL = 10;

  // ===== Particle system (v0.56) =====
  const particles = [];
  const floatingTexts = [];
  let comboCounter = { p1: 0, p2: 0 };
  let comboTimer = { p1: 0, p2: 0 };
  let hitSparkColor = '#fff';

  function spawnHitSparks(x, y, intensity = 1, color = '#fff') {
    const count = Math.floor(8 + intensity * 6);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * (4 + intensity * 3);
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1,
        life: 12 + Math.random() * 10,
        maxLife: 12 + Math.random() * 10,
        size: 2 + Math.random() * 3 * intensity,
        color: Math.random() < 0.3 ? color : (Math.random() < 0.5 ? '#fff' : '#ffd66b'),
        type: 'spark'
      });
    }
    // Ring shockwave
    particles.push({
      x, y, vx: 0, vy: 0,
      life: 8 + intensity * 4, maxLife: 8 + intensity * 4,
      size: 6 + intensity * 8, color, type: 'ring'
    });
  }

  function spawnBlockSparks(x, y) {
    for (let i = 0; i < 6; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
      const speed = 1.5 + Math.random() * 3;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 8 + Math.random() * 6,
        maxLife: 8 + Math.random() * 6,
        size: 1.5 + Math.random() * 2,
        color: '#73b8ff',
        type: 'spark'
      });
    }
  }

  function spawnDust(x, y) {
    for (let i = 0; i < 5; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y - 2,
        vx: (Math.random() - 0.5) * 3,
        vy: -1 - Math.random() * 2,
        life: 10 + Math.random() * 8,
        maxLife: 10 + Math.random() * 8,
        size: 3 + Math.random() * 4,
        color: 'rgba(180,170,150,0.6)',
        type: 'dust'
      });
    }
  }

  function spawnFloatingText(x, y, text, color = '#fff', size = 16) {
    floatingTexts.push({ x, y, text, color, size, life: 40, maxLife: 40, vy: -1.5 });
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.type !== 'ring') {
        p.vy += 0.25; // gravity
        p.vx *= 0.96;
      }
      p.life--;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const t = floatingTexts[i];
      t.y += t.vy;
      t.vy *= 0.95;
      t.life--;
      if (t.life <= 0) floatingTexts.splice(i, 1);
    }
    // Combo timer decay
    if (comboTimer.p1 > 0) { comboTimer.p1--; if (comboTimer.p1 <= 0) comboCounter.p1 = 0; }
    if (comboTimer.p2 > 0) { comboTimer.p2--; if (comboTimer.p2 <= 0) comboCounter.p2 = 0; }
  }

  function drawParticles() {
    for (const p of particles) {
      const alpha = p.life / p.maxLife;
      if (p.type === 'ring') {
        const expand = (1 - alpha) * p.size * 4;
        ctx.save();
        ctx.globalAlpha = alpha * 0.6;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2 + alpha * 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + expand, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (p.type === 'dust') {
        ctx.save();
        ctx.globalAlpha = alpha * 0.5;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // spark
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    // Floating texts
    for (const t of floatingTexts) {
      const alpha = Math.min(1, t.life / 20);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `bold ${t.size}px Trebuchet MS, sans-serif`;
      ctx.textAlign = 'center';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 4;
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
    // Combo counter display
    if (comboCounter.p1 >= 2) {
      const alpha = Math.min(1, comboTimer.p1 / 30);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 28px Trebuchet MS, sans-serif';
      ctx.textAlign = 'left';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#ffd66b';
      ctx.fillText(`${comboCounter.p1} HIT COMBO`, 24, 80);
      ctx.restore();
    }
    if (comboCounter.p2 >= 2) {
      const alpha = Math.min(1, comboTimer.p2 / 30);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 28px Trebuchet MS, sans-serif';
      ctx.textAlign = 'right';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#ff6b6b';
      ctx.fillText(`${comboCounter.p2} HIT COMBO`, W - 24, 80);
      ctx.restore();
    }
  }

  // ===== Camera shake state =====
  const camera = { shakeFrames: 0, shakeIntensity: 0, offsetX: 0, offsetY: 0 };
  function triggerShake(frames, intensity) { camera.shakeFrames = Math.max(camera.shakeFrames, frames); camera.shakeIntensity = Math.max(camera.shakeIntensity, intensity); }
  function updateCamera() {
    if (camera.shakeFrames > 0) {
      camera.shakeFrames--;
      const decay = camera.shakeFrames / 30;
      const mag = camera.shakeIntensity * Math.max(0, decay);
      camera.offsetX = (Math.random() - 0.5) * mag * 2;
      camera.offsetY = (Math.random() - 0.5) * mag * 2;
    } else {
      camera.offsetX = 0; camera.offsetY = 0; camera.shakeIntensity = 0;
    }
  }

  // ===== AI state machine (v0.55) =====
  // Simple states: approach, attack, block, retreat, spacing
  // Each state has its own behavior logic, making CPU feel more intentional.
  const AI_STATES = ['approach', 'attack', 'block', 'retreat', 'spacing'];

  class Fighter {
    constructor(id, x, facing, controls, isAI=false) {
      const c = characters[id];
      Object.assign(this, { id, name: c.name, c, x, y: floorY, vx: 0, vy: 0, w: 48, h: 112, facing, controls, isAI, onGround: true, hp: c.hp, maxHp: c.hp, meter: 10, maxMeter: 100, attackTimer: 0, attackKind: null, hitCooldown: 0, guard: false, dead: false, aiCooldown: 0, comboFlash: 0, damageMod: 1, aiAggression: .68, aiGuard: .006, aiSpecial: .1, aiCooldownMin: 28, aiCooldownMax: 28, aiMovement: 1, hitstop: 0, inputBuffer: [], meterFlash: 0, koSlowmo: 0 });
      if (c.hiddenGod) {
        this.maxMeter = 140;
        this.meter = 70;
        this.damageMod = 1.12;
        this.aiAggression = .92;
        this.aiGuard = .018;
        this.aiSpecial = .24;
        this.aiCooldownMin = 12;
        this.aiCooldownMax = 18;
        this.aiMovement = 1.16;
      }
      // AI state machine
      this.aiState = 'approach';
      this.aiStateTimer = 0;
    }
    center() { return { x: this.x + this.w / 2, y: this.y - this.h / 2 }; }
    rect() { return { x: this.x, y: this.y - this.h, w: this.w, h: this.h }; }
    input(enemy) {
      if (this.dead) return;
      if (this.hitstop > 0) { this.hitstop--; return; } // Hitstop: freeze during impact
      if (this.isTrainingDummy) {
        const behavior = state.settings.trainingDummyBehavior || this.dummyBehavior || 'idle';
        this.dummyBehavior = behavior;
        if (behavior === 'idle') {
          this.vx = 0;
          this.guard = false;
          return;
        }
        if (behavior === 'block') {
          this.vx = 0;
          this.guard = true;
          return;
        }
        this.isAI = true;
      }
      let left=false, right=false, jump=false, light=false, heavy=false, special=false, guard=false;
      if (this.isAI) {
        const dist = enemy.x - this.x;
        const abs = Math.abs(dist);
        const hasMeter = this.meter >= 35;
        this.aiCooldown -= 1;
        this.aiStateTimer -= 1;

        // ===== AI State Machine (v0.55) =====
        // Transition states based on game situation
        if (this.aiStateTimer <= 0) {
          const enemyAttacking = enemy.attackTimer > 0 && abs < 130;
          const lowHp = this.hp < this.maxHp * 0.3;
          const oldState = this.aiState;

          // State transition logic
          if (enemyAttacking && Math.random() < this.aiGuard + 0.15) {
            this.aiState = 'block';
            this.aiStateTimer = 15 + Math.random() * 20;
          } else if (lowHp && Math.random() < 0.25) {
            this.aiState = 'retreat';
            this.aiStateTimer = 20 + Math.random() * 30;
          } else if (abs < 95) {
            this.aiState = Math.random() < this.aiAggression ? 'attack' : (Math.random() < 0.4 ? 'spacing' : 'block');
            this.aiStateTimer = 10 + Math.random() * 20;
          } else if (abs > 250) {
            this.aiState = 'approach';
            this.aiStateTimer = 20 + Math.random() * 20;
          } else {
            this.aiState = Math.random() < this.aiAggression * 0.8 ? 'approach' : 'spacing';
            this.aiStateTimer = 15 + Math.random() * 25;
          }
        }

        // Execute state behavior
        switch (this.aiState) {
          case 'approach':
            left = dist < -65;
            right = dist > 65;
            if (abs < 95 && this.aiCooldown <= 0 && Math.random() < this.aiAggression) {
              light = Math.random() < .58;
              heavy = !light && Math.random() < .82;
              this.aiCooldown = this.aiCooldownMin + Math.random() * this.aiCooldownMax;
              this.aiStateTimer = 5;
            }
            if (hasMeter && abs < 190 && this.aiCooldown <= 0 && Math.random() < this.aiSpecial) {
              special = true;
              this.aiCooldown = this.aiCooldownMin + 44;
            }
            if (Math.random() < (.006 + this.aiAggression * .006) && this.onGround) jump = true;
            break;

          case 'attack':
            if (abs < 95 && this.aiCooldown <= 0) {
              light = Math.random() < .55;
              heavy = !light && Math.random() < .75;
              this.aiCooldown = this.aiCooldownMin + Math.random() * this.aiCooldownMax;
              this.aiStateTimer = 5;
            } else {
              left = dist < -65;
              right = dist > 65;
            }
            if (hasMeter && abs < 190 && this.aiCooldown <= 0 && Math.random() < this.aiSpecial * 1.3) {
              special = true;
              this.aiCooldown = this.aiCooldownMin + 44;
            }
            break;

          case 'block':
            guard = true;
            // Face the enemy while blocking
            if (abs > 120 && Math.random() < 0.3) {
              left = dist < -65;
              right = dist > 65;
            }
            break;

          case 'retreat':
            // Move away from enemy
            left = dist > 0;
            right = dist < 0;
            guard = Math.random() < 0.3; // sometimes block while retreating
            if (Math.random() < .004 && this.onGround) jump = true;
            break;

          case 'spacing':
            // Maintain mid-range distance
            const idealRange = 120 + Math.random() * 40;
            if (abs < idealRange - 20) {
              left = dist > 0;
              right = dist < 0;
            } else if (abs > idealRange + 40) {
              left = dist < -65;
              right = dist > 65;
            }
            // Counter-attack if enemy whiffs or is in recovery
            if (enemy.attackTimer > 0 && abs < 130 && this.aiCooldown <= 0 && Math.random() < this.aiAggression * 0.8) {
              light = Math.random() < 0.6;
              heavy = !light && Math.random() < 0.7;
              this.aiCooldown = this.aiCooldownMin + Math.random() * this.aiCooldownMax;
            }
            // Occasional jump to close distance or dodge
            if (Math.random() < .004 && this.onGround) jump = true;
            // Use special at mid-range if meter is full
            if (hasMeter && abs > 100 && abs < 200 && this.aiCooldown <= 0 && Math.random() < this.aiSpecial * 0.5) {
              special = true;
              this.aiCooldown = this.aiCooldownMin + 44;
            }
            break;
        }
      } else {
        const k = state.keys;
        left = k.has(this.controls.left); right = k.has(this.controls.right); jump = k.has(this.controls.jump);
        light = k.has(this.controls.light); heavy = k.has(this.controls.heavy); special = k.has(this.controls.special); guard = k.has(this.controls.guard);
      }
      this.guard = guard && this.attackTimer <= 0;
      const moveSpeed = this.c.speed * (this.isAI ? this.aiMovement : 1) * (this.guard ? .45 : 1);
      this.vx = 0;
      if (!this.guard && this.attackTimer <= 6) {
        if (left) this.vx -= moveSpeed;
        if (right) this.vx += moveSpeed;
      }
      // Walking dust
      if (this.onGround && Math.abs(this.vx) > 1 && Math.random() < 0.08) {
        spawnDust(this.x + this.w / 2, floorY);
      }
      if (jump && this.onGround && !this.guard) {
        this.vy = -12.5;
        this.onGround = false;
        playSfx('jump', 0.55);
      }
      if (light) this.attack('light');
      if (heavy) this.attack('heavy');
      if (special) this.attack('special');
    }
    attack(kind) {
      if (this.dead) return;
      // Input buffer: if attacking, store the input for up to 8 frames
      if (this.attackTimer > 0) {
        if (this.inputBuffer.length < 2) this.inputBuffer.push({ kind, age: 0 });
        return;
      }
      if (kind === 'special' && this.meter < 32) return;
      const data = ATTACK_DATA[kind] || ATTACK_DATA.light;
      this.attackKind = kind;
      this.attackTimer = data.startup + data.active + data.recovery;
      if (kind === 'special') {
        this.meter -= 32;
        this.meterFlash = 30;
        playSfx('specialCharge', 0.75);
      } else if (!this.isAI) {
        playSfx(kind === 'heavy' ? 'hitHeavy' : 'hitLight', 0.22);
      }
    }
    update(enemy) {
      const wasOnGround = this.onGround;
      this.input(enemy);
      this.x += this.vx;
      this.y += this.vy;
      if (!this.onGround) this.vy += .75;
      if (this.y >= floorY) {
        this.y = floorY;
        this.vy = 0;
        if (!wasOnGround) {
          playSfx('land', 0.5);
          spawnDust(this.x + this.w / 2, floorY);
        }
        this.onGround = true;
      }
      this.x = Math.max(60, Math.min(W - 110, this.x));
      this.facing = enemy.x >= this.x ? 1 : -1;
      if (this.attackTimer > 0) {
        this.attackTimer -= 1;
        const data = ATTACK_DATA[this.attackKind] || ATTACK_DATA.light;
        const activeStart = data.startup;
        const activeEnd = data.startup + data.active;
        const active = this.attackTimer >= (data.startup + data.active + data.recovery) - activeEnd && this.attackTimer <= (data.startup + data.active + data.recovery) - activeStart;
        if (active) this.tryHit(enemy);
        if (this.attackTimer <= 0) {
          this.attackKind = null;
          // Consume input buffer
          if (this.inputBuffer.length > 0) {
            const buffered = this.inputBuffer.shift();
            this.attack(buffered.kind);
          }
        }
      }
      // Age input buffer entries
      this.inputBuffer = this.inputBuffer.filter(b => { b.age++; return b.age < 8; });
      if (this.hitCooldown > 0) this.hitCooldown -= 1;
      if (this.comboFlash > 0) this.comboFlash -= 1;
      if (this.meterFlash > 0) this.meterFlash -= 1;
      if (this.koSlowmo > 0) this.koSlowmo -= 1;
      this.meter = Math.min(this.maxMeter, this.meter + .08);
    }
    hitbox() {
      const data = ATTACK_DATA[this.attackKind] || ATTACK_DATA.light;
      const range = data.range;
      const height = data.height;
      return { x: this.facing > 0 ? this.x + this.w - 2 : this.x - range + 2, y: this.y - this.h + 34, w: range, h: height };
    }
    tryHit(enemy) {
      if (enemy.hitCooldown > 0 || enemy.dead) return;
      const a = this.hitbox(); const b = enemy.rect();
      if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) {
        const data = ATTACK_DATA[this.attackKind] || ATTACK_DATA.light;
        let dmg = data.damage * this.c.power * this.damageMod;
        const isBlock = enemy.guard;
        if (isBlock) dmg *= data.chipDmg;
        playSfx(isBlock ? 'guardBlock' : (this.attackKind === 'light' ? 'hitLight' : 'hitHeavy'), isBlock ? 0.72 : 0.86);
        if (this.attackKind === 'special' && !isBlock) playSfx('specialRelease', 0.72);
        enemy.hp = Math.max(0, enemy.hp - dmg);
        enemy.hitCooldown = isBlock ? data.blockstun : data.hitstun;
        enemy.vx = this.facing * (isBlock ? 4 : data.knockback);
        if (!isBlock) enemy.vy = data.launch;
        this.meter = Math.min(this.maxMeter, this.meter + data.meterGain);
        enemy.comboFlash = 10;

        // ===== Hit sparks, combo tracking, damage numbers (v0.56) =====
        const hitX = enemy.x + enemy.w / 2;
        const hitY = enemy.y - enemy.h / 2;
        if (isBlock) {
          spawnBlockSparks(hitX, hitY);
        } else {
          const intensity = this.attackKind === 'special' ? 2.5 : this.attackKind === 'heavy' ? 1.8 : 1;
          spawnHitSparks(hitX, hitY, intensity, this.c.color);
          // Track combos - determine which side landed the hit
          const isP1Attacker = state.fight.p1 === this;
          if (isP1Attacker) {
            comboCounter.p1++;
            comboTimer.p1 = 60;
            if (comboCounter.p1 >= 3) {
              spawnFloatingText(hitX, hitY - 40, `${comboCounter.p1} HITS!`, '#ffd66b', 18);
            }
          } else {
            comboCounter.p2++;
            comboTimer.p2 = 60;
            if (comboCounter.p2 >= 3) {
              spawnFloatingText(hitX, hitY - 40, `${comboCounter.p2} HITS!`, '#ff6b6b', 18);
            }
          }
          spawnFloatingText(hitX, hitY - 20, Math.round(dmg).toString(), isBlock ? '#73b8ff' : '#ff5544', 14);
        }

        // ===== Hitstop & Camera Shake (v0.55) =====
        if (!isBlock) {
          const hitstopFrames = this.attackKind === 'special' ? HITSTOP_SPECIAL : this.attackKind === 'heavy' ? HITSTOP_HEAVY : HITSTOP_LIGHT;
          const shakeFrames = this.attackKind === 'special' ? CAMERA_SHAKE_SPECIAL : this.attackKind === 'heavy' ? CAMERA_SHAKE_HEAVY : CAMERA_SHAKE_LIGHT;
          this.hitstop = hitstopFrames;
          enemy.hitstop = hitstopFrames;
          triggerShake(shakeFrames, shakeFrames);
        } else {
          // Smaller hitstop on block
          this.hitstop = 2;
          enemy.hitstop = 2;
          triggerShake(2, 2);
        }

        if (enemy.hp <= 0) {
          enemy.dead = true;
          enemy.koSlowmo = 30; // Trigger slow-mo on KO
          playSfx('koImpact', 0.95);
          triggerShake(20, 8); // Big shake on KO
          // Big hit spark burst on KO
          spawnHitSparks(hitX, hitY, 3.5, enemy.c.color);
          spawnFloatingText(hitX, hitY - 60, 'K.O.!', '#ff2222', 24);
          // Reset combo counter on KO
          if (state.fight.p1 === enemy) comboCounter.p1 = 0;
          else comboCounter.p2 = 0;
        }
      }
    }
    draw() {
      const r = this.rect();
      const sprite = getFighterSprite(this);
      const spriteW = sprite?.naturalWidth || sprite?.width || 0;
      const spriteH = sprite?.naturalHeight || sprite?.height || 0;
      if (sprite && spriteW && spriteH) {
        ctx.save();
        if (this.comboFlash > 0) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 24; }
        // Meter-ready glow (v0.56)
        if (this.meter >= 32 && !this.dead) {
          const pulse = 0.4 + Math.sin(Date.now() / 200) * 0.2;
          ctx.shadowColor = '#3da2ff';
          ctx.shadowBlur = 12 * pulse;
        }
        if (this.meterFlash > 0) {
          ctx.shadowColor = '#3da2ff';
          ctx.shadowBlur = 20 * (this.meterFlash / 30);
        }
        ctx.fillStyle = 'rgba(0,0,0,.45)';
        ctx.beginPath(); ctx.ellipse(this.x + this.w/2, floorY+8, 52, 12, 0, 0, Math.PI*2); ctx.fill();

        const imgW = spriteW || 900;
        const imgH = spriteH || 900;
        const pose = this._lastDrawPose || fighterVisualPose(this);
        const dynamicBounds = sprite._visibleBounds || computeSpriteVisibleBounds(sprite);
        if (dynamicBounds) sprite._visibleBounds = dynamicBounds;
        const bounds = spriteBounds[this.id]?.[pose] || dynamicBounds || { sx: 0, sy: 0, sw: imgW, sh: imgH };

        // Compute a consistent aspect ratio from the idle pose so the character
        // doesn't appear to change size when switching attacks.
        // Priority: hardcoded idle bounds > idle sprite visible bounds > current bounds
        let idleAspect;
        if (spriteBounds[this.id]?.idle) {
          idleAspect = spriteBounds[this.id].idle.sw / Math.max(1, spriteBounds[this.id].idle.sh);
        } else {
          // Cache the idle sprite's visible bounds for consistent sizing
          const idleSprite = spriteImages[this.id]?.idle;
          if (idleSprite) {
            if (!idleSprite._idleAspect) {
              const ib = computeSpriteVisibleBounds(idleSprite.processed || idleSprite);
              if (ib) idleSprite._idleAspect = ib.sw / Math.max(1, ib.sh);
            }
            idleAspect = idleSprite._idleAspect || (bounds.sw / Math.max(1, bounds.sh));
          } else {
            idleAspect = bounds.sw / Math.max(1, bounds.sh);
          }
        }

        // Draw the visible character bounds instead of the full transparent canvas.
        // This keeps Nico/Rai/Shanti from changing size when the pose image has extra padding.
        // Per-character visual scale metadata (v0.58)
        // Tiers: small (children/young), standard (teens), tall (adults), heavy (bosses/large)
        const CHARACTER_VISUALS = {
          // Small/Young fighters
          rai: { h: 184 }, nico: { h: 184 }, shanti: { h: 184 },
          rikku: { h: 178 }, yuta: { h: 178 }, daisuke: { h: 180 },
          michelle: { h: 178 }, nikki: { h: 178 }, pierre: { h: 178 },
          // Standard/Teen fighters
          akira: { h: 182 }, shinichi: { h: 182 }, mani: { h: 182 },
          diego: { h: 182 }, akila: { h: 180 },
          // Tall/Adult fighters
          adrian: { h: 192 }, miwa: { h: 190 }, rose: { h: 188 },
          machai: { h: 192 }, mahje: { h: 176 }, esther: { h: 188 },
          semuda: { h: 188 }, tenganisha: { h: 190 },
          raijin: { h: 192 }, roger: { h: 196 },
          // Heavy/Boss fighters
          malachai: { h: 200 }, goro: { h: 208 }, mammon: { h: 208 },
          dante_aries: { h: 210 }, awar_aries: { h: 188 },
          nox_aries: { h: 196 }, seccla_aries: { h: 194 },
          diastre: { h: 204 }, baburu: { h: 198 },
          danpen: { h: 190 }, danpen_shikake: { h: 190 }, danpen_tokei: { h: 190 },
          // Training dummies
          dummy: { h: 184 }, training_dummy_shadow: { h: 184 }, training_dummy_ninja: { h: 184 }
        };
        const targetH = (CHARACTER_VISUALS[this.id] || CHARACTER_VISUALS[this.canonId] || { h: 178 }).h;
        const poseScale = pose === 'ko' ? 0.58 : (pose === 'heavy' || pose === 'special' ? 1.05 : 1);
        const drawH = targetH * poseScale;
        // Use the idle aspect ratio for consistent width across all poses
        // so the character doesn't appear to change size when attacking.
        const drawW = drawH * idleAspect;
        const centerX = this.x + this.w / 2;
        const topY = pose === 'ko' ? floorY - drawH * 0.72 : floorY - drawH;
        ctx.translate(centerX, 0);
        ctx.scale(this.facing >= 0 ? 1 : -1, 1);
        ctx.drawImage(sprite, bounds.sx, bounds.sy, bounds.sw, bounds.sh, -drawW / 2, topY, drawW, drawH);

        if (this.c.hiddenGod) {
          ctx.globalAlpha = .28 + Math.sin(Date.now()/180) * .08;
          ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(0, this.y-72, 76, 0, Math.PI*2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        if (this.attackTimer > 0) {
          const hb = this.hitbox();
          ctx.save(); ctx.globalAlpha = state.debug ? .25 : .10; ctx.fillStyle = this.c.color; ctx.fillRect(hb.x,hb.y,hb.w,hb.h); ctx.restore();
        }
        if (this.guard) { ctx.save(); ctx.strokeStyle = '#73b8ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(this.x+this.w/2, this.y-64, 52, -.9, .9); ctx.stroke(); ctx.restore(); }
        if (state.debug) { ctx.save(); ctx.strokeStyle = '#0f0'; ctx.strokeRect(r.x,r.y,r.w,r.h); if(this.attackTimer>0){const hb=this.hitbox(); ctx.strokeStyle='#f00'; ctx.strokeRect(hb.x,hb.y,hb.w,hb.h);} ctx.restore(); }
        return;
      }

      ctx.save();
      if (this.comboFlash > 0) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 22; }
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(this.x + this.w/2, floorY+8, 42, 10, 0, 0, Math.PI*2); ctx.fill();
      if (isTrainingDummyId(this.id)) {
        // Fallback only: if the uploaded training_dummy_shadow PNGs fail to load, draw a simple shadow target instead of a random fighter blob.
        ctx.fillStyle = 'rgba(0,0,0,.86)';
        ctx.strokeStyle = '#7f8a9a';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(this.x+7, this.y-104, 38, 102, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(15,18,24,.96)';
        ctx.beginPath(); ctx.arc(this.x+26, this.y-126, 22, 0, Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#506070'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(this.x+13,this.y-56); ctx.lineTo(this.x-12,this.y-28); ctx.moveTo(this.x+39,this.y-56); ctx.lineTo(this.x+64,this.y-28); ctx.stroke();
        ctx.restore();
        return;
      }
      // body cloak / torso
      ctx.fillStyle = '#0a0a0c'; ctx.strokeStyle = this.c.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(this.x+8, this.y-82, 32, 76, 10); ctx.fill(); ctx.stroke();
      // sash
      ctx.strokeStyle = this.id === 'rai' ? '#b20f22' : this.c.color; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(this.x+7, this.y-45); ctx.lineTo(this.x+42, this.y-52); ctx.stroke();
      // head
      ctx.fillStyle = '#8c5434'; ctx.beginPath(); ctx.arc(this.x+24, this.y-100, 21, 0, Math.PI*2); ctx.fill();
      // hair / aura
      ctx.fillStyle = this.c.color; for (let i=0;i<9;i++){ ctx.beginPath(); ctx.arc(this.x+9+i*4.2, this.y-124 - (i%2)*5, 6, 0, Math.PI*2); ctx.fill(); }
      if (this.c.hiddenGod) {
        ctx.globalAlpha = .28 + Math.sin(Date.now()/180) * .08;
        ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(this.x+this.w/2, this.y-62, 62, 0, Math.PI*2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // eye
      ctx.fillStyle = '#fff'; ctx.fillRect(this.x + (this.facing>0?30:12), this.y-103, 8, 4);
      // legs
      ctx.strokeStyle = '#111'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(this.x+16,this.y-8); ctx.lineTo(this.x+10,this.y+2); ctx.moveTo(this.x+32,this.y-8); ctx.lineTo(this.x+42,this.y+2); ctx.stroke();
      // sword / fist line
      ctx.strokeStyle = this.attackKind === 'special' ? this.c.color : '#eaf7ff'; ctx.lineWidth = this.attackKind ? 5 : 3;
      ctx.beginPath();
      const sx = this.facing > 0 ? this.x + 38 : this.x + 10;
      const ex = sx + this.facing * (this.attackKind ? 78 : 48);
      ctx.moveTo(sx, this.y-62); ctx.lineTo(ex, this.y - (this.attackKind === 'heavy' ? 78 : 50)); ctx.stroke();
      if (this.attackTimer > 0) {
        const hb = this.hitbox();
        ctx.globalAlpha = .18; ctx.fillStyle = this.c.color; ctx.fillRect(hb.x,hb.y,hb.w,hb.h); ctx.globalAlpha = 1;
      }
      if (this.guard) { ctx.strokeStyle = '#73b8ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(this.x+this.w/2, this.y-60, 48, -.9, .9); ctx.stroke(); }
      if (state.debug) { ctx.strokeStyle = '#0f0'; ctx.strokeRect(r.x,r.y,r.w,r.h); if(this.attackTimer>0){const hb=this.hitbox(); ctx.strokeStyle='#f00'; ctx.strokeRect(hb.x,hb.y,hb.w,hb.h);} }
      ctx.restore();
    }
  }


  function applyHpScale(fighter, scale) {
    fighter.maxHp = Math.max(1, Math.round(fighter.maxHp * scale));
    fighter.hp = Math.min(fighter.hp, fighter.maxHp);
    fighter.hp = fighter.maxHp;
  }

  function applyHandicapToTeams(team1, team2) {
    if (state.handicap === 'p1-plus') team1.forEach(f => applyHpScale(f, 1.25));
    if (state.handicap === 'p2-plus') team2.forEach(f => applyHpScale(f, 1.25));
    if (state.handicap === 'p1-minus') team1.forEach(f => applyHpScale(f, .75));
    if (state.handicap === 'p2-minus') team2.forEach(f => applyHpScale(f, .75));
  }

  function livingTeamCount(team) {
    return team.filter(f => !f.dead && f.hp > 0).length;
  }

  function teamStatus(team, activeIndex) {
    return team.map((f, i) => `${i === activeIndex ? '▶ ' : ''}${f.dead ? '✕ ' : ''}${f.name}`).join(' / ');
  }

  function hudInitials(name='?') {
    return String(name).split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();
  }

  function battlePortraitCardSrc(fighter) {
    if (!fighter) return '';
    const id = fighter.id || fighter.charId || fighter.canonId || fighter.characterId || fighter.c?.id || '';
    return id ? selectCardSrc(id) : '';
  }

  function renderTeamHudSlots(containerId, team, activeIndex, side='p1') {
    const box = document.getElementById(containerId);
    if (!box || !team) return;
    box.innerHTML = '';
    if (team.length <= 1) {
      box.style.display = 'none';
      return;
    }
    box.style.display = 'flex';
    team.slice(0, 3).forEach((fighter, index) => {
      const slot = document.createElement('div');
      slot.className = `team-hud-slot ${index === activeIndex ? 'active' : ''} ${fighter.dead || fighter.hp <= 0 ? 'down' : ''}`;
      slot.style.setProperty('--slot-color', fighter.c?.color || '#c8a45d');
      slot.innerHTML = `<b>${index + 1}</b><span>${hudInitials(fighter.name)}</span>`;
      box.appendChild(slot);
    });
  }

  function updateFightNames() {
    const f = state.fight;
    if (!f) return;
    const p1Name = document.getElementById('p1Name');
    const p2Name = document.getElementById('p2Name');
    if (p1Name) p1Name.textContent = f.p1?.name || teamStatus(f.team1, f.p1Index);
    if (p2Name) p2Name.textContent = f.p2?.name || teamStatus(f.team2, f.p2Index);

    const p1Portrait = document.getElementById('p1LeadPortrait');
    const p2Portrait = document.getElementById('p2LeadPortrait');
    const applyLeadPortrait = (el, fighter, fallbackColor) => {
      if (!el) return;
      const accent = fighter?.c?.color || fallbackColor;
      el.style.setProperty('--portrait-color', accent);
      el.classList.remove('has-card-art');
      el.textContent = fighter ? hudInitials(fighter.name) : '';
      el.style.backgroundImage = '';
      const src = battlePortraitCardSrc(fighter);
      if (src) {
        el.classList.add('has-card-art');
        el.textContent = '';
        el.style.backgroundImage = `linear-gradient(180deg, rgba(0,0,0,.10), rgba(0,0,0,.42)), url("${src}")`;
      }
    };
    applyLeadPortrait(p1Portrait, f.p1, '#d2212f');
    applyLeadPortrait(p2Portrait, f.p2, '#3da2ff');

    renderTeamHudSlots('p1TeamHud', f.team1, f.p1Index, 'p1');
    renderTeamHudSlots('p2TeamHud', f.team2, f.p2Index, 'p2');
  }


  function switchActive(side, dir=1, force=false) {
    const f = state.fight;
    if (!f || f.over) return false;
    const isP1 = side === 'p1';
    const team = isP1 ? f.team1 : f.team2;
    if (!team || team.length < 2) return false;
    const currentIndex = isP1 ? f.p1Index : f.p2Index;
    const oldActive = isP1 ? f.p1 : f.p2;
    for (let step = 1; step <= team.length; step++) {
      const nextIndex = (currentIndex + dir * step + team.length) % team.length;
      const candidate = team[nextIndex];
      if (!candidate || (candidate.dead && !f.training)) continue;
      candidate.x = oldActive.x;
      candidate.y = floorY;
      candidate.vx = 0;
      candidate.vy = 0;
      candidate.facing = oldActive.facing;
      candidate.onGround = true;
      candidate.hitCooldown = Math.max(candidate.hitCooldown, force ? 22 : 8);
      if (isP1) { f.p1Index = nextIndex; f.p1 = candidate; }
      else { f.p2Index = nextIndex; f.p2 = candidate; }
      updateFightNames();
      flashMessage(`${isP1 ? 'P1' : 'P2'} TAGS IN\n${candidate.name}`, 850);
      return true;
    }
    return false;
  }


  function getConfiguredRoundFrames(isTraining=false) {
    if (isTraining) return Infinity;
    const seconds = state.settings.roundTimeSeconds;
    if (!Number.isFinite(seconds)) return Infinity;
    return Math.max(30, Math.min(600, seconds)) * 60;
  }

  function applyHealthBarSettings(team, side) {
    const bars = Math.max(1, Math.min(5, Number(side === 'p2' ? state.settings.p2HealthBars : state.settings.p1HealthBars) || 3));
    const multiplier = bars / 3;
    team.forEach(f => {
      f.healthBars = bars;
      f.maxHp = Math.max(1, Math.round(f.maxHp * multiplier));
      f.hp = f.maxHp;
    });
  }


  // ===== 3D ENGINE BRIDGE (engine3d/fight3d.js) =====
  // The 3D engine owns the whole match (rounds, KO, teams) and reports the winning side back here.
  function use3DEngine() {
    return !!(window.CW3D && state.settings.engine3d !== false);
  }

  function stageUrlFor(stageId) {
    return assets[stageId] || assets.forest;
  }

  function start3DFight(o) {
    stopFight();
    hideMatchOverPopup();
    const fightEl = document.getElementById('fightScreen');
    const root = document.getElementById('fight3dRoot');
    fightEl.classList.add('engine-3d');
    fightEl.classList.toggle('training-mode', o.isTraining);
    const trainingBehavior = state.settings.trainingDummyBehavior || 'idle';
    const ai = [
      !!(o.isCpuCpu || (o.isPvPAI && o.pvpCpuSide === 'p1')),
      !!(o.isStory || o.isCpuCpu || o.isTournament || o.isTraining || (o.isPvPAI && o.pvpCpuSide !== 'p1'))
    ];
    const level = d => ({ easy: 'easy', normal: 'normal', hard: 'hard', extreme: 'extreme', crazy: 'crazy' }[d] || 'normal');
    const aiLevel = [level(o.activeDifficulty), level(o.isTraining ? (state.settings.trainingDummyDifficulty || 'normal') : o.activeDifficulty)];
    // v1.28.11 per-mission boss tuning (Aaron: the group fight against Dammo should be harder - that one specifically)
    // v1.28.13 Aaron: "any enemy that we have to double or triple team, make them more aggressive/difficult - don't make it
    // impossible tho". An outnumbered story enemy gets +30% HP and +10% damage per extra hero and plays one CPU step up,
    // unless the mission sets its own boss tuning.
    const outnumbered = o.isStory && o.p2Ids && o.p1Ids && o.p2Ids.length === 1 && o.p1Ids.length > 1 ? o.p1Ids.length - 1 : 0;
    // A trainer never goes easy: at least Hard-level reactions, and the Easy setting takes little off their health and damage
    const TRAINER = o.isStory && o.item && o.item.trainer ? { aiUp: 1, minLevel: 'hard', minMul: .95, ...o.item.trainer } : null;
    const boss = o.isStory && o.item && o.item.boss ? o.item.boss : o.isTournament && o.item && o.item.secretBoss ? o.item.secretBoss : TRAINER ? TRAINER : outnumbered ? { hp: 1 + .3 * outnumbered, dmg: 1 + .1 * outnumbered, aiUp: 1 } : null;
    if (boss && boss.aiUp && aiLevel[1] !== 'crazy') { const ladder = ['easy', 'normal', 'hard', 'extreme']; aiLevel[1] = ladder[Math.min(3, Math.max(ladder.indexOf(aiLevel[1]) + boss.aiUp, ladder.indexOf(boss.minLevel || 'easy')))]; }
    const hpLayerCount = side => Math.max(1, Math.min(5, Number(side === 1 ? state.settings.p2HealthBars : state.settings.p1HealthBars) || 3));
    const hpLayer = side => hpLayerCount(side) / 3;
    const handicap = side => {
      const h = o.isStory ? 'off' : state.handicap;   // v1.52.1 (Aaron): Story Mode plays by its own rules
      if (h === 'p1-plus' && side === 0) return 1.25; if (h === 'p2-plus' && side === 1) return 1.25;
      if (h === 'p1-minus' && side === 0) return .75; if (h === 'p2-minus' && side === 1) return .75;
      return 1;
    };
    const mods = [0, 1].map(side => {
      const least = boss && side === 1 && boss.minMul || 0;
      const cpuBoost = ai[side] && !o.isTraining && (o.isStory || o.isTournament || o.isPvPAI || o.isCpuCpu);
      return {
        hpMul: (o.isStory ? 1 : hpLayer(side)) * handicap(side) * (cpuBoost ? Math.max(least, o.diff.enemyHp || 1) : 1) * (boss && side === 1 ? (boss.hp || 1) : 1),
        dmgMul: (cpuBoost ? Math.max(least, o.diff.enemyDamage || 1) : 1) * (boss && side === 1 ? (boss.dmg || 1) : 1), ...(boss && side === 1 && boss.ki ? { startKi: boss.ki } : {})
      };
    });
    const names = {}, specialNames = {};
    // v1.16 the training dummy fights under its chosen name (KEKKUSHIN / TRAINING DUMMY NINJA / STATIONARY DUMMY)
    [...o.p1Ids, ...o.p2Ids].forEach(id => { const c = characters[id]; if (c) { names[id] = isTrainingDummyId(id) ? trainingDummyDisplayName() : c.name; specialNames[id] = c.special; } });
    const help = () => window.CWFightKeys ? window.CWFightKeys.helpText(o.isTraining ? { training: true, dummy: trainingDummyBehaviorLabel() } : {}) : '';   // follows the player's own keys (engine3d/fightKeys.js)
    state.fight = null;
    state.fight3d = { mode: o.fightMode };
    if (!o.isStory && !o.isTournament) state.lastMatchTeams = { p1: o.p1Ids.slice(), p2: o.p2Ids.slice() };
    showScreen('fight');
    // beta statistics (only if the player said yes): the mode, and the fighters people picked themselves
    window.CWBeta && window.CWBeta.startMatch(o.isStory ? (o.item && o.item.tutorial ? 'tutorial' : 'story') : o.isTournament ? 'tournament' : o.isTraining ? 'training' : 'battle', o.isStory ? [] : [...(ai[0] ? [] : o.p1Ids), ...(ai[1] || o.isTraining ? [] : o.p2Ids)]);
    window.CW3D.start({
      root, base: './',
      teams: [o.p1Ids.slice(), o.p2Ids.slice()],
      palettes: o.isStory ? null : [o.p1Ids.map(id => costumePalette('p1', id)), o.p2Ids.map(id => costumePalette('p2', id))], // story keeps canon colors
      outfits: o.isStory ? null : [o.p1Ids.map(id => costumeOutfit('p1', id)), o.p2Ids.map(id => costumeOutfit('p2', id))],   // v1.28 alternate outfits; story keeps canon
      ai, aiLevel, aiTune: boss && boss.tune ? [null, boss.tune] : null,
      training: o.isTraining, dummyType: trainingDummyType(), trainingBehavior: trainingBehavior === 'attack' ? 'fight' : trainingBehavior,
      stage: { id: o.item.stage || 'forest', url: stageUrlFor(o.item.stage || 'forest') },
      portraitFor: id => { const k = isTrainingDummyId(id) ? trainingDummyVariantKey() : (SELECT_CARD_OVERRIDES[id] || id); const fy = window.CWFaceY ? window.CWFaceY(k) : .45;   // HUD busts (v1.16: the chosen dummy's own bust)
        return { src: `./assets/cutouts/${k}.webp`, face: Math.max(.05, Math.min(.6, (fy - .035) / .765 - .12)) }; },
      stageName: (stageOptions.find(x => x.id === (o.item.stage || 'forest')) || {}).name || '',
      stageInfo: id => { const st = stageOptions.find(x => x.id === id); return { url: stageUrlFor(id), name: st ? st.name : id }; },  // stage breaks
      ringOut: (o.isTournament || o.isStory) && isRingStage(o.item.stage) ? 'lose' : null, stageBreaks: !o.isTournament,   // v1.30 tournaments stay on their stage; over the edge loses the whole match there and in story ring fights
      tutorial: o.isStory && o.item ? (o.item.tutorial ? true : o.item.lessons || false) : false,   // v1.28 Mission 00 lesson (engine3d/tutorial.js)
      roundSeconds: (o.isTraining || (o.isStory && o.item && o.item.tutorial)) ? 0 : o.isStory ? 90 : (Number.isFinite(state.settings.roundTimeSeconds) ? Math.max(30, Math.min(600, state.settings.roundTimeSeconds)) : 0),
      bestOf3: !(o.isStory && o.item && o.item.tutorial), rounds: o.isStory ? 3 : state.settings.roundsTotal || 3,   // v1.46 Aaron: "story mode battles should be best 2 out of 3" (the lesson stays one round)
      story: !!o.isStory,   // story: no plot-armor auto transform
      stats: id => characters[id] || {},
      mods, names, specialNames,
      labels: ['PLAYER 1', o.isTraining ? 'TRAINING' : 'PLAYER 2'],   // v1.16 the dummy's name sits under it   // Player 2 stays "Player 2" even when the CPU controls it
      healthLayers: [o.isStory ? 3 : hpLayerCount(0), o.isStory ? 3 : hpLayerCount(1)],
      // v1.52.8 (Aaron, Amber): Akila is somewhere in the background of the Badge Trials - asleep, reading manga or eating brownies - unless he is fighting. Which places: CAMEO_SPOTS in fight3d.js; story fights only once the Badge Trials begin
      cameo: !o.isTraining && ![...o.p1Ids, ...o.p2Ids].includes('akila') && o.p1Ids.length + o.p2Ids.length <= 4 && (!o.isStory || (o.item && o.item.arc === 'Arc 2')) ? { id: 'akila' } : null,
      fpsCap: state.settings.fpsCap === 30 ? 30 : 0, volume: state.settings.volume ?? .7,
      volumeCtl: { get: () => state.settings.volume ?? .7, set: v => { state.settings.volume = v; const p = Math.round(v * 100), sl = document.getElementById('gameVolumeSlider'), ro = document.getElementById('gameVolumeReadout'); if (sl) sl.value = p; if (ro) ro.textContent = p + '%'; refreshAudioVolumes(); }, muted: () => !!state.settings.mute },   // the pause menu's volume buttons
      mute: !!state.settings.mute, blood: state.settings.blood !== false, crowd: state.settings.stageCrowd !== false,
      tfLocked: o.isStory ? null : [...new Set([...o.p1Ids, ...o.p2Ids])].filter(id => !tfUnlocked(id)),   // v1.28 Aaron's unlocks
      // v1.28.3 a story fight can open with fighters already transformed (Ch.37 Clash of Wills: Dark Impulse + Dark Esplanade)
      startForm: o.isTraining ? null : o.isStory ? (o.item && o.item.startForm ? [o.p1Ids.filter(id => o.item.startForm.includes(id)), o.p2Ids.filter(id => o.item.startForm.includes(id))] : null)
        : [o.p1Ids.filter(id => startForm('p1', id)), o.p2Ids.filter(id => startForm('p2', id))],
      startStage: o.isStory && o.item ? (o.item.startStage || null) : null,
      meshes: state.settings.models3d === true, physics: state.settings.physics ?? 1, quality: state.settings.quality || 'auto', calmCamera: !!state.settings.calmCamera,
      helpText: help, quickIntro: !o.isTraining, strings: engineStrings(),   // every non-training fight arrives from the VS 3-2-1
      announce: text => speakAnnouncer(text),
      onResult: winner => handle3DResult(winner, o),
      onExit: () => showScreen('main')
    });
    const fightMusicKey = musicForScreen('fight');
    stopMusic(); if (audioSources.music[fightMusicKey]) startMusic(fightMusicKey);   // every fight / rematch draws a fresh track
  }

  function handle3DResult(winner, o) {
    const p1Won = winner === 0; window.CWBeta && window.CWBeta.endMatch('finished');
    playSfx(p1Won ? 'victory' : 'gameOver', 0.7);
    if (o.isStory) {
      setTimeout(() => {
        if (window.CW3D) window.CW3D.stop();
        const it = o.item || {};
        // v1.28 Mission 00: some fights continue the story whether you win or lose (Adrian saves you if you lose)
        if (p1Won) for (const id of new Set(o.p1Ids || [])) if (id !== 'adrian' && id !== 'malachai') unlockTf(id, 'STORY');   // v1.28 Aaron: story unlocks transformations
        if (p1Won || it.loseContinues) { state.storyBranch = p1Won ? 'win' : 'lose'; state.storyIndex += 1; storyProgressMade(); openStory(state.storyIndex); }
        else showStoryGameOver();
      }, 1400);
      return;
    }
    if (o.isTournament) {
      if (p1Won) {
        setTimeout(() => {
          if (!state.tournament) return showScreen('main');
          if (window.CW3D) window.CW3D.stop();
          const T = state.tournament; if (!T.boss) tourAdvance(true);
          if (T.index >= T.total) { !T.boss && window.CWBoards && window.CWBoards.record('tournament', { score: T.total, margin: 0, detail: `${(characters[o.p1Ids[0]] || {}).name || ''} · ${tourStage(T.stage).name} champion` }); 
            const beat = T.boss; T.boss = beat ? null : rollTourBoss(T.stage, T.player); if (beat) T.bossBeaten = beat; showTournamentBracket(); }
          else showTournamentBracket();
        }, 1600);
      } else {
        setTimeout(() => { showBattleMatchPopup('YOU LOSE'); const n = (state.tournament && state.tournament.index) || 0; if (window.CWBoards && n > 0 && !(state.tournament && state.tournament.boss)) window.CWBoards.record('tournament', { score: n, margin: 0, detail: `${(characters[o.p1Ids[0]] || {}).name || ''} · ${tf('tourStages', { n })}` }); }, 900);
      }
      return;
    }
    const label = winner === 0 ? 'PLAYER 1 WINS' : winner === 1 ? 'PLAYER 2 WINS' : 'DRAW';
    const ids = winner === 0 ? o.p1Ids : o.p2Ids, team = o.p1Ids.length > 1 || o.p2Ids.length > 1;
    const sim = window.CW3D && window.CW3D.ctx && window.CW3D.ctx.sim;
    const rounds = sim && sim.sides ? [sim.sides[0].wins, sim.sides[1].wins] : null;
    const info = winner === 0 || winner === 1 ? { winner, team, name: (characters[ids[0]] || {}).name || '', rounds } : null;
    setTimeout(() => showBattleMatchPopup(label, info), 600);
  }

  function startFight(item, mode='story') {
    hideMatchOverPopup();
    const fightMode = mode === true ? 'pvp-local' : (mode || 'story');
    const isPvPLocal = fightMode === 'pvp-local';
    const isPvPAI = fightMode === 'pvp-ai';
    const isTraining = fightMode === 'training';
    const isCpuCpu = fightMode === 'cpu-cpu';
    const isTournament = fightMode === 'tournament';
    const isStory = fightMode === 'story';

    state.pvp = isPvPLocal;
    state.fightMode = fightMode;
    state.lastFightItem = { ...item, team1: item.team1 ? item.team1.slice() : undefined, team2: item.team2 ? item.team2.slice() : undefined };
    state.lastFightMode = fightMode;
    if (isStory) state.lastStoryIndex = state.storyIndex;

    // Story mode: the mission's own fighters (canon). The picker no longer overrides them.
    const storyPlayer = null;
    const p1Ids = clampTeam(item.team1 || [((isPvPLocal || isPvPAI || isTraining || isCpuCpu) ? (item.player || state.selected) : (storyPlayer || item.player))], storyPlayer || item.player || 'rai');
    const p2Ids = isTraining ? ['dummy'] : clampTeam(item.team2 || [((isPvPLocal || isPvPAI || isCpuCpu) ? (item.enemy || state.battle.p2 || 'nico') : item.enemy)], item.enemy || 'nico');
    const activeDifficulty = isTraining ? (state.settings.trainingDummyDifficulty || 'normal') : (isStory ? state.storyDifficulty : (isPvPAI || isCpuCpu || isTournament ? state.cpuDifficulty : 'normal'));
    const diff = difficultySettings[activeDifficulty] || difficultySettings.normal;
    const pvpCpuSide = isPvPAI ? (item.cpuSide || state.battle.cpuSide || 'p2') : null;

    // v1.39 the engine isn't in yet: wait for it (or offer a retry) instead of dropping to the old 2D fighter
    if (state.settings.engine3d !== false && !window.CW3D && window.CWEngine) return window.CWEngine.need(() => startFight(item, mode), () => showScreen('main'));
    if (use3DEngine()) {
      return start3DFight({ item, fightMode, p1Ids, p2Ids, activeDifficulty, diff, pvpCpuSide, isTraining, isStory, isTournament, isCpuCpu, isPvPAI, isPvPLocal });
    }

    const team1 = p1Ids.map((id, idx) => new Fighter(id, idx === 0 ? 175 : 125, 1, { left:'a', right:'d', jump:'w', light:'j', heavy:'k', special:'l', guard:'s' }, isCpuCpu || (isPvPAI && pvpCpuSide === 'p1')));
    const team2 = p2Ids.map((id, idx) => new Fighter(id, idx === 0 ? 720 : 770, -1, { left:'arrowleft', right:'arrowright', jump:'arrowup', light:'1', heavy:'2', special:'3', guard:'arrowdown' }, isStory || isCpuCpu || isTournament || (isPvPAI && pvpCpuSide !== 'p1') ? true : false));

    if (isTraining) team2.forEach(applyTrainingDummyDifficulty);

    // Fighting-game style layered health: every on-screen fighter has one visible bar, with 1–5 selectable HP layers per side.
    applyHealthBarSettings(team1, 'p1');
    applyHealthBarSettings(team2, 'p2');

    [...team1, ...team2].forEach(f => {
      if (!f.isAI) return;
      f.aiAggression = diff.aiAggression;
      f.aiGuard = diff.aiGuard;
      f.aiSpecial = diff.aiSpecial;
      f.aiCooldownMin = diff.aiCooldownMin;
      f.aiCooldownMax = diff.aiCooldownMax;
      f.aiMovement = diff.aiMovement;
      f.damageMod *= diff.enemyDamage;
    });
    if (isStory || isTournament) {
      team2.forEach(f => { f.maxHp = Math.round(f.maxHp * diff.enemyHp); f.hp = f.maxHp; });
    }
    if (isPvPAI) {
      (pvpCpuSide === 'p1' ? team1 : team2).forEach(f => { f.maxHp = Math.round(f.maxHp * diff.enemyHp); f.hp = f.maxHp; });
    }
    if (isCpuCpu) {
      [...team1, ...team2].forEach(f => { f.maxHp = Math.round(f.maxHp * diff.enemyHp); f.hp = f.maxHp; });
    }

    applyHandicapToTeams(team1, team2);

    if (isTraining) {
      team1.forEach(f => { f.meter = f.maxMeter; });
      team2.forEach(f => { f.hp = f.maxHp; f.meter = 0; });
    }
    state.fight = {
      p1: team1[0], p2: team2[0], team1, team2, p1Index: 0, p2Index: 0,
      stage: item.stage || 'forest', title: item.title || 'Fight',
      chapter: item.chapter || (isPvPLocal || isPvPAI || isCpuCpu ? 'PVP MODE' : isTraining ? 'TRAINING MODE' : 'STORY FIGHT'),
      timer: 0, roundTimeLimit: getConfiguredRoundFrames(isTraining), roundTimeRemaining: getConfiguredRoundFrames(isTraining), over: false, round: 1, p1Rounds: 0, p2Rounds: 0, roundResolving: false, roundIntro: isTraining ? 0 : 150, paused: false, bestOfThree: (isPvPLocal || isPvPAI || isCpuCpu || isTournament), pvp: isPvPLocal, mode: fightMode, training: isTraining, difficulty: activeDifficulty, cpuSide: pvpCpuSide
    };
    // Reset combat visuals
    particles.length = 0;
    floatingTexts.length = 0;
    comboCounter = { p1: 0, p2: 0 };
    comboTimer = { p1: 0, p2: 0 };
    const fightScreenEl = document.getElementById('fightScreen');
    if (fightScreenEl) {
      fightScreenEl.classList.toggle('training-mode', isTraining);
      fightScreenEl.classList.toggle('team-battle-mode', state.battle.type === 'team');
    }
    updateFightNames();
    document.getElementById('roundInfo').textContent = item.title || 'FIGHT';
    document.getElementById('p2Hint').style.display = (isPvPLocal || (isPvPAI && pvpCpuSide === 'p1')) ? 'inline' : 'none';
    const modeHint = document.getElementById('modeHint');
    if (modeHint) {
      modeHint.textContent = isTraining ? `TRAINING: ${trainingDummyDisplayName()} · ${trainingDummyBehaviorLabel()}${state.settings.trainingDummyBehavior === 'attack' ? ` · CPU ${difficultyLabel(state.settings.trainingDummyDifficulty)}` : ''} · Q/E switch · R reset` : isTournament ? `TOURNAMENT: Stage ${(state.tournament?.index || 0) + 1}/13 · ${difficultyLabel(activeDifficulty)} · Best 2 of 3 · ${formatRoundSetting(state.settings.roundTimeSeconds)} rounds` : isCpuCpu ? `CPU vs CPU team watch. Difficulty: ${difficultyLabel(activeDifficulty)} · R rematch` : isPvPAI ? `${pvpCpuSide === 'p1' ? 'CPU controls P1 · Human controls P2' : 'Human controls P1 · CPU controls P2'} · ${difficultyLabel(activeDifficulty)} · R rematch` : isPvPLocal ? 'LOCAL TEAM BATTLE: P1 Q/E tag · P2 0 tag · R rematch' : isStory ? `STORY: ${difficultyLabel(activeDifficulty)}` : '';
      modeHint.style.display = modeHint.textContent ? 'inline' : 'none';
    }
    showScreen('fight');
    // Per-stage music: musicForScreen('fight') returns the stage ID for procedural music
    const fightMusicKey = musicForScreen('fight');
    stopMusic(); if (audioSources.music[fightMusicKey]) startMusic(fightMusicKey);   // every fight / rematch draws a fresh track
    if (isTraining) flashMessage('TRAINING MODE\nInfinite health and meter.', 1300);
    updateRoundSplash();
    loop();
  }

  function stopFight() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    state.fight = null;
  }

  function flashMessage(text, ms=1300) {
    const box = document.getElementById('fightMessage');
    box.innerHTML = String(text).split('\n').map(t => `<div>${t}</div>`).join('');
    box.classList.remove('hidden');
    setTimeout(() => box.classList.add('hidden'), ms);
  }


  function showCenterSplash(text, ms=900) {
    const splash = document.getElementById('roundSplash');
    if (!splash) return;
    splash.innerHTML = text;
    splash.classList.remove('hidden');
    if (ms > 0) setTimeout(() => {
      if (state.fight && state.fight.roundIntro <= 0 && !state.fight.paused) splash.classList.add('hidden');
    }, ms);
  }

  function hideMatchOverPopup() {
    const overlay = document.getElementById('matchOverOverlay');
    if (overlay) overlay.classList.add('hidden');
  }

  function showBattleMatchPopup(winnerText, info) {
    const overlay = document.getElementById('matchOverOverlay');
    const title = document.getElementById('matchOverTitle');
    const subtitle = document.getElementById('matchOverSubtitle');
    if (!overlay) return;
    state.results = { text: winnerText, info: info || null };
    if (title) { title.textContent = resultsTitle(); title.classList.toggle('long', [...title.textContent].length > (currentLanguage() === 'japanese' ? 7 : 14)); }
    if (subtitle) subtitle.textContent = resultsSubtitle();
    ensureResultsExtras();
    document.getElementById('matchResultsSettings')?.classList.add('hidden');
    // a confirm / attack button still held from the fight can't fire Rematch: input opens once every key is up (or 0.6 s)
    state.resultsArmedAt = performance.now() + 600; state.resultsNeedRelease = state.keys.size > 0;
    // Show Continue Story button only in story mode
    const continueBtn = document.getElementById('matchContinueStory');
    const charSelectBtn = document.getElementById('matchCharacterSelect');
    if (continueBtn && charSelectBtn) {
      const isStory = state.lastFightMode === 'story';
      continueBtn.style.display = isStory ? '' : 'none';
      charSelectBtn.style.display = isStory ? 'none' : '';
      if (isStory) {
        continueBtn.classList.add('selected');
        document.getElementById('matchRematch')?.classList.remove('selected');
      } else {
        continueBtn.classList.remove('selected');
        document.getElementById('matchRematch')?.classList.add('selected');
      }
    }
    applyLanguage();
    overlay.classList.remove('hidden');
    resultsButtons().find(b => b.classList.contains('selected'))?.focus({ preventScroll: true });
  }
  // v1.07 Results: winner by name (1v1) or team, rounds, and a Settings panel that returns here
  function resultsTitle() {
    const r = state.results || {}; const i = r.info;
    if (r.text === 'DRAW') return t('draw').toUpperCase();
    if (!i) return r.text || t('matchOver');
    if (i.loss) return t('youLose');
    return i.team ? tf('teamWins', { side: i.winner === 0 ? t('player1').toUpperCase() : t('player2').toUpperCase() }) : tf('nameWins', { name: i.name });
  }
  function resultsSubtitle() {
    const r = state.results || {}, i = r.info;
    const score = i && i.rounds ? tf('roundsScore', { a: i.rounds[0], b: i.rounds[1] }) + ' · ' : '';
    return score + (r.text === 'DRAW' ? t('drawNext') : t('chooseNext'));
  }
  const resultsButtons = () => ['matchRematch', 'matchContinueStory', 'matchCharacterSelect', 'matchSettingsBtn', 'matchMainMenu'].map(id => document.getElementById(id)).filter(b => b && b.style.display !== 'none');
  function resultsSelect(k) {
    const bs = resultsButtons(); if (!bs.length) return; k = (k + bs.length) % bs.length;
    bs.forEach((b, j) => b.classList.toggle('selected', j === k)); bs[k].focus({ preventScroll: true }); playSfx('menuCursor', .2);
  }
  function ensureResultsExtras() {
    const actions = document.querySelector('#matchOverOverlay .match-over-actions'); if (!actions || document.getElementById('matchSettingsBtn')) return;
    const btn = document.createElement('button'); btn.id = 'matchSettingsBtn'; btn.type = 'button'; btn.textContent = t('settings');
    actions.insertBefore(btn, document.getElementById('matchMainMenu'));
    btn.addEventListener('click', openResultsSettings);
    const panel = document.createElement('div'); panel.id = 'matchResultsSettings'; panel.className = 'results-settings hidden';
    document.querySelector('#matchOverOverlay .match-over-panel').appendChild(panel);
    resultsButtons().forEach((b, j) => b.addEventListener('mouseenter', () => resultsSelect(j)));
  }
  function openResultsSettings() {
    const panel = document.getElementById('matchResultsSettings'); if (!panel) return;
    const vol = Math.round((state.settings.volume ?? .7) * 100);
    panel.innerHTML = `<h3>${t('settings')}</h3>
      <label>${t('language')} <select id="resultsLanguage" class="language-select-control">${languageOptionsHtml()}</select></label>
      <label>${t('volumeLabel')} <input id="resultsVolume" type="range" min="0" max="100" value="${vol}"><output>${vol}%</output></label>
      <label>${t('frameRateLabel')} <select id="resultsFps"><option value="60">60 FPS</option><option value="30">30 FPS</option></select></label>
      <button type="button" id="resultsSettingsBack">${t('backToResults')}</button>`;
    panel.querySelector('#resultsFps').value = String(state.settings.fpsCap === 30 ? 30 : 60);
    panel.querySelector('#resultsLanguage').addEventListener('change', e => { setLanguage(e.target.value); refreshResultsText(); });
    panel.querySelector('#resultsVolume').addEventListener('input', e => { state.settings.volume = Number(e.target.value) / 100; e.target.nextElementSibling.textContent = e.target.value + '%'; refreshAudioVolumes(); const g = document.getElementById('gameVolumeSlider'); if (g) g.value = e.target.value; const gr = document.getElementById('gameVolumeReadout'); if (gr) gr.textContent = e.target.value + '%'; });
    panel.querySelector('#resultsFps').addEventListener('change', e => { state.settings.fpsCap = Number(e.target.value); try { localStorage.setItem('cw.fps', e.target.value); } catch (err) {} const fr = document.getElementById('frameRate'); if (fr) fr.value = e.target.value; });
    panel.querySelector('#resultsSettingsBack').addEventListener('click', closeResultsSettings);
    panel.classList.remove('hidden'); document.getElementById('matchOverOverlay').classList.add('settings-open');
    panel.querySelector('select, input, button').focus({ preventScroll: true });
  }
  function closeResultsSettings() {
    document.getElementById('matchResultsSettings')?.classList.add('hidden'); document.getElementById('matchOverOverlay')?.classList.remove('settings-open');
    resultsSelect(Math.max(0, resultsButtons().findIndex(b => b.id === 'matchSettingsBtn')));
  }
  function refreshResultsText() {
    const ov = document.getElementById('matchOverOverlay'); if (!ov || ov.classList.contains('hidden')) return;
    applyLanguage(); setText('#matchOverTitle', resultsTitle()); { const h = document.getElementById('matchOverTitle'); h.classList.toggle('long', [...h.textContent].length > (currentLanguage() === 'japanese' ? 7 : 14)); } setText('#matchOverSubtitle', resultsSubtitle());
    const sb = document.getElementById('matchSettingsBtn'); if (sb) sb.textContent = t('settings');
    if (!document.getElementById('matchResultsSettings')?.classList.contains('hidden')) openResultsSettings();
  }
  window.addEventListener('keyup', () => { if (state.resultsNeedRelease && state.keys.size === 0) state.resultsNeedRelease = false; });
  window.addEventListener('keydown', e => {
    const ov = document.getElementById('matchOverOverlay'); if (!ov || ov.classList.contains('hidden')) return;
    if (window.CWBoards && window.CWBoards.open()) return;
    const k = e.key.toLowerCase();
    if (ov.classList.contains('settings-open')) { if (k === 'escape') { e.preventDefault(); e.stopImmediatePropagation(); closeResultsSettings(); } return; }
    const bs = resultsButtons(), cur = Math.max(0, bs.findIndex(b => b.classList.contains('selected')));
    if (['arrowdown', 'arrowright', 's', 'd'].includes(k)) { e.preventDefault(); e.stopImmediatePropagation(); resultsSelect(cur + 1); }
    else if (['arrowup', 'arrowleft', 'w', 'a'].includes(k)) { e.preventDefault(); e.stopImmediatePropagation(); resultsSelect(cur - 1); }
    else if (k === 'enter' || k === ' ' || k === 'j') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat || performance.now() < state.resultsArmedAt || state.resultsNeedRelease) return;   // no instant rematch from a held button
      bs[cur]?.click();
    } else if (k === 'r') { e.preventDefault(); e.stopImmediatePropagation(); }   // the old in-fight R shortcut no longer bypasses Results
  }, true);

  function rematchCurrentBattle() {
    hideMatchOverPopup();
    // v1.07: identical setup (same resolved fighters, slots, sides, colours, original stage even if it broke), fresh state
    if (state.lastFightItem) startFight(state.lastFightItem, state.lastFightMode);
  }

  function returnToBattleCharacterSelect() {
    hideMatchOverPopup();
    if (state.lastFightMode === 'story') {
      // Story fights are fixed by the mission: go back to the mission list instead of a fighter picker
      renderMissions(); showScreen('mission');
    } else if (state.lastFightMode === 'tournament') {
      // Pick a (new) fighter and choose a tournament again
      beginTournamentCharacterSelect();
    } else {
      if (state.lastFightMode && state.lastFightMode !== 'story') state.battle.mode = state.lastFightMode;
      // v1.07: same format, both sides editable, cursors on the match's original leads (slot 1, not whoever was tagged
      // in at the end or who won); the bench comes back as editable choices, nothing locked
      const orig = state.lastMatchTeams;
      if (orig) { setBattleTeam('p1', orig.p1.slice()); if (state.battle.mode !== 'training') setBattleTeam('p2', orig.p2.slice()); }
      resetBattleLocks(); state.battle.retainedBench = true;
      const swapped = [];
      ['p1', 'p2'].forEach(side => { const team = getBattleTeam(side).slice(); team.forEach((id, i) => { if (isLockedCharacter(id) || !characters[id]) { team[i] = i === 0 ? (side === 'p1' ? 'rai' : 'nico') : randomCharacter(team[0]); swapped.push(characters[id]?.name || id); } }); setBattleTeam(side, team); });
      state.battle.activeSide = state.battle.mode === 'cpu-cpu' ? 'p2' : 'p1';
      state.battle.activeSlot = 0;
      renderBattleCharacters();
      showScreen('battleCharacters');
      if (swapped.length) { const note = document.getElementById('battleRandomNote'); if (note) note.textContent = tf('fighterUnavailable', { names: swapped.join(', ') }); }
    }
  }

  function returnToMainMenuFromMatch() {
    hideMatchOverPopup();
    if (window.CW3D && window.CW3D.running) window.CW3D.stop();
    state.lastMatchTeams = null;   // a fresh setup from the main menu starts on Rai / Nico again
    showScreen('main');
  }

  function formatFightClock(frames) {
    const totalSeconds = Math.max(0, Math.ceil(frames / 60));
    const m = Math.floor(totalSeconds / 60);
    const sec = String(totalSeconds % 60).padStart(2, '0');
    return `${m}:${sec}`;
  }

  function teamHpTotal(team) {
    return team.reduce((sum, fighter) => sum + Math.max(0, fighter.hp || 0), 0);
  }

  function setStackedHealth(prefix, fighter) {
    const max = Math.max(1, fighter.maxHp || 1);
    const bar = document.querySelector(`#${prefix}HealthBar`) || document.querySelector(`#${prefix}HpOrange`)?.closest('.triple-health') || document.querySelector(`.fighter-box.${prefix === 'p1' ? 'left' : 'right'} .triple-health`);
    if (!bar) return;
    const layers = Math.max(1, Math.min(5, Number(fighter.healthBars || (prefix === 'p2' ? state.settings.p2HealthBars : state.settings.p1HealthBars) || 3)));
    const layerColors = [
      ['#ff9b2e','#ff6a1e','#e93422'],
      ['#8fff61','#42df5a','#18ac4a'],
      ['#ffd96b','#e5b83a','#b37c18'],
      ['#c76bff','#8945ff','#5c28cc'],
      ['#56caff','#2586ff','#1654ff']
    ];

    const existingLayers = bar.querySelectorAll('.hp-layer.dynamic-health-layer');
    if (existingLayers.length !== layers) {
      bar.querySelectorAll('.hp-layer').forEach(el => el.remove());
      for (let i = 0; i < layers; i++) {
        const span = document.createElement('span');
        span.className = `hp-layer dynamic-health-layer hp-layer-${i}`;
        span.style.zIndex = String(i + 1);
        bar.appendChild(span);
      }
    }

    const hp = Math.max(0, Math.min(max, fighter.hp || 0));
    const chunk = max / layers;
    bar.querySelectorAll('.hp-layer.dynamic-health-layer').forEach((span, i) => {
      const fill = hp > chunk * i ? Math.min(1, (hp - chunk * i) / chunk) * 100 : 0;
      const color = layerColors[Math.min(i, layerColors.length - 1)];
      if (i === 1) {
        const greenRatio = Math.max(0, Math.min(1, fill / 100));
        const midHue = Math.round(52 + (130 - 52) * greenRatio);
        span.style.background = `linear-gradient(90deg, hsl(${midHue}, 100%, 68%), hsl(${midHue}, 92%, 52%), hsl(${Math.max(48, midHue - 14)}, 95%, 43%))`;
        span.style.filter = greenRatio < .35 && fill > 0 ? 'drop-shadow(0 0 7px rgba(255,230,60,.65))' : '';
      } else if (i === 0 && hp <= chunk * .45) {
        span.style.background = 'linear-gradient(90deg,#ff4939,#d91524,#84000a)';
        span.style.filter = 'drop-shadow(0 0 8px rgba(255,42,42,.75))';
      } else {
        span.style.background = `linear-gradient(90deg,${color[0]},${color[1]},${color[2]})`;
        span.style.filter = '';
      }
      span.style.width = `${fill}%`;
    });

    const hpText = document.getElementById(`${prefix}HpText`);
    if (hpText) hpText.textContent = `${Math.ceil(hp)} / ${Math.ceil(max)}`;

    bar.style.setProperty('--health-layers', String(layers));
    bar.classList.toggle('danger', hp <= chunk * .45);
  }

  function updateRoundSplash() {
    const f = state.fight;
    const splash = document.getElementById('roundSplash');
    if (!splash) return;
    if (!f || f.training || f.over || f.paused || f.roundIntro <= 0) {
      splash.classList.add('hidden');
      return;
    }
    if (f.roundIntro > 70) {
      splash.innerHTML = `${t('roundWord').toUpperCase()} ${f.round}`;
      if (f.announcerRound !== f.round) {
        speakAnnouncer(`Round ${f.round}`, { interrupt: true });
        f.announcerRound = f.round;
      }
    } else {
      splash.innerHTML = `${t('fight')}<small>GO</small>`;
      if (f.announcerFight !== f.round) {
        speakAnnouncer('Fight');
        f.announcerFight = f.round;
      }
    }
    splash.classList.remove('hidden');
  }

  function setPaused(paused=true) {
    const f = state.fight;
    if (!f || f.over) return;
    f.paused = paused;
    const overlay = document.getElementById('pauseOverlay');
    if (overlay) overlay.classList.toggle('hidden', !paused);
    updateRoundSplash();
    if (paused) renderPauseContent('home');
  }

  function renderPauseContent(tab='home') {
    const f = state.fight;
    const content = document.getElementById('pauseContent');
    if (!content || !f) return;
    document.querySelectorAll('.pause-tabs button').forEach(btn => btn.classList.remove('selected'));
    if (tab === 'settings') document.getElementById('pauseSettings')?.classList.add('selected');
    else if (tab === 'moves') document.getElementById('pauseMoveList')?.classList.add('selected');
    else document.getElementById('pauseResume')?.classList.add('selected');
    if (tab === 'settings') {
      content.innerHTML = `<h3>${t('quickSettings')}</h3>
        <label class="select-label pause-language-row">${t('language')}
          <select id="pauseLanguageSelect" class="language-select-control">${languageOptionsHtml()}</select>
        </label>
        <ul>
          <li><b>${t('mode')}:</b> ${f.chapter || f.mode}</li>
          <li><b>${t('difficulty')}:</b> ${difficultyLabel(f.difficulty || 'normal')}</li>
          <li><b>${t('round')}:</b> ${f.round}${f.bestOfThree ? ` · P1 ${f.p1Rounds} - ${f.p2Rounds} P2` : ''}</li>
          <li><b>${t('stage')}:</b> ${(stageOptions.find(st => st.id === f.stage) || {}).name || f.stage}</li>
          <li><b>${t('storyAssist')}:</b> ${state.storyAssist ? t('on') : t('off')}</li>
          <li><b>${t('handicap')}:</b> ${state.handicap || t('off')}</li>
        </ul>
        ${f.training ? `<div class="training-dummy-settings">
          <h4>Training Dummy</h4>
          <label class="select-label">Dummy Type
            <select id="trainingDummyTypeSelect" class="language-select-control">
              <option value="kekkushin" ${trainingDummyType() === 'kekkushin' ? 'selected' : ''}>Kekkushin</option>
              <option value="ninja" ${trainingDummyType() === 'ninja' ? 'selected' : ''}>Ninja</option>
              <option value="stationary" ${trainingDummyType() === 'stationary' ? 'selected' : ''}>Stationary</option>
            </select>
          </label>
          <label class="select-label">Dummy Action
            <select id="trainingDummyBehaviorSelect" class="language-select-control">
              <option value="idle" ${state.settings.trainingDummyBehavior === 'idle' ? 'selected' : ''}>Idle</option>
              <option value="block" ${state.settings.trainingDummyBehavior === 'block' ? 'selected' : ''}>Block</option>
              <option value="attack" ${state.settings.trainingDummyBehavior === 'attack' ? 'selected' : ''}>Attack</option>
            </select>
          </label>
          <label class="select-label" id="trainingDummyDifficultyRow">Attack CPU Difficulty
            <select id="trainingDummyDifficultySelect" class="language-select-control">
              <option value="easy" ${state.settings.trainingDummyDifficulty === 'easy' ? 'selected' : ''}>Easy</option>
              <option value="normal" ${state.settings.trainingDummyDifficulty === 'normal' ? 'selected' : ''}>Normal</option>
              <option value="hard" ${state.settings.trainingDummyDifficulty === 'hard' ? 'selected' : ''}>Hard</option>
              <option value="extreme" ${state.settings.trainingDummyDifficulty === 'extreme' ? 'selected' : ''}>Extreme</option>
              <option value="crazy" ${state.settings.trainingDummyDifficulty === 'crazy' ? 'selected' : ''}>Crazy ahh mf</option>
            </select>
          </label>
          <p id="trainingDummySettingsStatus" class="training-dummy-status"></p>
        </div>` : ''}
        <p>${t('languageNote')}</p>`;
      wireInlineLanguageSelect(document.getElementById('pauseLanguageSelect'));
      if (f.training) wireTrainingDummyPauseControls();
    } else if (tab === 'moves') {
      content.innerHTML = `<h3>Move List</h3>
        <ul>
          <li><b>P1 Move:</b> A / D &nbsp; <b>Jump:</b> W &nbsp; <b>Guard:</b> S</li>
          <li><b>P1 Attacks:</b> J Light · K Heavy · L Special</li>
          <li><b>P1 Team Switch:</b> Q / E</li>
          <li><b>P2 Move:</b> ← / → &nbsp; <b>Jump:</b> ↑ &nbsp; <b>Guard:</b> ↓</li>
          <li><b>P2 Attacks:</b> 1 Light · 2 Heavy · 3 Special</li>
          <li><b>P2 Team Switch:</b> 0</li>
          <li><b>Reset / Rematch:</b> R</li>
          <li><b>Future slot:</b> transformation controls for Rai and other awakenings.</li>
        </ul>
        <p><b>Current active:</b> ${f.p1.name} vs ${f.p2.name}</p>`;
    } else {
      content.innerHTML = t('pauseHome');
    }
  }

  function stageImage(stage) {
    return images[stage] || images.forest;
  }


  function reviveTeamForNextRound(team, side) {
    team.forEach((fighter, idx) => {
      fighter.hp = fighter.maxHp;
      fighter.dead = false;
      fighter.meter = Math.min(fighter.maxMeter, Math.max(15, fighter.meter));
      fighter.hitCooldown = 0;
      fighter.attackTimer = 0;
      fighter.attackKind = null;
      fighter.guard = false;
      fighter.vx = 0;
      fighter.vy = 0;
      fighter.onGround = true;
      fighter.y = floorY;
      fighter.x = side === 'p1' ? (idx === 0 ? 175 : 125) : (idx === 0 ? 720 : 770);
      fighter.facing = side === 'p1' ? 1 : -1;
    });
  }

  function beginNextRound() {
    const f = state.fight;
    if (!f) return;
    f.round += 1;
    f.p1Index = 0;
    f.p2Index = 0;
    reviveTeamForNextRound(f.team1, 'p1');
    reviveTeamForNextRound(f.team2, 'p2');
    f.p1 = f.team1[0];
    f.p2 = f.team2[0];
    f.roundResolving = false;
    f.roundIntro = 150;
    f.roundTimeRemaining = f.roundTimeLimit;
    // Reset combat visuals
    particles.length = 0;
    floatingTexts.length = 0;
    comboCounter = { p1: 0, p2: 0 };
    comboTimer = { p1: 0, p2: 0 };
    updateFightNames();
    updateRoundSplash();
  }

  function finishMatch(winnerText, p1Won) {
    const f = state.fight;
    if (!f) return;
    f.over = true;
    playSfx(winnerText === 'DRAW' ? 'gameOver' : 'victory', 0.82);
    if (f.mode === 'tournament') {
      if (p1Won) {
        showCenterSplash('YOU WIN!', 1400);
        speakAnnouncer('You win');
        flashMessage(`YOU WIN!\nTournament stage cleared.`, 1600);
        setTimeout(() => {
          if (!state.tournament) return showScreen('main');
          tourAdvance(true);   // v1.28 Badge Trials bracket (classic engine path)
          stopFight(); showTournamentBracket();
        }, 1700);
      } else {
        showCenterSplash('YOU LOSE!', 1800);
        speakAnnouncer('You lose');
        flashMessage(`YOU LOSE!\nTournament run ended. Press R to retry or ESC for menu.`, 2500);
      }
      return;
    }
    speakAnnouncer(winnerText.replace('DRAW', 'Draw'));
    setTimeout(() => showBattleMatchPopup(winnerText), 850);
  }

  function resolveBattleRound(reason='ko') {
    const f = state.fight;
    if (!f || f.roundResolving || f.over) return;
    f.roundResolving = true;
    const p1Alive = livingTeamCount(f.team1) > 0;
    const p2Alive = livingTeamCount(f.team2) > 0;
    let roundWinner = 0;
    if (reason === 'timeout') {
      const p1Hp = teamHpTotal(f.team1);
      const p2Hp = teamHpTotal(f.team2);
      if (p1Hp > p2Hp) roundWinner = 1;
      else if (p2Hp > p1Hp) roundWinner = 2;
    } else {
      if (p1Alive && !p2Alive) roundWinner = 1;
      else if (p2Alive && !p1Alive) roundWinner = 2;
    }

    if (roundWinner === 1) f.p1Rounds += 1;
    if (roundWinner === 2) f.p2Rounds += 1;

    const roundText = roundWinner === 1 ? `PLAYER 1 WINS ROUND ${f.round}` : roundWinner === 2 ? `PLAYER 2 WINS ROUND ${f.round}` : `ROUND ${f.round} DRAW`;
    showCenterSplash(reason === 'timeout' ? 'TIME!' : 'K.O.', 900);
    speakAnnouncer(reason === 'timeout' ? 'Time' : 'K O', { interrupt: true });
    const matchWinner = f.p1Rounds >= 2 ? 1 : f.p2Rounds >= 2 ? 2 : 0;

    if (matchWinner) {
      finishMatch(`PLAYER ${matchWinner} WINS`, matchWinner === 1);
    } else if (f.round >= 3) {
      if (f.p1Rounds > f.p2Rounds) finishMatch('PLAYER 1 WINS', true);
      else if (f.p2Rounds > f.p1Rounds) finishMatch('PLAYER 2 WINS', false);
      else finishMatch('DRAW', false);
    } else {
      if (roundWinner === 1) speakAnnouncer('Player 1 wins');
      else if (roundWinner === 2) speakAnnouncer('Player 2 wins');
      else speakAnnouncer('Draw');
      flashMessage(`${roundText}\nP1 ${f.p1Rounds} - ${f.p2Rounds} P2`, 1500);
      setTimeout(beginNextRound, 1600);
    }
  }

  function drawBackground(stage) {
    const img = stageImage(stage);
    const fightEl = document.getElementById('fightScreen');
    if (fightEl && assets[stage]) fightEl.style.backgroundImage = `url('${assets[stage]}')`;
    if (img && img.complete && img.naturalWidth) {
      const scale = Math.max(W/img.naturalWidth, H/img.naturalHeight);
      const w = img.naturalWidth*scale, h = img.naturalHeight*scale;
      ctx.drawImage(img, (W-w)/2, (H-h)/2, w, h);
    } else {
      ctx.fillStyle = '#111827'; ctx.fillRect(0,0,W,H);
    }
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0,0,W,H);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(0, floorY, W, H-floorY);
  }

  function updateHud() {
    const { p1, p2 } = state.fight;
    updateFightNames();
    setStackedHealth('p1', p1);
    setStackedHealth('p2', p2);
    document.getElementById('p1Meter').style.width = `${Math.max(0, p1.meter / p1.maxMeter * 100)}%`;
    document.getElementById('p2Meter').style.width = `${Math.max(0, p2.meter / p2.maxMeter * 100)}%`;
    const ri = document.getElementById('roundInfo');
    if (ri) {
      const clock = state.fight.training || !Number.isFinite(state.fight.roundTimeRemaining) ? '∞' : formatFightClock(state.fight.roundTimeRemaining || 0);
      const score = state.fight.bestOfThree ? `R${state.fight.round} · P1 ${state.fight.p1Rounds}-${state.fight.p2Rounds} P2` : (state.fight.training ? 'TRAINING' : 'STORY');
      ri.innerHTML = `<span class="timer-flair">◆</span><strong>${clock}</strong><small>${score}</small>`;
    }
    document.querySelectorAll('.fighter-box.left .round-wins i').forEach((dot,i)=>dot.classList.toggle('won', i < (state.fight.p1Rounds || 0)));
    document.querySelectorAll('.fighter-box.right .round-wins i').forEach((dot,i)=>dot.classList.toggle('won', i < (state.fight.p2Rounds || 0)));
  }

  function loop() {
    const f = state.fight;
    if (!f) return;
    f.timer++;
    updateCamera();
    drawBackground(f.stage);
    // Apply camera shake to the entire fight scene
    ctx.save();
    ctx.translate(camera.offsetX, camera.offsetY);
    updateRoundSplash();
    updateParticles();
    if (f.paused) {
      f.p1.draw(); f.p2.draw();
      drawParticles();
      ctx.restore();
      updateHud();
      raf = requestAnimationFrame(loop);
      return;
    }
    if (f.roundIntro > 0) {
      f.roundIntro--;
      updateRoundSplash();
      f.p1.draw(); f.p2.draw();
      drawParticles();
      ctx.restore();
      updateHud();
      raf = requestAnimationFrame(loop);
      return;
    }
    if (f.roundResolving) {
      f.p1.draw(); f.p2.draw();
      drawParticles();
      ctx.restore();
      updateHud();
      raf = requestAnimationFrame(loop);
      return;
    }
    if (!f.over && !f.training && Number.isFinite(f.roundTimeRemaining)) {
      f.roundTimeRemaining = Math.max(0, (f.roundTimeRemaining || 0) - 1);
      if (f.roundTimeRemaining <= 0) {
        if (f.bestOfThree) {
          resolveBattleRound('timeout');
        } else {
          f.over = true;
          const p1Won = teamHpTotal(f.team1) >= teamHpTotal(f.team2);
          if (f.mode === 'story') {
            if (p1Won) {
              flashMessage(`TIME!\n${f.team1[0].name}'S TEAM WINS\nContinuing story...`, 1800);
              setTimeout(() => { state.storyIndex += 1; storyProgressMade(); openStory(state.storyIndex); }, 1900);
            } else {
              showStoryGameOver();
            }
          } else {
            flashMessage(`TIME!\n${p1Won ? f.team1[0].name : f.team2[0].name}'S TEAM WINS\nPress R to rematch or ESC for menu`, 2400);
          }
        }
      }
    }
    if (!f.over) {
      // KO slow-mo: skip update every other frame during KO slow-mo
      const inSlowmo = f.p1.koSlowmo > 0 || f.p2.koSlowmo > 0;
      if (!inSlowmo || f.timer % 2 === 0) {
        f.p1.update(f.p2); f.p2.update(f.p1);
      } else {
        // Still apply physics during slow-mo but at reduced rate
        f.p1.x += f.p1.vx * 0.3; f.p2.x += f.p2.vx * 0.3;
        f.p1.y += f.p1.vy * 0.3; f.p2.y += f.p2.vy * 0.3;
        f.p1.vy += 0.2; f.p2.vy += 0.2;
        if (f.p1.y >= floorY) { f.p1.y = floorY; f.p1.vy = 0; f.p1.onGround = true; }
        if (f.p2.y >= floorY) { f.p2.y = floorY; f.p2.vy = 0; f.p2.onGround = true; }
      }
      if (f.training) {
        f.team1.forEach(ch => { ch.dead = false; ch.hp = ch.maxHp; ch.meter = ch.maxMeter; });
        f.team2.forEach(ch => { ch.dead = false; ch.hp = ch.maxHp; ch.meter = 0; });
      } else {
        if (f.p1.dead && livingTeamCount(f.team1) > 0) switchActive('p1', 1, true);
        if (f.p2.dead && livingTeamCount(f.team2) > 0) switchActive('p2', 1, true);
        if (livingTeamCount(f.team1) <= 0 || livingTeamCount(f.team2) <= 0) {
          const isStory = f.mode === 'story';
          if (f.bestOfThree) {
            resolveBattleRound();
          } else {
            f.over = true;
            const p1Won = livingTeamCount(f.team2) <= 0;
            if (p1Won) {
              flashMessage(`${f.team1[0].name}'S TEAM WINS\n${isStory ? 'Continuing story...' : 'Press R to rematch or ESC for menu'}`, 1800);
              if (isStory) setTimeout(() => { state.storyIndex += 1; storyProgressMade(); openStory(state.storyIndex); }, 1900);
            } else {
              if (isStory) showStoryGameOver();
              else flashMessage(`${f.team2[0].name}'S TEAM WINS\nPress R to retry or ESC for menu`, 2500);
            }
          }
        }      }
    }
    f.p1.draw(); f.p2.draw();
    drawParticles();
    // Hitstop flash overlay on fighters
    if (f.p1.hitstop > 0 || f.p2.hitstop > 0) {
      ctx.globalAlpha = 0.15;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    // KO slow-mo vignette
    if (f.p1.koSlowmo > 0 || f.p2.koSlowmo > 0) {
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    ctx.restore(); // End camera shake
    updateHud();
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(12, H-104, 560, 38);
    ctx.fillStyle = '#f2eee6'; ctx.font = '14px Trebuchet MS';
    const modeText = f.training ? `Training: ${trainingDummyDisplayName()} is set to ${trainingDummyBehaviorLabel()}${state.settings.trainingDummyBehavior === 'attack' ? ` · CPU ${difficultyLabel(state.settings.trainingDummyDifficulty)}` : ''}. Q/E switches P1 teammates. Press R to reset spacing.` : f.mode === 'tournament' ? `Tournament stage ${(state.tournament?.index || 0) + 1}/13. Best 2 of 3 · 2:00 rounds. Difficulty: ${difficultyLabel(f.difficulty)}.` : f.mode === 'cpu-cpu' ? `CPU vs CPU team watch. Difficulty: ${difficultyLabel(f.difficulty)}. Press R for a rematch.` : f.mode === 'pvp-ai' ? `${f.cpuSide === 'p1' ? 'CPU controls Player 1. Human controls Player 2.' : 'Player 1 fights CPU-controlled opponent.'} Difficulty: ${difficultyLabel(f.difficulty)}. Press R for a rematch.` : f.pvp ? 'Local team PvP: P1 Q/E tag, P2 0 tag. Press R for a rematch.' : `Story battle. Difficulty: ${difficultyLabel(f.difficulty)}. Defeat the opponent to advance.`;
    ctx.fillText(modeText, 22, H-82);
    if (f.team1.length > 1 || f.team2.length > 1) {
      ctx.fillStyle = 'rgba(255,255,255,.78)';
      ctx.fillText(`Team count: P1 ${livingTeamCount(f.team1)}/${f.team1.length} · P2 ${livingTeamCount(f.team2)}/${f.team2.length}`, 22, H-62);
    }
    if (state.storyAssist && f.mode === 'story') {
      ctx.fillStyle = 'rgba(210,33,47,.75)'; ctx.fillText('TIP: Build meter with J/K. Use L for special when the blue meter is ready.', 22, H-42);
    }
    if (f.training) {
      ctx.fillStyle = 'rgba(61,162,255,.82)'; ctx.fillText('TRAINING TIP: Try light → heavy → special, then Q/E into another teammate.', 22, H-42);
    }
    raf = requestAnimationFrame(loop);
  }

  window.addEventListener('keydown', e => {
    if (state.screen !== 'fight') return;
    const key = e.key.toLowerCase();
    const matchOverlayOpen = !document.getElementById('matchOverOverlay')?.classList.contains('hidden');
    if (matchOverlayOpen) {
      if (key === 'r') rematchCurrentBattle();
      if (key === 'escape') returnToMainMenuFromMatch();
      e.preventDefault();
      return;
    }
    if (((key === 'p' && !e.shiftKey) || key === 'escape') && state.fight) {
      setPaused(!state.fight.paused);
      e.preventDefault();
      return;
    }
    if (state.fight?.paused) return;
    if (key === 'r' && state.lastFightItem && !(window.CW3D && window.CW3D.running)) {
      startFight(state.lastFightItem, state.lastFightMode);
    }
    if (!e.repeat && (key === 'q' || key === 'e') && state.fight) {
      switchActive('p1', key === 'q' ? -1 : 1);
    }
    if (!e.repeat && key === '0' && state.fight && (state.fight.pvp || (state.fight.mode === 'pvp-ai' && state.fight.cpuSide === 'p1'))) {
      switchActive('p2', 1);
    }
  });

  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function(x,y,w,h,r){
      r = Math.min(r,w/2,h/2); this.beginPath(); this.moveTo(x+r,y); this.arcTo(x+w,y,x+w,y+h,r); this.arcTo(x+w,y+h,x,y+h,r); this.arcTo(x,y+h,x,y,r); this.arcTo(x,y,x+w,y,r); this.closePath(); return this;
    };
  }

  document.getElementById('matchRematch')?.addEventListener('click', rematchCurrentBattle);
  document.getElementById('matchContinueStory')?.addEventListener('click', () => { hideMatchOverPopup(); continueStory(); });
  document.getElementById('matchCharacterSelect')?.addEventListener('click', returnToBattleCharacterSelect);
  document.getElementById('matchMainMenu')?.addEventListener('click', returnToMainMenuFromMatch);

  document.getElementById('pauseResume')?.addEventListener('click', () => setPaused(false));
  document.getElementById('pauseSettings')?.addEventListener('click', () => renderPauseContent('settings'));
  document.getElementById('pauseMoveList')?.addEventListener('click', () => renderPauseContent('moves'));
  document.getElementById('pauseMainMenu')?.addEventListener('click', () => { setPaused(false); showScreen('main'); });

  // === Splash → Music Bridge ===
  // Splash auto-dismisses without a user gesture, so AudioContext stays suspended.
  // Listen for splash completion and immediately prepare music.
  // The first user interaction (click/keydown anywhere) will start music instantly.
  let musicArmed = false;
  function armMusicForSplash() {
    if (musicArmed) return;
    musicArmed = true;
    // Try starting music immediately (some browsers allow if there was a recent gesture)
    updateMusicForScreen('main');
    // Add one-time listeners for the first interaction to unlock audio
    const unlock = () => {
      updateMusicForScreen(state.screen);
      document.removeEventListener('click', unlock, true);
      document.removeEventListener('keydown', unlock, true);
      document.removeEventListener('touchstart', unlock, true);
    };
    document.addEventListener('click', unlock, true);
    document.addEventListener('keydown', unlock, true);
    document.addEventListener('touchstart', unlock, true);
  }
  // v0.74: if the opening cinematic plays, start menu music after it instead
  document.addEventListener('emmaWoodsSplashComplete', () => { if (window.CWOpeningPending) return; armMusicForSplash(); });
  document.addEventListener('cwOpeningEnd', ev => { if (musicArmed) updateMusicForScreen(state.screen); else armMusicForSplash(); });
  document.addEventListener('cwOpeningStart', () => { try { stopMusic(); } catch (e) {} }); // the cinematic has its own soundtrack
  // Fallback: if splash event already fired, arm on first interaction
  if (!document.getElementById('emma-woods-splash')) {
    armMusicForSplash();
  }

  renderRoster(); updateSelectedPanel(state.selected); renderGallery(); renderMissions(); refreshDifficultyUI(false); applyLanguage();
  // Small API for add-on modules (engine3d/online.js)
  window.CWGame = {
    showScreen, characters, roster, stageOptions, assets, selectCardSrc, state,
    // v1.28 QA: the Badge Trials bracket (start, the bracket screen, and an off-screen result for the player's match)
    tour: { pick: () => showTournamentPicker(), start: (id, stage) => { if (id) state.selected = id; startTournamentMode(stage); }, show: () => showTournamentBracket(), win: () => { tourAdvance(true); showTournamentBracket(); } },
    // v1.28.3 QA: story missions (open an entry, list them, find an entry by title)
    faceLines: () => sceneBeats(story.filter(i => i.type === 'scene'), null).filter(b => b.kind === 'say' && b.speaker).map(b => [b.chapter, b.title, b.speaker, b.text, sceneFaceSrc(b, b.speaker)]),   // QA: every spoken line and the face it shows
    story: { load: slot => loadSaveSlot(slot), gameOver: i => { state.lastFightItem = story[i]; state.lastFightMode = 'story'; showStoryGameOver(); }, open: i => openStory(i), items: () => story.map((it, i) => ({ i, type: it.type, chapter: it.chapter, title: it.title })), find: title => story.findIndex(it => it.title === title && it.type !== 'scene'), missions: () => missions },
    battleSetup: m => beginBattleSetup(m),   // v1.28.7 QA
    registerScreen: (name, el) => { screens[name] = el; },
    playable: () => playableCharacters(), outfitRows, outfitOf: (side, id) => costumeOutfit(side, id),
    isLocked: id => isLockedCharacter(id),
    start3D: cfg => { state.fight = null; showScreen('fight'); document.getElementById('fightScreen').classList.add('engine-3d'); window.CW3D.start({ root: document.getElementById('fight3dRoot'), base: './', volume: state.settings.volume ?? .7, mute: !!state.settings.mute, blood: state.settings.blood !== false, announce: t => speakAnnouncer(t), ...cfg }); startMusic(musicForScreen('fight')); },
    menuTone: k => playMenuTone(k),
    showStageSelect: () => showBattleStageSelect()
  };
  const on3DReady = () => {
    try { updateSelectedPanel(state.selected); if (state.screen === 'battleCharacters') { updateBattlePrimaryPreview(); updateBattleSidePreview(); } } catch (e) { console.warn(e); }
  };
  if (window.CW3D) on3DReady(); else window.addEventListener('cw3d-ready', on3DReady, { once: true });
})();
