
const Assets = (() => {
  const sheets = {
    catIdle: { src: 'assets/Cat_player/Cat_sheets/Cat_idle_1.png', frames: 3 },
    catWalk: { src: 'assets/Cat_player/Cat_sheets/Cat_walk_1.png', frames: 3 },
    catRun: { src: 'assets/Cat_player/Cat_sheets/Cat_run_1.png', frames: 4 },
    catJump: { src: 'assets/Cat_player/Cat_sheets/Cat_jump_1.png', frames: 1 },
    catFall: { src: 'assets/Cat_player/Cat_sheets/Cat_fall_1.png', frames: 1 },
    catHit: { src: 'assets/Cat_player/Cat_sheets/Cat_hit_1.png', frames: 4 },
    catDead: { src: 'assets/Cat_player/Cat_sheets/Cat_dead_1.png', frames: 5 },
    catWin: { src: 'assets/Cat_player/Cat_sheets/Cat_win_cheer_1.png', frames: 3 },
    chest: { src: 'assets/chest/Chest.png', frames: 2 }
  };

  // foto latar, lava, dan platform (bukan sprite berbingkai)
  const textures = {
    background: 'texture/background.webp',
    lava: 'texture/Lava.gif',
    platform: 'texture/platform.png',
    'platform-finish': 'texture/platform-finish.png'
  };

  const images = {};
  const textureImages = {};
  let sparkles = [];
  let eagleOpen = null;
  let eagleShut = null;
  let loading = null;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gagal memuat ' + src));
      img.src = src;
    });
  }

  function isChecker(r, g, b) {
    const low = Math.min(r, g, b);
    const high = Math.max(r, g, b);
    return high - low < 18 && low > 158;
  }

  function cutoutEagle(source, targetWidth) {
    const width = targetWidth;
    const height = Math.round(source.naturalHeight / source.naturalWidth * targetWidth);
    const buffer = document.createElement('canvas');
    buffer.width = width;
    buffer.height = height;

    const g = buffer.getContext('2d', { willReadFrequently: true });
    g.drawImage(source, 0, 0, width, height);

    const frame = g.getImageData(0, 0, width, height);
    const data = frame.data;
    const total = width * height;
    const queue = new Int32Array(total);
    const seen = new Uint8Array(total);
    let head = 0;

    const push = (index) => {
      if (seen[index]) return;
      const at = index * 4;
      if (!isChecker(data[at], data[at + 1], data[at + 2])) return;
      seen[index] = 1;
      queue[head++] = index;
    };

    for (let x = 0; x < width; x++) {
      push(x);
      push((height - 1) * width + x);
    }
    for (let y = 0; y < height; y++) {
      push(y * width);
      push(y * width + width - 1);
    }

    while (head > 0) {
      const index = queue[--head];
      data[index * 4 + 3] = 0;
      const x = index % width;
      const y = (index - x) / width;
      if (x > 0) push(index - 1);
      if (x < width - 1) push(index + 1);
      if (y > 0) push(index - width);
      if (y < height - 1) push(index + width);
    }

    for (let pass = 0; pass < 2; pass++) {
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const at = (y * width + x) * 4;
          if (data[at + 3] === 0) continue;
          const pixel = [data[at], data[at + 1], data[at + 2]];
          const low = Math.min(pixel[0], pixel[1], pixel[2]);
          const high = Math.max(pixel[0], pixel[1], pixel[2]);
          if (high - low > 26 || low < 120) continue;
          const around =
            data[at - 4] === 0 || data[at + 4] === 0 ||
            data[at - width * 4 + 3] === 0 || data[at + width * 4 + 3] === 0;
          if (around) data[at + 3] = 0;
        }
      }
    }

    const edge = 8;
    for (let y = 0; y < height; y++) {
      const top = y < edge || y >= height - edge;
      for (let x = 0; x < width; x++) {
        if (top || x < edge || x >= width - edge) data[(y * width + x) * 4 + 3] = 0;
      }
    }

    g.putImageData(frame, 0, 0);
    return buffer;
  }

  function load() {
    if (loading) return loading;

    loading = (async () => {
      const jobs = Object.entries(sheets).map(async ([key, sheet]) => {
        images[key] = await loadImage(sheet.src);
        images[key].frames = sheet.frames;
      });

      const sparkleJobs = Array.from({ length: 12 }, (_, i) =>
        loadImage('assets/chest/ItemSparkle/ItemSparkle' + (i + 1) + '.png')
      );

      const textureJobs = Object.entries(textures).map(async ([key, src]) => {
        textureImages[key] = await loadImage(src);
      });

      const [open, shut, sparkleList] = await Promise.all([
        loadImage('assets/eagle/eagle-bukasayap.jpg'),
        loadImage('assets/eagle/eagle-tutupsayap.jpg'),
        Promise.all(sparkleJobs),
        Promise.all(jobs),
        Promise.all(textureJobs)
      ]);

      sparkles = sparkleList;
      eagleOpen = cutoutEagle(open, 560);
      eagleShut = cutoutEagle(shut, 560);
      return true;
    })();

    return loading;
  }

  return {
    load,
    sheet: (key) => images[key],
    texture: (key) => textureImages[key],
    sparkle: (index) => sparkles[index % sparkles.length],
    eagle: (open) => (open ? eagleOpen : eagleShut)
  };
})();
