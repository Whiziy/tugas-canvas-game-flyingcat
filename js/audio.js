
const Sound = (() => {
  let muted = false;
  let unlocked = false;

  // bgm loop otomatis
  const bgm = new Audio('assets/bgm/bgm.mp3');
  bgm.loop = true;
  bgm.volume = 0.35;

  const sfx = {
    pick: new Audio('assets/sfx/chest-pick.mp3'),
    drop: new Audio('assets/sfx/chest-drop.mp3'),
    hit: new Audio('assets/sfx/hit.mp3'),
    die: new Audio('assets/sfx/die.mp3')
  };

  function play(audio, volume = 0.7) {
    if (muted || !audio) return;
    try {
      const sound = audio.cloneNode();
      sound.volume = volume;
      sound.play().catch(() => {});
    } catch (e) {}
  }

  function playBgm() {
    if (muted || !unlocked) return;
    bgm.play().catch(() => {});
  }

  function pauseBgm() {
    bgm.pause();
  }

  return {
    unlock() {
      unlocked = true;
      playBgm();
    },

    // Mute / unmute audio dan BGM
    setMuted(value) {
      muted = Boolean(value);
      if (muted) {
        pauseBgm();
      } else if (unlocked) {
        playBgm();
      }
    },

    isMuted() {
      return muted;
    },

    playBgm,
    pauseBgm,

    click() {},

    // Suara saat kucing mengambil peti
    pickup() {
      play(sfx.pick, 0.75);
    },

    // Suara saat peti dijatuhkan pemain
    drop() {
      play(sfx.drop, 0.75);
    },

    // Suara saat peti berhasil diantar ke zona finish
    deliver() {
      play(sfx.drop, 0.75);
    },

    // Suara saat kucing terkena lava atau elang
    hit() {
      play(sfx.hit, 0.75);
    },

    // Suara kepakan sayap
    flap() {},

    // Suara warp kembali ke batu awal
    warp() {},

    // Suara saat level berhasil diselesaikan
    win() {},

    // Suara saat nyawa habis (game over)
    gameOver() {
      play(sfx.die, 0.75);
      pauseBgm();
    }
  };
})();
