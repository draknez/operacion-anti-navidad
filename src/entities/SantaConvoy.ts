import Phaser from 'phaser';
import { sfx } from '../audio/sfxSynth';
import { BALANCE, GAME_HEIGHT, GAME_WIDTH } from '../config/balance';
import { ProjectileManager } from './Projectiles';

export interface ReindeerNode {
  sprite: Phaser.Physics.Arcade.Sprite;
  isRudolph: boolean;
  hp: number;
  maxHp: number;
  alive: boolean;
  offsetX: number;
  offsetY: number;
  stunnedUntil: number;
}

export interface GiftNode {
  sprite: Phaser.Physics.Arcade.Sprite;
  hp: number;
  alive: boolean;
  offsetX: number;
  offsetY: number;
}

export class SantaConvoy {
  public sleighSprite: Phaser.Physics.Arcade.Sprite;
  public santaSprite: Phaser.GameObjects.Sprite;
  public reindeerGroup: Phaser.Physics.Arcade.Group;
  public giftGroup: Phaser.Physics.Arcade.Group;

  public reindeer: ReindeerNode[] = [];
  public gifts: GiftNode[] = [];
  public santaHp: number = BALANCE.convoy.santaMaxHp;
  public sleighX = 310;
  public sleighY = 125;

  // Rudolph Laser Hazard
  public laserState: 'idle' | 'warn' | 'firing' = 'idle';
  public laserBeamY = 0;

  private scene: Phaser.Scene;
  private projectiles: ProjectileManager;
  private reinsGraphics: Phaser.GameObjects.Graphics;
  private laserGraphics: Phaser.GameObjects.Graphics;

  private targetY = 125;
  private weaveTimer = 0;
  private dodgeCooldownUntil = 0;
  private stunnedUntil = 0;
  private attackTimer = 1400;
  private laserTimer = 6500;
  private laserStateUntil = 0;
  private animTimer = 0;
  private animFrame = 0;

  constructor(scene: Phaser.Scene, projectiles: ProjectileManager) {
    this.scene = scene;
    this.projectiles = projectiles;

    this.reinsGraphics = scene.add.graphics().setDepth(13);
    this.laserGraphics = scene.add.graphics().setDepth(24);

    // Sleigh Hull (main Santa hitbox)
    this.sleighSprite = scene.physics.add.sprite(this.sleighX, this.sleighY, 'sleigh_hull');
    this.sleighSprite.setDepth(15);
    const sleighBody = this.sleighSprite.body as Phaser.Physics.Arcade.Body;
    sleighBody.setAllowGravity(false);
    sleighBody.setSize(40, 18);

    // Santa sitting inside sleigh
    this.santaSprite = scene.add.sprite(this.sleighX + 6, this.sleighY - 10, 'santa_0');
    this.santaSprite.setDepth(16);

    // Destructible Gift Pile stacked on back/mid of sleigh
    this.giftGroup = scene.physics.add.group();
    const giftOffsets = [
      { x: -15, y: -9 },
      { x: -7, y: -9 },
      { x: -19, y: -16 },
      { x: -11, y: -16 },
      { x: -3, y: -15 },
      { x: -15, y: -23 },
      { x: -7, y: -23 },
      { x: -11, y: -29 },
    ];
    giftOffsets.forEach((off, idx) => {
      const tex = `gift_${idx % 3}`;
      const gs = this.giftGroup.create(
        this.sleighX + off.x,
        this.sleighY + off.y,
        tex
      ) as Phaser.Physics.Arcade.Sprite;
      gs.setDepth(16);
      const gb = gs.body as Phaser.Physics.Arcade.Body;
      gb.setAllowGravity(false);
      gb.setSize(10, 10);

      const node: GiftNode = {
        sprite: gs,
        hp: BALANCE.convoy.giftHp,
        alive: true,
        offsetX: off.x,
        offsetY: off.y,
      };
      gs.setData('giftNode', node);
      this.gifts.push(node);
    });

    // Articulated Reindeer Formation (2 pairs + Rudolph at front tip!)
    this.reindeerGroup = scene.physics.add.group();
    const formation = [
      { x: 42, y: -13, rudolph: false },
      { x: 42, y: 13, rudolph: false },
      { x: 76, y: -15, rudolph: false },
      { x: 76, y: 15, rudolph: false },
      { x: 110, y: 0, rudolph: true },
    ];

    formation.forEach((f) => {
      const tex = f.rudolph ? 'rudolph_0' : 'reindeer_0';
      const rs = this.reindeerGroup.create(
        this.sleighX + f.x,
        this.sleighY + f.y,
        tex
      ) as Phaser.Physics.Arcade.Sprite;
      rs.setDepth(15);
      const rb = rs.body as Phaser.Physics.Arcade.Body;
      rb.setAllowGravity(false);
      rb.setSize(20, 13);

      const maxHp = f.rudolph ? BALANCE.convoy.rudolphHp : BALANCE.convoy.reindeerHp;
      const node: ReindeerNode = {
        sprite: rs,
        isRudolph: f.rudolph,
        hp: maxHp,
        maxHp,
        alive: true,
        offsetX: f.x,
        offsetY: f.y,
        stunnedUntil: 0,
      };
      rs.setData('reindeerNode', node);
      this.reindeer.push(node);
    });
  }

  public getAliveReindeerCount(now: number): number {
    return this.reindeer.filter((r) => r.alive && now >= r.stunnedUntil).length;
  }

  public getTotalAliveReindeer(): number {
    return this.reindeer.filter((r) => r.alive).length;
  }

  public getAliveGiftCount(): number {
    return this.gifts.filter((g) => g.alive).length;
  }

  public getAggressionRatio(): number {
    const hpLost = 1 - this.santaHp / BALANCE.convoy.santaMaxHp;
    const deerLost = 1 - this.getTotalAliveReindeer() / this.reindeer.length;
    return Math.min(1, hpLost * 0.65 + deerLost * 0.5);
  }

  public reactToLargeSnowball(projectileY: number, now: number): void {
    if (now < this.stunnedUntil || now < this.dodgeCooldownUntil) return;
    if (Math.abs(this.sleighY - projectileY) < 38) {
      // Santa spots the giant snowball coming and performs an evasive vertical juke!
      this.dodgeCooldownUntil = now + 1750;
      const goUp = this.sleighY > GAME_HEIGHT * 0.5;
      this.targetY = Phaser.Math.Clamp(
        this.sleighY + (goUp ? -58 : 58),
        44,
        GAME_HEIGHT - 54
      );
    }
  }

  public update(
    now: number,
    dt: number,
    distanceMeters: number,
    playerX: number,
    playerY: number,
    onLaserHitCheck: (beamY: number) => void
  ): void {
    const aggression = this.getAggressionRatio();

    // 1. Map pursuit distance (35m..300m) to horizontal screen coordinate
    // At 35m -> x=272 (whole convoy + Rudolph clearly visible!)
    // At 175m -> x=362 (Rudolph right at screen edge)
    // At 260m+ -> sleigh pulls off-screen right!
    const desiredX = Phaser.Math.Linear(
      272,
      515,
      (distanceMeters - BALANCE.pursuit.minDistance) /
        (BALANCE.pursuit.maxEscapeDistance - BALANCE.pursuit.minDistance)
    );
    this.sleighX = Phaser.Math.Linear(this.sleighX, desiredX, Math.min(1, dt * 6));

    // 2. Vertical Evasive Flight AI
    this.weaveTimer -= dt;
    if (this.weaveTimer <= 0 && now >= this.stunnedUntil) {
      this.weaveTimer = Phaser.Math.FloatBetween(0.75, 1.45 - aggression * 0.4);
      this.targetY = Phaser.Math.Between(46, GAME_HEIGHT - 56);
    }

    const vertSpeed = now < this.stunnedUntil ? 0.8 : 2.8 + aggression * 2.1;
    this.sleighY = Phaser.Math.Linear(this.sleighY, this.targetY, Math.min(1, dt * vertSpeed));

    this.sleighSprite.setPosition(this.sleighX, this.sleighY);
    (this.sleighSprite.body as Phaser.Physics.Arcade.Body).updateFromGameObject();

    const isAngry = aggression > 0.35;
    this.santaSprite.setTexture(isAngry ? 'santa_angry' : 'santa_0');
    this.santaSprite.setPosition(this.sleighX + 6, this.sleighY - 11);

    // 3. Update Gift Pile positions
    for (const g of this.gifts) {
      if (!g.alive) continue;
      g.sprite.setPosition(this.sleighX + g.offsetX, this.sleighY + g.offsetY);
      (g.sprite.body as Phaser.Physics.Arcade.Body).updateFromGameObject();
    }

    // 4. Update Reindeer Gallop & Wave Articulation
    this.animTimer += dt;
    if (this.animTimer >= 0.14) {
      this.animTimer = 0;
      this.animFrame = 1 - this.animFrame;
    }

    for (const r of this.reindeer) {
      if (!r.alive) continue;
      const waveY = Math.sin(now * 0.0055 + r.offsetX * 0.045) * 7;
      const rx = this.sleighX + r.offsetX;
      const ry = Phaser.Math.Clamp(this.sleighY + r.offsetY + waveY, 22, GAME_HEIGHT - 34);
      r.sprite.setPosition(rx, ry);
      (r.sprite.body as Phaser.Physics.Arcade.Body).updateFromGameObject();

      if (now < r.stunnedUntil) {
        r.sprite.setTint(0x55ffff);
      } else {
        r.sprite.clearTint();
        const baseKey = r.isRudolph ? 'rudolph' : 'reindeer';
        r.sprite.setTexture(`${baseKey}_${this.animFrame}`);
      }
    }

    // 5. Draw Dynamic Golden Reins connecting Sleigh to Alive Reindeer
    this.drawReins();

    // 6. Santa's Christmas Counter-Attacks
    if (now >= this.stunnedUntil) {
      this.attackTimer -= dt * 1000;
      if (this.attackTimer <= 0) {
        this.attackTimer = Phaser.Math.Linear(1450, 760, aggression);
        this.fireChristmasAttack(playerX, playerY, aggression);
      }
    }

    // 7. Rudolph Red-Nose Laser Beam
    this.updateRudolphLaser(now, dt, onLaserHitCheck);
  }

  private drawReins(): void {
    this.reinsGraphics.clear();
    const anchorX = this.sleighX + 18;
    const anchorY = this.sleighY - 3;

    this.reinsGraphics.lineStyle(1, 0xffe047, 0.78);
    for (const r of this.reindeer) {
      if (!r.alive) continue;
      this.reinsGraphics.beginPath();
      this.reinsGraphics.moveTo(anchorX, anchorY);
      this.reinsGraphics.lineTo(r.sprite.x - 6, r.sprite.y + 1);
      this.reinsGraphics.strokePath();
    }
  }

  private fireChristmasAttack(playerX: number, playerY: number, aggression: number): void {
    const launchX = Math.min(GAME_WIDTH - 4, this.sleighX - 8);
    const launchY = this.sleighY - 10;
    const roll = Math.random();

    if (roll < 0.45) {
      // Aimed Ornament Spread
      const baseAngle = Phaser.Math.Angle.Between(launchX, launchY, playerX, playerY);
      const count = aggression > 0.45 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.22;
        const spd = 165 + aggression * 35;
        this.projectiles.spawnEnemyProjectile(
          launchX,
          launchY,
          Math.cos(baseAngle + spread) * spd,
          Math.sin(baseAngle + spread) * spd,
          'ornament'
        );
      }
    } else if (roll < 0.8) {
      // Spinning Candy Cane Boomerangs
      this.projectiles.spawnEnemyProjectile(launchX, launchY - 8, -165, -24, 'candycane');
      if (aggression > 0.35) {
        this.projectiles.spawnEnemyProjectile(launchX, launchY + 8, -165, 24, 'candycane');
      }
    } else {
      // Tangled Fairy Lights Net (slows player so Santa can escape!)
      const angle = Phaser.Math.Angle.Between(launchX, launchY, playerX, playerY);
      this.projectiles.spawnEnemyProjectile(
        launchX,
        launchY,
        Math.cos(angle) * 155,
        Math.sin(angle) * 155,
        'lights'
      );
    }
  }

  private updateRudolphLaser(
    now: number,
    dt: number,
    onLaserHitCheck: (beamY: number) => void
  ): void {
    this.laserGraphics.clear();
    const rudolph = this.reindeer.find((r) => r.isRudolph && r.alive);
    if (!rudolph || rudolph.sprite.x > GAME_WIDTH + 10) {
      this.laserState = 'idle';
      return;
    }

    if (this.laserState === 'idle') {
      this.laserTimer -= dt * 1000;
      if (this.laserTimer <= 0 && now >= rudolph.stunnedUntil) {
        this.laserState = 'warn';
        this.laserStateUntil = now + 950;
        this.laserBeamY = rudolph.sprite.y - 2;
        sfx.playLaserWarn();
      }
    } else if (this.laserState === 'warn') {
      this.laserBeamY = rudolph.sprite.y - 2;
      const blink = Math.floor(now / 70) % 2 === 0;
      if (blink) {
        this.laserGraphics.lineStyle(1, 0xff2a44, 0.85);
        this.laserGraphics.beginPath();
        this.laserGraphics.moveTo(0, this.laserBeamY);
        this.laserGraphics.lineTo(rudolph.sprite.x + 6, this.laserBeamY);
        this.laserGraphics.strokePath();
      }
      if (now >= this.laserStateUntil) {
        this.laserState = 'firing';
        this.laserStateUntil = now + 480;
        sfx.playLaserFire();
      }
    } else if (this.laserState === 'firing') {
      this.laserBeamY = rudolph.sprite.y - 2;
      this.laserGraphics.fillStyle(0xff1e38, 0.85);
      this.laserGraphics.fillRect(0, this.laserBeamY - 4, rudolph.sprite.x + 6, 8);
      this.laserGraphics.fillStyle(0xffffff, 0.9);
      this.laserGraphics.fillRect(0, this.laserBeamY - 1.5, rudolph.sprite.x + 6, 3);

      onLaserHitCheck(this.laserBeamY);

      if (now >= this.laserStateUntil) {
        this.laserState = 'idle';
        this.laserTimer = Phaser.Math.Between(5800, 8200);
      }
    }
  }

  public damageGift(
    node: GiftNode,
    dmg: number,
    onGiftDestroyed: (x: number, y: number) => void
  ): void {
    if (!node.alive) return;
    node.hp -= dmg;
    node.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(60, () => {
      if (node.alive && node.sprite.active) node.sprite.clearTint();
    });

    if (node.hp <= 0) {
      node.alive = false;
      const { x, y } = node.sprite;
      node.sprite.disableBody(true, true);
      sfx.playGiftBreak();
      onGiftDestroyed(x, y);
    } else {
      sfx.playHitEnemy();
    }
  }

  public damageReindeer(
    node: ReindeerNode,
    dmg: number,
    stunMs: number,
    now: number,
    onReindeerDown: (x: number, y: number, isRudolph: boolean) => void
  ): void {
    if (!node.alive) return;
    node.hp -= dmg;
    if (stunMs > 0) {
      node.stunnedUntil = Math.max(node.stunnedUntil, now + stunMs);
    }

    node.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(65, () => {
      if (node.alive && node.sprite.active) node.sprite.clearTint();
    });

    if (node.hp <= 0) {
      node.alive = false;
      const { x, y } = node.sprite;
      node.sprite.disableBody(true, true);
      sfx.playReindeerDown();
      onReindeerDown(x, y, node.isRudolph);
    } else {
      sfx.playHitEnemy();
    }
  }

  public damageSanta(dmg: number, stunMs: number, now: number): number {
    // Remaining gifts absorb part of direct hits on the sleigh!
    const giftRatio = this.getAliveGiftCount() / BALANCE.convoy.giftCount;
    const armorMult = 1 - giftRatio * BALANCE.convoy.giftArmorReduction;
    const finalDmg = Math.max(2, Math.round(dmg * armorMult));

    this.santaHp = Math.max(0, this.santaHp - finalDmg);
    if (stunMs > 0) {
      this.stunnedUntil = Math.max(this.stunnedUntil, now + stunMs * 0.45);
    }

    this.sleighSprite.setTintFill(0xffffff);
    this.santaSprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(65, () => {
      if (this.sleighSprite.active) this.sleighSprite.clearTint();
      if (this.santaSprite.active) this.santaSprite.clearTint();
    });
    sfx.playHitEnemy();
    return finalDmg;
  }

  public applySplashDamage(
    cx: number,
    cy: number,
    radius: number,
    dmg: number,
    now: number,
    onGiftDestroyed: (x: number, y: number) => void,
    onReindeerDown: (x: number, y: number, isRudolph: boolean) => void
  ): void {
    for (const g of this.gifts) {
      if (!g.alive) continue;
      if (Phaser.Math.Distance.Between(cx, cy, g.sprite.x, g.sprite.y) <= radius) {
        this.damageGift(g, dmg, onGiftDestroyed);
      }
    }
    for (const r of this.reindeer) {
      if (!r.alive) continue;
      if (Phaser.Math.Distance.Between(cx, cy, r.sprite.x, r.sprite.y) <= radius) {
        this.damageReindeer(r, dmg * 0.85, 500, now, onReindeerDown);
      }
    }
    if (Phaser.Math.Distance.Between(cx, cy, this.sleighX, this.sleighY) <= radius + 12) {
      this.damageSanta(dmg, 0, now);
    }
  }
}
