import { BET, INITIAL_BALANCE, SECTORS, COLLECTIONS, TIMING, CHEATS } from './config.js';
import { createPaidBlock, createBonus, pick, revealBonus } from './rules.js';

export class Game {
  constructor(events, random = Math.random) {
    this.events = events;
    this.random = random;
    this.state = 'loading';
    this.balance = INITIAL_BALANCE;
    this.paidBlock = [];
    this.previousPaid = null;
    this.paidSpins = 0;
    this.freeRemaining = 0;
    this.freeTotal = 0;
    this.isFree = false;
    this.board = null;
    this.forced = [];
    events.on('ready', () => { if (this.state === 'loading') this.change('idle'); });
    events.on('startRequested', () => this.start());
    events.on('cheatRequested', index => {
      if (CHEATS.some(cheat => cheat.index === index)) this.start(index);
    });
    events.on('spinCompleted', () => this.resolve());
    events.on('messageCompleted', () => this.messageCompleted());
    events.on('revealRequested', () => this.reveal());
    events.on('revealCompleted', () => this.finishReveal());
  }

  change(state) {
    this.state = state;
    this.events.emit('changed', this);
  }

  start(forcedIndex = null) {
    if (this.state !== 'idle' || this.balance < BET) return;
    this.balance -= BET;
    this.isFree = false;
    if (!this.paidBlock.length) this.paidBlock = createPaidBlock(this.previousPaid, this.random);
    this.outcome = this.paidBlock.shift();
    // Demo overrides still consume a paid schedule entry.
    if (forcedIndex !== null) this.outcome = forcedIndex;
    else if (this.forced.length) this.outcome = this.forced.shift();
    this.previousPaid = this.outcome;
    this.paidSpins++;
    this.spin();
  }

  spin() {
    this.change('spinning');
    this.events.emit('spin', { index: this.outcome, duration: TIMING.spin });
  }

  message(title, detail, duration, next, state = 'showingResult') {
    this.next = next;
    this.change(state);
    this.events.emit('message', { title, detail, duration });
  }

  resolve() {
    if (this.state !== 'spinning') return;
    this.change('resolving');
    const sector = SECTORS[this.outcome];
    if (sector.type === 'cash') {
      this.balance += sector.value;
      if (this.isFree) this.freeTotal += sector.value;
      this.message(sector.value ? `Печалба: ${sector.value}` : 'Опитай отново', 'кредити', TIMING.result, this.isFree ? 'free' : 'idle');
    } else if (sector.type === 'free') {
      this.freeRemaining = 3;
      this.freeTotal = 0;
      this.message('3 безплатни завъртания', 'Колелото продължава автоматично', TIMING.announcement, 'free', 'announcingFreeSpins');
    } else {
      this.board = createBonus(this.random);
      this.change('bonus');
    }
  }

  messageCompleted() {
    if (!['showingResult', 'announcingFreeSpins'].includes(this.state)) return;
    const next = this.next;
    this.next = null;
    if (next === 'free') {
      if (this.freeRemaining > 0) {
        this.isFree = true;
        this.freeRemaining--;
        this.outcome = pick(SECTORS.map((sector, index) => ({ ...sector, index })).filter(sector => sector.type === 'cash'), this.random).index;
        this.spin();
      } else {
        this.isFree = false;
        this.message(`Обща печалба: ${this.freeTotal}`, 'От 3 безплатни завъртания', TIMING.summary, 'idle');
      }
    } else {
      this.board = null;
      this.change('idle');
    }
  }

  reveal() {
    if (this.state !== 'bonus') return;
    const tile = revealBonus(this.board, this.random);
    if (!tile) return;
    this.change('revealing');
    this.events.emit('reveal', tile);
  }

  finishReveal() {
    if (this.state !== 'revealing') return;
    if (this.board.winner === null) {
      this.change('bonus');
      return;
    }
    const collection = COLLECTIONS[this.board.winner];
    const win = BET * collection.multiplier;
    this.balance += win;
    this.message(`Бонус печалба: ${win}`, `${collection.label} колекция · ${BET} × ${collection.multiplier}`, TIMING.summary, 'idle');
  }
}
