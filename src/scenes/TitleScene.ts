import Phaser from 'phaser';
import { sfx } from '../audio/sfxSynth';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/balance';

export class TitleScene extends Phaser.Scene {
  private mountains!: Phaser.GameObjects.TileSprite;
  private forest!: Phaser.GameObjects.TileSprite;
  private rooftops!: Phaser.GameObjects.TileSprite;
  private heroPreview!: Phaser.GameObjects.Sprite;
  private sleighPreview!: Phaser.GameObjects.Sprite;
  private rudolphPreview!: Phaser.GameObjects.Sprite;

  constructor() {
    super('TitleScene');
  }

  public create(): void {
    sfx.stopMusic();

    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_sky');
    this.mountains = this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT - 82, GAME_WIDTH, 120, 'bg_mountains');
    this.forest = this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT - 54, GAME_WIDTH, 80, 'bg_forest');
    this.rooftops = this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT - 22, GAME_WIDTH, 44, 'bg_rooftops');

    // Falling pixel snow
    this.add.particles(0, 0, 'px', {
      x: { min: 0, max: GAME_WIDTH + 60 },
      y: -6,
      lifespan: 3500,
      speedX: { min: -95, max: -45 },
      speedY: { min: 45, max: 90 },
      scale: { min: 0.5, max: 1 },
      alpha: { start: 0.85, end: 0.2 },
      quantity: 2,
      frequency: 55,
    });

    // Animated chase silhouette in background
    this.heroPreview = this.add.sprite(115, 96, 'player_0').setScale(1.5);
    this.sleighPreview = this.add.sprite(332, 92, 'sleigh_hull').setScale(1.2);
    this.add.sprite(340, 78, 'santa_0').setScale(1.2).setName('santaPrev');
    this.rudolphPreview = this.add.sprite(395, 92, 'rudolph_0').setScale(1.2);

    // Dark translucent card for crisp readability
    const panel = this.add.graphics();
    panel.fillStyle(0x060b18, 0.82);
    panel.fillRoundedRect(34, 14, GAME_WIDTH - 68, 238, 6);
    panel.lineStyle(1, 0x2ce8f5, 0.7);
    panel.strokeRoundedRect(34, 14, GAME_WIDTH - 68, 238, 6);

    this.add
      .text(GAME_WIDTH / 2, 36, 'OPERACION ANTI-NAVIDAD', {
        fontFamily: 'Courier New, monospace',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#5dff6b',
        stroke: '#09140d',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 56, '¡DERRIBA A SANTA, SUS RENOS Y REGALOS ANTES DE QUE ESCAPE!', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        color: '#ffe047',
      })
      .setOrigin(0.5);

    const controlsText = [
      'WASD / FLECHAS : Volar y esquivar proyectiles navideños',
      'ESPACIO / CLIC : Disparar (Mantén en [1] para Bola Gigante)',
      '1 / 2 / 3 o Q  : [1] Nieve S/M/L  [2] Zanahorias  [3] Muñeco Bomba',
      'F / CLIC DER   : Pala de Nieve (¡DEVUELVE ataques y corta luces!)',
      'SHIFT (Mantén) : Turbo Criogénico (Recorta distancia de fuga)',
      'E o C          : Tonel Evasivo    |   M : Silenciar audio',
    ].join('\n');

    this.add
      .text(GAME_WIDTH / 2, 134, controlsText, {
        fontFamily: 'Courier New, monospace',
        fontSize: '9.5px',
        color: '#dcebff',
        lineSpacing: 5,
        align: 'left',
      })
      .setOrigin(0.5);

    const tips = 'TIP: Derriba RENOS e IMPULSORES para frenar su huida. Rompe REGALOS para botín.';
    this.add
      .text(GAME_WIDTH / 2, 198, tips, {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        color: '#71b8ff',
      })
      .setOrigin(0.5);

    const startBtn = this.add
      .text(GAME_WIDTH / 2, 228, '[ PULSA ENTER / ESPACIO O HAZ CLIC PARA JUGAR ]', {
        fontFamily: 'Courier New, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#b81d33',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    this.tweens.add({
      targets: startBtn,
      alpha: 0.45,
      duration: 550,
      yoyo: true,
      repeat: -1,
    });

    const launchGame = () => {
      sfx.unlock();
      sfx.playPickup();
      this.scene.start('GameScene');
    };

    startBtn.on('pointerdown', launchGame);
    this.input.keyboard?.once('keydown-ENTER', launchGame);
    this.input.keyboard?.once('keydown-SPACE', launchGame);
  }

  public update(time: number, delta: number): void {
    const dt = delta * 0.001;
    this.mountains.tilePositionX += 18 * dt;
    this.forest.tilePositionX += 52 * dt;
    this.rooftops.tilePositionX += 125 * dt;

    this.heroPreview.y = 96 + Math.sin(time * 0.005) * 6;
    this.sleighPreview.y = 92 + Math.cos(time * 0.004) * 6;
    this.rudolphPreview.y = 92 + Math.sin(time * 0.006) * 7;
  }
}
