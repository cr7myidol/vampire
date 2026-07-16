import { WEAPONS, ACCESSORIES, WEAPON_KEYS, ACC_KEYS } from '../data.js';

export default class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }

  init(data) { this.game_ = data.game; }

  create() {
    const W = this.scale.width, H = this.scale.height;
    const g = this.game_;

    // 경험치 바 (상단)
    this.expBg = this.add.rectangle(0, 0, W, 26, 0x111122, 0.9).setOrigin(0);
    this.expFill = this.add.rectangle(2, 2, 0, 22, 0x3399ff).setOrigin(0);
    this.lvText = this.add.text(W - 14, 13, 'LV 1', { fontFamily: 'monospace', fontSize: '18px', color: '#ffffff' }).setOrigin(1, 0.5);

    // 타이머 / 킬수
    this.timeText = this.add.text(W / 2, 52, '0 : 00', { fontFamily: 'monospace', fontSize: '30px', color: '#ffffff', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5);
    this.add.image(W - 96, 52, 'killIcon').setScale(1.1);
    this.killText = this.add.text(W - 76, 52, '0', { fontFamily: 'monospace', fontSize: '24px', color: '#ffffff', stroke: '#000', strokeThickness: 3 }).setOrigin(0, 0.5);

    // 인벤토리 슬롯 (좌상단): 무기 6, 악세 6
    this.slotIcons = [];
    this.slotTexts = [];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 6; i++) {
        const x = 26 + i * 42, y = 52 + row * 44;
        this.add.image(x, y, row === 0 ? 'weaponSlot' : 'accessorySlot').setScale(0.8).setAlpha(0.85);
        const icon = this.add.image(x, y, 'icon_whip').setScale(0.6).setVisible(false);
        const txt = this.add.text(x + 12, y + 8, '', { fontFamily: 'monospace', fontSize: '13px', color: '#ffff66', stroke: '#000', strokeThickness: 3 });
        this.slotIcons.push(icon); this.slotTexts.push(txt);
      }
    }

    // 이벤트 연결 (씬 종료 시 해제 — 재시작 시 중복 방지)
    g.events.on('exp', () => this.refreshExp());
    g.events.on('time', () => this.refreshTime());
    g.events.on('kill', () => this.killText.setText(String(g.killCount)));
    g.events.on('inventory', () => this.refreshInventory());
    g.events.on('levelup', () => this.showLevelUp());
    this.events.once('shutdown', () => {
      for (const ev of ['exp', 'time', 'kill', 'inventory', 'levelup']) g.events.off(ev);
    });
    this.refreshExp();
    this.refreshInventory();

    this.windowLayer = this.add.container(0, 0);
  }

  refreshExp() {
    const g = this.game_;
    this.expFill.width = (this.scale.width - 4) * g.exp / g.maxExp;
    this.lvText.setText('LV ' + g.level);
  }

  refreshTime() {
    const g = this.game_;
    const m = Math.floor(g.elapsed / 60), s = g.elapsed % 60;
    this.timeText.setText(m + ' : ' + (s < 10 ? '0' + s : s));
  }

  refreshInventory() {
    const g = this.game_;
    const fill = (entries, offset, iconOf) => {
      let i = 0;
      for (const [key, lv] of entries) {
        if (i >= 6) break;
        this.slotIcons[offset + i].setTexture(iconOf(key)).setVisible(true);
        this.slotTexts[offset + i].setText(String(lv));
        i++;
      }
    };
    fill(Object.entries(g.weapons).map(([k, w]) => [k, w.level]), 0, k => WEAPONS[k].icon);
    fill(Object.entries(g.accessories), 6, k => ACCESSORIES[k].icon);
  }

  // ---------- 레벨업 선택창 ----------
  showLevelUp() {
    const g = this.game_;
    g.scene.pause();
    const W = this.scale.width, H = this.scale.height;
    const layer = this.windowLayer;
    layer.removeAll(true);

    layer.add(this.add.rectangle(0, 0, W, H, 0x000000, 0.6).setOrigin(0));
    const slotNum = Phaser.Math.Between(0, 99) < g.stats.luck ? 4 : 3;
    const panelH = slotNum * 150 + 90;
    layer.add(this.add.rectangle(W / 2, H / 2, 560, panelH, 0x1b1b2f, 0.97).setStrokeStyle(3, 0xccaa44));
    layer.add(this.add.text(W / 2, H / 2 - panelH / 2 + 34, 'LEVEL UP !', { fontFamily: 'monospace', fontSize: '30px', color: '#ffdd55' }).setOrigin(0.5));

    // 원본 확률: 슬롯당 40% 무기 / 60% 악세서리, 중복 없음
    const taken = new Set();
    const choices = [];
    for (let i = 0; i < slotNum; i++) {
      let pick;
      if (Phaser.Math.Between(0, 9) < 4) {
        do pick = { kind: 'weapon', key: WEAPON_KEYS[Phaser.Math.Between(0, WEAPON_KEYS.length - 1)] };
        while (taken.has(pick.key));
      } else {
        do pick = { kind: 'acc', key: ACC_KEYS[Phaser.Math.Between(0, ACC_KEYS.length - 1)] };
        while (taken.has(pick.key));
      }
      taken.add(pick.key);
      choices.push(pick);
    }

    choices.forEach((c, i) => {
      const y = H / 2 - panelH / 2 + 110 + i * 150;
      const data = c.kind === 'weapon' ? WEAPONS[c.key] : ACCESSORIES[c.key];
      const curLv = c.kind === 'weapon' ? (g.weapons[c.key]?.level) : g.accessories[c.key];
      const lvLabel = curLv ? 'LV ' + (curLv + 1) : 'New !';

      const box = this.add.rectangle(W / 2, y, 500, 132, 0x2e2e4e, 1).setStrokeStyle(2, 0x8888aa).setInteractive({ useHandCursor: true });
      const icon = this.add.image(W / 2 - 200, y, data.icon).setScale(1.3);
      const name = this.add.text(W / 2 - 150, y - 40, c.key, { fontFamily: 'monospace', fontSize: '24px', color: '#ffffff' });
      const lvT = this.add.text(W / 2 + 175, y - 40, lvLabel, { fontFamily: 'monospace', fontSize: '20px', color: '#66ff88' }).setOrigin(1, 0);
      const desc = this.add.text(W / 2 - 150, y - 4, data.desc, { fontFamily: 'monospace', fontSize: '16px', color: '#bbbbcc', wordWrap: { width: 330 } });
      layer.add([box, icon, name, lvT, desc]);

      box.on('pointerover', () => box.setFillStyle(0x44446a));
      box.on('pointerout', () => box.setFillStyle(0x2e2e4e));
      box.on('pointerdown', () => {
        layer.removeAll(true);
        if (c.kind === 'weapon') g.addWeapon(c.key); else g.addAccessory(c.key);
        g.scene.resume();
      });
    });
  }

  // ---------- 일시정지 ----------
  showPause() {
    const W = this.scale.width, H = this.scale.height;
    const layer = this.windowLayer;
    layer.removeAll(true);
    layer.add(this.add.rectangle(0, 0, W, H, 0x000000, 0.55).setOrigin(0));
    layer.add(this.add.text(W / 2, H / 2 - 90, 'PAUSED', { fontFamily: 'monospace', fontSize: '44px', color: '#ffffff' }).setOrigin(0.5));
    this.makeButton(layer, W / 2, H / 2, 'Resume', () => {
      layer.removeAll(true);
      this.game_.scene.resume();
    });
    this.makeButton(layer, W / 2, H / 2 + 70, 'Quit', () => this.quitToStart());
  }

  // ---------- 게임 종료 ----------
  showGameOver(survived) {
    const W = this.scale.width, H = this.scale.height;
    const layer = this.windowLayer;
    layer.removeAll(true);
    layer.add(this.add.rectangle(0, 0, W, H, 0x000000, 0.7).setOrigin(0));
    layer.add(this.add.text(W / 2, H / 2 - 110, survived ? 'YOU SURVIVED !' : 'GAME OVER', {
      fontFamily: 'monospace', fontSize: '52px', color: survived ? '#ffdd55' : '#dd3333', stroke: '#000', strokeThickness: 6,
    }).setOrigin(0.5));
    const g = this.game_;
    const m = Math.floor(g.elapsed / 60), s = g.elapsed % 60;
    layer.add(this.add.text(W / 2, H / 2 - 40, `Time ${m}:${s < 10 ? '0' + s : s}   Kills ${g.killCount}   LV ${g.level}`, {
      fontFamily: 'monospace', fontSize: '22px', color: '#ffffff',
    }).setOrigin(0.5));
    this.makeButton(layer, W / 2, H / 2 + 40, 'Retry', () => {
      this.scene.stop('UI');
      this.scene.stop('Game');
      this.scene.start('Game', { character: g.charKey });
    });
    this.makeButton(layer, W / 2, H / 2 + 110, 'To Start Screen', () => this.quitToStart());
  }

  quitToStart() {
    this.scene.stop('UI');
    this.scene.stop('Game');
    this.scene.start('Start');
  }

  makeButton(layer, x, y, label, onClick) {
    const box = this.add.rectangle(x, y, 300, 54, 0x2e2e4e).setStrokeStyle(2, 0x8888aa).setInteractive({ useHandCursor: true });
    const txt = this.add.text(x, y, label, { fontFamily: 'monospace', fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
    box.on('pointerover', () => box.setFillStyle(0x44446a));
    box.on('pointerout', () => box.setFillStyle(0x2e2e4e));
    box.on('pointerdown', onClick);
    layer.add([box, txt]);
  }
}
