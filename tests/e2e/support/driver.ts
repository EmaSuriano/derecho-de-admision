import type { ConsoleMessage, Page } from '@playwright/test';
import { census } from './pixels';
import { S, type Lang } from './strings';

/**
 * Drives the built game through its own public surface: `window.game` (the Phaser AE host), its debug cheats
 * (game/debug.ts) and `game.inspect()`. Tests never sleep: after boot the game clock is *held*, so game time only
 * moves when a test calls `advance()`. That makes every run deterministic: the same fixed steps, the same seeded
 * RNG draws, no dependence on machine speed or timers.
 */

export const W = 720, H = 1280;   // the game's own coordinate space (letterboxed into whatever the browser window is)

export type Widget = { text: string; kind: string; x: number; y: number; w: number; h: number };
export type Shift = {
  bookTab: number; phase: 'waiting' | 'inspect' | 'stamping' | 'leaving' | 'closed'; clock: number; rush: boolean; queue: number;
  stamp: 'approved' | 'denied' | null;
  fan: { type: string; name: string; flaw: string | null } | null;
  bookOpen: boolean; tutorialStep: number; selected: string | null; started: boolean; briefing: boolean;
};
export type Today = { pay: number; bribes: number; dock: number; citations: number; correct: number; wrong: number; correctDenials: number; fans: number; missed: string[]; banked: boolean; admittedFlawed: number };
export type State = {
  day: number; savings: number; upgrades: string[]; docked: number; totalCitations: number; today: Today;
  cuotas: number; cuotaNights: number[]; rentMissed: number;
  log: { day: number; fans: number; correct: number; wrong: number; correctDenials: number; income: number; cost: number; strikes: number }[];
  outcome: 'trip' | 'tv' | 'dismissed' | 'evicted' | null; tutorial: boolean; shift: Shift | null;
};
type Obj = { id: string; scene?: string; x: number; y: number; width: number; height: number; visible?: boolean; shown?: boolean; image?: string;
  text?: { text: string }; ui?: { kind: string; text?: string; disabled?: boolean; value?: number } };

export class Driver {
  readonly errors: string[] = [];
  constructor(readonly page: Page, readonly lang: Lang) {}

  /** Collect anything that would show up as a red line in the console. */
  private watch(): void {
    const { page, errors } = this;
    page.on('console', (m: ConsoleMessage) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });
    page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', r => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', r => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
  }

  /**
   * Open the game, wait until it is playable on the title screen, then hold the clock. `savedLang` is what a returning
   * player would already have saved (the game's own save key); null is a first launch with nothing saved.
   */
  async boot({ savedLang = this.lang as Lang | null, seenTutorial = true, hold = true } = {}): Promise<this> {
    this.watch();
    // Playwright's Windows WebKit (webkit-2388) has no OffscreenCanvas; the engine uses it for game.paint and art.
    // typeof OffscreenCanvas can itself throw "Can't find variable" in JavaScriptCore, so the check is in a try.
    await this.page.addInitScript({ content: [
      '(function () {',
      '  var missing = false;',
      '  try { missing = typeof OffscreenCanvas === "undefined"; } catch (e) { missing = true; }',
      '  if (!missing) return;',
      '  // Must return a real <canvas>: engine code passes it to drawImage / texture upload.',
      '  globalThis.OffscreenCanvas = function (width, height) {',
      '    var c = document.createElement("canvas");',
      '    c.width = width; c.height = height;',
      '    if (!c.convertToBlob) c.convertToBlob = function (opts) {',
      '      var self = this;',
      '      return new Promise(function (res, rej) {',
      '        self.toBlob(function (b) { b ? res(b) : rej(new Error("toBlob")); }, opts && opts.type, opts && opts.quality);',
      '      });',
      '    };',
      '    if (!c.transferToImageBitmap) c.transferToImageBitmap = function () { return this; };',
      '    return c;',
      '  };',
      '})();',
    ].join('\n') });
    await this.page.addInitScript(([lang, seen]) => {
      // only when nothing is saved yet, so a reload keeps whatever the player (or the test) chose since
      if (lang && localStorage.getItem('derecho-de-admision:lang') === null) localStorage.setItem('derecho-de-admision:lang', JSON.stringify(lang));
      if (seen && localStorage.getItem('derecho-de-admision:tutorial-seen') === null) localStorage.setItem('derecho-de-admision:tutorial-seen', 'true');
    }, [savedLang, seenTutorial] as const);
    await this.page.goto('/');
    await this.page.waitForFunction(() => { const g = (window as any).game; return !!g && g.isReady === true && g.scenes.current === 'title'; }, null, { timeout: 60_000 });
    if (hold) {
      await this.page.evaluate(() => (window as any).game.clock.hold());
      await this.advance(0.3);
    }
    return this;
  }

  // ---- reading the game ----------------------------------------------------------------------------------------
  state(): Promise<State> { return this.page.evaluate(() => (window as any).game.inspect().state); }
  async shift(): Promise<Shift> { const s = (await this.state()).shift; if (!s) throw new Error('not at the booth'); return s; }
  scene(): Promise<string> { return this.page.evaluate(() => (window as any).game.scenes.current); }
  stack(): Promise<string[]> { return this.page.evaluate(() => [...(window as any).game.scenes.stack]); }
  private objects(): Promise<Obj[]> { return this.page.evaluate(() => (window as any).game.inspect().objects); }

  /** Every distinct line of text drawn right now (canvas text, as the game paints it; buttons repeat their label as an outline). */
  async texts(): Promise<string[]> {
    const objs = await this.objects();
    return [...new Set(objs.filter(o => o.text && o.visible !== false).map(o => o.text!.text))];
  }
  async widgets(): Promise<Widget[]> {
    const objs = await this.objects();
    return objs.filter(o => o.ui && o.visible !== false).map(o => ({ text: o.ui!.text ?? '', kind: o.ui!.kind, x: o.x, y: o.y, w: o.width, h: o.height }));
  }
  /** The papers of the fan at the window, as sprites on screen (the state summary does not list them). `onDesk` = below the tray. */
  async docs(): Promise<{ kind: string; x: number; y: number; onDesk: boolean }[]> {
    const objs = await this.objects();
    return objs.filter(o => /^doc-(id|ticket|member|vip|press|vax|notice)-\d+$/.test(o.id) && o.visible !== false)
      .map(o => ({ kind: o.id.split('-')[1], x: o.x, y: o.y, onDesk: o.y > 650 }));
  }
  async object(id: string): Promise<Obj | undefined> { return (await this.objects()).find(o => o.id === id); }
  async hasText(re: RegExp | string): Promise<boolean> {
    const rx = typeof re === 'string' ? new RegExp(re.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : re;
    return (await this.texts()).some(t => rx.test(t));
  }
  /** Is this phrase on screen, even when the game wrapped it over two lines of canvas text? */
  async hasPhrase(phrase: string): Promise<boolean> {
    const norm = (x: string) => x.replace(/\s+/g, ' ').toLowerCase();
    return norm((await this.texts()).join(' ')).includes(norm(phrase));
  }
  localStorage(key: string): Promise<string | null> { return this.page.evaluate(k => localStorage.getItem(`derecho-de-admision:${k}`), key); }

  // ---- driving it -----------------------------------------------------------------------------------------------
  cheat(command: string): Promise<string> {
    return this.page.evaluate(c => { const [name, ...args] = c.split(' '); return (window as any).game.cheats.run(name, ...args); }, command);
  }
  /** Move game time forward (seconds). Nothing happens in the game between calls. */
  advance(seconds: number, fps = seconds < 0.5 ? 30 : 4): Promise<void> {
    // fps = frames drawn per game second on the way (the simulation itself always runs its fixed 120 steps a second).
    // Short advances (a press, a release) draw plenty of frames: UI widgets read the pointer on drawn frames.
    return this.page.evaluate(([s, f]) => (window as any).game.advance(s, { fps: f }), [seconds, fps] as const);
  }

  /** Advance game time in small steps until `done(state)` holds. Fails (with the last state) after `within` game seconds. */
  async until(label: string, done: (s: State) => boolean, { within = 30, step = 0.25 } = {}): Promise<State> {
    let s = await this.state();
    for (let t = 0; !done(s); t += step) {
      if (t >= within) throw new Error(`timed out after ${within} game seconds waiting for: ${label}\nlast state: ${JSON.stringify(s)}`);
      await this.advance(step, 4);
      s = await this.state();
    }
    return s;
  }
  /**
   * Advance until a scene is current. Loading a scene's art is real asynchronous work that game time does not drive,
   * so this one is bounded by the wall clock (generous: a loaded CI machine), not by game seconds.
   */
  async untilScene(name: string, withinMs = 45_000, { keepBrief = false } = {}): Promise<void> {
    await this.rawUntilScene(name, withinMs);
    // since PR #23 every match day opens on the morning briefing and the clock waits for it: confirm it, as a player would
    if (name === 'play' && !keepBrief) await this.startShift();
  }
  /** Wait for the morning briefing at the booth, then confirm it (the debug `start-shift`, same as pressing Empezar). */
  async startShift(): Promise<void> {
    const s = await this.until('the morning briefing or a running shift', st => !!st.shift && (st.shift.briefing || st.shift.started), { within: 10 });
    if (s.shift!.briefing) { await this.cheat('start-shift'); await this.advance(0.3); }
    // from day 3 El Turco's morning note (PR #18) pops up 0.7 s into the shift; read it away like a player
    if ((await this.state()).day >= 3) { await this.advance(1); await this.dismissNotes(); }
  }
  /** Close any note that is up (El Turco's notes, capo cards on the ledger). */
  async dismissNotes(): Promise<number> {
    let n = 0;
    while (n < 6 && (await this.cheat('capo-note-close')) === 'closed') { n++; await this.advance(0.3); }
    return n;
  }
  private async rawUntilScene(name: string, withinMs: number): Promise<void> {
    const t0 = Date.now();
    while ((await this.scene()) !== name) {
      if (Date.now() - t0 > withinMs) throw new Error(`timed out waiting for scene "${name}" (now "${await this.scene()}")`);
      await this.advance(0.25, 4);
    }
    await this.advance(0.4);   // the game ignores presses for a quarter of a second after every scene entry
  }

  /** Game coordinates (720x1280) to page pixels, through the letterboxed canvas. */
  private async toPage(gx: number, gy: number): Promise<{ x: number; y: number }> {
    const box = await this.page.locator('canvas').first().boundingBox();
    if (!box) throw new Error('no canvas');
    return { x: box.x + (gx / W) * box.width, y: box.y + (gy / H) * box.height };
  }
  /** A real pointer press and release on a point of the game screen, a few frames apart as a finger would. */
  async tap(gx: number, gy: number): Promise<void> {
    const { x, y } = await this.toPage(gx, gy);
    await this.page.mouse.move(x, y);
    await this.advance(0.05);
    await this.page.mouse.down();
    await this.advance(0.08);
    await this.page.mouse.up();
    await this.advance(0.15);
  }
  /** Press at one point, drag to another and release (papers onto the desk, the banknote into the drawer). */
  async drag(from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
    const a = await this.toPage(from.x, from.y), b = await this.toPage(to.x, to.y);
    await this.page.mouse.move(a.x, a.y);
    await this.advance(0.05);
    await this.page.mouse.down();
    await this.advance(0.05);
    for (let i = 1; i <= 6; i++) { await this.page.mouse.move(a.x + ((b.x - a.x) * i) / 6, a.y + ((b.y - a.y) * i) / 6); await this.advance(0.04); }
    await this.page.mouse.up();
    await this.advance(0.2);
  }
  async key(code: string): Promise<void> {
    await this.page.keyboard.down(code);
    await this.advance(0.08);
    await this.page.keyboard.up(code);
    await this.advance(0.15);
  }

  async findButton(label: string | RegExp, { nth = 0 } = {}): Promise<Widget> {
    const rx = typeof label === 'string' ? new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') : label;
    const hits = (await this.widgets()).filter(w => w.kind === 'button' && rx.test(w.text));
    if (!hits[nth]) throw new Error(`no button matching ${rx} among: ${(await this.widgets()).filter(w => w.kind === 'button').map(w => `"${w.text}"`).join(', ')}`);
    return hits[nth];
  }
  async click(label: string | RegExp, opts: { nth?: number } = {}): Promise<void> {
    const b = await this.findButton(label, opts);
    await this.tap(b.x, b.y);
  }

  /** Tap a club's crest on team select, found by the name printed under it (as the player would). */
  async tapClub(name: string): Promise<void> {
    // labels sit under the crests, above the detail panel at y 922 (a full 6-row grid ends around y 901)

    const label = (await this.objects()).find(o => o.text?.text === name && o.y < 920 && o.y > 150);
    if (!label) throw new Error(`no club named ${name} on team select`);
    await this.tap(label.x, label.y - 63);   // the crest button is 92 tall, its name 17 below it (game/scenes/TeamSelect.ts)
  }

  /** Open the pause menu with the keyboard and wait for its window to finish sliding in. */
  async openPause(): Promise<void> {
    await this.key('Escape');
    await this.advance(0.8);
  }

  /** Flip one of tonight's bill switches on the ledger (rent, food or heat, top to bottom) the way a player does: tap it. */
  async toggleBill(bill: 'rent' | 'cuota'): Promise<void> {
    const toggles = (await this.widgets()).filter(w => w.kind === 'toggle').sort((a, b) => a.y - b.y);
    const t = toggles[['rent', 'cuota'].indexOf(bill)];
    if (!t) throw new Error(`no ${bill} switch on the ledger`);
    await this.tap(t.x, t.y);
  }

  /**
   * Show the fan's papers at twice the size (the `doc-sheet` debug control) and count the colours inside one paper's
   * rectangle on the real screen. Only coarse hue counts are compared, never exact pixels.
   */
  async paperColours(kind: string): Promise<ReturnType<typeof census>> {
    await this.cheat('doc-sheet 0');
    await this.advance(0.5);
    const o = (await this.objects()).filter(x => x.id.startsWith(`docsheet-${kind}`)).pop();
    if (!o) throw new Error(`the ${kind} paper is not on the doc sheet`);
    const c = await this.toPage(o.x, o.y);
    const box = (await this.page.locator('canvas').first().boundingBox())!;
    const k = box.width / W;
    // the middle of the paper: its coloured body, away from the photo and text lines
    const clip = { x: c.x - (o.width * k) / 2, y: c.y - (o.height * k) / 2, width: o.width * k, height: o.height * k };
    const png = await this.page.screenshot({ clip });
    await this.cheat('doc-sheet -1');
    return census(png);
  }

  // ---- common journeys -------------------------------------------------------------------------------------------
  /** Skip the menus: support `club`, start match day `day` as a player would find it. */
  async startDay(club = 'boca', day = 1, { unlimitedTime = true, freeNeeds = false } = {}): Promise<void> {
    await this.cheat(`club ${club} ${day}`);
    await this.untilScene('play');
    if (unlimitedTime) await this.cheat('unlimited-time');
    if (freeNeeds) await this.cheat('free-needs');
    await this.advance(0.5);
  }
  /** Send a fan of this kind to the window and wait until their papers are on the tray. */
  async fanAtWindow(type: string, flag = ''): Promise<Shift> {
    const before = await this.shift();
    if (before.phase !== 'waiting') throw new Error(`the window is not free (phase ${before.phase}); finish the current fan first`);
    await this.cheat(`spawn-fan ${type}${flag ? ' ' + flag : ''}`);
    const s = await this.until(`a ${type} fan at the window`, st => st.shift?.phase === 'inspect' && !!st.shift.fan, { within: 20 });
    await this.advance(0.8);   // the papers slide onto the tray
    return s.shift!;
  }
  /** The real player path for one fan: papers onto the desk, the stamp pad, then slide them back to the tray. */
  async stampByHand(which: 'approve' | 'deny', reason = 'auto'): Promise<void> {
    for (const d of await this.docs()) if (!d.onDesk) await this.tap(d.x, d.y);   // a tap on a paper on the tray slides it onto the desk
    // a fan with no ticket: the printer drops the rejection notice once the papers are on the desk; it goes on the desk too
    await this.advance(0.6);
    for (const d of await this.docs()) if (!d.onDesk) await this.tap(d.x, d.y);
    // the stamp pads sit at the bottom corners of the desk (game/desk/layout.ts STAMP_POS)
    await this.tap(which === 'approve' ? 110 : 610, 1182);
    await this.until(`${which} stamp lands`, st => st.shift?.stamp === (which === 'approve' ? 'approved' : 'denied'), { within: 5, step: 0.1 });
    // from day 6 a deny opens the reason picker: name the fan's real reason (the reason spec taps the picker itself)
    if (which === 'deny' && (await this.state()).day >= 6) await this.cheat(`reason ${reason}`);
    await this.tapTray();   // tap the tray (game/desk/layout.ts TRAY, desk E): the papers slide back and the fan is judged
  }
  /** Tap an empty place on the pass tray (papers land on random tray places, so a fixed point may hold a paper). */
  async tapTray(): Promise<void> {
    const onTray = (await this.docs()).filter(d => !d.onDesk);
    const free = [140, 230, 330, 430, 530, 590, 340].find(x => onTray.every(d => Math.abs(d.x - x) > 47)) ?? 140;
    await this.tap(free, 612);
  }
  /** Finish the fan at the window: wait for the judgement and the fan to leave. */
  async untilFanGone(): Promise<State> {
    return this.until('the fan has left', st => st.shift?.phase === 'waiting' || st.shift?.phase === 'closed' || st.shift?.fan === null, { within: 10, step: 0.1 });
  }
  /** Win the current match day through the game's own path and wait for the ledger. */
  async closeShift(): Promise<void> {
    await this.cheat('win-day');
    await this.untilScene('ledger');
    await this.advance(1);
    await this.dismissNotes();
  }
}
void S;
