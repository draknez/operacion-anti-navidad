import Phaser from 'phaser';
import { sfx } from '../audio/sfxSynth';
import { BALANCE, GAME_HEIGHT, WeaponType } from '../config/balance';
import { ProjectileManager } from './Projectiles';

export interface PlayerCallbacks {
  onLargeSnowballFired: (y: number) => void;
  onShovelSwing: (hitbox: Phaser.Geom.Rectangle) => void;
}

export class Player {
  public sprite: Phaser.Physics.Arcade.Sprite;
  public hp: number = BALANCE.player.maxHp;
  public stamina: number = BALANCE.player.maxStamina;
  public activeWeapon: WeaponType = 'snowball';
  public isTurbo = false;

  private scene: Phaser.Scene;
  private projectiles: ProjectileManager;
  private callbacks: PlayerCallbacks;

  private chargeRing: Phaser.GameObjects.Graphics;
  private tangledOverlay: Phaser.GameObjects.Sprite;
  private shovelSlashSprite: Phaser.GameObjects.Sprite;

  // Timers & state
  private isChargingSnow = false;
  private chargeStartTime = 0;
  private lastFireTime = 0;
  private lastSnowmanTime = -5000;
  private lastShovelTime = -5000;
  private shovelActiveUntil = 0;
  private lastDodgeTime = -5000;
  private dodgeUntil = 0;
  private invulnUntil = 0;
  private slowedUntil = 0;
  private animTimer = 0;
  private animFrame = 0;

  // Controls
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    J: Phaser.Input.Keyboard.Key;
    F: Phaser.Input.Keyboard.Key;
    K: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    C: Phaser.Input.Keyboard.Key;
    Q: Phaser.Input.Keyboard.Key;
    ONE: Phaser.Input.Keyboard.Key;
    TWO: Phaser.Input.Keyboard.Key;
    THREE: Phaser.Input.Keyboard.Key;
  };

  private mouseFireDown = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    projectiles: ProjectileManager,
    callbacks: PlayerCallbacks
  ) {
    this.scene = scene;
    this.projectiles = projectiles;
    this.callbacks = callbacks;

    this.sprite = scene.physics.add.sprite(x, y, 'player_0');
    this.sprite.setDepth(20);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(20, 12);
    body.setOffset(4, 3);
    body.setCollideWorldBounds(true);

    this.chargeRing = scene.add.graphics().setDepth(21);
    this.tangledOverlay = scene.add.sprite(x, y, 'enemy_lights').setDepth(22).setVisible(false);
    this.shovelSlashSprite = scene.add
      .sprite(x + 20, y, 'fx_shovel_slash')
      .setDepth(23)
      .setVisible(false);

    const kb = scene.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.keys = {
      W: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      A: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      S: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      D: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      SPACE: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      J: kb.addKey(Phaser.Input.Keyboard.KeyCodes.J),
      F: kb.addKey(Phaser.Input.Keyboard.KeyCodes.F),
      K: kb.addKey(Phaser.Input.Keyboard.KeyCodes.K),
      SHIFT: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      E: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      C: kb.addKey(Phaser.Input.Keyboard.KeyCodes.C),
      Q: kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q),
      ONE: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
      TWO: kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
      THREE: kb.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
    };

    // Mouse controls (Left = Fire/Charge, Right = Shovel Reflector, Wheel = Switch weapon)
    scene.input.mouse?.disableContextMenu();
    scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      sfx.unlock();
      if (pointer.rightButtonDown()) {
        this.tryShovelSwing(scene.time.now);
      } else {
        this.mouseFireDown = true;
      }
    });
    scene.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.leftButtonDown()) {
        this.mouseFireDown = false;
      }
    });
    scene.input.on('wheel', (_p: unknown, _gos: unknown, _dx: number, dy: number) => {
      this.cycleWeapon(dy > 0 ? 1 : -1);
    });
  }

  public isSlowed(now: number): boolean {
    return now < this.slowedUntil;
  }

  public isDodging(now: number): boolean {
    return now < this.dodgeUntil;
  }

  public isInvulnerable(now: number): boolean {
    return now < this.invulnUntil || now < this.dodgeUntil;
  }

  public getChargeRatio(now: number): number {
    if (!this.isChargingSnow) return 0;
    return Math.min(1, (now - this.chargeStartTime) / BALANCE.weapons.snowLarge.chargeTimeMs);
  }

  public getShovelCooldownRatio(now: number): number {
    const elapsed = now - this.lastShovelTime;
    return Math.min(1, elapsed / BALANCE.player.shovelCooldownMs);
  }

  public getSnowmanCooldownRatio(now: number): number {
    const elapsed = now - this.lastSnowmanTime;
    return Math.min(1, elapsed / BALANCE.weapons.snowman.cooldownMs);
  }

  private cycleWeapon(dir: number): void {
    const order: WeaponType[] = ['snowball', 'carrot', 'snowman'];
    const idx = order.indexOf(this.activeWeapon);
    const next = (idx + dir + order.length) % order.length;
    this.activeWeapon = order[next];
    this.isChargingSnow = false;
  }

  public update(now: number, dt: number): void {
    // 1. Weapon switching
    if (Phaser.Input.Keyboard.JustDown(this.keys.ONE)) {
      this.activeWeapon = 'snowball';
    } else if (Phaser.Input.Keyboard.JustDown(this.keys.TWO)) {
      this.activeWeapon = 'carrot';
      this.isChargingSnow = false;
    } else if (Phaser.Input.Keyboard.JustDown(this.keys.THREE)) {
      this.activeWeapon = 'snowman';
      this.isChargingSnow = false;
    } else if (Phaser.Input.Keyboard.JustDown(this.keys.Q)) {
      this.cycleWeapon(1);
    }

    // 2. Dodge / Barrel Roll
    if (
      (Phaser.Input.Keyboard.JustDown(this.keys.E) || Phaser.Input.Keyboard.JustDown(this.keys.C)) &&
      now - this.lastDodgeTime >= BALANCE.player.dodgeCooldownMs &&
      this.stamina >= BALANCE.player.dodgeCost
    ) {
      this.stamina -= BALANCE.player.dodgeCost;
      this.lastDodgeTime = now;
      this.dodgeUntil = now + BALANCE.player.dodgeDurationMs;
      sfx.playDodge();
    }

    // 3. Snow Shovel Melee + Reflector
    if (Phaser.Input.Keyboard.JustDown(this.keys.F) || Phaser.Input.Keyboard.JustDown(this.keys.K)) {
      this.tryShovelSwing(now);
    }

    // 4. Turbo Cryo-Boost
    if (this.keys.SHIFT.isDown && this.stamina > 3 && !this.isSlowed(now)) {
      this.isTurbo = true;
      this.stamina = Math.max(0, this.stamina - BALANCE.player.turboDrain * dt);
    } else {
      this.isTurbo = false;
      this.stamina = Math.min(
        BALANCE.player.maxStamina,
        this.stamina + BALANCE.player.staminaRegen * dt
      );
    }

    // 5. 8-Directional Flight Movement
    let dx = 0;
    let dy = 0;
    if (this.cursors.left.isDown || this.keys.A.isDown) dx -= 1;
    if (this.cursors.right.isDown || this.keys.D.isDown) dx += 1;
    if (this.cursors.up.isDown || this.keys.W.isDown) dy -= 1;
    if (this.cursors.down.isDown || this.keys.S.isDown) dy += 1;

    if (dx !== 0 && dy !== 0) {
      dx *= 0.7071;
      dy *= 0.7071;
    }

    let speed: number = BALANCE.player.speed;
    if (this.isTurbo) speed *= BALANCE.player.turboMultiplier;
    if (this.isSlowed(now)) speed *= BALANCE.player.slowedMultiplier;
    if (this.isDodging(now)) speed *= 1.55;

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(dx * speed, dy * speed);

    // Clamp flight zone to left/mid pursuit airspace & above rooftops
    this.sprite.x = Phaser.Math.Clamp(this.sprite.x, 22, 235);
    this.sprite.y = Phaser.Math.Clamp(this.sprite.y, 26, GAME_HEIGHT - 34);

    // Slight pitch tilt with vertical flight
    this.sprite.setRotation(dy * 0.14);

    // 6. Firing Logic
    const fireHeld = this.keys.SPACE.isDown || this.keys.J.isDown || this.mouseFireDown;
    this.handleWeapons(now, fireHeld);

    // 7. Visual updates (animation, charge ring, shovel arc, slowness lights)
    this.updateVisuals(now, dt);
  }

  private handleWeapons(now: number, fireHeld: boolean): void {
    const muzzleX = this.sprite.x + 14;
    const muzzleY = this.sprite.y + 1;

    if (this.activeWeapon === 'snowball') {
      if (fireHeld) {
        if (!this.isChargingSnow && now - this.lastFireTime >= BALANCE.weapons.snowSmall.cooldownMs) {
          this.isChargingSnow = true;
          this.chargeStartTime = now;
        }
      } else if (this.isChargingSnow) {
        const heldMs = now - this.chargeStartTime;
        this.isChargingSnow = false;
        this.lastFireTime = now;

        if (heldMs >= BALANCE.weapons.snowLarge.chargeTimeMs) {
          this.projectiles.spawnPlayerProjectile(muzzleX + 2, muzzleY, 'snow_l');
          sfx.playSnowball('L');
          this.callbacks.onLargeSnowballFired(muzzleY);
        } else if (heldMs >= BALANCE.weapons.snowMedium.chargeTimeMs) {
          this.projectiles.spawnPlayerProjectile(muzzleX, muzzleY, 'snow_m');
          sfx.playSnowball('M');
        } else {
          this.projectiles.spawnPlayerProjectile(muzzleX, muzzleY, 'snow_s', Phaser.Math.Between(-10, 10));
          sfx.playSnowball('S');
        }
      }
    } else if (this.activeWeapon === 'carrot') {
      if (fireHeld && now - this.lastFireTime >= BALANCE.weapons.carrot.cooldownMs) {
        this.lastFireTime = now;
        this.projectiles.spawnPlayerProjectile(muzzleX, muzzleY - 4, 'carrot', -6);
        this.projectiles.spawnPlayerProjectile(muzzleX + 4, muzzleY + 4, 'carrot', 6);
        sfx.playCarrot();
      }
    } else if (this.activeWeapon === 'snowman') {
      if (fireHeld && now - this.lastSnowmanTime >= BALANCE.weapons.snowman.cooldownMs) {
        this.lastSnowmanTime = now;
        this.projectiles.spawnPlayerProjectile(muzzleX, muzzleY - 2, 'snowman');
        sfx.playSnowmanLaunch();
      }
    }
  }

  private tryShovelSwing(now: number): void {
    if (now - this.lastShovelTime < BALANCE.player.shovelCooldownMs) return;
    this.lastShovelTime = now;
    this.shovelActiveUntil = now + BALANCE.player.shovelDurationMs;
    sfx.playShovelSwing();

    // Shovel immediately cuts off tangled Christmas fairy lights!
    if (this.isSlowed(now)) {
      this.slowedUntil = 0;
    }

    const hitbox = new Phaser.Geom.Rectangle(this.sprite.x + 2, this.sprite.y - 22, 38, 44);
    this.callbacks.onShovelSwing(hitbox);
  }

  public isShovelSwinging(now: number): boolean {
    return now < this.shovelActiveUntil;
  }

  public getShovelHitbox(): Phaser.Geom.Rectangle {
    return new Phaser.Geom.Rectangle(this.sprite.x + 2, this.sprite.y - 22, 38, 44);
  }

  public takeDamage(amount: number, now: number, applySlow = false): boolean {
    if (this.isInvulnerable(now)) return false;

    this.hp = Math.max(0, this.hp - amount);
    this.invulnUntil = now + 680;
    sfx.playPlayerHurt();

    if (applySlow) {
      this.slowedUntil = now + 2600;
      sfx.playSlowed();
    }
    return true;
  }

  public applySlowOnly(now: number): void {
    this.slowedUntil = now + 2600;
    sfx.playSlowed();
  }

  public heal(amount: number): void {
    this.hp = Math.min(BALANCE.player.maxHp, this.hp + amount);
  }

  public refillTurbo(amount: number): void {
    this.stamina = Math.min(BALANCE.player.maxStamina, this.stamina + amount);
  }

  private updateVisuals(now: number, dt: number): void {
    // Sprite frame animation
    this.animTimer += dt;
    if (this.isDodging(now)) {
      this.sprite.setTexture('player_dodge');
    } else {
      if (this.animTimer > (this.isTurbo ? 0.06 : 0.12)) {
        this.animTimer = 0;
        this.animFrame = 1 - this.animFrame;
      }
      this.sprite.setTexture(this.animFrame === 0 ? 'player_0' : 'player_1');
    }

    // Invulnerability blink
    if (now < this.invulnUntil) {
      this.sprite.setAlpha(Math.floor(now / 55) % 2 === 0 ? 0.35 : 1);
    } else {
      this.sprite.setAlpha(1);
    }

    // Tangled fairy lights overlay
    if (this.isSlowed(now)) {
      this.tangledOverlay.setVisible(true);
      this.tangledOverlay.setPosition(this.sprite.x, this.sprite.y + 1);
      this.tangledOverlay.setAlpha(0.75 + Math.sin(now * 0.025) * 0.25);
    } else {
      this.tangledOverlay.setVisible(false);
    }

    // Shovel Slash Arc
    if (this.isShovelSwinging(now)) {
      this.shovelSlashSprite.setVisible(true);
      this.shovelSlashSprite.setPosition(this.sprite.x + 21, this.sprite.y);
      const prog = 1 - (this.shovelActiveUntil - now) / BALANCE.player.shovelDurationMs;
      this.shovelSlashSprite.setAlpha(1 - prog * 0.5);
      this.shovelSlashSprite.setScale(0.9 + prog * 0.35);
    } else {
      this.shovelSlashSprite.setVisible(false);
    }

    // Snowball Charge Ring indicator
    this.chargeRing.clear();
    if (this.isChargingSnow) {
      const ratio = this.getChargeRatio(now);
      const cx = this.sprite.x + 15;
      const cy = this.sprite.y + 1;
      const col = ratio >= 1 ? 0x2ce8f5 : ratio >= 0.44 ? 0xffe047 : 0xffffff;
      const radius = 4 + ratio * 7;
      this.chargeRing.lineStyle(1.5, col, 0.9);
      this.chargeRing.strokeCircle(cx, cy, radius);
      if (ratio >= 1 && Math.floor(now / 70) % 2 === 0) {
        this.chargeRing.fillStyle(0xffffff, 0.55);
        this.chargeRing.fillCircle(cx, cy, 4);
      }
    }
  }
}
