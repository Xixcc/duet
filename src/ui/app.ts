import { sound } from '../audio/audio';
import { Autopilot } from '../core/autopilot';
import { trace } from '../core/flight';
import { duelCode, Ghost, newDuel, readDuel, tapeOf, type Tape } from '../core/ghost';
import { DT, lanternX, Sim, type SimEvent } from '../core/sim';
import type { CourseSpec, Mode } from '../core/types';
import { prepareAd, adsPossible, showAd } from '../monetize/ads';
import { PLUS, type ProductId } from '../monetize/config';
import { fake } from '../monetize/fake';
import { loadPrices, onPurchasesChanged, ownedProducts, purchase, restore, shopSupported } from '../monetize/store';
import { commuteSpec, dailySpec, dayKey, endlessSpec, levelSpec, WORLDS } from '../core/worlds';
import { deviceLang, num, num1, setLang, t } from '../i18n';
import { SKINS, TRAILS, UPGRADES, type UpgradeId } from '../meta/catalog';
import { applyRun, buy, buyUpgrade, claimMission, collectAchievements, fillMissions, pollenGoal, settleChicks, type RunResult } from '../meta/progress';
import { freshSave, has, levelOpen, parseSave, setOwned, type Save } from '../meta/save';
import { appVersion, buzz, minimizeApp, onLifecycle, ready, setHaptics, shareText, storage } from '../platform/native';
import { drawMoth } from '../render/moth';
import { drawNest, NEST_W } from '../render/nest';
import { Pacer } from '../render/pacer';
import { Renderer } from '../render/renderer';
import { lampColor } from '../render/lanterns';
import { icon } from './icons';
import * as ui from './screens';

const KEY = 'pervane-save';
const GHOSTS = 'pervane-ghosts';
const REVIVE_PRICE = 60;
/** Below this, watching an ad to double the pollen is not worth anyone's time. */
const DOUBLE_MIN = 5;
const PACE = { calm: 0.8, normal: 1, brisk: 1.2 };

type Phase = 'menu' | 'flight' | 'paused' | 'over';
type HintKey = keyof typeof t.hints;

interface Run {
  mode: Mode;
  level: number | null;
  stops: number | null;
  day: string | null;
  /** Duels only. */
  seed?: number;
}

type Page = ui.Tab | 'journey' | 'nest' | 'duel';

const $ = (id: string) => document.getElementById(id)!;

export class App {
  save: Save = freshSave();
  sim!: Sim;
  phase: Phase = 'menu';
  private run: Run | null = null;
  private view!: Renderer;
  private pilot: Autopilot | null = null;
  private tab: Page = 'play';
  private version = '1.0.0';
  private last = 0;
  private pacer = new Pacer((navigator as { deviceMemory?: number }).deviceMemory! <= 2 ? 1 : 0);
  private ease = 1;
  private hudKey = '';
  private tut = -1;
  private tutHeld = 0;
  private tipTimer = 0;
  private toastTimer = 0;
  private sheetAt = 0;
  private endTimer = 0;
  private coursePollen = 0;
  private double = 0;
  /** Fastest finished flight of each level. */
  private ghosts: Record<string, Tape> = {};
  private ghost: Ghost | null = null;
  private shareable = '';
  private sheetBefore = '';
  /** The wing beat is taught at the first real miss: time nearly stops until the player taps. */
  private lesson = 0;
  private clock = 0;
  private busy = false;
  private answer: ((yes: boolean) => void) | null = null;
  readonly fake = fake;

  async start(): Promise<void> {
    this.save = parseSave(await storage.get(KEY));
    try {
      this.ghosts = JSON.parse((await storage.get(GHOSTS)) ?? '{}') ?? {};
    } catch {
      this.ghosts = {};
    }
    fillMissions(this.save);
    if (this.save.pending) {
      applyRun(this.save, this.save.pending);
      this.persist();
    }
    setLang(this.save.settings.lang ?? deviceLang());
    this.view = new Renderer($('stage') as HTMLCanvasElement, this.look());
    this.view.setQuality(this.pacer.quality);
    this.applySettings();
    this.bind();
    await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 800))]);
    void this.openShop();
    void appVersion().then((v) => (this.version = v));
    if (this.save.tutorialDone) this.showMenu('play');
    else this.startTutorial();
    requestAnimationFrame((ts) => {
      this.last = ts;
      ready();
      this.loop(ts);
    });
  }

  // ---------------------------------------------------------------- loop

  private loop = (ts: number): void => {
    requestAnimationFrame(this.loop);
    if (document.hidden) this.pacer.reset();
    else if (this.pacer.frame(ts - this.last)) this.view.setQuality(this.pacer.quality);
    const dt = Math.min(0.05, Math.max(0, (ts - this.last) / 1000));
    this.last = ts;
    // Coming back from a break, time picks up gently so the eyes can catch up.
    this.ease = Math.min(1, this.ease + dt / 0.9);
    const pace = PACE[this.save.settings.pace] * (0.15 + 0.85 * this.ease) * this.teachFlap(dt);
    this.clock += dt;
    if (this.phase === 'flight' || this.phase === 'over') {
      if (this.phase === 'flight') this.sim.update(dt, pace);
      if (this.ghost) {
        this.ghost.follow(this.sim.n);
        this.view.ghost = this.ghost.done || this.sim.mode === 'over' ? null : this.ghost.sim;
      }
      if (this.tut >= 0) this.stepTutorial(dt);
    } else if (this.phase === 'menu') {
      this.pilot?.step(dt);
      this.sim.update(dt, 0.8);
      if (this.sim.mode === 'over') this.attract();
    }
    for (const e of this.sim.drain()) this.react(e);
    this.view.frame(this.phase === 'paused' ? 0 : dt, this.phase === 'flight');
    if (this.phase !== 'menu') this.hud();
    else if (this.tab === 'nest') this.nest();
    const s = this.sim;
    sound.setDrive(this.phase !== 'flight' || this.tut >= 0 ? 0 : s.glow || s.night === 'owl' ? 3 : Math.min(3, Math.floor(s.flow / 3)));
  };

  private nest(): void {
    const cv = document.getElementById('nest') as HTMLCanvasElement | null;
    if (!cv) return;
    const c = cv.getContext('2d')!;
    c.setTransform(cv.width / NEST_W, 0, 0, cv.width / NEST_W, 0, 0);
    drawNest(c, this.save.nest, this.look().motion ? this.clock : 1);
  }

  private teachFlap(dt: number): number {
    if (!this.lesson) return 1;
    const s = this.sim;
    if (this.phase !== 'flight') return 1;
    if (s.mode !== 'fly' || s.flapped || this.lesson > 5) {
      if (s.flapped) this.save.hints.push('flap');
      this.lesson = 0;
      this.tip('');
      return 1;
    }
    if (s.body!.age < 0.2) return 1;
    if (this.lesson === 1) this.tip(t.hints.flap);
    this.lesson += dt;
    return 0.03;
  }

  private react(e: SimEvent): void {
    const s = this.sim;
    const quiet = this.phase === 'menu';
    const v = this.view;
    switch (e.type) {
      case 'launch':
        if (!quiet) {
          sound.play('launch');
          buzz('light');
          if (this.tut < 0 && s.wings >= 1 && !this.save.hints.includes('flap') && trace(s.course, { ...s.body! }, s.at, s.t).type === 'lost') this.lesson = 1;
        }
        break;
      case 'catch': {
        const x = lanternX(e.lantern, s.t);
        const y = e.lantern.y;
        v.burst(s.x, s.y, lampColor(e.lantern), 9);
        v.ring(x, y, lampColor(e.lantern), e.lantern.r);
        if (quiet) break;
        sound.setWorld(e.lantern.world);
        sound.catch(e.flow, e.lantern.kind === 'station');
        buzz(e.perfect ? 'medium' : 'light');
        if (e.skipped) v.popup(t.pop.skip, x, y - 30, true);
        else if (e.perfect) {
          v.popup(t.pop.perfect, x, y - 30);
          sound.play('perfect');
        }
        if (e.forward && e.flow > 0 && e.flow % 4 === 0 && e.flow <= 16) v.popup(t.pop.flow(s.multiplier), x, y - 56, true);
        if (this.view.mark && s.best >= this.view.mark.at) {
          this.view.mark = null;
          v.popup(t.pop.record, x, y - 84, true);
          v.burst(x, y, '#ffd166', 18, 160);
          sound.play('fair');
          buzz('success');
        }
        this.checkpoint();
        this.hint();
        break;
      }
      case 'item':
        if (e.item.kind === 'pollen') {
          v.burst(e.x, e.y, '#ffe48a', 4, 50);
          if (!quiet) sound.play('pollen');
        } else {
          v.burst(e.x, e.y, '#ffffff', 14);
          if (!quiet) {
            v.popup(t.pop[e.item.kind], e.x, e.y, true);
            sound.play(e.item.kind === 'chick' ? 'chick' : 'power');
            buzz('medium');
          }
        }
        break;
      case 'hurt':
        v.burst(s.x, s.y, e.shielded ? '#8fd3ff' : '#ff8a6a', 16, 130);
        if (quiet) break;
        v.jolt();
        sound.play('hurt');
        buzz(e.shielded ? 'medium' : 'error');
        if (e.shielded) v.popup(s.glow ? t.pop.burnt : t.pop.saved, s.x, s.y);
        else if (e.cause === 'dark') v.popup(t.pop.dark, s.x, s.y);
        else if (e.cause === 'owl') {
          v.popup(t.pop.caught, s.x, s.y, true);
          sound.play('owl');
        }
        if (this.tut >= 0) this.tip(t.tut.miss);
        break;
      case 'bounce':
        v.burst(s.x, s.y, '#ffffff', 6);
        if (!quiet) {
          sound.play('bounce');
          buzz('light');
        }
        break;
      case 'flip':
        if (!quiet) sound.play('flip');
        break;
      case 'station':
        if (quiet) break;
        v.popup(t.pop.station(e.index), s.lantern.x, s.lantern.y - 74, true);
        sound.play('station');
        buzz('success');
        break;
      case 'flap':
        v.burst(s.x, s.y, '#bfe6ff', 14, 120);
        v.ring(s.x, s.y, '#bfe6ff', 26);
        if (quiet) break;
        sound.play('flap');
        buzz('medium');
        break;
      case 'glow':
        if (quiet || !e.on) break;
        v.popup(t.pop.glow, s.x, s.y - 78, true);
        v.burst(s.x, s.y, '#ffd166', 26, 190);
        v.ring(s.x, s.y, '#ffd166', 70);
        sound.play('glow');
        buzz('success');
        break;
      case 'night':
        if (!quiet) this.announce();
        break;
      case 'deliver':
        v.flyAway(e.count, true);
        if (quiet) break;
        v.popup(t.pop.deliver(e.count), s.x, s.y - 44, true);
        sound.play('home');
        break;
      case 'scatter':
        v.flyAway(e.count, false);
        if (!quiet) v.popup(t.pop.scatter(e.count), s.x, s.y);
        break;
      case 'rescue':
        if (!quiet) v.popup(t.pop.rescue, 180, s.lantern.y - 40, true);
        break;
      case 'end':
        if (!quiet) this.ended(e.won);
        break;
    }
  }

  // ---------------------------------------------------------------- runs

  private perks() {
    const u = this.save.upgrades;
    return { magnet: UPGRADES.magnet.values[u.magnet], focus: UPGRADES.focus.values[u.focus], lives: UPGRADES.lives.values[u.lives] };
  }

  private announce(): void {
    const { night, lantern } = this.sim;
    this.view.popup(night === 'owl' ? t.pop.owl : night === 'dark' ? t.pop.darkness : night === 'fair' ? t.pop.fair : t.pop.quiet, 180, lantern.y - 100, true);
    if (night) sound.play(night);
  }

  private begin(run: Run, sim: Sim, fresh = true): void {
    clearTimeout(this.endTimer);
    this.run = run;
    this.sim = sim;
    this.pilot = null;
    this.phase = 'flight';
    this.ease = 0;
    this.tut = -1;
    this.coursePollen = 0;
    if (run.level !== null) {
      sim.course.ensure(Infinity);
      this.coursePollen = sim.totalPollen();
    }
    this.view.anchor = 0.62;
    this.view.attach(sim);
    this.lesson = 0;
    $('toast').classList.remove('on');
    this.ghost = null;
    if (fresh) {
      const rival = run.mode === 'duel' ? this.rival(run) : run.level !== null && this.save.settings.ghost ? this.ghosts[run.level] : null;
      if (rival) this.ghost = new Ghost(sim, rival);
    }
    const { endlessAt } = this.save.best;
    if (run.mode === 'endless' && endlessAt > 5 && sim.best < endlessAt) this.view.mark = { at: endlessAt, text: t.pop.recordHere };
    if (sim.night) this.announce();
    sound.setWorld(sim.lantern.world);
    sound.setCalm(false);
    $('screen').innerHTML = '';
    $('sheet').innerHTML = '';
    this.buildHud();
    this.tip('');
    if (fresh) {
      if (run.level !== null) this.tip(`${t.levelN((run.level % 12) + 1)} · ${t.starPollen(pollenGoal(this.coursePollen))}`, 2600);
      else if (run.mode === 'daily') this.tip(t.dailyHint(t.mutators[sim.course.spec.mutator!]), 2600);
      else if (run.mode === 'commute') this.tip(t.commuteHint, 3600);
      else if (run.mode === 'duel' && this.ghost) this.tip(t.duel.rival(num(this.rival(run)!.score)), 2600);
      this.checkpoint();
    }
    window.setTimeout(() => this.hint(), fresh ? 2900 : 300);
  }

  private launchMode(run: Run): void {
    // Starting something new replaces an unfinished flight, but its pollen is not lost.
    if (this.save.run) {
      this.save.pollen += this.save.run.snapshot.stats.pollen;
      settleChicks(this.save, this.save.run.snapshot.stats.chicks ?? 0);
    }
    this.save.run = null;
    if (run.mode === 'duel') {
      this.begin(run, newDuel(run.seed!));
      return;
    }
    let spec: CourseSpec;
    const seed = Math.floor(Math.random() * 2 ** 31);
    if (run.mode === 'journey') spec = levelSpec(run.level!);
    else if (run.mode === 'commute') spec = commuteSpec(run.stops!, seed);
    else if (run.mode === 'daily') spec = dailySpec(run.day!);
    else spec = endlessSpec(seed);
    this.begin(run, new Sim(spec, this.perks()));
  }

  private rival(run: Run): Tape | null {
    const { duel } = this.save;
    return run.mode === 'duel' && duel && duel.seed === run.seed ? duel.tape : null;
  }

  private startDuel(seed: number): void {
    this.launchMode({ mode: 'duel', level: null, stops: null, day: null, seed });
  }

  private async share(): Promise<void> {
    const r = await shareText(this.shareable);
    if (r === 'copied') this.toast(t.share.copied);
    if (r !== 'failed') return;
    this.sheetBefore = $('sheet').innerHTML;
    this.sheet(ui.textSheet(this.shareable));
    $('sheet').querySelector('textarea')?.select();
  }

  // ---------------------------------------------------------------- shop and ads

  private async openShop(): Promise<void> {
    if (!shopSupported) return;
    onPurchasesChanged(() => void this.syncOwned());
    await Promise.all([this.syncOwned(), loadPrices()]);
    if (this.phase === 'menu' && this.tab === 'moths') this.draw();
  }

  /** Asks the store what is owned. No answer (offline) changes nothing. */
  private async syncOwned(ask = ownedProducts): Promise<boolean> {
    const owned = await ask();
    if (!owned) return false;
    const before = this.save.owned.join();
    setOwned(this.save, owned);
    if (before !== this.save.owned.join()) this.ownedChanged();
    return true;
  }

  private ownedChanged(): void {
    this.view.look = this.look();
    this.persist();
    if (this.phase === 'menu') this.draw();
  }

  private async order(id: ProductId): Promise<void> {
    this.busy = true;
    const r = await purchase(id);
    this.busy = false;
    if (r === 'bought') {
      setOwned(this.save, [...this.save.owned, id]);
      this.ownedChanged();
      $('sheet').innerHTML = '';
      sound.play('buy');
      buzz('success');
    }
    this.toast(t.shop[r]);
  }

  /** Asks once before the very first ad; nothing is sent anywhere until the answer is yes. */
  private async agreed(): Promise<boolean> {
    if (this.save.adsConsent) return true;
    this.sheet(ui.adConsentSheet());
    const yes = await new Promise<boolean>((r) => (this.answer = r));
    this.answer = null;
    if (yes) {
      this.save.adsConsent = true;
      this.persist();
    }
    return yes;
  }

  /** Runs an ad the player asked for and then puts the sheet they came from back, reward or not. */
  private async watchAd(): Promise<boolean> {
    const before = $('sheet').innerHTML;
    if (!(await this.agreed())) {
      this.sheet(before);
      return false;
    }
    this.busy = true;
    this.sheet(ui.waitSheet(t.ads.loading));
    sound.suspend();
    const r = await showAd();
    sound.resume();
    this.busy = false;
    this.sheet(before);
    if (r === 'failed') this.toast(t.ads.none);
    else if (r === 'dismissed') this.toast(t.ads.early);
    return r === 'rewarded';
  }

  private canAd(): boolean {
    return !this.save.owned.includes(PLUS) && adsPossible();
  }

  private revive(): void {
    this.save.pending = null;
    this.sim.revive();
    this.unpause();
    this.checkpoint();
  }

  private startTutorial(): void {
    const sim = new Sim({ ...levelSpec(0), lives: 99, seed: 4242, difficulty: 0, length: Infinity, plain: true });
    this.begin({ mode: 'journey', level: null, stops: null, day: null }, sim, false);
    this.tut = 0;
    this.tutHeld = 0;
    this.buildHud();
    this.tip(t.tut.hold);
  }

  private stepTutorial(dt: number): void {
    const s = this.sim;
    if (this.tut === 0) {
      if (s.holding) this.tutHeld += dt;
      if (this.tutHeld > 0.5 || s.best > 0) {
        this.tut = 1;
        this.tip(t.tut.release);
      }
    } else if (this.tut === 1 && s.best >= 2) {
      this.tut = 2;
      this.tip(t.tut.tap);
    } else if (this.tut === 2 && s.best >= 5) {
      this.tut = 3;
      this.tip(t.tut.done);
      sound.play('win');
      buzz('success');
      this.endTimer = window.setTimeout(() => this.finishTutorial(), 1700);
    } else if (this.tut < 3 && s.mode === 'orbit' && s.dwell > 0.6 && $('tip').textContent === t.tut.miss) {
      this.tip([t.tut.hold, t.tut.release, t.tut.tap][this.tut]);
    }
  }

  private finishTutorial(): void {
    clearTimeout(this.endTimer);
    this.tut = -1;
    this.save.tutorialDone = true;
    this.save.pollen += this.sim.stats.pollen;
    this.persist();
    this.showMenu('play');
  }

  private checkpoint(): void {
    if (!this.run || this.tut >= 0 || this.sim.mode === 'over') return;
    this.save.run = { snapshot: this.sim.snapshot(), level: this.run.level, stops: this.run.stops, day: this.run.day };
    this.persist();
  }

  private resumeRun(): void {
    const r = this.save.run;
    if (!r) return;
    let sim: Sim;
    try {
      sim = Sim.restore(r.snapshot);
    } catch {
      this.save.run = null;
      this.persist();
      this.showMenu('play');
      return;
    }
    this.begin({ mode: r.snapshot.spec.mode, level: r.level, stops: r.stops, day: r.day, seed: r.snapshot.spec.seed }, sim, false);
  }

  private pause(): void {
    if (this.phase !== 'flight' || this.sim.mode === 'over' || this.tut >= 3) return;
    this.sim.cancel();
    this.phase = 'paused';
    this.checkpoint();
    sound.setCalm(true);
    if (this.tut >= 0) {
      this.sheet(`<div class="sheet"><h2>${t.paused}</h2><button class="btn alt wide" data-do="skip-tutorial"><span>${t.tut.skip}</span></button><button class="btn wide" data-do="unpause">${icon.play}<span>${t.resume}</span></button></div>`);
      return;
    }
    const s = this.sim;
    const goal = pollenGoal(this.coursePollen);
    this.sheet(ui.pauseSheet(this.run?.level != null
      ? { mask: (s.stats.pollen >= goal ? 2 : 0) | (s.stats.losses === 0 ? 4 : 0), goal } : null));
  }

  private unpause(): void {
    $('sheet').innerHTML = '';
    this.phase = 'flight';
    this.ease = 0;
    sound.setCalm(false);
  }

  private ended(won: boolean): void {
    this.phase = 'over';
    this.save.run = null;
    this.tip('');
    const s = this.sim;
    sound.play(won ? 'win' : 'lose');
    buzz(won ? 'success' : 'heavy');
    if (won) for (let k = 0; k < 4; k++) this.view.burst(s.lantern.x, s.lantern.y, ['#ffd166', '#ff8f7a', '#8fe3c8', '#ffffff'][k], 16, 190);
    const ways = { free: this.save.owned.includes(PLUS), ad: this.canAd(), pollen: this.save.pollen >= REVIVE_PRICE ? REVIVE_PRICE : 0 };
    if (ways.free) ways.pollen = 0;
    const offer = !won && !s.continued && (this.run!.mode === 'endless' || this.run!.mode === 'daily') && s.best >= 5 && (ways.free || ways.ad || ways.pollen > 0);
    if (ways.ad && this.save.adsConsent) void prepareAd();
    if (!offer) this.settle(won, won ? 1000 : 700);
    else {
      this.save.pending = this.result(false);
      this.persist();
      this.endTimer = window.setTimeout(() => this.sheet(ui.reviveSheet(s.stats.score, ways)), 700);
    }
  }

  private result(won: boolean): RunResult {
    return {
      ...this.run!, won, stats: this.sim.stats, coursePollen: this.coursePollen, reached: this.sim.best,
      rival: this.rival(this.run!)?.score ?? null,
    };
  }

  /** Books the run at once; only the sheet waits, so closing the app here loses nothing. */
  private settle(won: boolean, delay: number): void {
    const r = this.result(won);
    const out = applyRun(this.save, r);
    this.persist();
    const tape = tapeOf(this.sim);
    let ghostBeat: string | null = null;
    let ghostSaved = false;
    if (r.level !== null && won && tape) {
      const old = this.ghosts[r.level];
      ghostSaved = !old;
      if (old && tape.steps < old.steps) ghostBeat = num1(Math.max(0.1, (old.steps - tape.steps) * DT));
      if (!old || ghostBeat) {
        this.ghosts[r.level] = tape;
        storage.set(GHOSTS, JSON.stringify(this.ghosts));
      }
    }
    this.shareable = '';
    // Only whole flights: a duel given up half way would send a code that stops in the air.
    if (r.mode === 'duel' && tape && this.sim.mode === 'over') this.shareable = t.duel.text(num(r.stats.score), duelCode({ seed: this.run!.seed!, tape }));
    if (r.mode === 'daily') {
      const [, m, d] = r.day!.split('-');
      this.shareable = t.share.daily(`${d}.${m}`, this.sim.best, r.stats.perfects, r.stats.chicks, num(r.stats.score));
    }
    this.double = this.canAd() && r.stats.pollen >= DOUBLE_MIN ? r.stats.pollen : 0;
    this.phase = 'over';
    clearTimeout(this.endTimer);
    this.endTimer = window.setTimeout(() => {
      sound.setCalm(true);
      this.sheet(ui.resultSheet(r, out, this.save, { double: this.double, ghostBeat, ghostSaved, share: !!this.shareable }));
    }, delay);
  }

  // ---------------------------------------------------------------- menus

  private attract(): void {
    this.sim = new Sim({ ...endlessSpec(Math.floor(Math.random() * 1e6)), world: Math.floor(Math.random() * WORLDS.length), lives: 99, plain: true });
    this.pilot = new Autopilot(this.sim, () => 0.05, 1.1);
    this.view.anchor = 0.36;
    this.view.attach(this.sim);
  }

  private showMenu(tab: Page): void {
    clearTimeout(this.endTimer);
    if (this.phase !== 'menu' || !this.pilot) {
      this.phase = 'menu';
      this.attract();
    }
    this.tab = tab;
    sound.setCalm(true);
    $('hud').innerHTML = '';
    $('sheet').innerHTML = '';
    this.tip('');
    this.draw();
    const page = $('screen').querySelector('.page');
    if (page) page.scrollTop = 0;
    if (tab === 'journey') $('screen').querySelector('.now')?.scrollIntoView({ block: 'center' });
  }

  private draw(): void {
    const el = $('screen');
    const top = el.querySelector('.page')?.scrollTop ?? 0;
    const s = this.save;
    el.innerHTML =
      this.tab === 'play' ? ui.homeScreen(s)
      : this.tab === 'journey' ? ui.journeyScreen(s)
      : this.tab === 'nest' ? ui.nestScreen(s)
      : this.tab === 'duel' ? ui.duelScreen(s)
      : this.tab === 'moths' ? ui.mothsScreen(s)
      : this.tab === 'goals' ? ui.goalsScreen(s)
      : ui.settingsScreen(s, this.version);
    const page = el.querySelector('.page');
    if (page) page.scrollTop = top;
    el.querySelectorAll<HTMLCanvasElement>('.shelf canvas').forEach((c) => this.thumb(c));
  }

  private thumb(cv: HTMLCanvasElement): void {
    const c = cv.getContext('2d')!;
    const skin = SKINS.find((k) => k.id === (cv.dataset.skin ?? this.save.skin))!;
    const trail = TRAILS.find((k) => k.id === cv.dataset.trail);
    c.scale(2, 2);
    if (!trail) {
      drawMoth(c, skin, 39, 40, 0.18, 0, 1.45);
      return;
    }
    for (let k = 0; k < 16; k++) {
      const q = k / 15;
      c.globalAlpha = 0.25 + q * 0.75;
      c.fillStyle = trail.colors[k % trail.colors.length];
      const x = 14 + q * 34 + Math.sin(k * 2.4) * 3;
      const y = 62 - q * 30 + Math.cos(k * 3.1) * 4 - Math.sin(q * 3) * 6;
      const r = trail.kind === 'ribbon' ? 4 : 2.6;
      c.beginPath();
      if (trail.kind === 'petal') c.ellipse(x, y, 4.4, 2.2, k, 0, 7);
      else if (trail.kind === 'spark') {
        c.rect(x - 0.8, y - 4, 1.6, 8);
        c.rect(x - 4, y - 0.8, 8, 1.6);
      } else c.arc(x, y, r, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    drawMoth(c, skin, 54, 27, 0.9, 0, 0.7);
  }

  private sheet(html: string): void {
    $('sheet').innerHTML = html;
    $('toast').classList.remove('on');
    this.sheetAt = performance.now();
  }

  private tip(text: string, ms = 0): void {
    clearTimeout(this.tipTimer);
    const el = $('tip');
    if (text) el.textContent = text;
    el.classList.toggle('on', !!text);
    if (ms) this.tipTimer = window.setTimeout(() => el.classList.remove('on'), ms);
  }

  private toast(text: string): void {
    clearTimeout(this.toastTimer);
    const el = $('toast');
    el.innerHTML = `<span>${text}</span>`;
    el.classList.add('on');
    this.toastTimer = window.setTimeout(() => el.classList.remove('on'), 1700);
  }

  /** Explains each new kind of lantern or danger once, when it first comes up. */
  private hint(): void {
    if (this.phase !== 'flight' || this.tut >= 0 || $('tip').classList.contains('on')) return;
    const s = this.sim;
    const next = s.course.lanterns[s.at + 1];
    const gap = s.course.gaps[s.at];
    if (!next || !gap) return;
    const found: HintKey[] = [];
    if (s.night) found.push(s.night);
    if (gap.items.some((i) => i.kind === 'chick')) found.push('chick');
    if (WORLDS[next.world].walls) found.push('walls');
    if (gap.wind) found.push('wind');
    for (const h of gap.hazards) found.push(h.kind);
    for (const l of [s.lantern, next]) if (l.kind !== 'normal' && l.kind !== 'station') found.push(l.kind);
    const key = found.find((k) => !this.save.hints.includes(k));
    if (!key) return;
    this.save.hints.push(key);
    this.tip(t.hints[key], 3200);
  }

  private buildHud(): void {
    this.hudKey = '';
    $('hud').innerHTML = `<div class="row"><div class="side"><div class="lives"></div><div class="wings"></div></div><div class="score"><span></span><small></small></div><div class="side"></div></div><div class="track"></div>
      <button class="pause" data-do="pause" aria-label="${t.a11y.pause}">${icon.pause}</button>`;
  }

  private hud(): void {
    const s = this.sim;
    const { spec } = s.course;
    const key = [s.lives, s.stats.score, s.stats.pollen, s.multiplier, s.best, s.wings, s.carried, s.glow > 0].join();
    const hud = $('hud');
    if (key === this.hudKey || !hud.firstChild) return;
    this.hudKey = key;
    const q = (sel: string) => hud.querySelector(sel)!;
    const tut = this.tut >= 0;
    const cap = Math.max(spec.lives + s.perks.lives, s.lives);
    const wing = (i: number) => (s.wings >= i + 1 ? 'on' : s.wings > i ? 'half' : '');
    q('.score').classList.toggle('shining', s.glow > 0);
    q('.wings').innerHTML = tut ? '' : [0, 1].map((i) => `<span class="${wing(i)}">${icon.flap}</span>`).join('');
    q('.lives').innerHTML = tut ? '' : Array.from({ length: cap }, (_, i) => `<span class="${i < s.lives ? '' : 'out'}">${icon.light}</span>`).join('');
    q('.score span').textContent = tut ? '' : num(s.stats.score);
    q('.score small').textContent = !tut && s.multiplier > 1 ? `×${s.multiplier}` : '';
    q('.side:last-child').innerHTML = tut ? '' : `<span class="ic pollen">${icon.pollen}${num(s.stats.pollen)}</span>${s.carried ? `<span class="ic flock">${icon.chick}${s.carried}</span>` : ''}`;
    const legs = spec.mode === 'commute' ? spec.length / spec.stationEvery : 1;
    if (tut || !Number.isFinite(spec.length)) return;
    const per = spec.length / legs;
    q('.track').innerHTML = Array.from({ length: legs }, (_, k) => {
      const f = Math.max(0, Math.min(1, (s.best - k * per) / per));
      return `<i><b style="transform:scaleX(${f})"></b></i><u class="${f >= 1 ? 'on' : ''}"></u>`;
    }).join('');
  }

  // ---------------------------------------------------------------- input

  private bind(): void {
    const stage = $('stage');
    // The whole screen is the button, so a jolt of the bus never makes you miss it.
    stage.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) return;
      e.preventDefault();
      sound.unlock();
      if (this.phase === 'flight') {
        stage.setPointerCapture?.(e.pointerId);
        this.sim.press();
      }
    });
    stage.addEventListener('pointerup', (e) => {
      if (e.isPrimary && this.phase === 'flight') this.sim.release();
    });
    stage.addEventListener('pointercancel', (e) => {
      if (e.isPrimary) this.sim.cancel();
    });
    for (const type of ['contextmenu', 'gesturestart', 'dblclick']) {
      // Pasting a code needs the phone's own long-press menu.
      document.addEventListener(type, (e) => (e.target as HTMLElement).tagName === 'TEXTAREA' || e.preventDefault());
    }

    $('app').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]');
      if (!b) return;
      sound.unlock();
      // A sheet that slides in under a tapping thumb must not be pressed by accident.
      if (b.closest('#sheet') && performance.now() - this.sheetAt < 380) return;
      this.act(b.dataset.do!);
    });

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if ((e.target as HTMLElement).tagName === 'TEXTAREA') return;
      if (e.code === 'Space' && this.phase === 'flight') {
        e.preventDefault();
        sound.unlock();
        this.sim.press();
      } else if (e.code === 'Escape') this.goBack();
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' && this.phase === 'flight') this.sim.release();
    });

    new ResizeObserver(() => this.view.resize()).observe(stage);
    onLifecycle({
      pause: () => {
        this.pause();
        sound.suspend();
      },
      resume: () => sound.resume(),
      back: () => this.goBack(),
    });
    window.addEventListener('focus', () => sound.resume());
  }

  private goBack(): void {
    if (this.busy) return;
    if (this.answer) return this.act('consent:no');
    if (this.phase === 'flight') this.pause();
    else if (this.phase === 'paused') this.act(this.tut >= 0 ? 'unpause' : 'save-exit');
    else if (this.phase === 'over') {
      if ($('sheet').querySelector('[data-do="close-text"]')) this.act('close-text');
      else if ($('sheet').querySelector('[data-do="finish"]')) this.act('finish');
      else if ($('sheet').innerHTML) this.act('home');
    } else if ($('sheet').innerHTML) this.act('close-sheet');
    else if (this.tab !== 'play') this.showMenu('play');
    else minimizeApp();
  }

  act(cmd: string): void {
    if (this.busy) return;
    const [name, a, b] = cmd.split(':');
    const s = this.save;
    if (name !== 'pause') sound.play('tap');
    buzz('light');
    const blank = { level: null, stops: null, day: null };
    switch (name) {
      case 'tab': this.showMenu(a as Page); break;
      case 'duel-new': this.startDuel(Math.floor(Math.random() * 2 ** 32)); break;
      case 'duel-retry': if (s.duel) this.startDuel(s.duel.seed); break;
      case 'duel-accept': {
        const duel = readDuel(($('code') as HTMLTextAreaElement).value);
        if (!duel) {
          this.toast(t.duel.bad);
          break;
        }
        s.duel = duel;
        this.startDuel(duel.seed);
        break;
      }
      case 'share': void this.share(); break;
      case 'close-text': this.sheet(this.sheetBefore); break;
      case 'journey': this.showMenu('journey'); break;
      case 'home': this.showMenu(this.run?.mode === 'journey' ? 'journey' : this.run?.mode === 'duel' ? 'duel' : 'play'); break;
      case 'level': if (levelOpen(s, Number(a))) this.launchMode({ ...blank, mode: 'journey', level: Number(a) }); break;
      case 'commute': this.launchMode({ ...blank, mode: 'commute', stops: Number(a) }); break;
      case 'endless': this.launchMode({ ...blank, mode: 'endless' }); break;
      case 'daily': this.launchMode({ ...blank, mode: 'daily', day: dayKey() }); break;
      case 'again': this.launchMode(this.run!.mode === 'daily' ? { ...this.run!, day: dayKey() } : this.run!); break;
      case 'resume-run': this.resumeRun(); break;
      case 'pause': this.pause(); break;
      case 'unpause': this.unpause(); break;
      case 'save-exit': this.checkpoint(); this.showMenu('play'); break;
      case 'quit': $('sheet').innerHTML = ''; this.settle(false, 0); break;
      case 'finish': $('sheet').innerHTML = ''; this.settle(false, 0); break;
      case 'revive':
        if (s.pollen < REVIVE_PRICE) break;
        s.pollen -= REVIVE_PRICE;
        this.revive();
        break;
      case 'revive-free': if (s.owned.includes(PLUS)) this.revive(); break;
      case 'revive-ad': void this.watchAd().then((ok) => ok && this.revive()); break;
      case 'double-ad': {
        const n = this.double;
        void this.watchAd().then((ok) => {
          if (!ok || !n) return;
          this.double = 0;
          s.pollen += n;
          this.persist();
          $('sheet').querySelector('[data-do="double-ad"]')?.remove();
          this.toast(t.ads.doubled(n));
        });
        break;
      }
      case 'consent': this.answer?.(a === 'yes'); break;
      case 'ads-consent':
        if (s.adsConsent) {
          s.adsConsent = false;
          this.persist();
          this.draw();
        } else void this.agreed().then(() => {
          $('sheet').innerHTML = '';
          this.draw();
        });
        break;
      case 'privacy': this.sheet(ui.privacySheet()); break;
      case 'offer':
        this.sheet(ui.offerSheet(a as ProductId));
        // Prices may have failed to load while the phone was offline.
        void loadPrices().then(() => $('sheet').querySelector('.long') && this.phase === 'menu' && !this.busy && ($('sheet').innerHTML = ui.offerSheet(a as ProductId)));
        break;
      case 'buy': void this.order(a as ProductId); break;
      case 'restore':
        this.busy = true;
        void this.syncOwned(restore).then((ok) => {
          this.busy = false;
          this.toast(ok ? (s.owned.length ? t.shop.restored : t.shop.nothing) : t.shop.offline);
        });
        break;
      case 'tutorial': this.startTutorial(); break;
      case 'skip-tutorial': this.finishTutorial(); break;
      case 'skin':
      case 'trail': {
        const shelf = name === 'skin' ? 'skins' : 'trails';
        const had = has(s, shelf, a);
        const pack = (name === 'skin' ? SKINS : TRAILS).find((k) => k.id === a)?.pack;
        if (pack && !had) {
          this.act(`offer:${pack}`);
          break;
        }
        if (!buy(s, shelf, a)) {
          const item = (name === 'skin' ? SKINS : TRAILS).find((k) => k.id === a);
          const stars = item && 'stars' in item ? item.stars : undefined;
          this.toast(stars ? t.needStars(stars) : item?.nest ? t.needNest(item.nest) : t.notEnough);
          break;
        }
        if (!had) this.bought();
        this.view.look = this.look();
        this.persist();
        this.draw();
        break;
      }
      case 'upgrade':
        if (!buyUpgrade(s, a as UpgradeId)) {
          this.toast(t.notEnough);
          break;
        }
        this.bought();
        this.persist();
        this.draw();
        break;
      case 'claim':
        if (claimMission(s, a)) {
          sound.play('buy');
          buzz('success');
          this.persist();
          this.draw();
        }
        break;
      case 'toggle': {
        const k = a as 'sound' | 'music' | 'haptics' | 'aim' | 'contrast' | 'motion' | 'ghost';
        s.settings[k] = !s.settings[k];
        this.settingsChanged();
        break;
      }
      case 'set':
        if (a === 'lang') s.settings.lang = b as Save['settings']['lang'];
        else if (a === 'hand') s.settings.hand = b as Save['settings']['hand'];
        else if (a === 'pace') s.settings.pace = b as Save['settings']['pace'];
        this.settingsChanged();
        break;
      case 'ask-reset': this.sheet(ui.resetSheet()); break;
      case 'close-sheet': $('sheet').innerHTML = ''; break;
      case 'reset': {
        // Purchases and the ad choice are not progress.
        const { settings, owned, adsConsent } = s;
        this.ghosts = {};
        storage.set(GHOSTS, '{}');
        this.save = { ...freshSave(), settings, owned, adsConsent, tutorialDone: true };
        fillMissions(this.save);
        this.applySettings();
        this.persist();
        this.showMenu('play');
        break;
      }
    }
  }

  private bought(): void {
    sound.play('buy');
    buzz('success');
    collectAchievements(this.save);
    this.toast(t.bought);
  }

  private settingsChanged(): void {
    if (this.save.settings.lang) setLang(this.save.settings.lang);
    this.applySettings();
    this.persist();
    this.draw();
  }

  private applySettings(): void {
    const o = this.save.settings;
    setHaptics(o.haptics);
    sound.configure(o.sound, o.music);
    this.view.look = this.look();
    $('app').className = `${o.hand}${o.motion ? '' : ' calm-motion'}`;
  }

  private look() {
    const { settings: o, skin, trail } = this.save;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return {
      skin: SKINS.find((k) => k.id === skin)!, trail: TRAILS.find((k) => k.id === trail)!,
      aim: o.aim, contrast: o.contrast, motion: o.motion && !calm,
    };
  }

  private persist(): void {
    storage.set(KEY, JSON.stringify(this.save));
  }
}
