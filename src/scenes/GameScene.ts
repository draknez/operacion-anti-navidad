import Phaser from 'phaser';
import { sfx } from '../audio/sfxSynth';
import { BALANCE, GAME_HEIGHT, GAME_WIDTH } from '../config/balance';
import { ElfRole, ElfSquadManager, ElfUnit } from '../entities/ElfMiniSleigh';
import { Player } from '../entities/Player';
import { EnemyProjKind, PickupKind, PlayerProjKind, ProjectileManager } from '../entities/Projectiles';
import { GiftNode, ReindeerNode, SantaConvoy } from '../entities/SantaConvoy';
import { HudOverlay } from './HudOverlay';

export interface GameResultData {
  victory: boolean;
  reason: string;
  score: number;
  reindeerDown: number;
  giftsBroken: number;
  reflectedCount: number;
  elapsedSec: number;
}

export class GameScene extends Phaser.Scene {
  private mountains!: Phaser.GameObjects.TileSprite;
  private forest!: Phaser.GameObjects.TileSprite;
  private rooftops!: Phaser.GameObjects.TileSprite;
  private speedLines!: Phaser.GameObjects.Particles.ParticleEmitter;
  private burstEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;

  private projectiles!: ProjectileManager;
  private player!: Player;
  private convoy!: SantaConvoy;
  private elves!: ElfSquadManager;
  private hud!: HudOverlay;

  private distanceMeters: number = BALANCE.pursuit.startDistance;
  private score = 0;
  private reindeerDownCount = 0;
  private giftsBrokenCount = 0;
  private reflectedCount = 0;
  private startTimeMs = 0;
  private matchEnded = false;

  constructor() {
    super('GameScene');
  }

  public create(): void {
    this.distanceMeters = BALANCE.pursuit.startDistance;
    this.score = 0;
    this.reindeerDownCount = 0;
    this.giftsBrokenCount = 0;
    this.reflectedCount = 0;
    this.startTimeMs = this.time.now;
    this.matchEnded = false;

    // 1. Parallax Night Winter Layers
    this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'bg_sky');
    this.mountains = this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT - 82, GAME_WIDTH, 120, 'bg_mountains');
    this.forest = this.add.tileSprite(GAME_WIDTH / 2, GAME_HEIGHT - 54, GAME_WIDTH, 80, 'bg_forest');
    this.rooftops = this.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT - 22, GAME_WIDTH, 44, 'bg_rooftops')
      .setDepth(12);

    // Snowstorm + Speed Lines + Burst Emitter
    this.add.particles(0, 0, 'px', {
      x: { min: 0, max: GAME_WIDTH + 80 },
      y: -6,
      lifespan: 2400,
      speedX: { min: -170, max: -100 },
      speedY: { min: 55, max: 110 },
      scale: { min: 0.5, max: 1 },
      alpha: { start: 0.75, end: 0.15 },
      quantity: 2,
      frequency: 45,
    });

    this.speedLines = this.add.particles(0, 0, 'px', {
      x: GAME_WIDTH + 10,
      y: { min: 28, max: GAME_HEIGHT - 30 },
      lifespan: 700,
      speedX: { min: -520, max: -360 },
      scaleX: { min: 6, max: 14 },
      scaleY: 0.5,
      alpha: { start: 0.32, end: 0 },
      tint: 0xc3d9f7,
      frequency: 55,
    });

    this.burstEmitter = this.add
      .particles(0, 0, 'px', {
        lifespan: { min: 240, max: 520 },
        speed: { min: 35, max: 135 },
        scale: { start: 1.4, end: 0.3 },
        emitting: false,
      })
      .setDepth(30);

    // 2. Core Entities
    this.projectiles = new ProjectileManager(this);
    this.convoy = new SantaConvoy(this, this.projectiles);
    this.elves = new ElfSquadManager(this, this.projectiles);

    this.player = new Player(this, 86, 130, this.projectiles, {
      onLargeSnowballFired: (projY) => {
        this.convoy.reactToLargeSnowball(projY, this.time.now);
      },
      onShovelSwing: (hitbox) => {
        this.handleShovelReflectAndMelee(hitbox);
      },
    });

    // Spawn initial escort elf so action starts lively!
    this.elves.spawnElf('harasser', this.convoy.sleighX, this.convoy.sleighY);

    // 3. HUD & Audio
    this.hud = new HudOverlay(this);
    sfx.setUrgency(0);
    sfx.startMusic();

    this.input.keyboard?.on('keydown-M', () => {
      const muted = sfx.toggleMute();
      if (!muted && !this.matchEnded) sfx.startMusic();
      this.spawnFloatingText(this.player.sprite.x, this.player.sprite.y - 16, muted ? 'AUDIO OFF' : 'AUDIO ON', '#ffe047');
    });

    // 4. Arcade Physics Overlaps
    this.setupCollisions();
  }

  private setupCollisions(): void {
    // Player Projectiles -> Elf Mini-Sleighs
    this.physics.add.overlap(
      this.projectiles.playerGroup,
      this.elves.group,
      (projObj, elfObj) => {
        const proj = projObj as Phaser.Physics.Arcade.Sprite;
        const elfSprite = elfObj as Phaser.Physics.Arcade.Sprite;
        if (!proj.active || !elfSprite.active) return;

        const unit = elfSprite.getData('elfUnit') as ElfUnit | undefined;
        if (!unit) return;

        const kind = proj.getData('kind') as PlayerProjKind;
        let dmg = proj.getData('damage') as number;

        if (kind === 'snowman') {
          this.triggerSnowmanExplosion(proj.x, proj.y);
          this.projectiles.killSprite(proj);
          return;
        }

        // Shielder elves absorb normal snowballs/carrots with reduced shield damage,
        // while Giant Snowballs ('snow_l') and Reflected shots smash right through!
        if (unit.role === 'shielder' && kind !== 'snow_l' && kind !== 'reflected') {
          dmg = Math.round(dmg * 0.65);
          this.spawnSparks(proj.x, proj.y, 0xffe047, 5);
          this.projectiles.killSprite(proj);
        } else if (kind !== 'snow_l') {
          this.spawnSparks(proj.x, proj.y, 0xffffff, 6);
          this.projectiles.killSprite(proj);
        } else {
          // Giant snowball pierces through elves after smashing them!
          this.spawnSparks(proj.x, proj.y, 0x2ce8f5, 9);
        }

        this.elves.damageUnit(unit, dmg, (ex, ey, role) => this.onElfDestroyed(ex, ey, role));
      }
    );

    // Player Projectiles -> Destructible Gifts
    this.physics.add.overlap(
      this.projectiles.playerGroup,
      this.convoy.giftGroup,
      (projObj, giftObj) => {
        const proj = projObj as Phaser.Physics.Arcade.Sprite;
        const giftSprite = giftObj as Phaser.Physics.Arcade.Sprite;
        if (!proj.active || !giftSprite.active) return;

        const node = giftSprite.getData('giftNode') as GiftNode | undefined;
        if (!node || !node.alive) return;

        const kind = proj.getData('kind') as PlayerProjKind;
        const dmg = proj.getData('damage') as number;

        if (kind === 'snowman') {
          this.triggerSnowmanExplosion(proj.x, proj.y);
          this.projectiles.killSprite(proj);
          return;
        }

        this.spawnSparks(proj.x, proj.y, 0xffe047, 6);
        if (kind !== 'snow_l') {
          this.projectiles.killSprite(proj);
        }
        this.convoy.damageGift(node, dmg, (gx, gy) => this.onGiftDestroyed(gx, gy));
      }
    );

    // Player Projectiles -> Reindeer & Rudolph
    this.physics.add.overlap(
      this.projectiles.playerGroup,
      this.convoy.reindeerGroup,
      (projObj, deerObj) => {
        const proj = projObj as Phaser.Physics.Arcade.Sprite;
        const deerSprite = deerObj as Phaser.Physics.Arcade.Sprite;
        if (!proj.active || !deerSprite.active) return;

        const node = deerSprite.getData('reindeerNode') as ReindeerNode | undefined;
        if (!node || !node.alive) return;

        const kind = proj.getData('kind') as PlayerProjKind;
        let dmg = proj.getData('damage') as number;

        if (kind === 'snowman') {
          this.triggerSnowmanExplosion(proj.x, proj.y);
          this.projectiles.killSprite(proj);
          return;
        }

        // Sharp Carrots deal +35% bonus precision damage to reindeer!
        if (kind === 'carrot') {
          dmg = Math.round(dmg * 1.35);
        }
        const stunMs = kind === 'snow_l' ? BALANCE.weapons.snowLarge.stunMs : 0;

        this.spawnSparks(proj.x, proj.y, kind === 'carrot' ? 0xff8826 : 0xffffff, 7);
        this.projectiles.killSprite(proj);

        this.convoy.damageReindeer(node, dmg, stunMs, this.time.now, (rx, ry, isRudolph) =>
          this.onReindeerDown(rx, ry, isRudolph)
        );
      }
    );

    // Player Projectiles -> Santa's Main Sleigh
    this.physics.add.overlap(
      this.projectiles.playerGroup,
      this.convoy.sleighSprite,
      (projObj) => {
        const proj = projObj as Phaser.Physics.Arcade.Sprite;
        if (!proj.active || this.matchEnded) return;

        const kind = proj.getData('kind') as PlayerProjKind;
        const dmg = proj.getData('damage') as number;

        if (kind === 'snowman') {
          this.triggerSnowmanExplosion(proj.x, proj.y);
          this.projectiles.killSprite(proj);
          return;
        }

        const stunMs = kind === 'snow_l' ? BALANCE.weapons.snowLarge.stunMs : 0;
        const dealt = this.convoy.damageSanta(dmg, stunMs, this.time.now);
        this.score += dealt * 2;
        this.spawnSparks(proj.x, proj.y, kind === 'reflected' ? 0x2ce8f5 : 0xffffff, 8);
        if (kind === 'snow_l' || kind === 'reflected') {
          this.cameras.main.shake(90, 0.006);
        }
        this.projectiles.killSprite(proj);

        if (this.convoy.santaHp <= 0) {
          this.triggerVictory();
        }
      }
    );

    // Enemy Christmas Projectiles -> Player
    this.physics.add.overlap(
      this.player.sprite,
      this.projectiles.enemyGroup,
      (_playerObj, enemyProjObj) => {
        const ep = enemyProjObj as Phaser.Physics.Arcade.Sprite;
        if (!ep.active || this.matchEnded) return;

        // If player's Snow Shovel is actively swinging, reflect it instead of taking damage!
        if (this.player.isShovelSwinging(this.time.now)) {
          this.reflectProjectile(ep);
          return;
        }

        const kind = ep.getData('kind') as EnemyProjKind;
        const dmg = ep.getData('damage') as number;
        const applySlow = kind === 'lights';

        const hit = this.player.takeDamage(dmg, this.time.now, applySlow);
        this.projectiles.killSprite(ep);

        if (hit) {
          this.cameras.main.shake(120, 0.009);
          this.spawnSparks(this.player.sprite.x, this.player.sprite.y, 0xff2e4c, 10);
          if (applySlow) {
            this.spawnFloatingText(
              this.player.sprite.x,
              this.player.sprite.y - 16,
              '¡LUCES! USA [F] PALA',
              '#ffe047'
            );
          }
          if (this.player.hp <= 0) {
            this.triggerDefeat('¡SANTA Y SUS DUENDES DERRIBARON TU TRINEO!');
          }
        }
      }
    );

    // Player -> Pickups
    this.physics.add.overlap(
      this.player.sprite,
      this.projectiles.pickupGroup,
      (_playerObj, pickupObj) => {
        const p = pickupObj as Phaser.Physics.Arcade.Sprite;
        if (!p.active) return;
        const kind = p.getData('kind') as PickupKind;
        this.projectiles.killSprite(p);
        sfx.playPickup();

        if (kind === 'heal') {
          this.player.heal(24);
          this.spawnFloatingText(this.player.sprite.x, this.player.sprite.y - 14, '+24 VIDA', '#58e84c');
        } else {
          this.player.refillTurbo(55);
          this.spawnFloatingText(this.player.sprite.x, this.player.sprite.y - 14, '+TURBO CRIO', '#2ce8f5');
        }
        this.score += 100;
      }
    );
  }

  private handleShovelReflectAndMelee(hitbox: Phaser.Geom.Rectangle): void {
    // 1. Reflect any enemy Christmas projectile inside shovel arc
    this.projectiles.enemyGroup.children.each((obj) => {
      const ep = obj as Phaser.Physics.Arcade.Sprite;
      if (!ep.active) return true;
      if (Phaser.Geom.Rectangle.Contains(hitbox, ep.x, ep.y)) {
        this.reflectProjectile(ep);
      }
      return true;
    });

    // 2. Melee hit any close Elf Mini-Sleigh
    for (const u of [...this.elves.units]) {
      if (!u.sprite.active) continue;
      if (Phaser.Geom.Rectangle.Contains(hitbox, u.sprite.x, u.sprite.y)) {
        this.spawnSparks(u.sprite.x, u.sprite.y, 0x2ce8f5, 10);
        this.elves.damageUnit(u, BALANCE.weapons.shovel.meleeDamage, (ex, ey, role) =>
          this.onElfDestroyed(ex, ey, role)
        );
      }
    }
  }

  private reflectProjectile(ep: Phaser.Physics.Arcade.Sprite): void {
    const tex = ep.texture.key;
    const origDmg = ep.getData('damage') as number;
    const { x, y } = ep;
    this.projectiles.killSprite(ep);

    // Aim reflected Christmas projectile directly back toward Santa's sleigh!
    const angle = Phaser.Math.Angle.Between(x, y, this.convoy.sleighX, this.convoy.sleighY);
    const vy = Math.sin(angle) * BALANCE.weapons.shovel.reflectSpeed;
    const reflectedDmg = Math.round(origDmg * BALANCE.weapons.shovel.reflectDamageMultiplier + 14);

    const spawned = this.projectiles.spawnPlayerProjectile(
      x + 6,
      y,
      'reflected',
      vy,
      reflectedDmg,
      tex
    );
    if (spawned) {
      const body = spawned.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(
        Math.cos(angle) * BALANCE.weapons.shovel.reflectSpeed,
        vy
      );
    }

    this.reflectedCount++;
    this.score += 150;
    sfx.playReflect();
    this.spawnSparks(x, y, 0x2ce8f5, 10);
    this.spawnFloatingText(x, y - 12, '¡DEVUELTO!', '#2ce8f5');
  }

  private triggerSnowmanExplosion(x: number, y: number): void {
    sfx.playFrostExplosion();
    this.cameras.main.shake(110, 0.007);
    this.spawnSparks(x, y, 0x2ce8f5, 18);
    this.spawnSparks(x, y, 0xffffff, 12);

    // Expanding frost shockwave ring
    const ring = this.add.circle(x, y, 6).setStrokeStyle(2, 0x2ce8f5, 0.95).setDepth(29);
    this.tweens.add({
      targets: ring,
      radius: BALANCE.weapons.snowman.splashRadius,
      alpha: 0,
      duration: 240,
      onComplete: () => ring.destroy(),
    });

    const radius = BALANCE.weapons.snowman.splashRadius;
    const splashDmg = BALANCE.weapons.snowman.damageSplash;

    this.elves.applySplashDamage(x, y, radius, splashDmg, (ex, ey, role) =>
      this.onElfDestroyed(ex, ey, role)
    );
    this.convoy.applySplashDamage(
      x,
      y,
      radius,
      splashDmg,
      this.time.now,
      (gx, gy) => this.onGiftDestroyed(gx, gy),
      (rx, ry, isRudolph) => this.onReindeerDown(rx, ry, isRudolph)
    );

    if (this.convoy.santaHp <= 0 && !this.matchEnded) {
      this.triggerVictory();
    }
  }

  private onElfDestroyed(x: number, y: number, role: ElfRole): void {
    this.spawnSparks(x, y, role === 'booster' ? 0xffe047 : 0x58e84c, 12);
    const pts = role === 'booster' ? 350 : role === 'shielder' ? 300 : 220;
    this.score += pts;
    const label = role === 'booster' ? '¡IMPULSOR CAÍDO!' : `+${pts}`;
    this.spawnFloatingText(x, y - 10, label, '#ffe047');

    if (Math.random() < 0.28) {
      this.projectiles.spawnPickup(x, y, Math.random() < 0.5 ? 'heal' : 'turbo');
    }
  }

  private onGiftDestroyed(x: number, y: number): void {
    this.giftsBrokenCount++;
    this.score += 250;
    this.spawnSparks(x, y, 0xff3b9a, 10);
    this.spawnSparks(x, y, 0xffe047, 8);
    this.spawnFloatingText(x, y - 10, '¡REGALO ROTO!', '#ff8826');

    if (Math.random() < 0.48) {
      this.projectiles.spawnPickup(x, y, Math.random() < 0.55 ? 'turbo' : 'heal');
    }
  }

  private onReindeerDown(x: number, y: number, isRudolph: boolean): void {
    this.reindeerDownCount++;
    const pts = isRudolph ? 950 : 550;
    this.score += pts;
    this.cameras.main.shake(130, 0.008);
    this.spawnSparks(x, y, 0xffffff, 14);
    this.spawnFloatingText(
      x,
      y - 14,
      isRudolph ? '¡RODOLFO FUERA!' : '¡RENO DERRIBADO!',
      '#5dff6b'
    );

    // Falling reindeer visual tumbling safely down into the snowbank
    const faller = this.add
      .sprite(x, y, isRudolph ? 'rudolph_0' : 'reindeer_0')
      .setDepth(14);
    this.tweens.add({
      targets: faller,
      x: x - 75,
      y: GAME_HEIGHT + 24,
      rotation: -2.4,
      duration: 900,
      onComplete: () => faller.destroy(),
    });
  }

  public update(now: number, delta: number): void {
    if (this.matchEnded) return;
    const dt = Math.min(0.05, delta * 0.001);

    // 1. Update Player & Projectiles
    this.player.update(now, dt);
    this.projectiles.update(now, dt);

    // Also allow continuous reflection during active shovel swing frames
    if (this.player.isShovelSwinging(now)) {
      this.handleShovelReflectAndMelee(this.player.getShovelHitbox());
    }

    // Check if any arcing snowman hit the snowy rooftops at bottom
    this.projectiles.playerGroup.children.each((obj) => {
      const s = obj as Phaser.Physics.Arcade.Sprite;
      if (s.active && s.getData('kind') === 'snowman' && s.y >= GAME_HEIGHT - 28) {
        this.triggerSnowmanExplosion(s.x, s.y);
        this.projectiles.killSprite(s);
      }
      return true;
    });

    // 2. High-Speed Pursuit Distance Calculation
    const activeDeer = this.convoy.getAliveReindeerCount(now);
    const activeBoosters = this.elves.countByRole('booster');
    const aggression = this.convoy.getAggressionRatio();

    const santaSpeed =
      BALANCE.pursuit.baseSantaPullPerSec +
      activeDeer * BALANCE.pursuit.perReindeerPull +
      activeBoosters * BALANCE.pursuit.perBoosterElfPull +
      aggression * 2.5;

    let playerChase = BALANCE.pursuit.playerBaseChasePerSec;
    if (this.player.isTurbo) playerChase += BALANCE.pursuit.playerTurboChaseBonus;
    if (this.player.isSlowed(now)) playerChase -= BALANCE.pursuit.playerSlowedPenalty;
    // Leaning forward on screen gives a slight aerodynamic pursuit edge
    playerChase += ((this.player.sprite.x - 110) / 120) * 1.8;

    this.distanceMeters += (santaSpeed - playerChase) * dt;
    this.distanceMeters = Math.max(BALANCE.pursuit.minDistance, this.distanceMeters);

    // Music tempo urgency rises as Santa nears escape or low HP
    const escapeUrgency = Math.max(
      0,
      (this.distanceMeters - 150) / (BALANCE.pursuit.maxEscapeDistance - 150)
    );
    sfx.setUrgency(Math.max(escapeUrgency, aggression * 0.75));

    // Check Escape Defeat!
    if (this.distanceMeters >= BALANCE.pursuit.maxEscapeDistance) {
      this.triggerDefeat('¡SANTA SE ESCAPÓ A TODA VELOCIDAD EN LA NOCHE!');
      return;
    }

    // 3. Update Santa Convoy & Elf Escorts
    this.convoy.update(
      now,
      dt,
      this.distanceMeters,
      this.player.sprite.x,
      this.player.sprite.y,
      (beamY) => {
        if (Math.abs(this.player.sprite.y - beamY) < 9) {
          const hit = this.player.takeDamage(18, now, false);
          if (hit) {
            this.cameras.main.shake(130, 0.01);
            this.spawnSparks(this.player.sprite.x, this.player.sprite.y, 0xff1e38, 12);
            if (this.player.hp <= 0) {
              this.triggerDefeat('¡EL LÁSER ROJO DE RODOLFO DERRIBÓ TU TRINEO!');
            }
          }
        }
      }
    );

    this.elves.update(
      now,
      dt,
      this.convoy.sleighX,
      this.convoy.sleighY,
      this.player.sprite.x,
      this.player.sprite.y,
      aggression
    );

    // 4. Parallax Scroll Speed scales with Turbo!
    const speedMult = this.player.isTurbo ? 1.65 : this.player.isSlowed(now) ? 0.72 : 1.0;
    this.mountains.tilePositionX += 26 * speedMult * dt;
    this.forest.tilePositionX += 84 * speedMult * dt;
    this.rooftops.tilePositionX += 215 * speedMult * dt;
    this.speedLines.frequency = this.player.isTurbo ? 20 : 65;

    // 5. Update HUD
    this.hud.update(now, this.player, this.convoy, this.distanceMeters, activeBoosters, this.score);
  }

  private triggerVictory(): void {
    if (this.matchEnded) return;
    this.matchEnded = true;
    sfx.stopMusic();
    sfx.playFrostExplosion();

    this.score += 2000 + Math.round(this.player.hp * 15);
    this.cameras.main.shake(450, 0.016);

    // Chain explosions on Santa's sleigh
    for (let i = 0; i < 6; i++) {
      this.time.delayedCall(i * 160, () => {
        const ox = this.convoy.sleighX + Phaser.Math.Between(-24, 24);
        const oy = this.convoy.sleighY + Phaser.Math.Between(-16, 16);
        this.spawnSparks(ox, oy, i % 2 === 0 ? 0xffe047 : 0x2ce8f5, 18);
        sfx.playGiftBreak();
      });
    }

    this.spawnFloatingText(
      Math.min(GAME_WIDTH - 90, this.convoy.sleighX),
      this.convoy.sleighY - 24,
      '¡TRINEO DERRIBADO!',
      '#5dff6b'
    );

    this.time.delayedCall(1250, () => {
      const data: GameResultData = {
        victory: true,
        reason: '¡DERRIBASTE EL TRINEO DE SANTA Y CANCELASTE LA NAVIDAD!',
        score: this.score,
        reindeerDown: this.reindeerDownCount,
        giftsBroken: this.giftsBrokenCount,
        reflectedCount: this.reflectedCount,
        elapsedSec: Math.round((this.time.now - this.startTimeMs) / 1000),
      };
      this.scene.start('ResultScene', data);
    });
  }

  private triggerDefeat(reason: string): void {
    if (this.matchEnded) return;
    this.matchEnded = true;
    sfx.stopMusic();
    sfx.playPlayerHurt();
    this.cameras.main.shake(300, 0.014);

    this.time.delayedCall(850, () => {
      const data: GameResultData = {
        victory: false,
        reason,
        score: this.score,
        reindeerDown: this.reindeerDownCount,
        giftsBroken: this.giftsBrokenCount,
        reflectedCount: this.reflectedCount,
        elapsedSec: Math.round((this.time.now - this.startTimeMs) / 1000),
      };
      this.scene.start('ResultScene', data);
    });
  }

  private spawnSparks(x: number, y: number, color: number, count: number): void {
    this.burstEmitter.setParticleTint(color);
    this.burstEmitter.explode(count, x, y);
  }

  private spawnFloatingText(x: number, y: number, msg: string, color: string): void {
    const t = this.add
      .text(Phaser.Math.Clamp(x, 36, GAME_WIDTH - 36), y, msg, {
        fontFamily: 'Courier New, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color,
        stroke: '#050814',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(45);

    this.tweens.add({
      targets: t,
      y: y - 20,
      alpha: 0,
      duration: 750,
      onComplete: () => t.destroy(),
    });
  }
}
