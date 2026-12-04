
const Renderer = (() => {
  let S = {};

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  // urutan layer gambar tiap frame
  function draw(state) {
    S = state;
    const { ctx, dpr, W, H, level, player, shake } = S;
    if (!level || !player) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0.05) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    drawSky();
    drawLava();
    drawPlatforms();
    drawFinish();
    drawSpawnDecor();
    drawPile();
    drawEagles();
    drawPlayer();
    drawParticles();
    drawFloaters();
    ctx.restore();
    drawScreenFx();
  }

  // background
  function drawSky() {
    const { ctx, W, H } = S;
    const image = Assets.texture('background');
    if (!image) {
      ctx.fillStyle = '#0b0816';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const sx = 30, sy = 97, sWidth = 1475, sHeight = 830;
    ctx.drawImage(image, sx, sy, sWidth, sHeight, 0, 0, W, H);
  }

  // loop lava
  function drawLava() {
    const { ctx, W, H, camera, time } = S;
    const image = Assets.texture('lava');
    const top = 496;
    const size = H - top;
    if (!image) {
      ctx.fillStyle = '#c4371f';
      ctx.fillRect(0, top, W, size);
      return;
    }
    const shift = ((camera * 0.6 + time * 12) % size + size) % size;
    ctx.imageSmoothingEnabled = false;
    for (let x = -shift; x < W; x += size) {
      ctx.drawImage(image, x, top, size, size);
    }
  }

  // render semua platform (spawn, rock, finish)
  function drawPlatforms() {
    const { level } = S;
    drawPlatform(level.spawn, 'spawn');
    for (const rock of level.rocks) drawPlatform(rock, 'rock');
    drawPlatform(level.finish, 'finish');
  }

  function drawPlatform(platform, kind) {
    const { ctx, W, H, camera } = S;
    const x = platform.x - camera;
    if (x > W + 60 || x + platform.w < -60) return;
    const image = Assets.texture(kind === 'finish' ? 'platform-finish' : 'platform');
    if (!image) return;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image, x, platform.top, platform.w, H - platform.top);
  }

  function drawSpawnDecor() {
    const { ctx, W, level, camera, MONO } = S;
    const x = level.spawn.x + 44 - camera;
    if (x > W + 80 || x < -80) return;
    const top = level.spawn.top;

    ctx.fillStyle = '#2a1b1a';
    ctx.fillRect(x - 2, top - 46, 5, 46);
    ctx.fillStyle = '#5b3a24';
    roundRect(ctx, x - 30, top - 78, 62, 30, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 206, 122, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f6ead9';
    ctx.font = '700 11px ' + MONO;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AWAL', x + 1, top - 62);
  }

  function drawFinish() {
    const { ctx, W, level, camera, time, MONO } = S;
    const finish = level.finish;
    const cx = finish.x + finish.w / 2 - camera;
    const base = finish.top;
    if (cx < -140 || cx > W + 140) return;

    const pulse = 0.5 + 0.5 * Math.sin(time * 2.1);
    const pad = ctx.createRadialGradient(cx, base, 4, cx, base, 118);
    pad.addColorStop(0, 'rgba(255, 206, 122, 0.48)');
    pad.addColorStop(0.5, 'rgba(255, 168, 61, 0.16)');
    pad.addColorStop(1, 'rgba(255, 168, 61, 0)');
    ctx.fillStyle = pad;
    ctx.beginPath();
    ctx.ellipse(cx, base, 118, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    const beam = ctx.createLinearGradient(cx, base - 214, cx, base);
    beam.addColorStop(0, 'rgba(255, 206, 122, 0)');
    beam.addColorStop(0.6, 'rgba(255, 190, 90, ' + (0.08 + pulse * 0.05) + ')');
    beam.addColorStop(1, 'rgba(255, 206, 122, ' + (0.2 + pulse * 0.08) + ')');
    ctx.fillStyle = beam;
    ctx.fillRect(cx - 44, base - 214, 88, 214);

    for (let i = 0; i < 3; i++) {
      const radius = 42 + i * 13 + pulse * 4;
      ctx.strokeStyle = 'rgba(255, ' + (202 - i * 16) + ', ' + (112 - i * 10) + ', ' + (0.55 - i * 0.14) + ')';
      ctx.lineWidth = 2.5 - i * 0.6;
      ctx.beginPath();
      ctx.ellipse(cx, base - 56, radius * 0.8, radius, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255, 206, 122, 0.92)';
    ctx.font = '700 11px ' + MONO;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ZONA FINISH', cx, base - 142);
  }

  // tumpukan peti yang belum diantar
  function drawPile() {
    const { ctx, level, delivered, player, camera, time, phase, pilePosition } = S;
    const remaining = level.chests - delivered;
    const pileCount = remaining - (player.carrying ? 1 : 0);
    const pile = pilePosition();

    if (pileCount > 0) {
      for (let i = 0; i < pileCount; i++) {
        const x = pile.x + (i % 2 === 0 ? -7 : 7) - camera;
        const y = level.spawn.top - 28 - i * 19;
        drawChest(x, y, 1.8, 0);
      }
      if (phase === 'playing' && !player.carrying) {
        const bob = Math.sin(time * 3) * 3;
        const x = pile.x - camera;
        const y = level.spawn.top - 42 - pileCount * 15 + bob;
        triangle([[x - 7, y], [x, y + 9], [x + 7, y]], 'rgba(255, 206, 122, 0.9)');
      }
    }
  }

  function drawChest(x, y, scale, rotation) {
    const { ctx } = S;
    const sheet = Assets.sheet('chest');
    if (!sheet) return;
    ctx.save();
    ctx.translate(x, y);
    if (rotation) ctx.rotate(rotation);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet, 0, 0, 32, 32, -16 * scale, -16 * scale, 32 * scale, 32 * scale);
    ctx.restore();
  }

  function drawEagles() {
    const { ctx, eagles, camera, time, W } = S;
    for (const eagle of eagles) {
      const x = eagle.x - camera;
      const y = eagle.y + Math.sin(time * 2 + eagle.phase) * 4;
      if (x < -140 || x > W + 140) continue;
      const open = Math.floor(time * 7 + eagle.phase) % 2 === 0;
      const image = Assets.eagle(open);
      if (!image) continue;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(eagle.flip, 1);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(image, -80, -45, 160, 90);
      ctx.restore();
    }
  }

  // render sprite pemain dan peti yang dibawa
  function drawPlayer() {
    const { ctx, player, camera, time, pickAnim } = S;
    const p = player;
    const state = pickAnim();
    const sheet = Assets.sheet(state.key);
    if (!sheet) return;

    const frame = Math.floor(p.anim) % sheet.frames;
    const scale = 2.5;
    const x = p.x - camera;
    const y = p.y;

    if (p.carrying) {
      const bob = Math.sin(time * 6) * 2;
      drawChest(x, y - 94 + bob, 1.45, 0);
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.tilt * p.facing);
    ctx.scale(p.facing, 1);
    ctx.globalAlpha = p.invuln > 0 && p.invuln < 90 ? (Math.sin(time * 24) > -0.2 ? 1 : 0.4) : 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet, frame * 32, 0, 32, 32, -16 * scale, -31 * scale, 32 * scale, 32 * scale);
    ctx.restore();
  }

  function drawParticles() {
    const { ctx, particles, camera } = S;
    for (const particle of particles) {
      const alpha = clamp(particle.life / particle.max, 0, 1);
      const x = particle.x - camera;

      if (particle.kind === 'spark') {
        const image = Assets.sparkle(Math.floor((1 - alpha) * 12));
        if (!image) continue;
        const size = 22 + (1 - alpha) * 8;
        ctx.globalAlpha = alpha;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(image, x - size / 2, particle.y - size / 2, size, size);
        continue;
      }

      if (particle.kind === 'bubble') {
        ctx.globalAlpha = alpha * 0.7;
        ctx.strokeStyle = '#ffcf88';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }

      if (particle.kind === 'dust') {
        ctx.globalAlpha = alpha * 0.5;
        ctx.fillStyle = '#9a8a86';
        ctx.beginPath();
        ctx.arc(x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      let color = '#ffce7a';
      if (particle.kind === 'gold') color = Math.random() > 0.4 ? '#ffd479' : '#f5a83d';
      else if (particle.kind === 'ember') color = '#ff9a4d';

      ctx.globalAlpha = particle.kind === 'trail' ? alpha * 0.8 : alpha;
      ctx.fillStyle = color;
      ctx.fillRect(x, particle.y, particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters() {
    const { ctx, floaters, camera, MONO } = S;
    for (const floater of floaters) {
      const alpha = clamp(floater.life / floater.max, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = '700 13px ' + MONO;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 7, 16, 0.85)';
      ctx.strokeText(floater.text, floater.x - camera, floater.y);
      ctx.fillStyle = floater.color;
      ctx.fillText(floater.text, floater.x - camera, floater.y);
    }
    ctx.globalAlpha = 1;
  }

  // efek
  function drawScreenFx() {
    const { ctx, W, H, phase, level, camera, player, flash, insideFinish } = S;
    const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.86);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    if (phase === 'playing' && level.finish.x + level.finish.w / 2 - camera > W - 30) {
      drawFinishBeacon();
    }

    if (phase === 'playing' && player.carrying && insideFinish()) {
      drawPrompt(player.x - camera, player.y - 116, 'TEKAN Q UNTUK MENYERAHKAN');
    }

    if (flash > 0.01) {
      ctx.fillStyle = 'rgba(255, 88, 60, ' + flash * 0.36 + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawFinishBeacon() {
    const { ctx, W, time, MONO } = S;
    const alpha = 0.6 + 0.3 * Math.sin(time * 3);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W - 34, 152);
    ctx.fillStyle = '#ffce7a';
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 8, -7);
      ctx.lineTo(i * 8 + 8, 0);
      ctx.lineTo(i * 8, 7);
      ctx.lineTo(i * 8 - 3, 7);
      ctx.lineTo(i * 8 + 5, 0);
      ctx.lineTo(i * 8 - 3, -7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.font = '700 9px ' + MONO;
    ctx.textAlign = 'right';
    ctx.fillText('FINISH', 2, 24);
    ctx.restore();
  }

  function drawPrompt(x, y, text) {
    const { ctx, MONO } = S;
    ctx.font = '700 10px ' + MONO;
    const width = Math.max(120, ctx.measureText(text).width + 28);
    const height = 30;
    roundRect(ctx, x - width / 2, y - height / 2, width, height, 8);
    ctx.fillStyle = 'rgba(12, 9, 18, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 206, 122, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffce7a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 1);
  }

  function triangle(points, color) {
    const { ctx } = S;
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function roundRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.quadraticCurveTo(x + width, y, x + width, y + radius);
    context.lineTo(x + width, y + height - radius);
    context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    context.lineTo(x + radius, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - radius);
    context.lineTo(x, y + radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.closePath();
  }

  return { draw };
})();
