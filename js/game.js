
const Game = (() => {
  const W = 960;
  const H = 540;
  const GRAVITY = 1500;
  const MAX_FALL = 760;
  const FLY_CEILING = 140;
  const MONO = '"Cascadia Mono", Consolas, ui-monospace, monospace';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const hooks = { hud: () => {}, clear: () => {}, over: () => {} };
  const input = { left: false, right: false, up: false };

  let dpr = 1;
  let phase = 'boot';
  let level = null;
  let player = null;
  let eagles = [];
  let particles = [];
  let floaters = [];
  let camera = 0;
  let time = 0;
  let lastFrame = 0;
  let lives = 0;
  let score = 0;
  let delivered = 0;
  let hudDirty = false;
  let lastHud = '';
  let shake = 0;
  let flash = 0;
  let hurtTimer = 0;
  let warp = null;
  let resultTimer = 0;
  let pendingResult = null;
  let ambientTimer = 0;
  let dropQueued = false;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const approach = (value, target, step) =>
    value < target ? Math.min(value + step, target) : Math.max(value - step, target);

  function platforms() {
    return [level.spawn, ...level.rocks, level.finish];
  }

  function pilePosition() {
    return { x: level.spawn.x + level.spawn.w * 0.62, y: level.spawn.top - 16 };
  }

  // spawn awal pemain (posisi awal di platform spawn)
  function makePlayer() {
    return {
      x: level.spawn.x + 96,
      y: level.spawn.top,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      carrying: false,
      invuln: 0,
      anim: 0,
      tilt: 0
    };
  }

  function buildEagles() {
    return level.eagles.map((data) => ({
      ...data,
      x: data.baseX,
      y: data.baseY,
      flip: 1,
      anim: Math.random() * 3
    }));
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }

  // tombol keyboard arah gerak
  const KEY_MAP = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowUp: 'up',
    KeyW: 'up',
    Space: 'up'
  };
  const MOVE_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];

  function bindInput() {
    window.addEventListener('keydown', (event) => {
      if (phase === 'playing' && MOVE_KEYS.includes(event.code)) event.preventDefault();
      if (phase !== 'playing' || event.repeat) return;

      const dir = KEY_MAP[event.code];
      if (dir) input[dir] = true;
      if (event.code === 'KeyQ') dropQueued = true;
    });

    window.addEventListener('keyup', (event) => {
      const dir = KEY_MAP[event.code];
      if (dir) input[dir] = false;
    });

    window.addEventListener('blur', () => {
      input.left = false;
      input.right = false;
      input.up = false;
    });
  }

  // reset seluruh state sebelum level dimulai
  function resetRun(index) {
    level = Levels.build(index);
    player = makePlayer();
    eagles = buildEagles();
    particles = [];
    floaters = [];
    delivered = 0;
    score = 0;
    lives = level.lives;
    camera = 0;
    shake = 0;
    flash = 0;
    hurtTimer = 0;
    warp = null;
    resultTimer = 0;
    pendingResult = null;
    ambientTimer = 0;
    dropQueued = false;
    input.left = false;
    input.right = false;
    input.up = false;
    lastHud = '';
    hudDirty = true;
    phase = 'playing';
  }

  function start(index) {
    resetRun(index);
    Sound.unlock();
    pushHud();
    updateCamera(0, true);
  }

  function pause() {
    if (phase === 'playing') phase = 'paused';
  }

  function resume() {
    if (phase === 'paused') phase = 'playing';
  }

  function restart() {
    if (level) start(level.index);
  }

  // kembalikan game ke menu: arena dikosongkan supaya layar menu bersih
  function toMenu() {
    level = null;
    player = null;
    eagles = [];
    particles = [];
    floaters = [];
    pendingResult = null;
    warp = null;
    phase = 'menu';
  }

  function flagHud() {
    hudDirty = true;
  }

  function pushHud() {
    if (!level) return;
    const signature = [level.index, lives, level.lives, delivered, level.chests, score].join('|');
    if (signature === lastHud) return;
    lastHud = signature;
    hudDirty = false;
    hooks.hud({
      levelIndex: level.index,
      lives,
      maxLives: level.lives,
      delivered,
      chests: level.chests,
      score
    });
  }

  function updateCamera(dt, snap) {
    const max = Math.max(0, level.width - W);
    const target = clamp(player.x - W * 0.38, 0, max);
    if (snap) {
      camera = target;
      return;
    }
    const speed = warp ? 16 : 7;
    camera += (target - camera) * (1 - Math.exp(-dt * speed));
  }

  function addFloater(x, y, text, color) {
    floaters.push({ x, y, text, color: color || '#ffce7a', life: 1.2, max: 1.2 });
  }

  function burst(x, y, kind, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 190;
      particles.push({
        kind,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0.5 + Math.random() * 0.7,
        max: 1.2,
        size: 2 + Math.random() * 4
      });
    }
  }

  function updateAmbient(dt) {
    ambientTimer -= dt;
    if (ambientTimer > 0 || particles.length > 150) return;
    ambientTimer = 0.1;
    const x = camera + Math.random() * W;
    if (Math.random() < 0.45) {
      particles.push({
        kind: 'ember',
        x,
        y: 496 + Math.random() * 30,
        vx: (Math.random() - 0.5) * 26,
        vy: -26 - Math.random() * 52,
        life: 1.8 + Math.random() * 1.8,
        max: 3.6,
        size: 1 + Math.random() * 2
      });
    } else {
      particles.push({
        kind: 'bubble',
        x,
        y: 500 + Math.random() * 34,
        vx: 0,
        vy: -18 - Math.random() * 26,
        life: 1 + Math.random() * 0.8,
        max: 1.8,
        size: 2 + Math.random() * 3
      });
    }
  }

  // update posisi & fisika pemain (gravitasi, terbang, tabrakan platform)
  function updatePlayer(dt) {
    const p = player;
    const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const maxSpeed = p.carrying ? 235 : 330;
    const accel = p.onGround ? 2200 : 1250;

    p.vx = approach(p.vx, direction * maxSpeed, accel * dt);
    if (direction !== 0) p.facing = direction;

    if (input.up) {
      if (p.onGround) Sound.flap();
      p.vy -= 2700 * dt;
      if (p.vy < -350) p.vy = -350;
      p.onGround = false;
    }

    p.vy = Math.min(p.vy + GRAVITY * dt, MAX_FALL);

    const previousY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // Batas atas arena
    if (p.y < FLY_CEILING) {
      p.y = FLY_CEILING;
      if (p.vy < 0) p.vy = 0;
    }
    p.x = clamp(p.x, 22, level.width - 22);

    p.onGround = false;
    for (const platform of platforms()) {
      if (p.x < platform.x + 6 || p.x > platform.x + platform.w - 6) continue;
      if (p.vy >= 0 && previousY <= platform.top + 1 && p.y >= platform.top) {
        p.y = platform.top;
        p.vy = 0;
        p.onGround = true;
      }
    }

    p.tilt = p.onGround ? 0 : clamp(p.vy / 1200, -0.22, 0.34);
    if (p.invuln > 0) p.invuln -= dt;
  }

  // update posisi musuh elang (pergerakan patroli)
  function updateEagles(dt, factor) {
    for (const eagle of eagles) {
      const previousX = eagle.x;
      eagle.phase += eagle.speed * dt * factor;
      const drift = eagle.drift || 0;
      eagle.x = eagle.baseX
        + Math.sin(eagle.phase) * eagle.rangeX
        + Math.sin(eagle.phase * drift) * (eagle.rangeX * 0.25);
      eagle.y = eagle.baseY
        + Math.cos(eagle.phase * 0.8) * eagle.rangeY
        + Math.sin(eagle.phase * drift * 1.3) * (eagle.rangeY * 0.35);
      eagle.anim += dt * factor;
      if (Math.abs(eagle.x - previousX) > 0.01) eagle.flip = eagle.x < previousX ? -1 : 1;
    }
  }

  // deteksi pengambilan peti di platform awal (spawn)
  function checkPickup() {
    if (player.carrying || delivered >= level.chests) return;
    const pile = pilePosition();
    if (Math.hypot(player.x - pile.x, player.y - 16 - pile.y) > 72) return;

    player.carrying = true;
    Sound.pickup();
    burst(player.x, player.y - 38, 'spark', 7);
    addFloater(player.x, player.y - 90, 'PETI DIAMBIL', '#ffce7a');
    flagHud();
  }

  function insideFinish() {
    const finish = level.finish;
    return (
      player.x > finish.x + 18 &&
      player.x < finish.x + finish.w - 18 &&
      player.y < finish.top + 42
    );
  }

  function tryDrop() {
    if (!player.carrying || warp) return;
    if (insideFinish()) {
      deliverChest();
    } else {
      dropChest();
    }
  }

  function deliverChest() {
    player.carrying = false;
    delivered += 1;
    score += 100;
    flagHud();
    Sound.deliver();
    shake = 7;
    addFloater(player.x, player.y - 92, '+100', '#ffd479');
    burst(player.x, player.y - 34, 'gold', 20);
    burst(player.x, player.y - 34, 'spark', 8);

    if (delivered >= level.chests) {
      beginClear();
    } else {
      beginWarp();
    }
  }

  // peti yang dilepas di luar zona finish langsung balik ke tumpukan awal
  function dropChest() {
    const pile = pilePosition();
    player.carrying = false;
    Sound.drop();
    addFloater(player.x, player.y - 82, 'PETI JATUH', '#ffb08a');
    burst(pile.x, pile.y - 10, 'spark', 6);
    flagHud();
  }

  function beginWarp() {
    warp = { mode: 'wait', timer: 0, fromX: 0, fromY: 0 };
  }

  // tempatkan pemain kembali di platform spawn dengan kebal sementara
  function placeAtSpawn(invuln) {
    player.x = level.spawn.x + 96;
    player.y = level.spawn.top;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.carrying = false;
    player.tilt = 0;
    player.anim = 0;
    player.invuln = invuln;
  }

  function updateWarp(dt) {
    if (warp.mode === 'wait') {
      warp.timer += dt;
      player.vx = 0;
      player.vy = 0;
      if (warp.timer >= 0.4) {
        warp.mode = 'zip';
        warp.timer = 0;
        warp.fromX = player.x;
        warp.fromY = player.y;
        Sound.warp();
      }
      return;
    }

    warp.timer += dt / 0.55;
    const t = Math.min(1, warp.timer);
    const eased = t * t * (3 - 2 * t);
    player.x = lerp(warp.fromX, level.spawn.x + 96, eased);
    player.y = lerp(warp.fromY, level.spawn.top - 8, eased) - Math.sin(eased * Math.PI) * 46;
    player.facing = -1;
    player.tilt = -0.15;
    player.anim += dt * 14;

    if (Math.random() < 0.7) {
      particles.push({
        kind: 'trail',
        x: player.x + (Math.random() - 0.5) * 20,
        y: player.y - 18 + (Math.random() - 0.5) * 26,
        vx: (Math.random() - 0.5) * 20,
        vy: (Math.random() - 0.5) * 20,
        life: 0.35,
        max: 0.35,
        size: 2 + Math.random() * 2
      });
    }

    if (t >= 1) {
      placeAtSpawn(0.8);
      warp = null;
      burst(player.x, player.y - 20, 'spark', 9);
      addFloater(player.x, player.y - 84, 'PETI BERIKUTNYA', '#ffce7a');
    }
  }

  // respawn pemain saat terkena lava/musuh (reset posisi & kebal sementara)
  function respawn() {
    placeAtSpawn(2.2);
    burst(player.x, player.y - 24, 'spark', 9);
    updateCamera(0, true);
  }

  function damage() {
    if (phase !== 'playing' || player.invuln > 0 || warp) return;

    lives -= 1;
    flagHud();
    Sound.hit();
    shake = 19;
    flash = 0.85;
    player.carrying = false;
    player.vx = 0;
    player.vy = 0;
    player.anim = 0;
    if (player.y > 496) player.y = 486;
    burst(player.x, player.y - 26, 'spark', 12);

    if (lives <= 0) {
      phase = 'dying';
      player.invuln = 99;
      resultTimer = 1.6;
      pendingResult = { level: level.index, score, delivered, chests: level.chests };
      Sound.gameOver();
    } else {
      hurtTimer = 0.5;
      player.invuln = 99;
    }
  }

  // deteksi tabrakan bahaya (lava & musuh elang)
  function checkHazards() {
    if (player.y >= 494) {
      damage();
      return;
    }

    for (const eagle of eagles) {
      const dx = Math.abs(player.x - eagle.x);
      const dy = Math.abs(player.y - 22 - eagle.y);
      // Hitbox
      if (dx < 60 && dy < 38) {
        damage();
        return;
      }
    }
  }

  function beginClear() {
    phase = 'clearing';
    score += 200;
    player.carrying = false;
    player.vx = 0;
    player.vy = 0;
    player.anim = 0;
    flagHud();
    Sound.win();
    shake = 6;
    burst(player.x, player.y - 40, 'gold', 26);
    burst(player.x, player.y - 40, 'spark', 14);
    addFloater(player.x, player.y - 100, '+200 BONUS', '#ffd479');
    pendingResult = {
      level: level.index,
      score,
      delivered,
      chests: level.chests,
      last: level.index >= 10
    };
    resultTimer = 1.8;
  }

  function updateParticles(dt) {
    for (const particle of particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.kind === 'gold' || particle.kind === 'dust') particle.vy += 460 * dt;
      if (particle.kind === 'gold') particle.vx *= 0.99;
      if (particle.kind === 'ember') particle.vx += Math.sin(time * 2 + particle.y) * 8 * dt;
    }
    particles = particles.filter((particle) => particle.life > 0);
  }

  function updateFloaters(dt) {
    for (const floater of floaters) {
      floater.life -= dt;
      floater.y -= 24 * dt;
    }
    floaters = floaters.filter((floater) => floater.life > 0);
  }

  // update timeline frame animasi pemain
  function updateAnim(dt) {
    if (!player) return;
    if (phase === 'clearing' || phase === 'dying') {
      player.anim += dt * 8;
    } else if (!warp && hurtTimer <= 0) {
      const anim = pickAnim();
      player.anim += dt * anim.fps;
    }
  }

  // penentuan state animasi pemain (idle, jalan, lompat, jatuh, terluka, menang, kalah)
  function pickAnim() {
    if (phase === 'dying' || phase === 'over') return { key: 'catDead', fps: 8 };
    if (phase === 'clearing' || phase === 'cleared') return { key: 'catWin', fps: 8 };
    if (hurtTimer > 0) return { key: 'catHit', fps: 14 };
    if (player.onGround) {
      if (Math.abs(player.vx) > 24) {
        return { key: 'catWalk', fps: 8 + Math.min(6, Math.abs(player.vx) / 55) };
      }
      return { key: 'catIdle', fps: 6 };
    }
    return player.vy < -30 ? { key: 'catJump', fps: 1 } : { key: 'catFall', fps: 1 };
  }

  function update(dt) {
    if (!level) return;
    updateAmbient(dt);

    if (phase === 'playing') {
      if (hurtTimer > 0) {
        hurtTimer -= dt;
        if (hurtTimer <= 0) respawn();
      } else if (warp) {
        updateWarp(dt);
      } else {
        updatePlayer(dt);
        updateEagles(dt, 1);
        checkPickup();
        checkHazards();
        if (dropQueued) {
          dropQueued = false;
          tryDrop();
        }
      }
      if (hudDirty) pushHud();
    } else if (phase === 'clearing' || phase === 'dying') {
      updateEagles(dt, 0.35);
      settleResult(dt);
    }

    const live = phase === 'playing' || phase === 'clearing' || phase === 'dying';
    if (live) {
      updateParticles(dt);
      updateFloaters(dt);
      updateAnim(dt);
      updateCamera(dt);
    }

    shake = Math.max(0, shake - dt * 58);
    flash = Math.max(0, flash - dt * 2.6);
  }

  // tunggu animasi selesai, lalu serahkan hasil level ke UI
  function settleResult(dt) {
    resultTimer -= dt;
    if (resultTimer > 0 || !pendingResult) return;

    const result = pendingResult;
    pendingResult = null;
    if (phase === 'clearing') {
      phase = 'cleared';
      hooks.clear(result);
    } else {
      phase = 'over';
      hooks.over(result);
    }
  }

  function frame(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min((now - lastFrame) / 1000, 0.033);
    lastFrame = now;
    time += dt;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  function init(options) {
    Object.assign(hooks, options || {});
    resize();
    window.addEventListener('resize', resize);
    bindInput();
    phase = 'menu';
    requestAnimationFrame((now) => {
      lastFrame = now;
      requestAnimationFrame(frame);
    });
  }

  return {
    init,
    start,
    pause,
    resume,
    restart,
    toMenu,
    phase: () => phase
  };

  // kirim snapshot state ke modul render tiap frame
  function render() {
    if (!level || !player) {
      ctx.clearRect(0, 0, W, H);
      return;
    }
    Renderer.draw({
      ctx, dpr, W, H, MONO, level, player, eagles, particles, floaters,
      camera, time, phase, delivered, shake, flash,
      pilePosition, pickAnim, insideFinish
    });
  }
})();
