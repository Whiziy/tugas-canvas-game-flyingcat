
const Levels = (() => {
  const CHESTS = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5];
  const EAGLES = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6];
  const TOP = 424;
  const LAVA_Y = 496;

  function build(index) {
    const level = Math.min(10, Math.max(1, index));
    const width = 1350 + level * 230;

    // generate platform spawn & finish
    const spawn = { x: 0, w: 360, top: TOP };
    const finish = { x: width - 420, w: 420, top: TOP };
    const gapStart = spawn.w;
    const gapEnd = finish.x;

    // generate platform batu pijakan tengah (rock platform)
    const rocks = [];
    const rockCount = level >= 7 ? 2 : level >= 3 ? 1 : 0;
    for (let i = 0; i < rockCount; i++) {
      const t = (i + 1) / (rockCount + 1);
      const rockWidth = 116 + ((i * 41 + level * 17) % 54);
      const x = gapStart + (gapEnd - gapStart) * t - rockWidth / 2;
      rocks.push({ x, w: rockWidth, top: TOP + 30 + (i % 2) * 16 });
    }

    // generate rintangan musuh elang (eagle obstacles)
    const eagleCount = EAGLES[level - 1];
    const eagles = [];
    const patrolStart = gapStart + 90;
    const patrolEnd = gapEnd - 90;

    for (let i = 0; i < eagleCount; i++) {
      const t = (i + 0.5) / eagleCount;
      const baseX = patrolStart + (patrolEnd - patrolStart) * t;
      const rangeX = Math.min(220, 110 + level * 12);
      const baseY = 168 + ((i * 61 + level * 37) % 152);
      eagles.push({
        baseX,
        baseY,
        x: baseX,
        y: baseY,
        rangeX,
        rangeY: 28 + (i % 3) * 14 + level * 3,
        speed: 1.05 + level * 0.1 + (i % 2) * 0.15,
        phase: i * 1.7 + level * 0.5,
        drift: 0.37 + (i % 3) * 0.22 + level * 0.04
      });
    }

    // konfigurasi data level & posisi lava
    return {
      index: level,
      width,
      chests: CHESTS[level - 1],
      lives: level === 1 ? 5 : 3,
      spawn,
      finish,
      rocks,
      eagles,
      lavaY: LAVA_Y
    };
  }

  return { build };
})();
