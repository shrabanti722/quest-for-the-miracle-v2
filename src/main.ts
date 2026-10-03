import Phaser from 'phaser';
import './ui/overlay.css';
import { audio } from './audio/AudioDirector';
import { assetReport } from './core/Assets';
import { detectTier } from './core/DeviceTier';
import { gameState, SCENE_FOR_WORLD } from './core/GameState';
import { JOURNEY } from './data/chapters';
import { LINES } from './data/lines';
import { save } from './core/Save';
import { services } from './core/services';
import { settings } from './core/Settings';
import { startOptions } from './core/startup';
import { currentScene } from './core/WorldScene';
import { BootScene } from './scenes/BootScene';
import { ClearingScene } from './scenes/ClearingScene';
import { ForestScene } from './scenes/ForestScene';
import { LakeScene } from './scenes/LakeScene';
import { MountainScene } from './scenes/MountainScene';
import { SkyScene } from './scenes/SkyScene';
import { ValleyScene } from './scenes/ValleyScene';
import { meditationUrl, openMeditation } from './services/meditation';
import { Overlay } from './ui/Overlay';
import { TouchControls } from './ui/TouchControls';

const params = gameState.params;
gameState.debug = params.has('debug') && params.get('debug') !== '0';
const tier = detectTier(params);
gameState.tier = tier;

const overlay = new Overlay(document.getElementById('ui')!);
overlay.isTouch = tier.isTouch;
services.overlay = overlay;
services.touch = new TouchControls(document.getElementById('game')!, document.getElementById('ui')!, tier.isTouch);

const syncMotionClass = () => document.documentElement.classList.toggle('reduce-motion', settings.data.reducedMotion);
syncMotionClass();
settings.onChange(syncMotionClass);

const Q = tier.Q;
const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: 'game',
  width: Math.round(1280 * Q),
  height: Math.round(720 * Q),
  backgroundColor: '#0d1748',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, pixelArt: false, roundPixels: false, powerPreference: 'high-performance' },
  input: { keyboard: true, mouse: false, touch: false, gamepad: false },
  audio: { noAudio: true },
  banner: false,
  scene: [BootScene, ForestScene, LakeScene, MountainScene, ValleyScene, SkyScene, ClearingScene],
});

// ---------------------------------------------------------------- start screen
const opts = startOptions();
overlay.setStartOptions(opts.hasSave, opts.chapterName, (mode) => {
  gameState.begun = true;
  void audio.unlock(); // inside the click gesture (mobile autoplay policy)
  if (tier.isTouch) document.documentElement.requestFullscreen?.().catch(() => {});
  const scene = currentScene();
  if (mode === 'new' && opts.hasSave) {
    // Begin anew: forget the save and start again at the forest trailhead
    save.reset();
    gameState.warm = false;
    overlay.veilNow();
    overlay.hideStart();
    if (scene) scene.scene.start(SCENE_FOR_WORLD[JOURNEY[0]], {});
    return;
  }
  overlay.hideStart();
  scene?.begin();
});

// ---------------------------------------------------------------- pause, help, restart, exit, background
overlay.hooks = {
  pauseChanged(paused) {
    const s = currentScene();
    if (paused) {
      s?.pauseGame();
      audio.pause();
    } else {
      s?.resumeGame();
      audio.resume();
    }
  },
  help() {
    currentScene()?.help();
  },
  restartChapter() {
    currentScene()?.restartChapter();
  },
  exit() {
    void overlay.veilIn(1200).then(() => window.location.assign(window.location.pathname));
  },
  resumeFromBackground() {
    currentScene()?.resumeGame();
    audio.resume();
  },
};

document.addEventListener('visibilitychange', () => {
  if (!overlay.playing) return;
  if (document.hidden) {
    currentScene()?.pauseGame();
    audio.pause();
  } else if (!overlay.paused) overlay.showResumeScreen();
});

// Back from the meditation while the game is still open (host app event).
window.addEventListener('miracle:return', () => {
  const s = currentScene();
  save.setAfter(true);
  gameState.warm = true;
  if (s && s.world === 'clearing') s.scene.start('Clearing', { warm: true });
});

// Dev / test hooks.
(window as unknown as { __quest: unknown }).__quest = {
  game,
  tier,
  gameState,
  save,
  assetReport,
  audio,
  overlay,
  meditation: { url: meditationUrl, open: openMeditation },
  test: {
    /** The ending-style choice wired to the meditation service (try ?meditation=fail). */
    choice(): void {
      const begin = (): void => {
        void openMeditation().then((r) => {
          if (r === 'placeholder') void overlay.veilOut(1500);
          if (r === 'failed')
            overlay.choice(LINES.meditationFailed, [
              { label: LINES.tryAgain, icon: 'retry', onClick: begin },
              { label: LINES.stayInClearing, icon: 'leaf', onClick: () => {} },
            ]);
        });
      };
      overlay.choice(LINES.invitation, [
        { label: LINES.beginMeditation, icon: 'lotus', onClick: begin },
        { label: LINES.stayInClearing, icon: 'leaf', onClick: () => {} },
      ]);
    },
  },
  scene: () => currentScene(),
};

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
