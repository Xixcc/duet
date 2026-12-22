import { COMMUTE_STOPS, LEVELS_PER_WORLD, STOP_LENGTH, WORLDS, dailySpec, dayKey, LEVEL_EVENTS, UNLOCK_AFTER } from '../core/worlds';
import { lang, num, t } from '../i18n';
import { NEST, SKINS, TRAILS, UPGRADES, type Tier, type UpgradeId } from '../meta/catalog';
import { PLUS, PRODUCTS, SELLER, sellerReady, type ProductId } from '../monetize/config';
import { adsSupported } from '../monetize/ads';
import { priceOf, shopSupported } from '../monetize/store';
import { ACHIEVEMENTS, missionById, pollenGoal, type Outcome, type RunResult } from '../meta/progress';
import { has, levelOpen, nextLevel, starCount, totalStars, worldOpen, type Save } from '../meta/save';
import { PALETTES } from '../render/palette';
import { icon } from './icons';

export type Tab = 'play' | 'moths' | 'goals' | 'settings';

const pollen = (n: number) => `<span class="ic pollen">${icon.pollen}${num(n)}</span>`;
const stars = (n: number) => `<span class="ic stars">${icon.star}${num(n)}</span>`;
const pips = (mask: number) =>
  `<span class="pips" role="img" aria-label="${t.a11y.stars(starCount(mask))}">${[1, 2, 4].map((b) => `<span class="${mask & b ? 'on' : ''}">${icon.star}</span>`).join('')}</span>`;

/** Rough minutes for a ride: an estimate of 3.4 s per hop, to be tuned with real players. */
export const rideMinutes = (stops: number): number => Math.max(1, Math.round((stops * STOP_LENGTH * 3.4) / 60));

function nav(tab: Tab, s: Save): string {
  const ready = s.missions.some((m) => m.progress >= (missionById(m.id)?.goal ?? Infinity));
  const items: [Tab, string][] = [['play', icon.wing], ['moths', icon.closet], ['goals', icon.goal], ['settings', icon.gear]];
  return `<nav>${items
    .map(([id, ic]) => `<button data-do="tab:${id}" ${id === tab ? 'aria-current="page"' : ''} class="${id === 'goals' && ready ? 'dot' : ''}">${ic}${t.tabs[id]}</button>`)
    .join('')}</nav>`;
}

const bar = (title: string, s: Save) => `<div class="purse bar"><h1>${title}</h1>${pollen(s.pollen)}</div>`;

export function homeScreen(s: Save): string {
  const day = dayKey();
  const mut = t.mutators[dailySpec(day).mutator!];
  const lvl = nextLevel(s);
  return `
    <div class="purse">${stars(totalStars(s))}${pollen(s.pollen)}</div>
    <div class="home-title"><h1>Pervane</h1><p>${t.tagline}</p></div>
    <div class="chips">
      <button data-do="tab:nest">${icon.nest}<span><b>${t.nest.title}</b><small>${t.nest.chip(s.nest)}</small></span></button>
      <button data-do="tab:duel">${icon.duel}<span><b>${t.duel.title}</b><small>${t.duel.chip}</small></span></button>
    </div>
    <div class="panel">
      ${s.run ? `<button class="btn hot wide" data-do="resume-run">${icon.play}<span>${t.continueRun}</span></button>` : ''}
      <h2>${t.howMany}</h2>
      <div class="route">${COMMUTE_STOPS.map(
        (n) => `<button data-do="commute:${n}" aria-label="${t.stops(n)}, ${t.minutes(rideMinutes(n))}"><span class="num">${n}</span>${t.minutes(rideMinutes(n))}</button>`,
      ).join('')}</div>
      <button class="btn wide mode" data-do="journey">${icon.star}<span><b>${t.journey}</b><small>${t.worlds[WORLDS[Math.floor(lvl / LEVELS_PER_WORLD)].id as keyof typeof t.worlds][0]} · ${t.levelN((lvl % LEVELS_PER_WORLD) + 1)}</small></span></button>
      <div class="pair">
        <button class="btn alt mode" data-do="endless">${icon.endless}<span><b>${t.endless}</b><small>${t.endlessHint(num(s.best.endless))}</small></span></button>
        <button class="btn alt mode" data-do="daily">${icon.sun}<span><b>${t.daily}</b><small>${s.daily.day === day ? t.streak(s.daily.streak) : mut}</small></span></button>
      </div>
    </div>
    ${nav('play', s)}`;
}

export function journeyScreen(s: Save): string {
  const now = nextLevel(s);
  return `${bar(t.journey, s)}
    <div class="page">${WORLDS.map((w, wi) => {
      const p = PALETTES[wi];
      const open = worldOpen(s, wi);
      const [name, about] = t.worlds[w.id as keyof typeof t.worlds];
      const start = wi * LEVELS_PER_WORLD;
      const got = s.levels.slice(start, start + LEVELS_PER_WORLD).reduce((n, m) => n + starCount(m), 0);
      const left = wi ? UNLOCK_AFTER - s.levels.slice(start - LEVELS_PER_WORLD, start).filter((m) => m & 1).length : 0;
      return `<section class="world ${open ? '' : 'shut'}" style="background:linear-gradient(${p.sky[0]},${p.near} 40%,${p.mid})">
        <header><h2>${name}</h2><span class="ic stars">${icon.star}${got}/36</span></header>
        <p>${open ? about : t.worldLocked(left)}</p>
        ${open ? `<div class="levels">${Array.from({ length: LEVELS_PER_WORLD }, (_, n) => {
          const i = start + n;
          return levelOpen(s, i)
            ? `<button data-do="level:${i}" class="${i === now ? 'now' : ''}" aria-label="${t.levelN(n + 1)}${LEVEL_EVENTS[n] ? `, ${t.levelEvents[LEVEL_EVENTS[n]!]}` : ''}">${LEVEL_EVENTS[n] ? `<small class="ev ${LEVEL_EVENTS[n]}">${t.levelEvents[LEVEL_EVENTS[n]!]}</small>` : ''}${n + 1}${pips(s.levels[i])}</button>`
            : `<button disabled aria-label="${t.levelN(n + 1)}, ${t.a11y.locked}">${icon.lock}</button>`;
        }).join('')}</div>` : ''}
      </section>`;
    }).join('')}</div>
    <div class="panel" style="border-radius:0;border-top:1px solid var(--line);padding-bottom:var(--bottom)"><div class="pair">
      <button class="btn alt" data-do="tab:play">${icon.back}<span>${t.back}</span></button>
      <button class="btn" data-do="level:${now}">${icon.play}<span>${t.levelN((now % LEVELS_PER_WORLD) + 1)}</span></button>
    </div></div>`;
}

export const giftName = (g: Tier): string =>
  g.pollen ? t.nest.pollen(g.pollen) : g.skin ? t.nest.skin(t.skins[g.skin as keyof typeof t.skins]) : t.nest.trail(t.trails[g.trail as keyof typeof t.trails]);

export function nestScreen(s: Save): string {
  const next = NEST[s.nestTier];
  const last = s.nestTier ? NEST[s.nestTier - 1].at : 0;
  return `${bar(t.nest.title, s)}
    <div class="page">
      <canvas id="nest" width="680" height="500" role="img" aria-label="${t.nest.chip(s.nest)}"></canvas>
      <div class="item"><div><b>${next ? `${t.nest.next}: ${giftName(next)}` : t.nest.full}</b></div><span class="count">${next ? `${num(s.nest)}/${num(next.at)}` : num(s.nest)}</span>
        ${next ? `<div class="meter"><i style="width:${((s.nest - last) / (next.at - last)) * 100}%"></i></div>` : ''}</div>
      <p class="hint about">${t.nest.about}</p>
      <div class="list">${NEST.map((g, k) => `<div class="item ${k < s.nestTier ? 'done' : ''}"><b>${giftName(g)}</b><span class="count">${k < s.nestTier ? icon.check : `<span class="ic">${icon.chick}${g.at}</span>`}</span></div>`).join('')}</div>
    </div>${backBar()}`;
}

const backBar = () => `<div class="panel foot"><button class="btn alt wide" data-do="tab:play">${icon.back}<span>${t.back}</span></button></div>`;

export function duelScreen(s: Save): string {
  return `${bar(t.duel.title, s)}
    <div class="page">
      <p class="about">${t.duel.about}</p>
      <button class="btn wide" data-do="duel-new">${icon.play}<span>${t.duel.start}</span></button>
      ${s.duel ? `<div class="item rival"><b>${t.duel.rival(num(s.duel.tape.score))}</b><button class="btn hot wide" data-do="duel-retry"><span>${t.duel.retry}</span></button></div>` : ''}
      <h2><label for="code">${t.duel.paste}</label></h2>
      <textarea id="code" rows="3" placeholder="${t.duel.placeholder}" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>
      <button class="btn alt wide" data-do="duel-accept"><span>${t.duel.accept}</span></button>
    </div>${backBar()}`;
}

/** For phones where neither sharing nor copying works. */
export const textSheet = (text: string) => `<div class="sheet" role="dialog" aria-modal="true"><h2>${t.share.button}</h2><p class="hint">${t.share.manual}</p>
  <textarea rows="6" readonly>${text}</textarea><button class="btn wide" data-do="close-text"><span>${t.close}</span></button></div>`;

export function mothsScreen(s: Save): string {
  const shown = (k: { pack?: string }) => !k.pack || shopSupported || s.owned.includes(k.pack);
  const tag = (owned: boolean, worn: boolean, price: number, needStars?: number, pack?: ProductId, nest?: number) =>
    worn ? t.worn : owned ? t.wear : pack ? `<span class="ic">${icon.gift}${t.shop.pack}</span>` : nest ? `<span class="ic">${icon.chick}${nest}</span>` : needStars !== undefined ? `<span class="ic">${icon.star}${needStars}</span>` : pollen(price);
  return `${bar(t.tabs.moths, s)}
    <div class="page">
      <h2>${t.shelfSkins}</h2>
      <div class="shelf">${SKINS.filter(shown).map((k) => `<button data-do="skin:${k.id}" class="${s.skin === k.id ? 'worn' : ''}"><canvas data-skin="${k.id}" width="156" height="156"></canvas>${t.skins[k.id as keyof typeof t.skins]}<span class="tag">${tag(has(s, 'skins', k.id), s.skin === k.id, k.price, k.stars, k.pack, k.nest)}</span></button>`).join('')}</div>
      <h2>${t.shelfTrails}</h2>
      <div class="shelf">${TRAILS.filter(shown).map((k) => `<button data-do="trail:${k.id}" class="${s.trail === k.id ? 'worn' : ''}"><canvas data-trail="${k.id}" width="156" height="156"></canvas>${t.trails[k.id as keyof typeof t.trails]}<span class="tag">${tag(has(s, 'trails', k.id), s.trail === k.id, k.price, undefined, k.pack, k.nest)}</span></button>`).join('')}</div>
      <h2>${t.shelfUpgrades}</h2>
      <div class="list">${(Object.keys(UPGRADES) as UpgradeId[]).map((id) => {
        const { prices } = UPGRADES[id];
        const have = s.upgrades[id];
        const [name, about] = t.upgrades[id];
        return `<div class="item"><div><b>${name}</b><div class="hint">${about}</div></div>${have >= prices.length ? `<span class="count">${t.maxed}</span>` : `<button class="btn" data-do="upgrade:${id}" aria-label="${name}, ${prices[have]}">${pollen(prices[have])}</button>`}<div class="meter"><i style="width:${(have / prices.length) * 100}%"></i></div></div>`;
      }).join('')}</div>
      ${shopSupported ? `<h2>${t.shop.title}</h2>
      <div class="list">${PRODUCTS.map((id) => {
        const [name, about] = t.shop.items[id];
        return `<div class="item ${s.owned.includes(id) ? 'done' : ''}"><div><b>${name}</b><div class="hint">${about}</div></div>${s.owned.includes(id)
          ? `<span class="count">${icon.check}</span>`
          : `<button class="btn alt" data-do="offer:${id}" aria-label="${name}"><span>${priceOf(id) ?? t.shop.look}</span></button>`}</div>`;
      }).join('')}</div>` : ''}
    </div>${nav('moths', s)}`;
}

export function goalsScreen(s: Save): string {
  const T = s.totals;
  const time = t.timeFmt(Math.floor(T.time / 3600), Math.floor(T.time / 60) % 60);
  const rows: [string, string][] = [
    [t.statRows.runs, num(T.runs)], [t.statRows.hops, num(T.hops)], [t.statRows.pollen, num(T.pollen)],
    [t.statRows.perfects, num(T.perfects)], [t.statRows.bestFlow, num(T.bestFlow)], [t.statRows.stations, num(T.stations)], [t.statRows.time, time],
  ];
  return `${bar(t.tabs.goals, s)}
    <div class="page">
      <h2>${t.missions}</h2>
      <div class="list">${s.missions.map((m) => {
        const d = missionById(m.id)!;
        const done = m.progress >= d.goal;
        return `<div class="item ${done ? 'done' : ''}"><b>${t.mission[d.metric](d.goal)}</b>${done
          ? `<button class="btn" data-do="claim:${m.id}">${icon.pollen}<span>${t.claim(d.reward)}</span></button>`
          : `<span class="count">${num(m.progress)}/${num(d.goal)}</span>`}<div class="meter"><i style="width:${Math.min(100, (m.progress / d.goal) * 100)}%"></i></div></div>`;
      }).join('')}</div>
      <h2>${t.achievements} ${s.achievements.length}/${ACHIEVEMENTS.length}</h2>
      <div class="list">${ACHIEVEMENTS.map((a) => {
        const done = s.achievements.includes(a.id);
        const v = Math.min(a.goal, a.value(s));
        const [name, about] = t.ach[a.id as keyof typeof t.ach];
        return `<div class="item ${done ? 'done' : ''}"><div><b>${name}</b><div class="hint">${about}</div></div><span class="count">${done ? icon.check : `${num(v)}/${num(a.goal)}`}</span></div>`;
      }).join('')}</div>
      <h2>${t.stats}</h2>
      <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    </div>${nav('goals', s)}`;
}

export function settingsScreen(s: Save, version: string): string {
  const o = s.settings;
  const seg = (key: string, value: string, opts: [string, string][]) =>
    `<span class="seg">${opts.map(([v, label]) => `<button data-do="set:${key}:${v}" aria-pressed="${v === value}">${label}</button>`).join('')}</span>`;
  const row = (label: string, control: string) => `<div class="opt"><span>${label}</span>${control}</div>`;
  const sw = (key: 'sound' | 'music' | 'haptics' | 'aim' | 'contrast' | 'motion' | 'ghost') =>
    `<button class="opt" role="switch" aria-checked="${o[key]}" data-do="toggle:${key}"><span>${t.set[key]}</span><span class="switch"></span></button>`;
  return `${bar(t.tabs.settings, s)}
    <div class="page">
      ${row(t.set.language, seg('lang', lang, [['tr', 'Türkçe'], ['en', 'English']]))}
      ${row(t.set.hand, seg('hand', o.hand, [['left', t.set.left], ['right', t.set.right]]))}
      ${row(t.set.pace, seg('pace', o.pace, [['calm', t.set.calm], ['normal', t.set.normal], ['brisk', t.set.brisk]]))}
      ${sw('sound')}${sw('music')}${sw('haptics')}${sw('aim')}${sw('ghost')}${sw('contrast')}${sw('motion')}
      ${adsSupported && !s.owned.includes(PLUS) ? `<button class="opt" role="switch" aria-checked="${s.adsConsent}" data-do="ads-consent"><span>${t.ads.setting}</span><span class="switch"></span></button>` : ''}
      <div class="list" style="margin-top:20px">
        ${shopSupported ? `<button class="btn alt" data-do="restore"><span>${t.shop.restore}</span></button>` : ''}
        <button class="btn alt" data-do="privacy"><span>${t.set.privacyTitle}</span></button>
        <button class="btn alt" data-do="tutorial"><span>${t.set.tutorial}</span></button>
        <button class="btn alt" data-do="ask-reset"><span>${t.set.reset}</span></button>
      </div>
      <p class="hint" style="margin-top:18px">${adsSupported ? t.set.offline : t.set.privacy}<br>${t.set.version(version)}</p>
    </div>${nav('settings', s)}`;
}

export const resetSheet = () => `<div class="sheet"><h2>${t.set.reset}</h2><p>${t.set.resetAsk}</p>
  <div class="pair"><button class="btn hot" data-do="reset"><span>${t.set.resetYes}</span></button><button class="btn" data-do="close-sheet"><span>${t.set.cancel}</span></button></div></div>`;

const goalList = (mask: number, goal: number) =>
  `<div class="goals">${([[1, t.starFinish], [2, t.starPollen(goal)], [4, t.starClean]] as const)
    .map(([b, label]) => `<div class="${mask & b ? 'on' : ''}">${icon.star}${label}</div>`).join('')}</div>`;

export function pauseSheet(level: { mask: number; goal: number } | null): string {
  return `<div class="sheet" role="dialog" aria-modal="true"><h2>${t.paused}</h2><p class="hint">${t.pausedHint}</p>
    ${level ? goalList(level.mask, level.goal) : ''}
    <div class="pair"><button class="btn alt" data-do="save-exit"><span>${t.saveExit}</span></button><button class="btn alt" data-do="quit"><span>${t.quit}</span></button></div>
    <button class="btn wide" data-do="unpause">${icon.play}<span>${t.resume}</span></button></div>`;
}

/** The three ways on are listed plainly, with giving up first and just as easy to press. */
export const reviveSheet = (score: number, o: { free: boolean; ad: boolean; pollen: number }) => `<div class="sheet" role="dialog" aria-modal="true"><h2>${t.lost}</h2>
  <div class="big"><span class="num">${num(score)}</span></div>
  <button class="btn alt wide" data-do="finish"><span>${t.quit}</span></button>
  ${o.free ? `<button class="btn wide" data-do="revive-free">${icon.play}<span>${t.ads.reviveFree}</span></button>` : ''}
  ${o.ad ? `<button class="btn wide" data-do="revive-ad">${icon.ad}<span>${t.ads.revive}</span></button>` : ''}
  ${o.pollen ? `<button class="btn wide" data-do="revive">${icon.pollen}<span>${t.reviveFor(o.pollen)}</span></button>` : ''}</div>`;

const seller = () => (sellerReady ? `${SELLER.name}, ${t.shop.taxId} ${SELLER.taxId}, ${SELLER.address}, ${SELLER.email}` : '');

export const adConsentSheet = () => `<div class="sheet" role="dialog" aria-modal="true"><h2>${t.ads.askTitle}</h2>
  <p>${t.ads.ask}</p><details><summary>${t.ads.more}</summary><p class="hint">${t.privacyAds}</p></details>
  <div class="pair"><button class="btn alt" data-do="consent:no"><span>${t.ads.no}</span></button><button class="btn alt" data-do="consent:yes"><span>${t.ads.yes}</span></button></div></div>`;

export const waitSheet = (text: string) => `<div class="sheet" role="status"><h2>${text}</h2></div>`;

export const privacySheet = () => `<div class="sheet long" role="dialog" aria-modal="true"><h2>${t.set.privacyTitle}</h2>
  <p>${t.privacyGame}</p>${adsSupported ? `<p>${t.privacyAds}</p>` : ''}${shopSupported ? `<p>${t.privacyShop}</p>` : ''}
  ${seller() ? `<p class="hint">${t.shop.seller}: ${seller()}</p>` : ''}
  <button class="btn wide" data-do="close-sheet"><span>${t.close}</span></button></div>`;

/** What Turkish distance-selling rules want on screen right before the order: goods, seller, total, no withdrawal. */
export function offerSheet(id: ProductId): string {
  const [name, , parts] = t.shop.items[id];
  const price = priceOf(id);
  return `<div class="sheet long" role="dialog" aria-modal="true"><h2>${name}</h2>
    <ul>${parts.map((p) => `<li>${p}</li>`).join('')}</ul>
    ${price && sellerReady
      ? `<p><b>${t.shop.total(price)}</b></p><p class="hint">${t.shop.terms}</p><p class="hint">${t.shop.minors}</p><p class="hint">${t.shop.seller}: ${seller()}</p>`
      : `<p>${sellerReady ? t.shop.offline : t.shop.soon}</p>`}
    <div class="pair"><button class="btn alt" data-do="close-sheet"><span>${t.set.cancel}</span></button>${price && sellerReady
      ? `<button class="btn" data-do="buy:${id}"><span>${t.shop.pay(price)}</span></button>` : ''}</div></div>`;
}

/** Extras of a finished flight that only the app knows. */
export interface After {
  double: number;
  ghostBeat: string | null;
  ghostSaved: boolean;
  /** The flight can be sent as a duel or a daily result. */
  share: boolean;
}

export function resultSheet(r: RunResult, o: Outcome, s: Save, after: After): string {
  const st = r.stats;
  const { double } = after;
  const failed = r.mode === 'journey' && !r.won;
  const duel = r.mode === 'duel' && r.rival != null ? Math.sign(st.score - r.rival) : null;
  const title = failed ? t.lost : duel !== null ? [t.duel.loss, t.duel.tie, t.duel.win][duel + 1] : t.won[r.mode];
  const best = r.mode === 'endless' ? s.best.endless : r.mode === 'daily' ? s.daily.score : r.mode === 'commute' ? s.best.commute[String(r.stops)] ?? 0 : 0;
  const news: string[] = [];
  if (o.worldOpened !== null) news.push(t.worldOpened(t.worlds[WORLDS[o.worldOpened].id as keyof typeof t.worlds][0]));
  // A first win can unlock a pile of these; the buttons must stay in reach.
  if (o.achievements.length > 2) news.push(t.manyAch(o.achievements.length, num(o.achievements.reduce((n, a) => n + a.reward, 0))));
  else for (const a of o.achievements) news.push(`${t.ach[a.id as keyof typeof t.ach][0]} · +${a.reward}`);
  if (st.chicks) news.push(t.nest.came(st.chicks, num(s.nest)));
  for (const g of o.gifts) news.push(t.nest.gift(giftName(g)));
  if (after.ghostBeat) news.push(t.ghostBeat(after.ghostBeat));
  else if (after.ghostSaved) news.push(t.ghostSaved);
  if (o.missionsReady) news.push(t.missionReady);
  const hasNext = r.mode === 'journey' && r.won && r.level !== null && r.level + 1 < s.levels.length && levelOpen(s, r.level + 1);
  return `<div class="sheet" role="dialog" aria-modal="true"><h2>${title}</h2>
    ${failed ? `<p class="hint">${t.lostHint}</p>` : ''}${duel !== null ? `<p class="hint">${t.duel.rival(num(r.rival!))}</p>` : ''}
    <div class="big"><span class="num">${num(st.score)}</span>${o.record && st.score > 0 ? `<em>${t.newBest}</em>` : best ? `<span class="hint">${t.best} ${num(best)}</span>` : ''}</div>
    ${r.mode === 'journey' ? goalList(o.mask, pollenGoal(r.coursePollen)) : ''}
    <div class="facts"><div><b>${num(st.pollen)}</b>${t.pollen}</div><div><b>${num(st.perfects)}</b>${t.perfect}</div><div><b>${num(st.bestFlow)}</b>${t.bestFlow}</div></div>
    ${o.bonus ? `<div class="hint">${t.bonus(o.bonus)}</div>` : ''}
    ${o.doubled ? `<div class="hint">${t.ads.doubled(o.doubled)}</div>` : ''}
    ${news.map((n) => `<div class="news">${n}</div>`).join('')}
    ${after.share ? `<button class="btn ${r.mode === 'duel' ? 'hot' : 'alt'} wide" data-do="share">${icon.share}<span>${r.mode === 'duel' ? t.duel.send : t.share.button}</span></button>` : r.mode === 'duel' ? `<p class="hint">${t.duel.noCode}</p>` : ''}
    ${double ? `<button class="btn alt wide" data-do="double-ad">${icon.ad}<span>${t.ads.double(double)}</span></button>` : ''}
    <div class="pair"><button class="btn alt" data-do="home"><span>${t.home}</span></button>${hasNext
      ? `<button class="btn" data-do="level:${r.level! + 1}">${icon.play}<span>${t.next}</span></button>`
      : `<button class="btn" data-do="again">${icon.play}<span>${t.retry}</span></button>`}</div></div>`;
}
