import Phaser from 'phaser';
import { generateAllPixelTextures } from '../gfx/pixelArtFactory';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public create(): void {
    generateAllPixelTextures(this);
    this.scene.start('TitleScene');
  }
}
