/** Loads shared textures (traveller, props, particles) and starts the first world. */
import Phaser from 'phaser';
import { loadShared } from '../core/Assets';
import { gameState, SCENE_FOR_WORLD, tier, type WorldKey } from '../core/GameState';
import { RipplePipeline } from '../core/RipplePipeline';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const r = this.game.renderer;
    if (r instanceof Phaser.Renderer.WebGL.WebGLRenderer) r.pipelines.addPostPipeline('Ripple', RipplePipeline);
    void loadShared(this.textures, tier().Q).then(() => {
      const want = gameState.params.get('scene') as WorldKey | null;
      const world: WorldKey = want && want in SCENE_FOR_WORLD ? want : 'forest';
      if (world === 'clearing' && gameState.params.get('warm') === '1') gameState.warm = true;
      this.scene.start(SCENE_FOR_WORLD[world], { warm: gameState.warm });
    });
  }
}
