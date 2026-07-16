export default class StartScene extends Phaser.Scene {
  constructor() { super('Start'); }

  preload() {
    // 전 씬 공용 에셋 로드
    this.load.image('background', 'assets/ui/BackGround.png');
    this.load.image('grass', 'assets/map/grass.png');
    this.load.spritesheet('heroknight', 'assets/player/heroknight.png', { frameWidth: 100, frameHeight: 55 });
    this.load.atlas('lightbandit', 'assets/player/lightbandit.png', 'assets/player/lightbandit.json');

    for (const e of ['flyingeye', 'goblin', 'mushroom', 'skeleton']) {
      this.load.spritesheet(e + '_move', `assets/enemy/${e}_move.png`, { frameWidth: 150, frameHeight: 150 });
      this.load.spritesheet(e + '_death', `assets/enemy/${e}_death.png`, { frameWidth: 150, frameHeight: 150 });
    }

    for (const w of ['whip', 'axe', 'bible', 'lightning', 'magicWand', 'fireWand', 'pigeon'])
      this.load.image('icon_' + w.toLowerCase(), `assets/weapon/${w}.png`);
    for (const fx of ['whip', 'lightning', 'magicwand', 'firewand'])
      this.load.image('fx_' + fx, `assets/weapon/fx_${fx}.png`);

    this.load.image('crystal_blue', 'assets/crystal/blueCrystal.png');
    this.load.image('crystal_green', 'assets/crystal/greenCrystal.png');
    this.load.image('crystal_red', 'assets/crystal/redCrystal.png');

    for (const a of ['armor', 'clover', 'emptyTome', 'spinach', 'wings'])
      this.load.image('acc_' + a.toLowerCase(), `assets/acc/${a}.png`);
    this.load.image('acc_crown', 'assets/acc/clown.png'); // 원본 파일명이 clown.png

    this.load.image('killIcon', 'assets/ui/killIcon.png');
    this.load.image('weaponSlot', 'assets/ui/weaponSlot.png');
    this.load.image('accessorySlot', 'assets/ui/accessorySlot.png');
  }

  create() {
    const W = this.scale.width, H = this.scale.height;
    this.add.image(W / 2, H / 2, 'background').setDisplaySize(W, H);
    this.add.rectangle(0, 0, W, H, 0x000000, 0.35).setOrigin(0);

    this.add.text(W / 2, 130, 'KORION SURVIVAL', {
      fontFamily: 'monospace', fontSize: '64px', color: '#ffdd55', stroke: '#000', strokeThickness: 8,
    }).setOrigin(0.5);
    this.add.text(W / 2, 195, '- Survive 10 minutes -', {
      fontFamily: 'monospace', fontSize: '24px', color: '#ffffff', stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5);

    this.add.text(W / 2, 300, 'Choose your character', {
      fontFamily: 'monospace', fontSize: '26px', color: '#ffffff',
    }).setOrigin(0.5);

    // 캐릭터 선택 카드
    if (!this.anims.exists('sel_knight')) {
      this.anims.create({ key: 'sel_knight', frames: this.anims.generateFrameNumbers('heroknight', { start: 0, end: 7 }), frameRate: 8, repeat: -1 });
      this.anims.create({ key: 'sel_bandit', frames: ['b0', 'b1', 'b1', 'b2', 'b3', 'b3'].map(f => ({ key: 'lightbandit', frame: f })), frameRate: 4, repeat: -1 });
    }

    this.makeCard(W / 2 - 180, 460, 'knight', 'KNIGHT', 'HP 800 / SPD 25\nWeapon: Whip', 'sel_knight', 3, false);
    this.makeCard(W / 2 + 180, 460, 'bandit', 'BANDIT', 'HP 500 / SPD 30\nWeapon: Axe', 'sel_bandit', 3.4, true);

    this.add.text(W / 2, H - 60, 'Move: WASD / Arrow keys    Pause: ESC', {
      fontFamily: 'monospace', fontSize: '18px', color: '#ccccdd',
    }).setOrigin(0.5);
  }

  makeCard(x, y, key, title, sub, animKey, scale, flip) {
    const box = this.add.rectangle(x, y, 280, 300, 0x1b1b2f, 0.92).setStrokeStyle(3, 0x8888aa).setInteractive({ useHandCursor: true });
    const spr = this.add.sprite(x, y - 40, 'heroknight').setScale(scale).setFlipX(flip); // 오른쪽 보게
    spr.play(animKey);
    this.add.text(x, y + 70, title, { fontFamily: 'monospace', fontSize: '28px', color: '#ffdd55' }).setOrigin(0.5);
    this.add.text(x, y + 115, sub, { fontFamily: 'monospace', fontSize: '16px', color: '#ccccdd', align: 'center' }).setOrigin(0.5);
    box.on('pointerover', () => box.setStrokeStyle(3, 0xffdd55));
    box.on('pointerout', () => box.setStrokeStyle(3, 0x8888aa));
    box.on('pointerdown', () => this.scene.start('Game', { character: key }));
  }
}
