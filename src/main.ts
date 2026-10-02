import Phaser from 'phaser';
import './ui/overlay.css';
import { audio } from './audio/AudioDirector';
import { assetReport } from './core/Assets';
import { detectTier } from './core/DeviceTier';
import { gameState } from './core/GameState';
import { services } from './core/services';
import { currentScene } from './core/WorldScene';
import { BootScene } from './scenes/BootScene';
import { ClearingScene } from './scenes/ClearingScene';
import { ForestScene } from './scenes/ForestScene';
import { LakeScene } from './scenes/LakeScene';
import { MountainScene } from './scenes/MountainScene';
import { SkyScene } from './scenes/SkyScene';
import { ValleyScene } from './scenes/ValleyScene';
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

const Q = tier.Q;
const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: 'game',
  width: Math.round(1280 * Q),
  height: Math.round(720 * Q),
  backgroundColor: '#efe7fa',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, pixelArt: false, roundPixels: false, powerPreference: 'high-performance' },
  input: { keyboard: true, mouse: false, touch: false, gamepad: false },
  audio: { noAudio: true },
  banner: false,
  scene: [BootScene, ForestScene, LakeScene, MountainScene, ValleyScene, SkyScene, ClearingScene],
});

overlay.onBegin(() => {
  gameState.begun = true;
  void audio.unlock(); // inside the click gesture (mobile autoplay policy)
  overlay.hideStart();
  if (tier.isTouch) document.documentElement.requestFullscreen?.().catch(() => {});
  currentScene()?.begin();
});

// Dev / test hooks.
(window as unknown as { __quest: unknown }).__quest = {
  game,
  tier,
  gameState,
  assetReport,
  audio,
  scene: () => currentScene(),
};

// The meditation handoff is a stub: log it so integrators can see it fire.
window.addEventListener('miracle:handoff', () => console.info('[quest] miracle:handoff dispatched'));

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
