import * as PIXI from 'pixi.js';
import { createEvents } from './events.js';
import { Game } from './game.js';
import { GameView } from './view.js';
import { SECTORS } from './config.js';
import './style.css';

const assets = import.meta.glob('../Assets/{wheel,arrow,btnStart,boardBg,tileHidden,tileGreen,tileBlue,tileRed}.png', { eager: true, query: '?url', import: 'default' });
const names = ['wheel', 'arrow', 'btnStart', 'boardBg', 'tileHidden', 'tileGreen', 'tileBlue', 'tileRed'];
const host = document.getElementById('game');
const status = document.getElementById('status');

async function boot() {
  const app = new PIXI.Application({
    width: host.clientWidth,
    height: host.clientHeight,
    backgroundColor: 0x11151c,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });
  host.appendChild(app.view);
  app.view.tabIndex = 0;
  app.view.setAttribute('aria-label', 'Колело на късмета. Натиснете Enter или интервал за Старт или Отвори.');
  const textures = await new Promise((resolve, reject) => {
    const loader = new PIXI.Loader();
    names.forEach(name => loader.add(name, assets[`../Assets/${name}.png`]));
    loader.onError.once(() => reject(new Error('Неуспешно зареждане на изображенията.')));
    loader.load((_, resources) => resolve(Object.fromEntries(names.map(name => [name, resources[name].texture]))));
  });
  const events = createEvents();
  const game = new Game(events);
  const view = new GameView(app, textures, events);
  app.view.addEventListener('keydown', event => {
    if (view.cheatMenu.visible) {
      if (event.key === 'Escape') {
        view.cheatMenu.visible = false;
      }
      if (event.key === 'Enter' || event.code === 'Space') event.preventDefault();
      return;
    }
    if (event.key !== 'Enter' && event.code !== 'Space') return;
    event.preventDefault();
    if (event.repeat) return;
    events.emit(game.state === 'bonus' ? 'revealRequested' : 'startRequested');
  });
  if (import.meta.env.DEV) {
    // Local QA only: outcome indices refer to the current sector layout.
    const input = new URLSearchParams(location.search).get('outcomes');
    if (input) game.forced = input.split(',').map(Number).filter(index => Number.isInteger(index) && index >= 0 && index < SECTORS.length);
    window.wheelDebug = { game, events, app };
  }
  status.classList.remove('loading');
  events.emit('ready');
}

boot().catch(error => {
  console.error(error);
  status.classList.remove('loading');
  status.classList.add('error');
  status.textContent = 'Играта не може да се зареди. Проверете дали браузърът поддържа WebGL и презаредете страницата.';
});
