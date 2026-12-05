import Phaser from 'phaser';
import { BALANCE, GAME_HEIGHT, GAME_WIDTH } from '../config/balance';

export type PlayerProjKind = 'snow_s' | 'snow_m' | 'snow_l' | 'carrot' | 'snowman' | 'reflected';
export type EnemyProjKind = 'ornament' | 'candycane' | 'lights';
export type PickupKind = 'heal' | 'turbo';

export class ProjectileManager {
  public playerGroup: Phaser.Physics.Arcade.Group;
  public enemyGroup: Phaser.Physics.Arcade.Group;
  public pickupGroup: Phaser.Physics.Arcade.Group;
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.playerGroup = scene.physics.add.group({
      maxSize: 90,
      runChildUpdate: false,
    });
    this.enemyGroup = scene.physics.add.group({
      maxSize: 90,
      runChildUpdate: false,
    });
    this.pickupGroup = scene.physics.add.group({
      maxSize: 24,
      runChildUpdate: false,
    });
  }

  public spawnPlayerProjectile(
    x: number,
    y: number,
    kind: PlayerProjKind,
    vyOffset = 0,
    customDamage?: number,
    customTexture?: string
  ): Phaser.Physics.Arcade.Sprite | null {
    let tex = 'proj_snow_s';
    let dmg: number = BALANCE.weapons.snowSmall.damage;
    let vx: number = BALANCE.weapons.snowSmall.speed;
    let vy: number = vyOffset;
    let gravityY = 0;

    switch (kind) {
      case 'snow_s':
        tex = 'proj_snow_s';
        dmg = BALANCE.weapons.snowSmall.damage;
        vx = BALANCE.weapons.snowSmall.speed;
        break;
      case 'snow_m':
        tex = 'proj_snow_m';
        dmg = BALANCE.weapons.snowMedium.damage;
        vx = BALANCE.weapons.snowMedium.speed;
        break;
      case 'snow_l':
        tex = 'proj_snow_l';
        dmg = BALANCE.weapons.snowLarge.damage;
        vx = BALANCE.weapons.snowLarge.speed;
        break;
      case 'carrot':
        tex = 'proj_carrot';
        dmg = BALANCE.weapons.carrot.damage;
        vx = BALANCE.weapons.carrot.speed;
        break;
      case 'snowman':
        tex = 'proj_snowman';
        dmg = BALANCE.weapons.snowman.damageDirect;
        vx = BALANCE.weapons.snowman.speedX;
        vy = BALANCE.weapons.snowman.speedY + vyOffset;
        gravityY = BALANCE.weapons.snowman.gravity;
        break;
      case 'reflected':
        tex = customTexture ?? 'enemy_ornament';
        dmg = customDamage ?? 40;
        vx = BALANCE.weapons.shovel.reflectSpeed;
        break;
    }

    const s = this.playerGroup.get(x, y, tex) as Phaser.Physics.Arcade.Sprite | null;
    if (!s) return null;

    s.setTexture(tex);
    s.setActive(true).setVisible(true);
    s.setPosition(x, y);
    s.setRotation(0);
    s.setTint(kind === 'reflected' ? 0x55ffff : 0xffffff);
    s.setDepth(18);

    const body = s.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.reset(x, y);
    body.setSize(s.width * 0.85, s.height * 0.85);
    body.setAllowGravity(gravityY !== 0);
    body.setGravityY(gravityY);
    body.setVelocity(vx, vy);

    s.setData('kind', kind);
    s.setData('damage', dmg);
    s.setData('born', this.scene.time.now);
    return s;
  }

  public spawnEnemyProjectile(
    x: number,
    y: number,
    vx: number,
    vy: number,
    kind: EnemyProjKind
  ): Phaser.Physics.Arcade.Sprite | null {
    const texMap: Record<EnemyProjKind, string> = {
      ornament: 'enemy_ornament',
      candycane: 'enemy_candycane',
      lights: 'enemy_lights',
    };
    const dmgMap: Record<EnemyProjKind, number> = {
      ornament: 14,
      candycane: 16,
      lights: 8,
    };

    const tex = texMap[kind];
    const s = this.enemyGroup.get(x, y, tex) as Phaser.Physics.Arcade.Sprite | null;
    if (!s) return null;

    s.setTexture(tex);
    s.setActive(true).setVisible(true);
    s.setPosition(x, y);
    s.setRotation(0);
    s.clearTint();
    s.setDepth(19);

    const body = s.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.reset(x, y);
    body.setSize(s.width * 0.8, s.height * 0.8);
    body.setAllowGravity(false);
    body.setGravityY(0);
    body.setVelocity(vx, vy);

    s.setData('kind', kind);
    s.setData('damage', dmgMap[kind]);
    s.setData('born', this.scene.time.now);
    s.setData('baseVy', vy);
    return s;
  }

  public spawnPickup(x: number, y: number, kind: PickupKind): void {
    const tex = kind === 'heal' ? 'pickup_heal' : 'pickup_turbo';
    const s = this.pickupGroup.get(x, y, tex) as Phaser.Physics.Arcade.Sprite | null;
    if (!s) return;

    s.setTexture(tex);
    s.setActive(true).setVisible(true);
    s.setPosition(x, y);
    s.setDepth(16);

    const body = s.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.reset(x, y);
    body.setAllowGravity(false);
    body.setVelocity(-72, Phaser.Math.Between(-16, 16));

    s.setData('kind', kind);
    s.setData('born', this.scene.time.now);
  }

  public update(time: number, dt: number): void {
    // Cleanup & animate player projectiles
    this.playerGroup.children.each((obj) => {
      const s = obj as Phaser.Physics.Arcade.Sprite;
      if (!s.active) return true;
      const kind = s.getData('kind') as PlayerProjKind;
      if (kind === 'snowman' || kind === 'reflected') {
        s.rotation += 7 * dt;
      } else if (kind === 'snow_l') {
        s.rotation += 4 * dt;
      }
      if (s.x > GAME_WIDTH + 40 || s.x < -30 || s.y > GAME_HEIGHT + 30 || s.y < -40) {
        this.killSprite(s);
      }
      return true;
    });

    // Update enemy projectiles (candy canes curve & spin; lights pulse)
    this.enemyGroup.children.each((obj) => {
      const s = obj as Phaser.Physics.Arcade.Sprite;
      if (!s.active) return true;
      const kind = s.getData('kind') as EnemyProjKind;
      const age = (time - (s.getData('born') as number)) * 0.001;
      const body = s.body as Phaser.Physics.Arcade.Body;

      if (kind === 'candycane') {
        s.rotation -= 9 * dt;
        // Sinusoidal boomerang wave + gentle acceleration back right after 1.35s
        body.velocity.y = (s.getData('baseVy') as number) + Math.cos(age * 6.5) * 68;
        if (age > 1.35) {
          body.velocity.x += 170 * dt;
        }
      } else if (kind === 'lights') {
        s.rotation = Math.sin(age * 12) * 0.22;
      }

      if (s.x < -40 || s.x > GAME_WIDTH + 50 || s.y < -40 || s.y > GAME_HEIGHT + 40) {
        this.killSprite(s);
      }
      return true;
    });

    // Bobbing pickups
    this.pickupGroup.children.each((obj) => {
      const s = obj as Phaser.Physics.Arcade.Sprite;
      if (!s.active) return true;
      const age = (time - (s.getData('born') as number)) * 0.001;
      s.y += Math.sin(age * 7) * 0.35;
      if (s.x < -25) {
        this.killSprite(s);
      }
      return true;
    });
  }

  public killSprite(s: Phaser.Physics.Arcade.Sprite): void {
    s.setActive(false).setVisible(false);
    const body = s.body as Phaser.Physics.Arcade.Body | null;
    if (body) {
      body.stop();
      body.enable = false;
    }
  }
}
