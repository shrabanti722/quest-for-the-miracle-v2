/**
 * Loads shared textures (traveller, props, particles) and starts the first world:
 * `?scene=<world>` (dev), `?return=clearing` (back from meditation), the saved
 * chapter (Continue) or the first chapter (the forest).
 */
import Phaser from 'phaser';
import { loadShared } from '../core/Assets';
import { gameState, SCENE_FOR_WORLD, tier } from '../core/GameState';
import { RipplePipeline } from '../core/RipplePipeline';
import { firstWorld } from '../core/startup';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const r = this.game.renderer;
    if (r instanceof Phaser.Renderer.WebGL.WebGLRenderer) r.pipelines.addPostPipeline('Ripple', RipplePipeline);
    void loadShared(this.textures, tier().Q).then(() => {
      const world = firstWorld();
      this.scene.start(SCENE_FOR_WORLD[world], { warm: gameState.warm });
    });
  }
}
