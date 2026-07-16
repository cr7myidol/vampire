// 유니티 원본 ScriptableObject(.asset)에서 추출한 게임 데이터.
// 좌표계: 1 유니티 유닛 = 45px (원본 카메라 ortho size 8 → 화면높이 16유닛 = 720px)
// 스프라이트 표시 스케일 = 유니티스케일 × U / ppu
export const U = 45;

// facesLeft: 스프라이트 시트의 기본 방향 (HeroKnight는 오른쪽, LightBandit은 왼쪽)
export const CHARACTERS = {
  knight: { name: 'Knight', hp: 800, atk: 100, def: 0, speed: 25, firstWeapon: 'Whip', facesLeft: false },
  bandit: { name: 'Bandit', hp: 500, atk: 100, def: 0, speed: 30, firstWeapon: 'Axe',  facesLeft: true },
};

// scale = 프리팹 스케일(2/2.5/3/2) × U/100(ppu)
export const ENEMIES = {
  flyingeye: { hp: 7,  atk: 40,  speed: 20, crystal: 'blue',  scale: 0.9 },
  goblin:    { hp: 15, atk: 50,  speed: 15, crystal: 'blue',  scale: 1.125 },
  mushroom:  { hp: 30, atk: 75,  speed: 15, crystal: 'green', scale: 1.35 },
  skeleton:  { hp: 50, atk: 100, speed: 15, crystal: 'red',   scale: 0.9 },
};

export const CRYSTALS = {
  blue:  { exp: 10, img: 'crystal_blue' },
  green: { exp: 20, img: 'crystal_green' },
  red:   { exp: 40, img: 'crystal_red' },
};

// attackSpeed = 발사 주기(초), inactiveDelay = 유지시간(초)
export const WEAPONS = {
  Whip:      { atk: 10, cooldown: 1.3, life: 0.2, icon: 'icon_whip',      desc: 'Attacks horizontally, passes through enemies' },
  Axe:       { atk: 15, cooldown: 3,   life: 2,   icon: 'icon_axe',       desc: 'High damage, high area scaling' },
  Bible:     { atk: 10, cooldown: 6,   life: 2.5, icon: 'icon_bible',     desc: 'Orbits around the character' },
  Lightning: { atk: 15, cooldown: 3.5, life: 0.3, icon: 'icon_lightning', desc: 'Strikes at random enemies' },
  MagicWand: { atk: 10, cooldown: 1.5, life: 3,   icon: 'icon_magicwand', desc: 'Fires at the nearest enemy' },
  FireWand:  { atk: 15, cooldown: 4,   life: 4,   icon: 'icon_firewand',  desc: 'Fires at a random enemy, deals heavy damage' },
};

export const ACCESSORIES = {
  Spinach:   { icon: 'acc_spinach',   desc: 'Raises inflicted damage by 10%' },
  Armor:     { icon: 'acc_armor',     desc: 'Reduces incoming damage by 10%' },
  EmptyTome: { icon: 'acc_emptytome', desc: 'Reduces weapons cooldown by 8%' },
  Wings:     { icon: 'acc_wings',     desc: 'Character moves 10% faster' },
  Clover:    { icon: 'acc_clover',    desc: 'Character gets 20% luckier' },
  Crown:     { icon: 'acc_crown',     desc: 'Character gains 8% more experience' },
};

export const WEAPON_KEYS = Object.keys(WEAPONS);
export const ACC_KEYS = Object.keys(ACCESSORIES);
