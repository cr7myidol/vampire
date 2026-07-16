import { U, CHARACTERS, ENEMIES, CRYSTALS, WEAPONS } from '../data.js';

// 원본 유니티 로직 대응:
//  - 이동속도: 플레이어 speed/10 u/s, 적 speed/15 u/s
//  - 접촉 대미지: 0.2초마다 enemyAtk * (1 - playerDef/100)
//  - 처치 시 40% 확률 크리스탈 드롭, 경험치 = exp * expAdditional/100
//  - 스테이지: 2/4/6/8분에 상승, 10분 생존 시 클리어
export default class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  init(data) {
    this.charKey = data.character || 'knight';
  }

  create() {
    const c = CHARACTERS[this.charKey];
    this.stats = {
      maxHp: c.hp, hp: c.hp,
      atk: c.atk,               // % 배율 (Spinach +10)
      def: c.def,               // % 경감 (Armor +10)
      speed: c.speed,           // Wings +10%
      attackSpeed: 100,         // 쿨다운 배율 % (EmptyTome -8)
      expAdditional: 100,       // 경험치 배율 % (Crown +10)
      luck: 0,                  // Clover +20
    };
    this.level = 1;
    this.exp = 0;
    this.maxExp = 50;
    this.killCount = 0;
    this.elapsed = 0;          // 초
    this.stage = 1;
    this.spawnDelay = 500;     // ms
    this.gameEnded = false;

    this.weapons = {};         // { Whip: {level, ...} }
    this.accessories = {};     // { Spinach: level }

    // 무한 잔디 배경
    this.ground = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'grass')
      .setOrigin(0).setScrollFactor(0).setDepth(-10);
    this.ground.setTileScale(U / 32);  // Cainos 타일셋 ppu=32

    // 플레이어
    this.createPlayerAnims();
    const texKey = this.charKey === 'knight' ? 'heroknight' : 'lightbandit';
    this.player = this.physics.add.sprite(0, 0, texKey);
    // 씬 Player 스케일 0.8 (×Bandit 자식 1.1), ppu 32: 0.8×45/32
    this.player.setScale(this.charKey === 'knight' ? 1.125 : 1.24);
    this.player.body.setSize(this.charKey === 'knight' ? 22 : 16, this.charKey === 'knight' ? 34 : 30, true);
    this.player.play(this.charKey + '_idle');
    this.player.setDepth(10);
    this.playerDead = false;
    this.lookingLeft = false;

    // 플레이어 HP바 (머리 위)
    this.hpBar = this.add.graphics().setDepth(11);

    this.cameras.main.startFollow(this.player);
    this.cameras.main.setRoundPixels(true);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');

    // 그룹
    this.enemies = this.physics.add.group();
    this.crystals = this.physics.add.group();
    this.createEnemyAnims();

    // 원본처럼 물리 충돌: 적끼리 밀집, 적-플레이어는 겹치지 않음
    this.physics.add.collider(this.enemies, this.enemies);
    this.physics.add.collider(this.player, this.enemies);

    // 대미지 텍스트 풀
    this.dmgPool = [];

    // 접촉 대미지 틱 (0.2s)
    this.time.addEvent({ delay: 200, loop: true, callback: () => this.contactDamageTick() });

    // 적 스폰 루프
    this.scheduleSpawn();

    // 1초 타이머 (스테이지 진행/종료)
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.tickSecond() });

    // 첫 무기
    this.addWeapon(c.firstWeapon);

    // UI 씬 기동
    this.scene.launch('UI', { game: this });
    this.events.emit('inventory');

    window.__game = this;  // 디버그/테스트 훅

    // ESC 일시정지
    this.input.keyboard.on('keydown-ESC', () => {
      if (this.gameEnded) return;
      this.scene.pause();
      this.scene.get('UI').showPause();
    });
  }

  // ---------- 애니메이션 정의 ----------
  createPlayerAnims() {
    const a = this.anims;
    if (!a.exists('knight_idle')) {
      a.create({ key: 'knight_idle',  frames: a.generateFrameNumbers('heroknight', { start: 0, end: 7 }),   frameRate: 8,  repeat: -1 });
      a.create({ key: 'knight_run',   frames: a.generateFrameNumbers('heroknight', { start: 8, end: 17 }),  frameRate: 12, repeat: -1 });
      a.create({ key: 'knight_death', frames: a.generateFrameNumbers('heroknight', { start: 48, end: 57 }), frameRate: 10 });
      a.create({ key: 'bandit_idle',  frames: ['b0','b1','b1','b2','b3','b3'].map(f => ({ key: 'lightbandit', frame: f })), frameRate: 4, repeat: -1 });
      a.create({ key: 'bandit_run',   frames: ['b8','b9','b10','b11','b12','b13','b14','b15'].map(f => ({ key: 'lightbandit', frame: f })), frameRate: 10, repeat: -1 });
      a.create({ key: 'bandit_death', frames: [{ key: 'lightbandit', frame: 'b35' }], frameRate: 1 });
    }
  }

  createEnemyAnims() {
    const a = this.anims;
    if (a.exists('flyingeye_move')) return;
    const defs = { flyingeye: 8, goblin: 8, mushroom: 8, skeleton: 4 };
    for (const [k, n] of Object.entries(defs)) {
      a.create({ key: k + '_move',  frames: a.generateFrameNumbers(k + '_move',  { start: 0, end: n - 1 }), frameRate: 12, repeat: -1 });
      a.create({ key: k + '_death', frames: a.generateFrameNumbers(k + '_death', { start: 0, end: 3 }),     frameRate: 30 });
    }
  }

  // ---------- 스폰 ----------
  scheduleSpawn() {
    if (this.gameEnded) return;
    this.spawnEnemy(this.stageEnemy());
    if (this.stage === 5) this.spawnEnemy('flyingeye');
    this.time.delayedCall(this.spawnDelay, () => this.scheduleSpawn());
  }

  stageEnemy() {
    switch (this.stage) {
      case 2: return 'goblin';
      case 3: return 'mushroom';
      case 4: case 5: return 'skeleton';
      default: return 'flyingeye';
    }
  }

  spawnEnemy(kind) {
    const d = ENEMIES[kind];
    const p = this.player;
    let x, y;
    switch (Phaser.Math.Between(0, 3)) {
      case 0: x = p.x + Phaser.Math.FloatBetween(-10 * U, 10 * U); y = p.y - 10 * U; break;
      case 1: x = p.x + Phaser.Math.FloatBetween(-10 * U, 10 * U); y = p.y + 10 * U; break;
      case 2: x = p.x - 16 * U; y = p.y + Phaser.Math.FloatBetween(-9 * U, 9 * U); break;
      default: x = p.x + 15 * U; y = p.y + Phaser.Math.FloatBetween(-9 * U, 9 * U); break;
    }

    let e = this.enemies.getFirstDead(false);
    if (!e) {
      e = this.enemies.create(x, y, kind + '_move');
      e.body.setSize(30, 40, true);
    }
    e.enableBody(true, x, y, true, true);
    e.setTexture(kind + '_move');
    e.kind = kind;
    e.hp = d.hp;
    e.atk = d.atk;
    e.speed = d.speed * U / 15;
    e.crystal = d.crystal;
    e.dying = false;
    e.knockX = 0; e.knockY = 0;
    e.clearTint();
    e.setScale(d.scale);
    e.setDepth(5);
    e.play(kind + '_move');
  }

  // ---------- 매 프레임 ----------
  update(time, delta) {
    if (this.gameEnded) return;
    this.ground.setTilePosition(this.cameras.main.scrollX, this.cameras.main.scrollY);
    this.updatePlayer(delta);
    this.updateEnemies(delta);
    this.updateCrystals(delta);
    this.drawHpBar();
  }

  updatePlayer(delta) {
    const p = this.player;
    if (this.playerDead) { p.setVelocity(0, 0); return; }

    let h = (this.cursors.right.isDown || this.wasd.D.isDown ? 1 : 0) - (this.cursors.left.isDown || this.wasd.A.isDown ? 1 : 0);
    let v = (this.cursors.down.isDown || this.wasd.S.isDown ? 1 : 0) - (this.cursors.up.isDown || this.wasd.W.isDown ? 1 : 0);
    if (h !== 0 && v !== 0) { h *= 0.7; v *= 0.7; }  // 원본의 대각선 0.7 클램프

    const spd = this.stats.speed / 10 * U;
    p.setVelocity(h * spd, v * spd);

    if (h !== 0 || v !== 0) {
      p.play(this.charKey + '_run', true);
      // 시트 기본 방향과 반대를 볼 때만 flip
      const facesLeft = CHARACTERS[this.charKey].facesLeft;
      if (h > 0) { p.setFlipX(facesLeft); this.lookingLeft = false; }
      else if (h < 0) { p.setFlipX(!facesLeft); this.lookingLeft = true; }
    } else {
      p.play(this.charKey + '_idle', true);
    }
  }

  updateEnemies(delta) {
    const p = this.player;
    this.enemies.children.iterate(e => {
      if (!e || !e.active || e.dying) return;
      const dx = p.x - e.x, dy = p.y - e.y;
      const len = Math.hypot(dx, dy) || 1;
      e.dirX = dx / len; e.dirY = dy / len;
      // 넉백은 빠르게 감쇠
      e.knockX *= Math.pow(0.001, delta / 250);
      e.knockY *= Math.pow(0.001, delta / 250);
      e.setVelocity(e.dirX * e.speed + e.knockX, e.dirY * e.speed + e.knockY);
      e.setFlipX(dx > 0);  // 몬스터 시트도 기본 왼쪽
    });
  }

  contactDamageTick() {
    if (this.playerDead || this.gameEnded) return;
    let touched = false;
    this.enemies.children.iterate(e => {
      if (!e || !e.active || e.dying) return;
      const overlap = Math.abs(e.x - this.player.x) < 0.8 * U && Math.abs(e.y - this.player.y) < 1.0 * U;
      if (overlap) {
        touched = true;
        const dmg = Math.max(0, Math.round(e.atk - e.atk * this.stats.def / 100));
        this.damagePlayer(dmg);
      }
    });
    if (touched) {
      this.player.setTint(0xff4444);
      this.time.delayedCall(180, () => { if (!this.playerDead) this.player.clearTint(); });
    }
  }

  damagePlayer(dmg) {
    if (this.playerDead) return;
    this.stats.hp = Math.max(0, this.stats.hp - dmg);
    this.events.emit('hp');
    if (this.stats.hp <= 0) {
      this.playerDead = true;
      this.player.play(this.charKey + '_death');
      this.time.delayedCall(1000, () => this.endGame(false));
    }
  }

  drawHpBar() {
    const g = this.hpBar;
    g.clear();
    if (this.playerDead) return;
    const w = 46, h = 6;
    const x = this.player.x - w / 2, y = this.player.y + 0.75 * U;
    g.fillStyle(0x222222, 0.8).fillRect(x, y, w, h);
    g.fillStyle(0xdd3333, 1).fillRect(x + 1, y + 1, (w - 2) * this.stats.hp / this.stats.maxHp, h - 2);
  }

  // ---------- 대미지/처치 ----------
  randomDamage(base) {
    return Phaser.Math.Between(Math.floor(base * 0.8), Math.floor(base * 1.2));
  }

  hitEnemy(e, dmg) {
    if (!e.active || e.dying) return;
    e.hp -= dmg;
    this.showDamage(e.x, e.y - 26, dmg);
    // 흰색 플래시 + 넉백 (원본: GUI/Text 셰이더 0.2s, impulse -2)
    e.setTintFill(0xffffff);
    this.time.delayedCall(200, () => { if (e.active && !e.dying) e.clearTint(); });
    e.knockX = -e.dirX * 2 * U;
    e.knockY = -e.dirY * 2 * U;
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e) {
    e.dying = true;
    e.setVelocity(0, 0);
    e.body.enable = false;   // 원본: 사망 시 콜라이더 비활성화
    this.killCount++;
    this.events.emit('kill');
    if (Phaser.Math.Between(0, 9) > 5) this.dropCrystal(e);
    e.play(e.kind + '_death');
    this.time.delayedCall(160, () => e.disableBody(true, true));
  }

  dropCrystal(e) {
    const d = CRYSTALS[e.crystal];
    let c = this.crystals.getFirstDead(false);
    if (!c) c = this.crystals.create(e.x, e.y, d.img);
    c.enableBody(true, e.x, e.y, true, true);
    c.setTexture(d.img);
    c.exp = d.exp;
    c.magnet = false;
    c.homingSpeed = 7 * U;
    c.setScale(0.1125).setDepth(3);  // 프리팹 0.25 × U/100
  }

  updateCrystals(delta) {
    if (this.playerDead) return;
    const p = this.player;
    this.crystals.children.iterate(c => {
      if (!c || !c.active) return;
      const dx = p.x - c.x, dy = p.y - c.y;
      const dist = Math.hypot(dx, dy);
      if (!c.magnet) {
        if (dist < 1.6 * U) {
          c.magnet = true;
          // 원본: 플레이어 이동 방향으로 살짝 튕겨나간 뒤 흡인
          const b = p.body.velocity;
          c.setVelocity(b.x * 1.2, b.y * 1.2);
          this.time.delayedCall(250, () => { if (c.active) c.homing = true; });
        }
      } else if (c.homing) {
        c.homingSpeed += delta * 6;
        c.setVelocity(dx / (dist || 1) * c.homingSpeed, dy / (dist || 1) * c.homingSpeed);
        if (dist < 0.6 * U) this.collectCrystal(c);
      }
    });
  }

  collectCrystal(c) {
    c.disableBody(true, true);
    this.gainExp(Math.floor(c.exp * this.stats.expAdditional / 100));
  }

  gainExp(value) {
    if (this.exp + value >= this.maxExp) {
      this.exp = this.exp + value - this.maxExp;
      this.level++;
      this.maxExp = 50 * this.level;
      this.events.emit('exp');
      this.events.emit('levelup');   // UI가 씬을 멈추고 선택창 표시
    } else {
      this.exp += value;
      this.events.emit('exp');
    }
  }

  showDamage(x, y, dmg) {
    let t = this.dmgPool.find(t => !t.visible);
    if (!t) {
      t = this.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '22px', color: '#ffffff', stroke: '#000000', strokeThickness: 3 })
        .setDepth(20).setOrigin(0.5);
      this.dmgPool.push(t);
    }
    t.setText(String(dmg)).setPosition(x, y).setVisible(true).setAlpha(1);
    this.tweens.add({ targets: t, y: y - 28, alpha: 0.2, duration: 300, onComplete: () => t.setVisible(false) });
  }

  // ---------- 시간/스테이지 ----------
  tickSecond() {
    if (this.gameEnded || this.playerDead) return;
    this.elapsed++;
    this.events.emit('time');
    const m = Math.floor(this.elapsed / 60);
    if (this.elapsed % 60 === 0 && m !== 0 && m !== 10 && m % 2 === 0) {
      this.stage++;
      if (this.stage === 3 || this.stage === 4) this.spawnDelay *= 0.8;
    }
    if (m >= 10) this.endGame(true);
  }

  endGame(survived) {
    if (this.gameEnded) return;
    this.gameEnded = true;
    this.scene.pause();
    this.scene.get('UI').showGameOver(survived);
  }

  // ---------- 무기 ----------
  addWeapon(type) {
    if (this.weapons[type]) {
      const w = this.weapons[type];
      w.level++;
      this.applyWeaponLevelUp(type, w);
    } else {
      const d = WEAPONS[type];
      this.weapons[type] = { level: 1, atk: d.atk, cooldown: d.cooldown, life: d.life, scale: 100, extra: 0 };
      this.startWeaponLoop(type);
    }
    this.events.emit('inventory');
  }

  applyWeaponLevelUp(type, w) {
    const lv = w.level;
    if (type === 'Whip') {
      if (lv === 3) w.atk += 5;
      else if (lv === 4) { w.atk += 5; w.scale += 10; }
      else if (lv === 5) { w.atk += 5; w.cooldown *= 0.9; }
      else if (lv === 6) { w.atk += 5; w.scale += 10; }
      else if (lv === 7) { w.atk += 10; w.cooldown *= 0.9; w.scale += 10; }
    } else if (type === 'FireWand') {
      if (lv === 2) w.atk += 10;
      else if (lv === 3) w.cooldown *= 0.9;
      else if (lv === 4) { w.scale += 10; w.extra++; }
      else if (lv === 5) w.cooldown *= 0.9;
      else if (lv === 6) w.atk += 10;
      else if (lv === 7) w.extra++;
    } else {
      if (lv === 3) w.atk += 5;
      else if (lv === 4) { w.atk += 5; w.scale += 10; }
      else if (lv === 5) w.cooldown *= 0.9;
      else if (lv === 6) w.atk += 10;
    }
  }

  addAccessory(type) {
    this.accessories[type] = (this.accessories[type] || 0) + 1;
    switch (type) {
      case 'Spinach': this.stats.atk += 10; break;
      case 'Crown': this.stats.expAdditional += 10; break;
      case 'Clover': this.stats.luck += 20; break;
      case 'Wings': this.stats.speed += this.stats.speed * 10 / 100; break;
      case 'Armor': this.stats.def += 10; break;
      case 'EmptyTome': this.stats.attackSpeed -= 8; break;
    }
    this.events.emit('inventory');
  }

  weaponAtk(w) { return Math.floor(w.atk * this.stats.atk / 100); }
  weaponCooldown(w) { return w.cooldown * this.stats.attackSpeed / 100 * 1000; }

  startWeaponLoop(type) {
    const run = () => {
      if (this.gameEnded || this.playerDead) return;
      const w = this.weapons[type];
      this['fire' + type](w);
      this.time.delayedCall(this.weaponCooldown(w), run);
    };
    run();
  }

  aliveEnemies() {
    return this.enemies.children.entries.filter(e => e.active && !e.dying);
  }

  nearestEnemy() {
    const list = this.aliveEnemies();
    let best = null, bd = Infinity;
    for (const e of list) {
      const d = (e.x - this.player.x) ** 2 + (e.y - this.player.y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  randomEnemy() {
    const list = this.aliveEnemies();
    return list.length ? list[Phaser.Math.Between(0, list.length - 1)] : null;
  }

  // 채찍: 좌우 수평 공격, 관통. lv2+ 반대편 0.1s 후
  fireWhip(w) {
    const s = w.scale / 100;
    const spawn = (opposite) => {
      const left = this.lookingLeft !== opposite;
      const x = this.player.x + (left ? -2.3 : 2.3) * U;
      const y = this.player.y - 0.78 * U + (opposite ? 1 * U : 0);
      const fx = this.add.image(x, y, 'fx_whip').setDepth(12)
        .setScale(1.26 * s, 0.765 * s * (opposite ? -1 : 1))   // baseScale(2.8,1.7) × U/100
        .setFlipX(left);
      this.time.delayedCall(w.life * 1000, () => fx.destroy());
      // 한 번의 휘두름당 적 1회 타격 (관통)
      const hw = 200 * 1.26 * s / 2, hh = 100 * 0.765 * s / 2;
      for (const e of this.aliveEnemies()) {
        if (Math.abs(e.x - x) < hw + 20 && Math.abs(e.y - y) < hh + 20)
          this.hitEnemy(e, this.randomDamage(this.weaponAtk(w)));
      }
    };
    spawn(false);
    if (w.level >= 2) this.time.delayedCall(100, () => { if (!this.playerDead) spawn(true); });
  }

  // 도끼: 포물선 투척+회전, 적 2회 타격 후 소멸
  fireAxe(w) {
    const throws = [{ dir: -1, at: 0 }];
    if (w.level >= 2) throws.push({ dir: 1, at: 100 });
    if (w.level >= 5) throws.push({ dir: -1, at: 200 });
    if (w.level >= 7) throws.push({ dir: 1, at: 300 });
    for (const t of throws) {
      this.time.delayedCall(t.at, () => {
        if (this.playerDead) return;
        const axe = this.physics.add.image(this.player.x, this.player.y - 0.45 * U, 'icon_axe')
          .setScale(0.675 * w.scale / 100).setDepth(12);
        axe.setVelocity(t.dir * 3 * U, -10 * U);
        axe.body.setGravityY(9.81 * U);
        axe.hitCount = 0;
        axe.hitSet = new Set();
        const spin = this.tweens.add({ targets: axe, angle: t.dir * -720, duration: w.life * 1000 });
        const timer = this.time.addEvent({ delay: 50, loop: true, callback: () => {
          if (!axe.active) { timer.remove(); return; }
          for (const e of this.aliveEnemies()) {
            if (axe.hitSet.has(e)) continue;
            if (Math.abs(e.x - axe.x) < 34 && Math.abs(e.y - axe.y) < 38) {
              axe.hitSet.add(e);
              this.hitEnemy(e, this.randomDamage(this.weaponAtk(w)));
              if (++axe.hitCount >= 2) { axe.destroy(); timer.remove(); return; }
            }
          }
        }});
        this.time.delayedCall(w.life * 1000, () => { if (axe.active) axe.destroy(); timer.remove(); spin.remove(); });
      });
    }
  }

  // 성경: 플레이어 주위 공전 (200°/s), 2.5s 유지
  fireBible(w) {
    const starts = [0];                    // Right: (-3, 0.5) 기준 각도
    if (w.level >= 2) starts.push(180);
    if (w.level >= 5) starts.push(90);
    if (w.level >= 7) starts.push(270);
    for (const a0 of starts) {
      const b = this.add.image(this.player.x, this.player.y, 'icon_bible')
        .setScale(0.765 * w.scale / 100).setDepth(12);
      b.angle0 = 180 + a0;                 // basePosition (-3, 0.5) ≈ 180°
      b.born = this.time.now;
      b.hitTimes = new Map();
      const timer = this.time.addEvent({ delay: 16, loop: true, callback: () => {
        if (!b.active) { timer.remove(); return; }
        const t = (this.time.now - b.born) / 1000;
        const ang = Phaser.Math.DegToRad(b.angle0 + 200 * t);
        b.x = this.player.x + Math.cos(ang) * 3 * U;
        b.y = this.player.y - 0.5 * U + Math.sin(ang) * 3 * U;
        for (const e of this.aliveEnemies()) {
          const last = b.hitTimes.get(e) || 0;
          if (this.time.now - last < 400) continue;
          if (Math.abs(e.x - b.x) < 38 && Math.abs(e.y - b.y) < 38) {
            b.hitTimes.set(e, this.time.now);
            this.hitEnemy(e, this.randomDamage(this.weaponAtk(w)));
          }
        }
      }});
      this.time.delayedCall(w.life * 1000, () => { b.destroy(); timer.remove(); });
    }
  }

  // 라이트닝: 무작위 적 위치에 낙뢰
  fireLightning(w) {
    let count = 2;
    if (w.level >= 2) count++;
    if (w.level >= 3) count++;
    if (w.level >= 5) count++;
    if (w.level >= 7) count++;
    for (let i = 0; i < count; i++) {
      this.time.delayedCall(i * 100, () => {
        const target = this.randomEnemy();
        if (!target || this.playerDead) return;
        const x = target.x, y = target.y;
        const bolt = this.add.image(x, y, 'fx_lightning').setOrigin(0.5, 1)
          .setScale(0.765 * w.scale / 100).setDepth(15).setAlpha(0.95);
        this.time.delayedCall(w.life * 1000, () => bolt.destroy());
        for (const e of this.aliveEnemies()) {
          if (Math.abs(e.x - x) < 54 && Math.abs(e.y - y) < 54)
            this.hitEnemy(e, this.randomDamage(this.weaponAtk(w)));
        }
      });
    }
  }

  // 마법봉: 가장 가까운 적에게 투사체, 1회 타격
  fireMagicWand(w) {
    let count = 1;
    if (w.level >= 2) count++;
    if (w.level >= 3) count++;
    if (w.level >= 5) count++;
    if (w.level >= 7) count++;
    for (let i = 0; i < count; i++) {
      this.time.delayedCall(i * 100, () => {
        const target = this.nearestEnemy();
        if (!target || this.playerDead) return;
        this.fireProjectile(w, target, 'fx_magicwand', 6 * U, 0.675 * w.scale / 100);
      });
    }
  }

  // 파이어완드(비둘기): 무작위 적 방향 ±15° 스프레드
  fireFireWand(w) {
    const target = this.randomEnemy();
    if (!target) return;
    const base = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    const n = 3 + w.extra;
    let spread = 0;
    for (let i = 0; i < n; i++) {
      if (i % 2 === 1) spread += 15;
      const ang = base + Phaser.Math.DegToRad(i % 2 === 0 ? spread : -spread);
      this.time.delayedCall(i * 70, () => {
        if (this.playerDead) return;
        this.fireProjectileAngle(w, ang, 'icon_pigeon', 4 * U, 0.675 * w.scale / 100);
      });
    }
  }

  fireProjectile(w, target, tex, speed, scale) {
    const ang = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    this.fireProjectileAngle(w, ang, tex, speed, scale);
  }

  fireProjectileAngle(w, ang, tex, speed, scale) {
    const proj = this.physics.add.image(this.player.x, this.player.y - 0.5 * U, tex)
      .setScale(scale).setDepth(12).setRotation(ang);
    proj.setVelocity(Math.cos(ang) * speed, Math.sin(ang) * speed);
    const timer = this.time.addEvent({ delay: 30, loop: true, callback: () => {
      if (!proj.active) { timer.remove(); return; }
      for (const e of this.aliveEnemies()) {
        if (Math.abs(e.x - proj.x) < 30 && Math.abs(e.y - proj.y) < 34) {
          this.hitEnemy(e, this.randomDamage(this.weaponAtk(w)));
          proj.destroy(); timer.remove();
          return;
        }
      }
    }});
    this.time.delayedCall(w.life * 1000, () => { if (proj.active) proj.destroy(); timer.remove(); });
  }
}
