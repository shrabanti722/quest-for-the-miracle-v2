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
import { viewport } from './core/Viewport';
import { currentScene } from './core/WorldScene';
import { BootScene } from './scenes/BootScene';
import { ClearingScene } from './scenes/ClearingScene';
import { ForestScene } from './scenes/ForestScene';
import { LakeScene } from './scenes/LakeScene';
import { MountainScene } from './scenes/MountainScene';
import { SkyScene } from './scenes/SkyScene';
import { ValleyScene } from './scenes/ValleyScene';
import { initAnalytics, track } from './services/analytics';
import { meditationUrl, openMeditation } from './services/meditation';
import { Overlay } from './ui/Overlay';
import { TouchControls } from './ui/TouchControls';

const params = gameState.params;
gameState.debug = params.has('debug') && params.get('debug') !== '0';
const tier = detectTier(params);
gameState.tier = tier;
initAnalytics();

// the app frame fills the visible screen (turned 90° on a portrait phone) before anything is laid out
viewport.init(document.getElementById('app')!, tier.isTouch, params);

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
  // the design screen is 720 px tall and as wide as the screen's aspect (viewport.SW); the canvas
  // is sized and placed by fitCanvas() below, not by Phaser's scale manager
  width: Math.round(viewport.SW * Q),
  height: Math.round(720 * Q),
  backgroundColor: '#0d1748',
  scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER, expandParent: false },
  render: { antialias: true, pixelArt: false, roundPixels: false, powerPreference: 'high-performance' },
  input: { keyboard: true, mouse: false, touch: false, gamepad: false },
  audio: { noAudio: true },
  banner: false,
  scene: [BootScene, ForestScene, LakeScene, MountainScene, ValleyScene, SkyScene, ClearingScene],
});

/** Match the canvas to the screen: game size SW·Q × 720·Q, CSS box = viewport.canvas (app-local). */
function fitCanvas(): void {
  const c = game.canvas;
  if (!c) return;
  const W = Math.round(viewport.SW * Q);
  const H = Math.round(720 * Q);
  if (game.scale.width !== W || game.scale.height !== H) game.scale.resize(W, H);
  const r = viewport.canvas;
  const s = c.style;
  s.position = 'absolute';
  s.left = `${r.x}px`;
  s.top = `${r.y}px`;
  s.width = `${r.w}px`;
  s.height = `${r.h}px`;
}
game.events.once(Phaser.Core.Events.READY, fitCanvas);
viewport.onChange(fitCanvas);

// ---------------------------------------------------------------- immersive (phones)
const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
const installed =
  window.matchMedia?.('(display-mode: fullscreen)').matches ||
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as unknown as { standalone?: boolean }).standalone === true;
const lockLandscape = (): void => {
  const o = screen.orientation as unknown as { lock?: (o: string) => Promise<void> } | undefined;
  o?.lock?.('landscape').catch(() => {});
};
/** Android Chrome: full screen + landscape lock (inside a tap). iPhone Safari has no Fullscreen API for pages. */
function goImmersive(): void {
  if (!tier.isTouch || !coarse || installed) return;
  if (document.fullscreenElement) return;
  const de = document.documentElement;
  if (!de.requestFullscreen) return;
  de.requestFullscreen({ navigationUI: 'hide' }).then(lockLandscape, () => {});
}
// re-enter full screen on a later tap if the player left it (not on the start screen: Begin does it)
document.getElementById('app')!.addEventListener('pointerup', () => {
  if (gameState.begun && !overlay.startVisible) goImmersive();
});

// iOS Safari (not the installed app): a one-time, dismissible tip on the start screen only
const ua = navigator.userAgent;
const iOS = /iPhone|iPod|iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const iosSafari = iOS && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
const TIP_KEY = 'quest.iosTipSeen';
let tipSeen = false;
try {
  tipSeen = localStorage.getItem(TIP_KEY) === '1';
} catch {
  /* private mode */
}
const markTipSeen = (): void => {
  try {
    localStorage.setItem(TIP_KEY, '1');
  } catch {
    /* private mode */
  }
};
if ((iosSafari && !installed && !tipSeen) || params.get('iostip') === '1') overlay.startTip(LINES.iosFullscreenTip, markTipSeen);

// ---------------------------------------------------------------- start screen
const opts = startOptions();
overlay.setStartOptions(opts.hasSave, opts.chapterName, (mode) => {
  gameState.begun = true;
  void audio.unlock(); // inside the click gesture (mobile autoplay policy)
  goImmersive();
  markTipSeen(); // the tip is shown once
  track('game_start', { mode: opts.hasSave ? mode : 'first', chapter: opts.hasSave && mode !== 'new' ? save.data.chapter : JOURNEY[0] });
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
  viewport,
  touch: services.touch,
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
      overlay.choice(null, [{ label: LINES.beginMeditation, icon: 'lotus', onClick: begin }]);
    },
  },
  scene: () => currentScene(),
};

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
