import Phaser from 'phaser';
import { BALANCE, GAME_HEIGHT, GAME_WIDTH } from '../config/balance';
import { Player } from '../entities/Player';
import { SantaConvoy } from '../entities/SantaConvoy';

export class HudOverlay {
  private gfx: Phaser.GameObjects.Graphics;
  private hpText: Phaser.GameObjects.Text;
  private distText: Phaser.GameObjects.Text;
  private santaText: Phaser.GameObjects.Text;
  private weaponText: Phaser.GameObjects.Text;
  private alertText: Phaser.GameObjects.Text;
  private offscreenText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setDepth(50);

    const style = {
      fontFamily: 'Courier New, monospace',
      fontSize: '9px',
      color: '#f4f8ff',
      stroke: '#050814',
      strokeThickness: 2,
    };

    this.hpText = scene.add.text(8, 5, '', style).setDepth(51);
    this.distText = scene.add
      .text(GAME_WIDTH / 2, 5, '', { ...style, color: '#ffe047', fontStyle: 'bold' })
      .setOrigin(0.5, 0)
      .setDepth(51);
    this.santaText = scene.add
      .text(GAME_WIDTH - 8, 5, '', { ...style, align: 'right' })
      .setOrigin(1, 0)
      .setDepth(51);

    this.weaponText = scene.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 13, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        color: '#dcebff',
        stroke: '#050814',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0)
      .setDepth(51);

    this.alertText = scene.add
      .text(GAME_WIDTH / 2, 29, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ff3b5c',
        stroke: '#050814',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0)
      .setDepth(51);

    this.offscreenText = scene.add
      .text(GAME_WIDTH - 10, 120, '', {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffe047',
        backgroundColor: '#8f1124',
        padding: { x: 3, y: 2 },
      })
      .setOrigin(1, 0.5)
      .setDepth(52)
      .setVisible(false);
  }

  public update(
    now: number,
    player: Player,
    convoy: SantaConvoy,
    distanceMeters: number,
    boosterCount: number,
    score: number
  ): void {
    this.gfx.clear();

    // Top translucent bar backdrop
    this.gfx.fillStyle(0x050814, 0.68);
    this.gfx.fillRect(0, 0, GAME_WIDTH, 26);

    // 1. Player HP & Turbo Bars (Left)
    const hpRatio = player.hp / BALANCE.player.maxHp;
    const stamRatio = player.stamina / BALANCE.player.maxStamina;
    this.hpText.setText(`VIDA ${Math.ceil(player.hp)}${player.isSlowed(now) ? ' [LUCES!]' : ''}`);

    this.drawBar(8, 16, 76, 4, hpRatio, hpRatio < 0.3 ? 0xff2e4c : 0x58e84c);
    this.drawBar(8, 21, 76, 3, stamRatio, 0x2ce8f5);

    // 2. Escape Distance Gauge (Center)
    const distRatio = Phaser.Math.Clamp(
      (distanceMeters - BALANCE.pursuit.minDistance) /
        (BALANCE.pursuit.maxEscapeDistance - BALANCE.pursuit.minDistance),
      0,
      1
    );
    const danger = distanceMeters >= 210;
    this.distText.setColor(danger ? '#ff425e' : '#ffe047');
    this.distText.setText(`DISTANCIA: ${Math.round(distanceMeters)}m / ${BALANCE.pursuit.maxEscapeDistance}m`);

    const gaugeX = GAME_WIDTH / 2 - 68;
    this.drawBar(gaugeX, 17, 136, 5, distRatio, danger ? 0xff2947 : 0xffe047);
    // Sleigh marker pip on gauge
    this.gfx.fillStyle(0xffffff, 1);
    this.gfx.fillRect(gaugeX + distRatio * 134, 15, 3, 9);

    // 3. Santa HP + Reindeer/Gift counters (Right)
    const santaRatio = convoy.santaHp / BALANCE.convoy.santaMaxHp;
    const deerAlive = convoy.getTotalAliveReindeer();
    const giftsAlive = convoy.getAliveGiftCount();
    this.santaText.setText(`SANTA  R:${deerAlive}/5 G:${giftsAlive}/8  PTS:${score}`);
    this.drawBar(GAME_WIDTH - 108, 17, 100, 5, santaRatio, 0xe8293f);

    // 4. Bottom Weapon & Cooldown Strip
    const w1 = player.activeWeapon === 'snowball' ? '[1:NIEVE S/M/L*]' : ' 1:Nieve ';
    const w2 = player.activeWeapon === 'carrot' ? '[2:ZANAHORIA*]' : ' 2:Zanahoria ';
    const smReady = player.getSnowmanCooldownRatio(now) >= 1 ? 'LISTO' : '...';
    const w3 =
      player.activeWeapon === 'snowman'
        ? `[3:MUÑECO(${smReady})*]`
        : ` 3:Muñeco(${smReady}) `;
    const shReady = player.getShovelCooldownRatio(now) >= 1 ? 'LISTA' : 'RECARGA';
    this.weaponText.setText(`${w1} ${w2} ${w3}  |  [F/CLIC DER] PALA:${shReady}`);

    // 5. Dynamic Warnings (Escape / Booster Elves / Rudolph Laser)
    const warnings: string[] = [];
    if (danger && Math.floor(now / 220) % 2 === 0) {
      warnings.push('¡SANTA SE ESCAPA! USA [SHIFT] TURBO');
    } else if (boosterCount > 0) {
      warnings.push(`¡${boosterCount} DUENDE(S) IMPULSOR ACELERANDO EL TRINEO!`);
    } else if (convoy.laserState === 'warn') {
      warnings.push('¡CUIDADO: NARIZ LÁSER DE RODOLFO!');
    }
    this.alertText.setText(warnings.join(' '));

    // 6. Off-screen Right Target Indicator when Santa pulls beyond visible screen!
    if (convoy.sleighX > GAME_WIDTH - 8) {
      this.offscreenText.setVisible(true);
      this.offscreenText.setPosition(
        GAME_WIDTH - 6,
        Phaser.Math.Clamp(convoy.sleighY, 36, GAME_HEIGHT - 36)
      );
      this.offscreenText.setText(`SANTA ${Math.round(distanceMeters)}m ►`);
    } else {
      this.offscreenText.setVisible(false);
    }
  }

  private drawBar(
    x: number,
    y: number,
    w: number,
    h: number,
    ratio: number,
    fillColor: number
  ): void {
    this.gfx.fillStyle(0x182238, 0.95);
    this.gfx.fillRect(x, y, w, h);
    this.gfx.fillStyle(fillColor, 1);
    this.gfx.fillRect(x, y, Math.max(0, Math.round(w * Phaser.Math.Clamp(ratio, 0, 1))), h);
  }
}
