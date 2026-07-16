# KORION Survival

**Phaser 3** 기반 브라우저 서바이벌 게임. 빌드 도구 없이 정적 파일만으로 동작합니다.

## 실행

```bash
# 아무 정적 서버나 사용 가능
python3 -m http.server 8080
# 또는
npx http-server -p 8080
```

브라우저에서 `http://localhost:8080` 접속.

## 조작

- 이동: WASD / 방향키
- 일시정지: ESC
- 레벨업 시 마우스로 아이템 선택

## 게임 규칙

- 캐릭터 2종: Knight(HP 800, 채찍 시작) / Bandit(HP 500, 도끼 시작)
- 무기 6종: Whip, Axe, Bible, Lightning, MagicWand, FireWand(비둘기) — 레벨별 강화 테이블 동일
- 악세서리 6종: Spinach, Armor, EmptyTome, Wings, Clover, Crown
- 적 4종: FlyingEye → Goblin → Mushroom → Skeleton (2분마다 스테이지 상승)
- 처치 시 40% 확률 크리스탈 드롭(10/20/40 exp), 레벨업 필요 경험치 = 50 × 레벨
- 10분 생존 시 클리어

## 구조

```
index.html          진입점
vendor/phaser.min.js  Phaser 3.90 (로컬 번들)
src/data.js         게임 스탯 데이터
src/scenes/         Start / Game / UI 씬
assets/             스프라이트
```

## 크레딧

- 아트: Hero Knight / Bandits - Pixel Art, Monsters Creatures Fantasy, Cainos Pixel Art Top Down (각 에셋 제작자)
