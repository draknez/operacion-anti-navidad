import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/balance';

type Palette = Record<string, string>;

const PAL: Palette = {
  '.': '',
  'k': '#0b0e17', // deep outline
  'w': '#f4f8ff', // pure snow white
  's': '#c3d9f7', // shaded snow
  'i': '#71b8ff', // ice blue
  'c': '#2ce8f5', // neon cyan thruster/frost
  'g': '#58b847', // anti-navidad grinch green
  'G': '#2d7a2d', // dark green shade
  'y': '#ffe047', // gold / goggles / star
  'o': '#ff8826', // carrot orange
  'O': '#c95310', // dark orange
  'r': '#e8293f', // santa crimson
  'R': '#991529', // dark crimson
  'b': '#8a502b', // reindeer brown
  'B': '#572f18', // dark wood / brown
  't': '#d6a574', // antlers / tan
  'm': '#5f6c85', // steel metal
  'M': '#363f52', // dark iron
  'p': '#b84aff', // gift purple
  'n': '#ff3b9a', // neon pink light
  'l': '#5dff6b', // fairy green light
};

function bakeGrid(scene: Phaser.Scene, key: string, rows: string[], scale = 1): void {
  if (scene.textures.exists(key)) return;
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const canvasTex = scene.textures.createCanvas(key, w * scale, h * scale);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.clearRect(0, 0, w * scale, h * scale);

  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const color = PAL[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }
  canvasTex.refresh();
}

export function generateAllPixelTextures(scene: Phaser.Scene): void {
  // 1. Generic crisp 2x2 pixel for snow, confetti, sparks & speed lines
  bakeGrid(scene, 'px', ['ww', 'ww'], 1);

  // 2. Player: Anti-Navidad Rebel on Cryo Jet-Sled (28x20) - 2 flight frames + dodge frame
  const playerBase0 = [
    '..........kkkkkk............',
    '.........kGGGGggk...........',
    '........krkggggyyk..........', // mischievous brow + yellow goggles
    '....kkkkkrkggggggk..........', // flowing red-torn anti-xmas scarf
    '...krrrrkkGGGGgkkk..........',
    '....kkkk..kmmmmmmkkkk.......',
    '.....cciiikMMMMMMMMsskk.....', // cryo thruster + snow cannon nose
    '...ccciiiikmMMMMMMmwwwwk....',
    '..cc..kkkkkmmmmmmmmssskk....',
    '.....kBBBBBBBBBBBBBBkk......',
    '....kBmmmmmmmmmmmmmmBk......',
    '......kk..........kk........',
    '....kkkkkkkkkkkkkkkkkkkk....', // steel ski runner
    '...kmmmmmmmmmmmmmmmmmmmk....',
    '....kkkkkkkkkkkkkkkkkkk.....',
  ];
  const playerBase1 = [
    '..........kkkkkk............',
    '.........kGGGGggk...........',
    '........k.kggggyyk..........',
    '..kkkkk.krkggggggk..........', // scarf flapping up
    '.krrrrrkk.kGGGGgkkk.........',
    '..kkkkk...kmmmmmmkkkk.......',
    '....ccciiikMMMMMMMMsskk.....',
    '.ccccciiiikmMMMMMMmwwwwk....',
    '...c..kkkkkmmmmmmmmssskk....',
    '.....kBBBBBBBBBBBBBBkk......',
    '....kBmmmmmmmmmmmmmmBk......',
    '......kk..........kk........',
    '....kkkkkkkkkkkkkkkkkkkk....',
    '...kmmmmmmmmmmmmmmmmmmmk....',
    '....kkkkkkkkkkkkkkkkkkk.....',
  ];
  const playerDodge = [
    '......cccccccccccccc........',
    '....cciiiiiiiiiiiiiicc......',
    '...ciikkkkkkkkkkkkkkiic.....',
    '..ciikggggggggmmmmmmkiic....',
    '..ciikMMMMMMMMMMMMMMkiic....',
    '...ciikkkkkkkkkkkkkkiic.....',
    '....cciiiiiiiiiiiiiicc......',
    '......cccccccccccccc........',
  ];
  bakeGrid(scene, 'player_0', playerBase0);
  bakeGrid(scene, 'player_1', playerBase1);
  bakeGrid(scene, 'player_dodge', playerDodge);

  // 3. Player Weapons
  // Small Snowball (6x6)
  bakeGrid(scene, 'proj_snow_s', [
    '.kkkk.',
    'kwwwwk',
    'kwwwsk',
    'kwsssk',
    'kssisk',
    '.kkkk.',
  ]);

  // Medium Snowball (10x10)
  bakeGrid(scene, 'proj_snow_m', [
    '..kkkkkk..',
    '.kwwwwwwk.',
    'kwwwwwwwwk',
    'kwwwwwwwsk',
    'kwwwwssisk',
    'kwwwssiiik',
    'kwsssiiiik',
    '.kssiiiik.',
    '..kkkkkk..',
  ]);

  // Giant Charged Snowball Boulder (16x16)
  bakeGrid(scene, 'proj_snow_l', [
    '....kkkkkkkk....',
    '..kkwwwwwwwwkk..',
    '.kwwwwwwwwwwwwk.',
    '.kwwcwwwwwwwwsk.',
    'kwwcccwwwwwwwssk',
    'kwwwcwwwwwwwssik',
    'kwwwwwwwwwwssiik',
    'kwwwwwwwwwssiiik',
    'kwwwwwwwsssiiiik',
    'kwwwwssssiiiciik',
    '.kwwssssiiiccck.',
    '.ksssssiiiicck..',
    '..kkssssiiiikk..',
    '....kkkkkkkk....',
  ]);

  // Sharp Carrot Dart (13x5)
  bakeGrid(scene, 'proj_carrot', [
    'kk.kkkkkkkk..',
    'kggkoooooook.',
    '.kgkoooooooook',
    'kggkOOOOOOOk.',
    'kk.kkkkkkkk..',
  ]);

  // Explosive Snowman Bomb (14x16)
  bakeGrid(scene, 'proj_snowman', [
    '....kkkkkk....',
    '....kMMMMk..cy', // top hat + icy spark fuse
    '...kkkkkkkkc..',
    '....kwwwwk....',
    '...kwkwkwsk...',
    '...kwwwooook..', // carrot nose
    '....kssssk....',
    '..kkwwwwwwkk..',
    '.kwwwwkwwwwwk.',
    '.kwwwwwwwwwsk.',
    '.kwwwwkwwwwsk.',
    '.kwssssssssik.',
    '..kkssssiikk..',
    '....kkkkkk....',
  ]);

  // Snow Shovel Melee / Reflector Slash Arc (22x30)
  bakeGrid(scene, 'fx_shovel_slash', [
    '.......kkkkcww........',
    '.........kkccwwc......',
    '...........kccwwcc....',
    '............kccwwwc...',
    '.............kccwwwc..',
    '..............kccwwwc.',
    '...kkkkkk.....kmccwwwc',
    '..kBBBBBBkkkkkmmccwwwc',
    '..kBBBBBBBBBBmmmccwwwc',
    '...kkkkkk.....kmccwwwc',
    '..............kccwwwc.',
    '.............kccwwwc..',
    '............kccwwwc...',
    '...........kccwwcc....',
    '.........kkccwwc......',
    '.......kkkkcww........',
  ]);

  // 4. Santa's Sleigh + Santa + Gifts + Reindeer + Rudolph
  // Sleigh Hull (44x22)
  bakeGrid(scene, 'sleigh_hull', [
    '..kkkk........................kkkk..........',
    '.kyyyyk......................kyyyyk.........',
    '.kyrrryk....................kyrrrryk........',
    'kkyrrrrykkkkkkkkkkkkkkkkkkkkyrrrrrryk.......',
    'krrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrykk.....',
    'kyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyrrrryk....',
    'krrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrryk....',
    'kRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRyk....',
    '.kRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRkk.....',
    '..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.......',
    '.....kyyk....................kyyk...........',
    '....kyyyk....................kyyyk..........',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
    'kyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyk',
    '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
  ]);

  // Santa Character (18x18) - normal & enraged
  bakeGrid(scene, 'santa_0', [
    '.....kkkkkk.......',
    '....krrrrrrk......',
    '...krrrrrrrrkk....',
    '..kwwwwwwwwkrwk...',
    '..kwsskksswk.kk...',
    '..kwwwwwwwwk......',
    '.kwwwwwwwwwwk.....',
    '.kwwwwwwwwwwk.....',
    '..krrrrrrrrk......',
    '.krrrrwwrrrrk.....',
    '.krrrryyrrrrk.....',
    '..krrrrrrrrk......',
  ]);

  bakeGrid(scene, 'santa_angry', [
    '.....kkkkkk.......',
    '....krrrrrrk......',
    '...krrrrrrrrkk....',
    '..kwwwwwwwwkrwk...',
    '..kwrrkkrrwk.kk...', // glowing angry eyes!
    '..kwwwwwwwwk......',
    '.kwwwwwwwwwwk.....',
    '.kwwwwwwwwwwk.....',
    '..krrrrrrrrk......',
    '.krrrrwwrrrrk.....',
    '.krrrryyrrrrk.....',
    '..krrrrrrrrk......',
  ]);

  // Destructible Gift Boxes (10x10 - 3 festive color variants)
  bakeGrid(scene, 'gift_0', [
    'kkkkkkkkkk',
    'krrryyrrrk',
    'krrryyrrrk',
    'kyyyyyyyyk',
    'kyyyyyyyyk',
    'krrryyrrrk',
    'kRRRyyRRRk',
    'kRRRyyRRRk',
    'kkkkkkkkkk',
  ]);
  bakeGrid(scene, 'gift_1', [
    'kkkkkkkkkk',
    'kgggyygggk',
    'kgggyygggk',
    'kyyyyyyyyk',
    'kyyyyyyyyk',
    'kgggyygggk',
    'kGGGyyGGGk',
    'kGGGyyGGGk',
    'kkkkkkkkkk',
  ]);
  bakeGrid(scene, 'gift_2', [
    'kkkkkkkkkk',
    'kpppwwpppk',
    'kpppwwpppk',
    'kwwwwwwwwk',
    'kwwwwwwwwk',
    'kpppwwpppk',
    'kpppwwpppk',
    'kpppwwpppk',
    'kkkkkkkkkk',
  ]);

  // Reindeer (22x16 - 2 galloping frames) + Rudolph (glowing red nose!)
  bakeGrid(scene, 'reindeer_0', [
    '............kt.tk.....',
    '.............ktk......',
    '.............kbkkkk...',
    '............kbbbbkbk..',
    '...........kbybbbbbk..',
    '..kk......kkbbbbbbk...',
    '.kwwkkkkkkbbbbbbbk....',
    '..kbbbbbbbbbbbbbbk....',
    '..kBBBBBBBBBBBBBk.....',
    '.kBBk........kBBk.....',
    'kBBk..........kBBk....',
  ]);
  bakeGrid(scene, 'reindeer_1', [
    '............kt.tk.....',
    '.............ktk......',
    '.............kbkkkk...',
    '............kbbbbkbk..',
    '...........kbybbbbbk..',
    '..kk......kkbbbbbbk...',
    '.kwwkkkkkkbbbbbbbk....',
    '..kbbbbbbbbbbbbbbk....',
    '..kBBBBBBBBBBBBBk.....',
    '...kBBk....kBBk.......',
    '....kBBk..kBBk........',
  ]);
  bakeGrid(scene, 'rudolph_0', [
    '............kt.tk.....',
    '.............ktk......',
    '.............kbkkkkrr.',
    '............kbbbbkbrrk', // bright red nose!
    '...........kbybbbbbkr.',
    '..kk......kkbbbbbbk...',
    '.kwwkkkkkkbbbbbbbk....',
    '..kbbbbbbbbbbbbbbk....',
    '..kBBBBBBBBBBBBBk.....',
    '.kBBk........kBBk.....',
    'kBBk..........kBBk....',
  ]);
  bakeGrid(scene, 'rudolph_1', [
    '............kt.tk.....',
    '.............ktk......',
    '.............kbkkkkrr.',
    '............kbbbbkbrrk',
    '...........kbybbbbbkr.',
    '..kk......kkbbbbbbk...',
    '.kwwkkkkkkbbbbbbbk....',
    '..kbbbbbbbbbbbbbbk....',
    '..kBBBBBBBBBBBBBk.....',
    '...kBBk....kBBk.......',
    '....kBBk..kBBk........',
  ]);

  // 5. Elf Escort Mini-Sleighs (3 distinct silhouettes & roles!)
  // Shielder Elf (holds tall peppermint/wood shield on the left to block player shots!)
  bakeGrid(scene, 'elf_shielder', [
    '.kkkk....kkkk.........',
    'krwwrk..kggggk........',
    'kwrrwk.kggggggk.......',
    'krwwrk..ksskksk.......',
    'kwrrwk..kggggk........',
    'krwwrkkkkBBBBkkkk.....',
    'kwrrwkBBBBBBBBBBk.....',
    'krwwrkyyyyyyyyyyk.....',
    '.kkkk.kkkkkkkkkkk.....',
  ]);

  // Harasser Elf (fast red/green mini-sled slinging fairy-light nets)
  bakeGrid(scene, 'elf_harasser', [
    '......kkkkk.......',
    '.....kgggggk......',
    '....klkgggk.......',
    '....ksskksk.......',
    '..kkkrrrrrkkkk....',
    '.krrrrrrrrrrryk...',
    '..kyyyyyyyyyyk....',
    '...kkkkkkkkkk.....',
  ]);

  // Booster Elf (strapped with candy-striped firework rockets pushing Santa forward!)
  bakeGrid(scene, 'elf_booster', [
    '......kkkk........',
    '.....kyyyyk.......',
    '.....ksskksk......',
    '.kkkkkggggkkkkkk..',
    'oyyrrwrrrrwrrrwwk.',
    'oyyrrwrrrrwrrrwwk.',
    '.kkkkkkkkkkkkkkk..',
  ]);

  // 6. Enemy Christmas Projectiles & Pickups
  // Ornament Bomb (9x10)
  bakeGrid(scene, 'enemy_ornament', [
    '...kyk...',
    '..kyyyk..',
    '.krrrrrk.',
    'krrwwrrrk',
    'krrwrrrrk',
    'krrrrrRRk',
    'kRRRRRRRk',
    '.kRRRRRk.',
    '..kkkkk..',
  ]);

  // Candy Cane Boomerang (11x11)
  bakeGrid(scene, 'enemy_candycane', [
    '..kkkkkk...',
    '.krrwwrrk..',
    'kwwk..kwwk.',
    'krrk..krrk.',
    '.kk...kwwk.',
    '......krrk.',
    '......kwwk.',
    '......krrk.',
    '......kwwk.',
    '.......kk..',
  ]);

  // Tangled Fairy Lights Net (14x10 - slows player!)
  bakeGrid(scene, 'enemy_lights', [
    '..kk..kk..kk..',
    '.kyykkllkknnkk',
    'kk..kk..kk..kk',
    'kcck..kyyk.krr',
    '.kk.kkkkkk..kk',
    '..kllk..kcck..',
    '..kkkk..kkkk..',
  ]);

  // Pickups (Heal Ice Heart, Cryo Turbo Cell)
  bakeGrid(scene, 'pickup_heal', [
    '.kkk..kkk.',
    'kccckkccck',
    'kcwwccwwck',
    'kcccccccck',
    '.kcccccck.',
    '..kcccck..',
    '...kcck...',
    '....kk....',
  ]);

  bakeGrid(scene, 'pickup_turbo', [
    '..kkkkkk..',
    '.kyyyyyyk.',
    '.kcccccck.',
    '.kcwwwwck.',
    '.kcccccck.',
    '.kyyyyyyk.',
    '..kkkkkk..',
  ]);

  // 7. Procedural Parallax Pixel Background Layers (480x270)
  createParallaxTextures(scene);
}

function createParallaxTextures(scene: Phaser.Scene): void {
  // Layer 0: Night Sky + Stars + Aurora Borealis
  if (!scene.textures.exists('bg_sky')) {
    const sky = scene.textures.createCanvas('bg_sky', GAME_WIDTH, GAME_HEIGHT)!;
    const ctx = sky.getContext();
    const bands = ['#050814', '#080e21', '#0c1733', '#112247', '#162d59'];
    const bandH = Math.ceil(GAME_HEIGHT / bands.length);
    bands.forEach((col, idx) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, idx * bandH, GAME_WIDTH, bandH);
    });

    // Pixel Aurora Borealis ribbon
    for (let x = 0; x < GAME_WIDTH; x += 2) {
      const wave = Math.round(Math.sin(x * 0.025) * 14 + Math.cos(x * 0.06) * 6);
      const baseY = 48 + wave;
      ctx.fillStyle = 'rgba(44, 232, 245, 0.16)';
      ctx.fillRect(x, baseY, 2, 22);
      ctx.fillStyle = 'rgba(93, 255, 107, 0.12)';
      ctx.fillRect(x, baseY + 6, 2, 12);
    }

    // Crisp pixel stars + full moon
    for (let i = 0; i < 75; i++) {
      const sx = (i * 73 + 19) % GAME_WIDTH;
      const sy = (i * 41 + 11) % 165;
      ctx.fillStyle = i % 5 === 0 ? '#ffe047' : '#e6f2ff';
      ctx.fillRect(sx, sy, i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
    }
    // Pixel Moon in upper left-center
    ctx.fillStyle = '#e8f4ff';
    ctx.fillRect(380, 24, 26, 26);
    ctx.fillStyle = '#c3d9f7';
    ctx.fillRect(386, 30, 6, 6);
    ctx.fillRect(396, 38, 8, 5);
    sky.refresh();
  }

  // Layer 1: Distant Snowy Mountains (480x120)
  if (!scene.textures.exists('bg_mountains')) {
    const tex = scene.textures.createCanvas('bg_mountains', GAME_WIDTH, 120)!;
    const ctx = tex.getContext();
    const peaks = [
      { x: 0, w: 120, h: 85 },
      { x: 90, w: 140, h: 105 },
      { x: 200, w: 110, h: 78 },
      { x: 280, w: 150, h: 98 },
      { x: 390, w: 130, h: 86 },
    ];
    peaks.forEach((p) => {
      for (let row = 0; row < p.h; row += 2) {
        const halfW = Math.round(((p.h - row) / p.h) * (p.w / 2));
        const cx = p.x + Math.round(p.w / 2);
        const y = 120 - row;
        ctx.fillStyle = row > p.h * 0.68 ? '#8eb3db' : '#1d355e';
        ctx.fillRect(cx - halfW, y, halfW * 2, 2);
      }
    });
    tex.refresh();
  }

  // Layer 2: Midground Snowy Pine Forest (480x80)
  if (!scene.textures.exists('bg_forest')) {
    const tex = scene.textures.createCanvas('bg_forest', GAME_WIDTH, 80)!;
    const ctx = tex.getContext();
    ctx.fillStyle = '#0f203b';
    ctx.fillRect(0, 58, GAME_WIDTH, 22);
    for (let x = 0; x < GAME_WIDTH; x += 16) {
      const treeH = 34 + ((x * 13) % 24);
      const topY = 66 - treeH;
      for (let ty = 0; ty < treeH; ty += 4) {
        const span = 2 + Math.floor(ty * 0.36);
        ctx.fillStyle = '#132b47';
        ctx.fillRect(x + 8 - span, topY + ty, span * 2, 4);
        if (ty % 8 === 0) {
          ctx.fillStyle = '#6e97c4';
          ctx.fillRect(x + 8 - span, topY + ty, span * 2, 1);
        }
      }
    }
    tex.refresh();
  }

  // Layer 3: Fast-scrolling Snowy Rooftops & Chimneys at bottom (480x44)
  if (!scene.textures.exists('bg_rooftops')) {
    const tex = scene.textures.createCanvas('bg_rooftops', GAME_WIDTH, 44)!;
    const ctx = tex.getContext();
    let x = 0;
    let idx = 0;
    while (x < GAME_WIDTH) {
      const w = 44 + ((idx * 19) % 28);
      const h = 18 + ((idx * 11) % 14);
      const y = 44 - h;
      // Building body
      ctx.fillStyle = '#0a1224';
      ctx.fillRect(x, y, w - 4, h);
      // Chimney
      ctx.fillStyle = '#47242c';
      ctx.fillRect(x + 6, y - 7, 7, 7);
      ctx.fillStyle = '#dcebff';
      ctx.fillRect(x + 5, y - 8, 9, 2);
      // Snow cap on roof
      ctx.fillStyle = '#dcebff';
      ctx.fillRect(x - 1, y - 2, w - 2, 4);
      // Warm lit window
      if (idx % 2 === 0) {
        ctx.fillStyle = '#ffcf5c';
        ctx.fillRect(x + 14, y + 6, 5, 6);
      }
      x += w;
      idx++;
    }
    tex.refresh();
  }
}
