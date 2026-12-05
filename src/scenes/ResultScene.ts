import Phaser from 'phaser';
import { sfx } from '../audio/sfxSynth';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/balance';
import { GameResultData } from './GameScene';

export class ResultScene extends Phaser.Scene {
  constructor() {
    super('ResultScene');
  }

  public create(data: GameResultData): void {
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_sky');
    this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT - 54, GAME_WIDTH, 80, 'bg_forest');
    this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT - 22, GAME_WIDTH, 44, 'bg_rooftops');

    const card = this.add.graphics();
    card.fillStyle(0x060b18, 0.88);
    card.fillRoundedRect(48, 22, GAME_WIDTH - 96, 224, 6);
    card.lineStyle(2, data.victory ? 0x5dff6b : 0xff2e4c, 0.9);
    card.strokeRoundedRect(48, 22, GAME_WIDTH - 96, 224, 6);

    const headline = data.victory ? '¡NAVIDAD CANCELADA!' : '¡MISIÓN FALLIDA!';
    this.add
      .text(GAME_WIDTH / 2, 48, headline, {
        fontFamily: 'Courier New, monospace',
        fontSize: '22px',
        fontStyle: 'bold',
        color: data.victory ? '#5dff6b' : '#ff3b5c',
        stroke: '#050814',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 74, data.reason, {
        fontFamily: 'Courier New, monospace',
        fontSize: '9.5px',
        color: '#ffe047',
      })
      .setOrigin(0.5);

    const rank =
      data.victory && data.score >= 7500
        ? 'S (GRINCH SUPREMO)'
        : data.victory && data.score >= 5500
          ? 'A (TERROR DEL POLO NORTE)'
          : data.victory
            ? 'B (SABOTEADOR INVERNAL)'
            : 'C (CONGELADO EN EL INTENTO)';

    const stats = [
      `PUNTUACIÓN TOTAL     : ${data.score}`,
      `RANGO                : ${rank}`,
      `RENOS DERRIBADOS     : ${data.reindeerDown} / 5`,
      `REGALOS DESTRUIDOS   : ${data.giftsBroken} / 8`,
      `ATAQUES DEVUELTOS    : ${data.reflectedCount}`,
      `TIEMPO DE VUELO      : ${data.elapsedSec}s`,
    ].join('\n');

    this.add
      .text(GAME_WIDTH / 2, 138, stats, {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        color: '#dcebff',
        lineSpacing: 5,
      })
      .setOrigin(0.5);

    const retryBtn = this.add
      .text(GAME_WIDTH / 2, 206, '[ ENTER / R / CLIC : REINTENTAR PERSECUCIÓN ]', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: data.victory ? '#227a34' : '#b81d33',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const menuBtn = this.add
      .text(GAME_WIDTH / 2, 230, 'Pulsa [ESC] para volver al menú', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        color: '#8eb3db',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const restart = () => {
      sfx.playPickup();
      this.scene.start('GameScene');
    };
    retryBtn.on('pointerdown', restart);
    menuBtn.on('pointerdown', () => this.scene.start('TitleScene'));

    this.input.keyboard?.once('keydown-ENTER', restart);
    this.input.keyboard?.once('keydown-SPACE', restart);
    this.input.keyboard?.once('keydown-R', restart);
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('TitleScene'));
  }
}
