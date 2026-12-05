import Phaser from 'phaser';
import { sfx } from '../audio/sfxSynth';
import { BALANCE, GAME_HEIGHT, GAME_WIDTH } from '../config/balance';
import { ProjectileManager } from './Projectiles';

export type ElfRole = 'shielder' | 'harasser' | 'booster';

export interface ElfUnit {
  sprite: Phaser.Physics.Arcade.Sprite;
  role: ElfRole;
  hp: number;
  maxHp: number;
  slotOffsetY: number;
  fireCooldown: number;
  phaseOffset: number;
}

export class ElfSquadManager {
  public group: Phaser.Physics.Arcade.Group;
  public units: ElfUnit[] = [];
  private scene: Phaser.Scene;
  private projectiles: ProjectileManager;
  private spawnTimer = 2800;

  constructor(scene: Phaser.Scene, projectiles: ProjectileManager) {
    this.scene = scene;
    this.projectiles = projectiles;
    this.group = scene.physics.add.group();
  }

  public countByRole(role: ElfRole): number {
    return this.units.filter((u) => u.sprite.active && u.role === role).length;
  }

  public spawnElf(role: ElfRole, sleighX: number, sleighY: number): void {
    if (this.units.filter((u) => u.sprite.active).length >= 6) return;

    const texMap: Record<ElfRole, string> = {
      shielder: 'elf_shielder',
      harasser: 'elf_harasser',
      booster: 'elf_booster',
    };
    const hpMap: Record<ElfRole, number> = {
      shielder: BALANCE.elves.shielderHp,
      harasser: BALANCE.elves.harasserHp,
      booster: BALANCE.elves.boosterHp,
    };

    const startX = Math.min(GAME_WIDTH + 24, sleighX + 40);
    const startY = Phaser.Math.Clamp(sleighY + Phaser.Math.Between(-60, 60), 34, GAME_HEIGHT - 44);

    const sprite = this.group.create(startX, startY, texMap[role]) as Phaser.Physics.Arcade.Sprite;
    sprite.setDepth(17);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(sprite.width * 0.9, sprite.height * 0.9);

    const unit: ElfUnit = {
      sprite,
      role,
      hp: hpMap[role],
      maxHp: hpMap[role],
      slotOffsetY: Phaser.Math.Between(-28, 28),
      fireCooldown: Phaser.Math.Between(900, 1900),
      phaseOffset: Math.random() * Math.PI * 2,
    };
    sprite.setData('elfUnit', unit);
    this.units.push(unit);
  }

  public update(
    now: number,
    dt: number,
    sleighX: number,
    sleighY: number,
    playerX: number,
    playerY: number,
    bossAggression: number
  ): void {
    // Periodic dynamic wave spawning
    this.spawnTimer -= dt * 1000;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Phaser.Math.Linear(4300, 2500, bossAggression);
      const roll = Math.random();
      let role: ElfRole = 'harasser';
      if (roll < 0.36 && this.countByRole('shielder') < 2) {
        role = 'shielder';
      } else if (roll < 0.68 && this.countByRole('booster') < 2) {
        role = 'booster';
      }
      this.spawnElf(role, sleighX, sleighY);
    }

    const t = now * 0.001;
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (!u.sprite.active) {
        this.units.splice(i, 1);
        continue;
      }

      let targetX = sleighX - 36;
      let targetY = sleighY + u.slotOffsetY;

      if (u.role === 'shielder') {
        // Interposes directly between Player's line of fire and Santa/Reindeer!
        targetX = Math.min(GAME_WIDTH - 28, sleighX - 38);
        targetY = Phaser.Math.Linear(sleighY, playerY, 0.38) + Math.sin(t * 3.2 + u.phaseOffset) * 18;
      } else if (u.role === 'harasser') {
        // Swoops into mid-screen to pelt player with fairy-light nets & ornaments
        targetX = 185 + Math.sin(t * 2.1 + u.phaseOffset) * 42;
        targetY = 55 + ((Math.sin(t * 1.7 + u.phaseOffset) + 1) * 0.5) * (GAME_HEIGHT - 110);
      } else if (u.role === 'booster') {
        // Latches right below/behind Santa's sleigh firing rocket boosters!
        targetX = sleighX - 18;
        targetY = sleighY + 20 + Math.sin(t * 6 + u.phaseOffset) * 4;
      }

      targetY = Phaser.Math.Clamp(targetY, 28, GAME_HEIGHT - 38);

      const body = u.sprite.body as Phaser.Physics.Arcade.Body;
      const vx = (targetX - u.sprite.x) * 4.2;
      const vy = (targetY - u.sprite.y) * 4.2;
      body.setVelocity(
        Phaser.Math.Clamp(vx, -190, 190),
        Phaser.Math.Clamp(vy, -160, 160)
      );

      // Attacks
      u.fireCooldown -= dt * 1000;
      if (u.fireCooldown <= 0 && u.sprite.x < GAME_WIDTH - 8) {
        if (u.role === 'harasser') {
          u.fireCooldown = Phaser.Math.Between(1800, 2700);
          const angle = Phaser.Math.Angle.Between(u.sprite.x, u.sprite.y, playerX, playerY);
          const spd = 148;
          this.projectiles.spawnEnemyProjectile(
            u.sprite.x - 8,
            u.sprite.y,
            Math.cos(angle) * spd,
            Math.sin(angle) * spd,
            'lights'
          );
        } else if (u.role === 'shielder') {
          u.fireCooldown = Phaser.Math.Between(2400, 3400);
          this.projectiles.spawnEnemyProjectile(u.sprite.x - 10, u.sprite.y, -155, 0, 'ornament');
        } else {
          // Booster elf focuses on rocket thrust
          u.fireCooldown = 1000;
        }
      }
    }
  }

  public damageUnit(
    unit: ElfUnit,
    dmg: number,
    onDestroyed: (x: number, y: number, role: ElfRole) => void
  ): void {
    if (!unit.sprite.active) return;
    unit.hp -= dmg;
    unit.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(65, () => {
      if (unit.sprite.active) unit.sprite.clearTint();
    });

    if (unit.hp <= 0) {
      const { x, y } = unit.sprite;
      unit.sprite.destroy();
      sfx.playHitEnemy();
      onDestroyed(x, y, unit.role);
    } else {
      sfx.playHitEnemy();
    }
  }

  public applySplashDamage(
    cx: number,
    cy: number,
    radius: number,
    dmg: number,
    onDestroyed: (x: number, y: number, role: ElfRole) => void
  ): void {
    for (const u of [...this.units]) {
      if (!u.sprite.active) continue;
      const d = Phaser.Math.Distance.Between(cx, cy, u.sprite.x, u.sprite.y);
      if (d <= radius) {
        this.damageUnit(u, dmg, onDestroyed);
      }
    }
  }
}
