export const GAME_WIDTH = 480;
export const GAME_HEIGHT = 270;

export const BALANCE = {
  player: {
    maxHp: 100,
    speed: 148,
    turboMultiplier: 1.45,
    slowedMultiplier: 0.55,
    maxStamina: 100,
    staminaRegen: 18, // per sec
    turboDrain: 38,   // per sec
    dodgeCost: 28,
    dodgeDurationMs: 360,
    dodgeCooldownMs: 950,
    shovelCooldownMs: 1400,
    shovelDurationMs: 240,
  },
  weapons: {
    snowSmall: {
      damage: 8,
      speed: 290,
      cooldownMs: 155,
    },
    snowMedium: {
      chargeTimeMs: 380,
      damage: 24,
      speed: 255,
    },
    snowLarge: {
      chargeTimeMs: 850,
      damage: 56,
      speed: 215,
      stunMs: 1300,
    },
    carrot: {
      damage: 13,
      speed: 360,
      cooldownMs: 210,
      burstCount: 2,
    },
    snowman: {
      damageDirect: 26,
      damageSplash: 30,
      splashRadius: 46,
      speedX: 195,
      speedY: -95,
      gravity: 210,
      cooldownMs: 1650,
    },
    shovel: {
      meleeDamage: 32,
      reflectDamageMultiplier: 2.2,
      reflectSpeed: 330,
    },
  },
  convoy: {
    santaMaxHp: 620,
    reindeerCount: 5, // 4 regular reindeer + 1 Rudolph at front
    reindeerHp: 68,
    rudolphHp: 105,
    giftCount: 8,
    giftHp: 36,
    giftArmorReduction: 0.42, // Santa takes reduced damage while gifts remain
  },
  pursuit: {
    startDistance: 95,     // meters
    minDistance: 35,       // closest pursuit distance
    maxEscapeDistance: 300,// if distance >= 300m -> Santa escapes!
    baseSantaPullPerSec: 4.8,
    perReindeerPull: 2.35, // each alive reindeer adds escape pull!
    perBoosterElfPull: 7.5,// booster elves rapidly push Santa toward escape!
    playerBaseChasePerSec: 12.2, // normal player pursuit speed
    playerTurboChaseBonus: 13.5, // active turbo reels Santa in fast!
    playerSlowedPenalty: 9.2,    // tangled in fairy lights -> losing ground fast!
  },
  elves: {
    shielderHp: 58,
    harasserHp: 34,
    boosterHp: 44,
  },
} as const;

export type WeaponType = 'snowball' | 'carrot' | 'snowman';
