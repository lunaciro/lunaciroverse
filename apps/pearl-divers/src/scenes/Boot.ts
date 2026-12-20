import Phaser from 'phaser';
import { generateAllTextures } from '../sprites';
import { generateEventTextures } from '../eventart';
import { generateShopTextures } from '../shopart';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }
  create(): void {
    generateAllTextures(this);
    generateEventTextures(this);
    generateShopTextures(this);
    this.scene.start('Title');
  }
}
