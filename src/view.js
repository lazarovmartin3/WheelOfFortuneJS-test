import * as PIXI from 'pixi.js';
import { Easing, Group, Tween } from '@tweenjs/tween.js';
import { BET, COLLECTIONS, SECTORS, TIMING, CHEATS } from './config.js';
import { landingRotation } from './rules.js';

const INK = 0xedf2f8;
const MUTED = 0x9ca8b9;
const GOLD = 0xffbd38;

function text(value, size = 24, fill = INK, weight = 'normal') {
  const label = new PIXI.Text(value, { fontFamily: 'Arial', fontSize: size, fill, fontWeight: weight, align: 'center' });
  label.anchor.set(0.5);
  return label;
}

function panel(width, height, fill = 0x1c222c, radius = 20) {
  return new PIXI.Graphics().beginFill(fill).drawRoundedRect(-width / 2, -height / 2, width, height, radius).endFill();
}

function sprite(texture, width, height = width) {
  const image = new PIXI.Sprite(texture);
  image.anchor.set(0.5);
  image.width = width;
  image.height = height;
  return image;
}

function createMenu(title) {
  const menu = new PIXI.Container();
  const shade = new PIXI.Graphics();
  shade.interactive = true;
  shade.on('pointertap', () => { menu.visible = false; });
  const body = new PIXI.Container();
  const background = panel(300, 328, 0x202733);
  background.interactive = true;
  const heading = text(title, 23, GOLD, 'bold');
  heading.y = -123;
  const close = text('Затвори', 16, MUTED);
  close.y = 121;
  close.hitArea = new PIXI.Rectangle(-126, -22, 252, 44);
  close.interactive = true;
  close.buttonMode = true;
  close.on('pointertap', () => { menu.visible = false; });
  body.addChild(background, heading, close);
  menu.addChild(shade, body);
  menu.visible = false;
  return { menu, shade, body };
}

export class GameView {
  constructor(app, textures, events) {
    this.app = app;
    this.textures = textures;
    this.events = events;
    this.tweens = new Group();
    this.clock = 0;
    this.root = new PIXI.Container();
    app.stage.addChild(this.root);
    this.heading = text('Колело на късмета', 34, INK, 'bold');
    this.subtitle = text('Завърти. Открий своята печалба.', 16, MUTED);
    this.hud = new PIXI.Container();
    this.balance = text('', 23, GOLD, 'bold');
    this.betLabel = text(`Залог  ${BET}`, 18);
    this.hud.addChild(panel(340, 64), this.balance, this.betLabel);
    this.balance.x = -66;
    this.betLabel.x = 101;
    this.wheelScene = new PIXI.Container();
    this.wheel = new PIXI.Container();
    this.wheel.addChild(sprite(textures.wheel, 870));
    SECTORS.forEach((sector, index) => {
      const label = text(sector.type === 'free' ? 'FREE\nSPINS' : sector.label, sector.type === 'cash' ? 40 : 36, 0x17202a, 'bold');
      const angle = -Math.PI / 2 + index * Math.PI * 2 / SECTORS.length;
      label.position.set(Math.cos(angle) * 316, Math.sin(angle) * 316);
      label.rotation = sector.type === 'cash' ? angle + Math.PI / 2 : angle + Math.PI;
      this.wheel.addChild(label);
    });
    this.arrow = sprite(textures.arrow, 100, 59);
    this.arrow.y = -404;
    this.start = sprite(textures.btnStart, 174, 173);
    this.start.interactive = true;
    this.start.buttonMode = true;
    this.start.on('pointertap', () => events.emit('startRequested'));
    this.wheelScene.addChild(this.wheel, this.arrow, this.start);
    this.footer = text('', 16, MUTED);
    this.bonusScene = this.createBonusScene();
    this.overlay = new PIXI.Container();
    this.shade = new PIXI.Graphics();
    this.shade.interactive = true;
    this.messageBox = new PIXI.Container();
    this.messageTitle = text('', 32, GOLD, 'bold');
    this.messageDetail = text('', 19);
    this.messageTitle.y = -22;
    this.messageDetail.y = 35;
    this.messageBox.addChild(panel(620, 220, 0x202733), this.messageTitle, this.messageDetail);
    this.overlay.addChild(this.shade, this.messageBox);
    this.overlay.visible = false;
    this.root.addChild(this.heading, this.subtitle, this.hud, this.wheelScene, this.bonusScene, this.footer, this.overlay);
    this.createCheatMenu();
    events.on('changed', game => this.update(game));
    events.on('spin', payload => this.spin(payload));
    events.on('message', payload => this.showMessage(payload));
    events.on('reveal', payload => this.reveal(payload));
    app.ticker.add(() => {
      // One logical clock also keeps result messages readable after tab suspension.
      if (document.hidden) return;
      this.clock += Math.min(app.ticker.elapsedMS, 100);
      this.tweens.update(this.clock);
    });
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  animate(target, destination, duration, complete, easing = Easing.Quadratic.Out) {
    const tween = new Tween(target, this.tweens).to(destination, duration).easing(easing);
    tween.onComplete(() => { this.tweens.remove(tween); complete?.(); });
    tween.start(this.clock);
    return tween;
  }

  createCheatMenu() {
    this.cheatButton = new PIXI.Container();
    this.cheatButton.addChild(panel(88, 44, 0x293443, 12), text('Cheat', 16));
    this.cheatButton.buttonMode = true;
    this.cheatButton.on('pointertap', () => {
      if (!this.cheatButton.interactive) return;
      this.cheatMenu.visible = !this.cheatMenu.visible;
    });
    const { menu, shade, body } = createMenu('Избери резултат');
    this.cheatMenu = menu;
    this.cheatShade = shade;
    this.cheatPanel = body;
    CHEATS.forEach((cheat, index) => {
      const button = new PIXI.Container();
      button.y = -66 + index * 58;
      button.addChild(panel(252, 48, GOLD, 12), text(cheat.label, 20, 0x17202a, 'bold'));
      button.interactive = true;
      button.buttonMode = true;
      button.on('pointertap', () => {
        this.cheatMenu.visible = false;
        this.events.emit('cheatRequested', cheat.index);
      });
      this.cheatPanel.addChild(button);
    });
    this.root.addChild(this.cheatButton, this.cheatMenu);
  }

  createBonusScene() {
    const scene = new PIXI.Container();
    scene.addChild(sprite(this.textures.boardBg, 976, 1290));
    this.collectionDots = [];
    COLLECTIONS.forEach((collection, index) => {
      const x = (index - 1) * 300;
      const multiplier = text(`×${collection.multiplier}`, 50, INK, 'bold');
      multiplier.position.set(x, -486);
      const image = sprite(this.textures[`tile${collection.color[0].toUpperCase()}${collection.color.slice(1)}`], 160);
      image.position.set(x, -346);
      scene.addChild(multiplier, image);
      this.collectionDots[index] = [];
      for (let dot = 0; dot < 3; dot++) {
        const circle = new PIXI.Graphics();
        circle.position.set(x + (dot - 1) * 32, -221);
        this.collectionDots[index].push(circle);
        scene.addChild(circle);
      }
    });
    this.tiles = Array.from({ length: 9 }, (_, index) => {
      const tile = sprite(this.textures.tileHidden, 160);
      tile.position.set((index % 3 - 1) * 232, -40 + Math.floor(index / 3) * 222);
      scene.addChild(tile);
      return tile;
    });
    this.revealButton = new PIXI.Container();
    this.revealButton.position.set(0, 565);
    this.revealLabel = text('Отвори', 44, 0x17202a, 'bold');
    this.revealButton.addChild(panel(420, 110, GOLD, 28), this.revealLabel);
    this.revealButton.interactive = true;
    this.revealButton.buttonMode = true;
    this.revealButton.on('pointertap', () => this.events.emit('revealRequested'));
    scene.addChild(this.revealButton);
    scene.visible = false;
    return scene;
  }

  update(game) {
    this.game = game;
    this.balance.text = `Баланс  ${game.balance}`;
    this.start.interactive = game.state === 'idle' && game.balance >= BET;
    this.start.alpha = this.start.interactive ? 1 : 0.55;
    this.start.buttonMode = this.start.interactive;
    this.cheatButton.interactive = this.start.interactive;
    this.cheatButton.alpha = this.start.interactive ? 1 : 0.4;
    if (!this.start.interactive) this.cheatMenu.visible = false;
    this.overlay.visible = ['showingResult', 'announcingFreeSpins'].includes(game.state);
    this.bonusScene.visible = Boolean(game.board);
    this.wheelScene.visible = !game.board;
    this.heading.text = game.board ? 'Бонус ниво' : 'Колело на късмета';
    this.subtitle.text = game.board ? 'Събери 3 от един цвят и спечели.' : 'Завърти. Открий своята печалба.';
    this.revealButton.interactive = game.state === 'bonus';
    this.revealButton.alpha = this.revealButton.interactive ? 1 : 0.5;
    if (game.board) {
      this.tiles.forEach((tile, index) => {
        // A reveal changes its own texture halfway through the flip.
        if (game.state !== 'revealing') {
          tile.texture = game.board.revealed.includes(index) ? this.collectionTexture(game.board.tiles[index]) : this.textures.tileHidden;
          tile.width = tile.height = 160;
        }
      });
      if (game.state !== 'revealing') this.drawCollections();
    }
    this.footer.text = game.board ? `Бонус залог: ${BET} · Първата пълна колекция печели` :
      game.isFree ? `Безплатно завъртане ${3 - game.freeRemaining} / 3 · Общо: ${game.freeTotal}` :
      game.balance < BET ? 'Недостатъчен баланс за ново завъртане' :
      game.state === 'spinning' ? 'Колелото се върти…' : 'Натисни „Старт“, за да завъртиш';
    const status = document.getElementById('status');
    status.textContent = `${this.heading.text}. ${this.balance.text}. ${this.betLabel.text}. ${this.footer.text}`;
    this.resize();
  }

  collectionTexture(index) {
    const color = COLLECTIONS[index].color;
    return this.textures[`tile${color[0].toUpperCase()}${color.slice(1)}`];
  }

  drawCollections() {
    this.collectionDots.forEach((dots, index) => dots.forEach((dot, number) => {
      dot.clear().lineStyle(4, number < this.game.board.counts[index] ? COLLECTIONS[index].tint : 0x444e5d);
      dot.beginFill(number < this.game.board.counts[index] ? COLLECTIONS[index].tint : 0x1c222c).drawCircle(0, 0, 8).endFill();
    }));
  }

  spin({ index, duration }) {
    this.animate(this.wheel, { rotation: landingRotation(this.wheel.rotation, index) }, duration, () => {
      this.wheel.rotation %= Math.PI * 2;
      this.events.emit('spinCompleted');
    }, Easing.Cubic.InOut);
  }

  showMessage({ title, detail, duration }) {
    this.messageTitle.text = title;
    this.messageDetail.text = detail;
    document.getElementById('status').textContent = `${title}. ${detail}`;
    this.messageBox.alpha = 0;
    this.animate(this.messageBox, { alpha: 1 }, 180);
    this.animate({ progress: 0 }, { progress: 1 }, duration, () => this.events.emit('messageCompleted'));
  }

  reveal({ index, collection }) {
    const tile = this.tiles[index];
    this.animate(tile, { width: 0 }, TIMING.reveal / 2, () => {
      tile.texture = this.collectionTexture(collection);
      this.drawCollections();
      this.animate(tile, { width: 160 }, TIMING.reveal / 2, () => this.events.emit('revealCompleted'));
    });
  }

  resize() {
    const width = this.app.view.parentElement.clientWidth;
    const height = this.app.view.parentElement.clientHeight;
    this.app.renderer.resize(width, height);
    const compact = width > height * 1.25 && height < 650;
    this.cheatButton.position.set(width - 56, height - (compact ? 34 : 78));
    this.cheatShade.clear().beginFill(0x080c12, 0.88).drawRect(0, 0, width, height).endFill();
    this.cheatPanel.position.set(width / 2, height / 2);
    this.cheatPanel.scale.set(Math.min(1, (width - 24) / 300, (height - 24) / 328));
    this.heading.style.fontSize = compact ? 26 : width < 500 ? 28 : 34;
    const sideX = compact ? width * 0.73 : width / 2;
    this.heading.position.set(sideX, compact ? height * 0.22 : 38);
    this.subtitle.position.set(sideX, compact ? height * 0.22 + 36 : 72);
    this.subtitle.style.fontSize = compact ? 14 : 16;
    this.hud.position.set(sideX, compact ? height * 0.56 : 124);
    this.hud.scale.set(Math.min(1, (compact ? width * 0.46 : width - 24) / 340));
    const diameter = compact ? Math.min(width * 0.47, height - 32) : Math.min(width - 20, height - 225, 800);
    this.wheelScene.scale.set(Math.max(0.1, diameter / 870));
    this.wheelScene.position.set(compact ? width * 0.25 : width / 2, compact ? height / 2 : height / 2 + 57.5);
    this.footer.position.set(sideX, compact ? height * 0.78 : height - 26);
    this.footer.style.wordWrap = true;
    this.footer.style.wordWrapWidth = compact ? width * 0.45 : width - 28;
    this.footer.style.fontSize = compact ? 14 : 16;
    // The portrait board retains the preview layout. Landscape moves it beside the HUD.
    const bonusScale = compact ? Math.min(width * 0.48 / 976, (height - 20) / 1290) : Math.min((width - 24) / 976, (height - 225) / 1290);
    this.bonusScene.scale.set(bonusScale);
    this.revealButton.scale.y = Math.max(1, 44 / (110 * bonusScale));
    this.revealLabel.style.fontSize = Math.max(44, 16 / bonusScale);
    this.revealLabel.scale.y = 1 / this.revealButton.scale.y;
    this.bonusScene.position.set(compact ? width * 0.25 : width / 2, compact ? height / 2 : height / 2 + 57.5);
    this.shade.clear().beginFill(0x080c12, 0.84).drawRect(0, 0, width, height).endFill();
    this.messageBox.position.set(width / 2, height / 2);
    const messageScale = Math.min(1, (width - 28) / 620);
    this.messageBox.scale.set(messageScale);
    this.messageTitle.style.fontSize = Math.max(32, 22 / messageScale);
    this.messageDetail.style.fontSize = Math.max(19, 16 / messageScale);
    for (const label of [this.messageTitle, this.messageDetail]) {
      label.style.wordWrap = true;
      label.style.wordWrapWidth = 570;
    }
  }
}
