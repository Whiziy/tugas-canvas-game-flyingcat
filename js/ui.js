
const UI = (() => {
  const STORAGE_KEY = 'flyingcat.progress.v1';
  const MAX_LEVEL = 10;

  const el = {
    stage: document.getElementById('stage'),
    menu: document.getElementById('screen-menu'),
    pauseScreen: document.getElementById('screen-pause'),
    clearScreen: document.getElementById('screen-clear'),
    overScreen: document.getElementById('screen-over'),
    grid: document.getElementById('level-grid'),
    play: document.getElementById('btn-play'),
    playLabel: document.getElementById('btn-play-label'),
    menuBest: document.getElementById('menu-best'),
    levelsNote: document.getElementById('levels-note'),
    topbarLevel: document.getElementById('topbar-level'),
    hud: document.getElementById('hud'),
    hudLevel: document.getElementById('hud-level'),
    hudLives: document.getElementById('hud-lives'),
    hudScore: document.getElementById('hud-score'),
    chestCount: document.getElementById('chest-count'),
    chestFill: document.getElementById('chest-fill'),
    sound: document.getElementById('btn-sound'),
    pause: document.getElementById('btn-pause'),
    resume: document.getElementById('btn-resume'),
    restartPause: document.getElementById('btn-restart-pause'),
    menuPause: document.getElementById('btn-menu-pause'),
    clearTitle: document.getElementById('clear-title'),
    clearChests: document.getElementById('clear-chests'),
    clearScore: document.getElementById('clear-score'),
    next: document.getElementById('btn-next'),
    replay: document.getElementById('btn-replay'),
    menuClear: document.getElementById('btn-menu-clear'),
    overLevel: document.getElementById('over-level'),
    overScore: document.getElementById('over-score'),
    retry: document.getElementById('btn-retry'),
    menuOver: document.getElementById('btn-menu-over'),
    toast: document.getElementById('toast'),
    live: document.getElementById('live'),
    brand: document.getElementById('brand-home'),
    levelsScreen: document.getElementById('screen-levels'),
    levelsBack: document.getElementById('btn-levels-back')
  };

  const screens = {
    menu: el.menu,
    levels: el.levelsScreen,
    pause: el.pauseScreen,
    clear: el.clearScreen,
    over: el.overScreen
  };

  let progress = loadProgress();
  let currentLevel = 1;
  let activeScreen = 'menu';
  let toastTimer = 0;
  let heartSignature = '';
  let ready = false;

  function loadProgress() {
    const fallback = { unlocked: 1, best: {}, muted: false };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        unlocked: Math.min(MAX_LEVEL, Math.max(1, Number(parsed.unlocked) || 1)),
        best: parsed.best && typeof parsed.best === 'object' ? parsed.best : {},
        muted: Boolean(parsed.muted)
      };
    } catch (error) {
      return fallback;
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (error) {
    }
  }

  function bestScore() {
    return Object.values(progress.best).reduce((max, value) => Math.max(max, Number(value) || 0), 0);
  }

  function buildGrid() {
    el.grid.innerHTML = '';

    for (let n = 1; n <= MAX_LEVEL; n++) {
      const unlocked = n <= progress.unlocked;
      const best = Number(progress.best[n]) || 0;
      const cleared = best > 0;
      const isNext = unlocked && !cleared && n === progress.unlocked;

      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className =
        'level-tile' +
        (unlocked ? '' : ' is-locked') +
        (cleared ? ' is-cleared' : '') +
        (isNext ? ' is-next' : '');
      tile.disabled = !unlocked;
      tile.dataset.level = String(n);
      tile.title = unlocked ? 'Mainkan level ' + n : 'Selesaikan level sebelumnya dulu';
      tile.setAttribute(
        'aria-label',
        unlocked
          ? 'Level ' + n + (best ? ', skor terbaik ' + best : '')
          : 'Level ' + n + ', terkunci'
      );

      const lockIcon = unlocked
        ? ''
        : '<i class="fa-solid fa-lock level-tile__lock" aria-hidden="true"></i>';

      const meta = !unlocked ? 'Terkunci' : best > 0 ? 'Best ' + best : 'Siap';
      tile.innerHTML =
        '<span class="level-tile__num">' + String(n).padStart(2, '0') + '</span>' +
        '<span class="level-tile__meta">' + meta + '</span>' +
        lockIcon;

      tile.addEventListener('click', () => startLevel(n));
      el.grid.appendChild(tile);
    }
  }

  function updateMenu() {
    el.menuBest.textContent = String(bestScore());
    el.topbarLevel.textContent = 'Level ' + progress.unlocked + ' dari ' + MAX_LEVEL;
    el.playLabel.textContent = 'Start Game';

    if (progress.unlocked >= MAX_LEVEL && progress.best[MAX_LEVEL]) {
      el.levelsNote.textContent = 'Semua level sudah tuntas. Kejar skor terbaikmu.';
    } else {
      el.levelsNote.textContent = 'Selesaikan sebuah level untuk membuka level berikutnya.';
    }
  }

  function showScreen(name) {
    Object.entries(screens).forEach(([key, node]) => {
      const open = key === name;
      node.classList.toggle('is-open', open);
      node.setAttribute('aria-hidden', String(!open));
    });
    activeScreen = name;
    document.body.classList.toggle('is-menu', name === 'menu' || name === 'levels');
  }

  function closeScreens() {
    Object.entries(screens).forEach(([key, node]) => {
      node.classList.remove('is-open');
      node.setAttribute('aria-hidden', 'true');
    });
    activeScreen = 'game';
    document.body.classList.remove('is-menu');
  }

  function showHud(visible) {
    el.hud.classList.toggle('is-visible', visible);
    el.hud.setAttribute('aria-hidden', String(!visible));
    el.hud.inert = !visible;
  }

  function renderHearts(lives, maxLives) {
    const signature = lives + ':' + maxLives;
    if (signature === heartSignature) return;
    heartSignature = signature;

    const previous = el.hudLives.children.length;
    el.hudLives.innerHTML = '';

    for (let i = 0; i < maxLives; i++) {
      const heart = document.createElement('i');
      heart.className = 'fa-solid fa-heart heart' + (i < lives ? '' : ' is-empty' + (i < previous ? ' is-lost' : ''));
      heart.setAttribute('aria-hidden', 'true');
      el.hudLives.appendChild(heart);
    }

    el.hudLives.setAttribute('aria-label', lives + ' dari ' + maxLives + ' nyawa');
  }

  function renderHud(data) {
    currentLevel = data.levelIndex;
    el.hudLevel.textContent = 'LEVEL ' + String(data.levelIndex).padStart(2, '0');
    el.hudScore.textContent = String(data.score);
    el.chestCount.textContent = data.delivered + '/' + data.chests;
    el.chestFill.style.width = (data.delivered / data.chests) * 100 + '%';
    renderHearts(data.lives, data.maxLives);
  }

  function announce(message) {
    el.live.textContent = message;
  }

  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.toast.classList.remove('is-visible'), 2200);
  }

  function focusIn(node) {
    const target = node.querySelector('button:not(:disabled)');
    if (!target) return;
    requestAnimationFrame(() => target.focus({ preventScroll: true }));
  }

  function openPanel(name) {
    showScreen(name);
    el.hud.inert = true;
    focusIn(screens[name]);
  }

  function startLevel(levelIndex) {
    if (!ready) return;
    if (levelIndex > progress.unlocked) {
      toast('Selesaikan level sebelumnya dulu');
      return;
    }

    currentLevel = levelIndex;
    Game.start(levelIndex);
    closeScreens();
    showHud(true);
    el.stage.classList.add('is-playing');
    el.stage.focus({ preventScroll: true });
    el.topbarLevel.textContent = 'Level ' + levelIndex + ' dari ' + MAX_LEVEL;
    announce('Level ' + levelIndex + ' dimulai. ' + el.levelsNote.textContent);
    toast('Level ' + levelIndex + ' · ' + 'kumpulkan peti di zona finish');
  }

  function resumeGame() {
    Game.resume();
    closeScreens();
    showHud(true);
    el.stage.focus({ preventScroll: true });
    announce('Permainan dilanjutkan');
  }

  function goMenu() {
    Game.toMenu();
    showScreen('menu');
    showHud(false);
    el.stage.classList.remove('is-playing');
    el.hud.inert = true;
    updateMenu();
    focusIn(el.menu);
    announce('Menu utama');
    Sound.playBgm();
  }

  function openLevelSelect() {
    if (!ready) return;
    buildGrid();
    updateMenu();
    showScreen('levels');
    showHud(false);
    el.stage.classList.remove('is-playing');
    el.hud.inert = true;
    const nextTile = el.grid.querySelector('.is-next') || el.grid.querySelector('button:not(:disabled)');
    if (nextTile) requestAnimationFrame(() => nextTile.focus({ preventScroll: true }));
    announce('Pilih level');
  }

  function togglePause() {
    const phase = Game.phase();
    if (phase === 'playing') {
      Game.pause();
      openPanel('pause');
      el.stage.classList.remove('is-playing');
      announce('Permainan dijeda');
    } else if (phase === 'paused') {
      resumeGame();
    }
  }

  function handleClear(result) {
    progress.unlocked = Math.max(progress.unlocked, Math.min(MAX_LEVEL, result.level + 1));
    progress.best[result.level] = Math.max(Number(progress.best[result.level]) || 0, result.score);
    saveProgress();
    buildGrid();
    updateMenu();

    el.clearTitle.textContent = 'Level ' + result.level + (result.last ? ' Tuntas' : ' Beres');
    el.clearChests.textContent = result.delivered + '/' + result.chests;
    el.clearScore.textContent = String(result.score);
    el.next.querySelector('.menu-link__label').textContent = result.last ? 'Menu Utama' : 'Level Berikutnya';
    el.next.dataset.action = result.last ? 'menu' : 'next';

    openPanel('clear');
    el.stage.classList.remove('is-playing');
    announce('Level ' + result.level + ' selesai. Skor ' + result.score);
  }

  function handleOver(result) {
    el.overLevel.textContent = String(result.level);
    el.overScore.textContent = String(result.score);
    openPanel('over');
    el.stage.classList.remove('is-playing');
    announce('Nyawa habis. Skor akhir ' + result.score);
  }

  function toggleSound() {
    progress.muted = !progress.muted;
    Sound.setMuted(progress.muted);
    saveProgress();
    syncSoundButton();
    Sound.click();
  }

  function syncSoundButton() {
    el.sound.classList.toggle('is-muted', progress.muted);
    el.sound.setAttribute('aria-pressed', String(progress.muted));
    el.sound.setAttribute(
      'aria-label',
      progress.muted ? 'Nyalakan suara' : 'Matikan suara'
    );
  }

  function bindButtons() {
    el.play.addEventListener('click', openLevelSelect);
    el.pause.addEventListener('click', togglePause);
    el.resume.addEventListener('click', resumeGame);
    el.restartPause.addEventListener('click', () => startLevel(currentLevel));
    el.menuPause.addEventListener('click', goMenu);
    el.replay.addEventListener('click', () => startLevel(currentLevel));
    el.menuClear.addEventListener('click', goMenu);
    el.retry.addEventListener('click', () => startLevel(currentLevel));
    el.menuOver.addEventListener('click', openLevelSelect);
    el.sound.addEventListener('click', toggleSound);
    el.levelsBack.addEventListener('click', goMenu);
    el.brand.addEventListener('click', (event) => {
      event.preventDefault();
      goMenu();
    });

    el.next.addEventListener('click', () => {
      if (el.next.dataset.action === 'menu') {
        goMenu();
        return;
      }
      startLevel(Math.min(MAX_LEVEL, currentLevel + 1));
    });

    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape') return;
      if (activeScreen === 'levels') {
        event.preventDefault();
        goMenu();
        return;
      }
      const phase = Game.phase();
      if (phase === 'playing') {
        event.preventDefault();
        togglePause();
      } else if (phase === 'paused') {
        event.preventDefault();
        resumeGame();
      }
    });

    const unlockAudio = () => Sound.unlock();
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
  }

  function setLoading(isLoading, error) {
    el.play.disabled = isLoading || Boolean(error);
    el.play.setAttribute('aria-busy', String(isLoading));

    if (error) {
      el.playLabel.textContent = 'Aset gagal dimuat';
      el.levelsNote.textContent = 'Periksa folder assets di samping index.html, lalu muat ulang halaman.';
      console.error(error);
      return;
    }

    if (isLoading) {
      el.playLabel.textContent = 'Memuat aset...';
      el.levelsNote.textContent = 'Menyiapkan sprite dan efek suara.';
    }
  }

  function init() {
    Sound.setMuted(progress.muted);
    syncSoundButton();
    buildGrid();
    updateMenu();
    bindButtons();
    showHud(false);
    el.hud.inert = true;
    document.body.classList.add('is-menu');
    setLoading(true);

    Assets.load()
      .then(() => {
        ready = true;
        setLoading(false);
        Game.init({
          hud: renderHud,
          clear: handleClear,
          over: handleOver
        });
        updateMenu();
      })
      .catch((error) => {
        setLoading(false, error);
      });
  }

  return { init };
})();

UI.init();
