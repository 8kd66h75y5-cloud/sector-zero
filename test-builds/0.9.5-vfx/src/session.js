import { expeditionId, routes as expeditionRoutes } from './game/expedition.js';
import { chooseEnding, endings } from './game/nexus.js';
import { mission, available } from './game/campaign.js';
import { clamp } from './math.js';
import { createClock, STEP } from './clock.js';
import { createControls } from './input.js';
import { createAudio } from './audio.js';
import { prepareRun } from './game/support.js';
import { readProfile, saveProfile, readOnly } from './profile.js';
import { makeRun, beginWave, applyPerk, recordResult } from './game/run.js';
import { step } from './game/simulation.js';
import { $ } from './ui/dom.js';
import { createMenu } from './ui/menu.js';
import { updateHUD } from './ui/hud.js';
import {
  dialog,
  toast,
  updateToast,
  showUnavailable,
  showPause,
  showResult,
  showUpgrades,
  closeDialog,
} from './ui/overlay.js';

export function createSession() {
  const profile = readProfile(
    undefined,
    document.documentElement.dataset.preview === '' ? '07a' : document.documentElement.dataset.preview,
  );
  if (readOnly(profile)) $('saveWarning').classList.remove('hidden');
  const menu = createMenu(profile);
  const audio = createAudio(profile);
  const clock = createClock();
  let run = null,
    status = 'menu',
    engine = null,
    contextLost = false,
    restoreTimer;
  let last = null,
    uiTime = 0;
  const controls = createControls({
    getStatus: () => (contextLost ? 'lost' : status),
    look(dx, dy) {
      run.yaw -= dx;
      run.pitch = clamp(run.pitch + dy, -1, 1);
    },
    rotate: menu.rotate,
    magnify: menu.magnify,
    pause,
    resume,
  });

  function persist() {
    $('saveWarning').classList.toggle('hidden', saveProfile(profile));
    menu.refresh();
  }

  // Reset wall time and transient input at every boundary, including the upgrade screen.
  function transition(next) {
    status = next;
    audio.scene(next, run);
    controls.reset();
    clock.reset();
    last = null;
    lastDraw = -Infinity;
    uiTime = 0;
  }
  function start(mode) {
    if (contextLost) return;
    if (!engine) {
      showUnavailable();
      return;
    }
    if (!['mission', 'endless'].includes(mode) && !available(profile, mode)) return;
    run = makeRun(mode, profile.operator, profile.module);
    prepareRun(run, profile);
    beginWave(run);
    transition('game');
    closeDialog();
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    engine.reset();
    updateHUD(run);
    if (mission(mode)) run.notice = '';
    toast(
      run.mode === 'expedition'
        ? expeditionRoutes[run.sector].terminal.name + ' · квадрат на карте'
        : (mission(mode)?.goal ?? 'СТАНЦИЯ АКТИВНА'),
    );
    audio.play('twoTone1', 0.39, 0.92, 0, true);
  }
  function pause() {
    if (status !== 'game') return;
    transition('pause');
    if (run.free)
      dialog('Свободное исследование', '<p>Прогресс кампании не меняется.</p>', [
        ['resume', 'Продолжить', true],
        ['home', 'В меню'],
      ]);
    else if (run.mode === 'expedition')
      dialog(
        'Экспедиция · ' + run.sector,
        '<p>Посети ориентир «' +
          expeditionRoutes[run.sector].terminal.name +
          '» и собери хотя бы один тайник. Вернись к метке штаба на старте. При досрочном выходе груз и награды не сохраняются.</p>',
        [
          ['resume', 'Продолжить', true],
          ['finish', 'Выйти без груза'],
        ],
      );
    else showPause();
  }
  function resume() {
    if (contextLost || status !== 'pause') return;
    transition('game');
    closeDialog();
  }
  function home() {
    transition('menu');
    run = null;
    $('toast').classList.add('hidden');
    closeDialog();
    $('menu').classList.remove('hidden');
    $('hud').classList.add('hidden');
    $('flash').style.opacity = 0;
    engine?.reset();
    menu.go('home');
  }
  function finish(win = false) {
    if (!run || status === 'result' || run.free) return;
    transition('result');
    const rewards = recordResult(profile, run, win);
    persist();
    showResult(run, win, rewards);
    audio.play(win ? 'twoTone1' : 'lowDown', 0.52, win ? 1.18 : 0.9, 0, true);
  }
  function upgrades() {
    transition('upgrade');
    showUpgrades(run);
  }

  function handleButton(b) {
    const d = b.dataset;
    if (status === 'choice') {
      if (!contextLost && chooseEnding(run, d.action)) finish(true);
      return;
    }
    if (status !== 'menu' && !d.action && !d.perk && b.id !== 'pause') return;
    if (d.action === 'brief' && status === 'menu') {
      dialog(
        'Инструктаж · 07',
        '<p>Двигайся левым стиком, поворачивай камеру справа. В бою собирай энергоячейки и нажимай «Способность» для активации умения.</p><p>В экспедиции подойди к терминалу и бирюзовым тайникам. Квадрат на карте укажет обратный путь к штабу. После возвращения открой мастерскую для создания деталей.</p>',
        [
          ['deploy', 'В сектор', true],
          ['close', 'Назад'],
        ],
      );
      return;
    }
    if (d.action === 'deploy' && status === 'menu') return start('expedition');
    if (d.hq) {
      if (menu.handleHQ(d.hq, d.value)) persist();
    } else if (d.weather || d.reducedeffects) {
      const key = d.weather ? 'weather' : 'reducedEffects';
      profile[key] = !profile[key];
      persist();
      menu.renderMenu();
    } else if (d.effects) {
      profile.effects = !profile.effects;
      persist();
      menu.renderMenu();
    } else if (d.page) {
      menu.go(d.page);
      audio.play('click1', 0.36, 1, 0, true);
    } else if (d.start) start(d.start);
    else if (d.tab) menu.selectTab(d.tab);
    else if (d.select !== undefined) menu.select(Number(d.select));
    else if (d.equip) {
      if (!menu.equip()) return;
      persist();
      menu.renderMenu();
      toast('ЭКИПИРОВКА ОБНОВЛЕНА');
    } else if (d.quality) {
      profile.quality = profile.quality === 'low' ? 'auto' : profile.quality === 'auto' ? 'ultra' : 'low';
      persist();
      engine?.quality();
      menu.renderMenu();
    } else if (d.sound) {
      profile.sound = !profile.sound;
      audio.sync();
      persist();
      menu.renderMenu();
    } else if (d.perk && run && applyPerk(run, d.perk)) {
      transition('game');
      closeDialog();
      updateHUD(run);
      toast('ВОЛНА ' + run.wave);
      audio.play('highUp', 0.36, 0.9, 0, true);
    } else if (d.action === 'resume') resume();
    else if (d.action === 'finish') finish(false);
    else if (d.action === 'retry') start(run.mode === 'expedition' ? expeditionId(run.sector) : run.mode);
    else if (d.action === 'home') home();
    else if (d.action === 'close') closeDialog();
    else if (b.id === 'pause') pause();
  }
  function unlock(e) {
    if (e.isTrusted && !document.hidden && !contextLost) audio.unlock();
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (status !== 'pause' || e.code === 'Escape') unlock(e);
    },
    true,
  );
  document.addEventListener(
    'pointerup',
    (e) => {
      if (status === 'game' || status === 'menu') unlock(e);
    },
    true,
  );
  document.addEventListener('visibilitychange', () => audio.block(document.hidden || contextLost));
  window.addEventListener('pagehide', () => {
    pause();
    audio.block(true);
  });
  window.addEventListener('pageshow', () => audio.block(document.hidden || contextLost));
  document.addEventListener('input', (e) => {
    const key = e.target.dataset.volume;
    if (status !== 'menu' || !Object.hasOwn(profile.volume, key)) return;
    profile.volume[key] = Number(e.target.value);
    e.target.nextElementSibling.textContent = e.target.value + '%';
    unlock(e);
    audio.sync();
  });
  document.addEventListener('change', (e) => {
    if (status === 'menu' && Object.hasOwn(profile.volume, e.target.dataset.volume)) {
      persist();
      audio.play('rollover2', 0.4, 1, 0, true);
    }
    if (!contextLost && status === 'menu' && e.target.id === 'hqUnit') menu.handleHQ('unit', e.target.value);
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (contextLost || !b || b.disabled) return;
    try {
      unlock(e);
      handleButton(b);
      if (b.dataset.sound) unlock(e);
      if (status === 'menu' && !b.dataset.page) {
        const id = b.dataset.hq;
        const cue =
          id === 'work' || id === 'learn'
            ? 'powerUp2'
            : b.dataset.equip || id === 'apply'
              ? 'metalLatch'
              : b.dataset.select !== undefined
                ? 'rollover2'
                : 'switch5';
        audio.play(cue, 0.29, 1, 0, true);
      }
    } catch (err) {
      console.error(err);
      toast('Ошибка: ' + err.message);
    }
  });

  function showReady() {
    $('boot').textContent = '0.9 · 3D ГОТОВ';
    $('boot').classList.remove('error');
  }
  function setContextLost(lost) {
    contextLost = lost;
    audio.block(lost || document.hidden);
    for (const id of ['menu', 'hud', 'overlay']) $(id).toggleAttribute('inert', lost);
    clearTimeout(restoreTimer);
    last = null;
    clock.reset();
    if (!lost) {
      showReady();
      return;
    }
    pause();
    controls.reset();
    $('boot').textContent = 'Восстанавливаем 3D… Игра приостановлена.';
    $('boot').classList.add('error');
    restoreTimer = setTimeout(() => {
      $('boot').textContent =
        'WebGL недоступен. Если изображение не вернётся, перезагрузите страницу. Текущий заход будет потерян.';
    }, 12000);
  }
  function restore() {
    try {
      engine.quality();
      engine.render(run, performance.now() / 1000, 0);
      updateHUD(run);
      setContextLost(false);
    } catch (err) {
      console.error(err);
      setContextLost(true);
    }
  }

  function simulate(dt) {
    const before = run.core;
    step(run, dt, controls.consume());
    if (before > 30 && run.core <= 30) toast('Реактор · низкий заряд');
    audio.tick();
    if (run.notice) {
      toast(run.notice);
      run.notice = '';
    }
    uiTime += dt;
    if (uiTime > 0.1 || run.phase !== 'combat') {
      uiTime = 0;
      updateHUD(run);
    }
    if (run.phase === 'choice') {
      transition('choice');
      dialog(
        'Новый рассвет',
        '<p>Выбери режим источника. Оба исхода открывают свободное исследование. Решение можно изменить при повторе миссии.</p>' +
          Object.values(endings)
            .map((e) => '<p><b>' + e.name + '</b> · ' + e.text + '</p>')
            .join(''),
        Object.entries(endings).map(([id, e]) => [id, e.name, true]),
      );
    }
    if (run.phase === 'upgrade') upgrades();
    if (run.phase === 'done') finish(run.result);
    return status === 'game';
  }
  let lastDraw = -Infinity;
  function frame(now) {
    requestAnimationFrame(frame);
    if (contextLost || document.hidden) return;
    const elapsed = last === null ? STEP : Math.max(0, (now - last) / 1000);
    last = now;
    try {
      if (status === 'game') {
        engine?.adapt(elapsed);
        clock.advance(elapsed, simulate);
      }
      // Full-rate gameplay. Limit the idle hangar and skip the opaque headquarters lists.
      if (status === 'game' || now <= lastDraw || now - lastDraw >= 1000 / 30 - 0.1) {
        if (status !== 'menu' || !menu.staticPanel()) {
          engine?.render(run, now / 1000, Math.min(0.06, elapsed));
          lastDraw = now;
        }
      }
      updateToast(now);
    } catch (e) {
      if (engine?.renderer.getContext().isContextLost()) {
        setContextLost(true);
        return;
      }
      console.error(e);
      pause();
      $('boot').textContent = 'Ошибка 3D: ' + e.message;
      $('boot').classList.add('error');
      engine = null;
    }
  }
  menu.refresh();
  requestAnimationFrame(frame);
  return {
    profile,
    menu,
    controls,
    start,
    home,
    pause,
    resume,
    get run() {
      return run;
    },
    get status() {
      return status;
    },
    get engine() {
      return engine;
    },
    attachRenderer(factory) {
      engine = factory({
        host: $('world'),
        getPreview: menu.getPreview,
        getEffects: () => profile.effects,
        getWeather: () => profile.weather,
        getReduced: () => profile.reducedEffects,
        getQuality: () => profile.quality,
        onLost: () => setContextLost(true),
        onRestored: restore,
      });
      showReady();
    },
  };
}
