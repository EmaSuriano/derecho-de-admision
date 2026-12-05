import { game, type Sprite } from '../engine.js';
import { DENY_BONUS, REAL_CLUBS, stadiumLine, stadiumName } from '../config.js';
import { ASK_FROM_DAY, BAN_FROM_DAY, CLUBS, REASON_FROM_DAY, dayInfo, formatHudDate, ruleShort, rulesOnDay, ruleText, tabTitle, TABS, type DayInfo, type RuleKey } from '../days.js';
import { fitSize, radioTerrace, t, terraceLine, tl, type TerraceKind } from '../i18n.js';
import { MUSIC_LEVEL, playBoothMusic, endBoothMusic, setMusicLevel } from '../sounds.js';
import { RULE_PAPER, answer, askFor, makeFan, type DocKind, type Fan } from '../fans.js';
import { commitShown } from '../fanVariety.js';
import { paintQueue, paintView, BOOK_SIZE, BUBBLE_SIZE, QUEUE_BUBBLE_SIZE, DOC_SIZE, FIELDS, FAN_SIZE, STAMP_SPOT, type DocLook, type StampKind, TAB_H, TAB_W, layoutRules, paintBook, paintBubble,
    paintDoc, paintFan, paintSlip, wrap, type Rect } from '../papers.js';
import { BRIBE_PAY, dismissLimit, PAY_PER_EXTRA_DOC, citationDock, dismissedNow, PAY_PER_FAN, RUSH_BONUS, has, net, run, type FanType } from '../run.js';
import { cursorEnter, padStart, padTab, readCursor } from '../desk/cursor.js';
import { capo, capoFan, capoLine, capoWarnings, denyMuchacho, isSoplo, letThrough, lineFaster, makeTurco, muchachoOf, unpaidAdmit, upcoming, useProtection } from '../capo.js';
import { paintNoteIcon, queueTell } from '../capoArt.js';
import { closeTopNote, noteOpen, showChoice, showNotes, type NoteSpec } from '../capoNote.js';
import { briefOpen, closeBrief, confirmBrief, refreshBrief, setBriefVisible, showDayBrief } from '../dayBrief.js';
import { CONFESS_DENY_BONUS } from '../upgrades-data.js';
import { spawnPerks, type Perks } from '../perkProps.js';
import { hasConfessed, logShiftStart, noteConfessedDenial, rollConfession, rollWink, shiftBonus } from '../upgrades.js';
import { BANNER, BOOK_OPEN, BOOK_POS, BUBBLE_POS, DESK_BOTTOM, DESK_SLOTS, DESK_TOP, FAN_POS, LAMP_POS, PASSES_TAB, PLATE_LABEL_Y, PLATES, PRINTER_POS, QUEUE_Y, RADIO_POS,
    SLATE, SLIP_FROM, SLIP_TO, STAMP_POS, TRAY, TRAY_SCALE, TRAY_Y, VIEW, W, H } from '../desk/layout.js';

/**
 * The Ticket Booth Screen: one match day's shift. Fans come to the window one at a time; their papers land in the
 * tray, go onto the desk, are questioned against each other and the Daily Rulebook, stamped and slid back.
 */

const DRAG_START = 10;           // units the cursor moves before a press becomes a drag
const STAMP_TIME = 0.42, FAST_STAMP_TIME = 0.14;
const ARRIVE_DELAY = 1.1, RUSH_ARRIVE_DELAY = 0.35;
const START_QUEUE = 4, MAX_QUEUE = 9;
const BUBBLE_SECONDS = 3.4;
const CHATTER_EVERY = 11;
const QUEUE_SHOUT_EVERY = 16;
const QUEUE_BUBBLE_POS = { x: 168, y: 262 };   // over the queue, under the window fan's bubble
const MARK_SECONDS = 2.6;
const SLIP_SECONDS = 3.4;
/** The pass tray's five places (x). A fan's papers land in a shuffled order on random places, so the row never shows where a paper is missing; a banknote takes the last place. */
const TRAY_SLOTS = [180, 280, 380, 480, 580];
/** A late paper turns up this long after the rest (plus up to a second), unless the player asks for it first. */
const LATE_SECONDS = 3;
/** The rejection notice's fixed place on the tray (the same for every fan who gets one). */
const NOTICE_X = 280;   // clear of the capo note icon (440) and the banknote (556)
// The debug autopilot: a clerk who takes this long over each fan (how often it is right: run.autoAccuracy, cheat autopilot-accuracy).
const AUTO_BASE = 2.5, AUTO_PER_DOC = 1.8, AUTO_QUESTION = 3;

type Doc = { kind: DocKind; sprite: Sprite; onDesk: boolean; tx: number; ty: number; slot: number };   // slot: its x on the tray
type Mark = { key: string; at: () => Rect };
type Held =
    | { kind: 'doc'; doc: Doc; sx: number; sy: number; ox: number; oy: number; moved: boolean }
    | { kind: 'stamp'; which: 'approve' | 'deny'; sx: number; sy: number; moved: boolean }
    | { kind: 'bribe'; sx: number; sy: number; ox: number; oy: number; moved: boolean }
    | { kind: 'tap'; sx: number; sy: number; moved: boolean; tap: () => void };

type Phase = 'waiting' | 'inspect' | 'stamping' | 'leaving' | 'closed';

export type Shift = {
    day: DayInfo; phase: Phase; fan: Fan | null; docs: Doc[]; stamp: 'approved' | 'denied' | null;
    bribe: Sprite | null; bribeTaken: boolean; clock: number; total: number; rush: boolean; closing: boolean; queue: number;
    nextArrive: number; queueTimer: number; selected: Mark | null; pair: Mark[]; pairLeft: number; bookOpen: boolean;
    bookTab: number; tut: number; held: Held | null; started: boolean;
    reason: RuleKey | null;   // the deny reason picked (from day 6), printed on the rejection notice
    lateLeft: number; lateSlot: number;   // the fan's late paper (fans.ts Fan.late): seconds until it turns up (0: none pending), and its tray place
};

/** The shift in progress, for the debug controls and inspection; null away from the booth. */
export let shift: Shift | null = null;
/** What the debug controls ask of the booth. Set while the booth is up. */
export const booth = {
    spawnFan: (_t: FanType, _flawed?: boolean, _kind?: string): void => {},
    rush: (): void => {},
    perks: null as Perks | null,   // the desk props for what you own (perkProps.ts); the debug controls drive them
    winDay: (): void => {},
    loseCitation: (): void => {},
    openPause: false,
    reopenPause: false,   // the Pause menu changed the language: refresh the booth, then open the menu again
    relang: (): void => {},
    docSheet: (_page: number): number => 0,   // debug: this fan's papers at twice the size on a dark sheet, three to a page
    queueShout: (_kind?: TerraceKind): void => {},
    stamp: (_which: 'approve' | 'deny'): void => {},
    ask: (_kind: DocKind): string => '',
    fieldAt: (_key: string): { x: number; y: number } | null => null,   // debug: where a paper field (e.g. 'ticket:date') sits on screen, if that paper is out
    ruleAt: (_key: string): { x: number; y: number } | null => null,
    reason: (_key: string): string => '',   // debug: pick the deny reason (a rule key, or auto: the fan's real one) and close the picker   // debug: open the book at the rule's tab, and where its line sits on screen   // debug: ask the fan at the window for this paper, as a rule + empty-tray tap would
    lastBubble: null as { text: string; lines: string[]; size: number; fits: boolean; where: 'fan' | 'queue' } | null,
};

const TUTORIAL = (): string[] => [1, 2, 3, 4, 5, 6].map(i => t(`tut.${i}` as 'tut.1'));
const TUTORIAL_STEPS = 6;
const TUT_TARGET = [{ x: 360, y: 440 }, { x: BOOK_POS.x, y: BOOK_POS.y - 80 }, { x: STAMP_POS.approve.x, y: STAMP_POS.approve.y - 90 },
    { x: 360, y: 440 }, { x: 250, y: 780 }, { x: STAMP_POS.deny.x, y: STAMP_POS.deny.y - 90 }];

let stopCrowd = (): void => {};
let stopRoar = (): void => {};

export const Play = {
    name: 'play',
    enter(): void {
        const day = dayInfo(run.day);
        game.background.color('#2a1c14');
        cursorEnter();
        const s: Shift = {
            day, phase: 'waiting', fan: null, docs: [], stamp: null, bribe: null, bribeTaken: false, clock: day.shift + shiftBonus(), total: day.shift + shiftBonus(),   // Termo y mate: a longer calm part, the rush keeps its length

            rush: false, closing: false, queue: 0, nextArrive: 1.6, queueTimer: 0, selected: null, pair: [], pairLeft: 0,
            bookOpen: false, bookTab: run.day - 1, tut: run.day === 1 && run.tutorial ? 0 : -1, held: null, started: false,
            reason: null, lateLeft: 0, lateSlot: 0,
        };
        shift = s;
        logShiftStart(day.n);
        let zTop = 20;
        const front = (sp: Sprite): void => { sp.z = ++zTop; };

        // ---------------------------------------------------------------- the booth
        game.spawn({ id: 'view', texture: paintView(day.place), x: VIEW.x, y: VIEW.y, layer: 'back', z: 0 });
        const queueTex = paintQueue();
        const queue = Array.from({ length: 6 }, (_, i) => game.spawn({ id: 'queue', texture: queueTex, frame: 0, x: 110 + i * 100, y: QUEUE_Y + (i % 2) * 10,
            layer: 'back', z: 2, visible: false }));
        queue.forEach((q, i) => q.setFrame(i % 4));
        paintFan(makeFan(day, 'home', false));   // the picture exists before the first fan comes
        const fanSprite = game.spawn({ id: 'fan', texture: 'fan', x: FAN_POS.x, y: FAN_POS.y, layer: 'back', z: 4, visible: false });
        if (day.place === 'rain') {
            const rain = game.spawn({ id: 'rain', texture: 'rain', x: VIEW.x, y: VIEW.y, layer: 'back', z: 6, anims: { fall: { strip: 'rain', fps: 12 } } });
            rain.play('fall');
        }
        game.spawn({ id: 'window-frame', texture: 'window-frame', x: VIEW.x, y: VIEW.y, layer: 'back', z: 8 });
        // Desk E "Boletería de barrio" (Artist): the desk with its props baked in, the info slate, the passes tab, the prompt banner and the button tray with three plates
        game.spawn({ id: 'desk', texture: 'desk', x: 360, y: 876, layer: 'back', z: 10 });
        game.spawn({ id: 'info-slate', texture: 'info-slate', x: SLATE.x + SLATE.w / 2, y: SLATE.y + SLATE.h / 2, layer: 'back', z: 11 });
        game.spawn({ id: 'passes-tab', texture: 'passes-tab', x: PASSES_TAB.x + PASSES_TAB.w / 2, y: PASSES_TAB.y + PASSES_TAB.h / 2, layer: 'back', z: 11 });
        game.spawn({ id: 'prompt-banner', texture: 'prompt-banner', x: BANNER.x, y: BANNER.y, layer: 'back', z: 11 });
        game.spawn({ id: 'button-tray', texture: 'button-tray', x: 360, y: 1203, layer: 'back', z: 11 });
        const plates = {
            approve: game.spawn({ id: 'plate-approve', texture: 'plate-approve', frame: 0, x: PLATES.approve.x, y: PLATES.approve.y, layer: 'back', z: 11.5 }),
            book: game.spawn({ id: 'plate-wood', texture: 'plate-wood', frame: 0, x: PLATES.book.x, y: PLATES.book.y, layer: 'back', z: 11.5 }),
            deny: game.spawn({ id: 'plate-deny', texture: 'plate-deny', frame: 0, x: PLATES.deny.x, y: PLATES.deny.y, layer: 'back', z: 11.5 }),
        };
        if (has('desk-lamp')) {   // the lamp stands at the right edge of the pad; its glow falls across the leather
            game.spawn({ id: 'lamp-glow', texture: 'lamp-glow', x: LAMP_POS.x - 130, y: LAMP_POS.y + 100, layer: 'back', z: 11, scale: 1.5 });
            game.spawn({ id: 'lamp', texture: 'lamp', x: LAMP_POS.x, y: LAMP_POS.y, layer: 'back', z: 12 });
        }
        game.spawn({ id: 'printer', texture: 'printer', x: PRINTER_POS.x, y: PRINTER_POS.y, layer: 'back', z: 12 });
        const radio = game.spawn({ id: 'radio', texture: 'radio', x: RADIO_POS.x, y: RADIO_POS.y, layer: 'back', z: 12 });
        for (const w of ['approve', 'deny'] as const) game.spawn({ id: `pad-${w}`, texture: `pad-${w}`, x: STAMP_POS[w].x, y: STAMP_POS[w].y + 40, layer: 'back', z: 12 });
        const stamps = {
            approve: game.spawn({ id: 'stamp-approve', texture: 'stamp-approve', x: STAMP_POS.approve.x, y: STAMP_POS.approve.y, layer: 'world', z: 5000 }),
            deny: game.spawn({ id: 'stamp-deny', texture: 'stamp-deny', x: STAMP_POS.deny.x, y: STAMP_POS.deny.y, layer: 'world', z: 5000 }),
        };
        // the booth perks you own, as props on the booth; the estampita is greyed out the morning after it saved you (upgrades.ts)
        const perks = spawnPerks(stamps, run.day);
        booth.perks = perks;
        const bookClosed = game.spawn({ id: 'book-closed', texture: 'book-closed', x: BOOK_POS.x, y: BOOK_POS.y, layer: 'world', z: 4999 });
        const tabs = TABS.slice(0, run.day);
        const paintPage = (): void => {
            const tb = TABS[s.bookTab];
            paintBook(tabs, s.bookTab, t('book.page', { n: s.bookTab + 1, title: tabTitle(tb) }), tb.rules.map(k => ({ key: `rule:${k}`, text: ruleText(k, day, run.lists) })),
                { opponent: day.opponent.id, date: day.today, ban: day.n >= BAN_FROM_DAY, derby: day.derby, venue: stadiumLine(),
                    tag: day.derbyKind ? t(day.derbyKind === 'clasico' ? 'tag.clasico' : 'tag.caliente') : null });
        };
        paintPage();
        const book = game.spawn({ id: 'rulebook', texture: 'rulebook-open', x: BOOK_OPEN.x, y: BOOK_OPEN.y, layer: 'world', z: 15, visible: false });
        paintBubble(' ', 'fan');
        paintSlip(' ', ' ');
        const bubble = game.spawn({ id: 'bubble', texture: 'speech', x: BUBBLE_POS.x, y: BUBBLE_POS.y, layer: 'front', z: 5, visible: false });
        paintBubble('', 'queue', 'speech-queue', QUEUE_BUBBLE_SIZE);   // register the strip before the sprite is spawned
        const queueBubble = game.spawn({ id: 'queue-bubble', texture: 'speech-queue', x: QUEUE_BUBBLE_POS.x, y: QUEUE_BUBBLE_POS.y, layer: 'front', z: 4, visible: false, scale: 0.92 });
        const slip = game.spawn({ id: 'citation', texture: 'slip', x: SLIP_FROM.x, y: SLIP_FROM.y, layer: 'front', z: 6, visible: false });
        const marks = game.graphics({ id: 'marks', layer: 'front' });

        // ---------------------------------------------------------------- the HUD
        game.spawn({ id: 'hud-bar', texture: 'hud-bar', x: 360, y: 48, layer: 'back', z: 20 });
        // The Artist's HUD bar has three dark slots (x 15-234, 247-471, 486-703; y 15-77): day, coins and clock, saved
        const dayText = game.text('', 28, 30, { size: 26, font: 'mono-bold', align: 'left', color: '#ffd34d' });
        const dayName = game.text('', 28, 58, { size: 14, font: 'mono-bold', align: 'left', color: '#c8d8b0' });
        const setDayLabel = (): void => {
            const label = formatHudDate(day.today);
            dayText.text = label;
            dayText.scale = fitSize(label, 208, 26, 15) / 26;
        };
        const setDayName = (): void => { const nm = dayInfo(day.n).name.toUpperCase(); dayName.text = nm; dayName.scale = fitSize(nm, 200, 14, 9) / 14; };
        setDayLabel();
        setDayName();
        game.spawn({ id: 'coin-icon', texture: 'coin', x: 266, y: 32, layer: 'front', z: 1 });
        const coinText = game.text('0', 286, 32, { size: 22, font: 'mono-bold', align: 'left', color: '#ffd34d' });
        game.spawn({ id: 'warn-icon', texture: 'warn', x: 366, y: 32, layer: 'front', z: 1 });
        const warnText = game.text('0/2', 386, 32, { size: 22, font: 'mono-bold', align: 'left', color: '#ff8080' });
        game.spawn({ id: 'clock-icon', texture: 'clock', x: 266, y: 63, layer: 'front', z: 1 });
        const savedText = game.text(t('hud.saved', { n: run.savings }), 496, 46, { size: 16, font: 'mono-bold', align: 'left', color: '#c8d8b0' });
        const chatter = game.text('', 26, 448, { size: 15, font: 'mono-bold', align: 'left', color: '#ffe8a0', stroke: { color: '#000000', width: 3 } });
        // the prompt banner (702x60): two lines of cream text with a dark red shadow, 19 px, smaller when the sentence needs it
        const promptLines = [0, 1].map(i => game.text('', 360, 1066 + i * 26, { size: 19, font: 'mono-bold', color: '#f6ecc8', shadow: { color: '#962822', x: 2, y: 2 } }));
        let promptNow = '';
        const setPrompt = (t: string): void => {
            promptNow = t;
            let size = 19, lines = wrap(t, 504, size);
            while (lines.length > 2 && size > 15) { size -= 1; lines = wrap(t, 504, size); }
            promptLines.forEach((pl, i) => { pl.text = lines[i] ?? ''; pl.scale = size / 19; pl.y = 1066 + i * (size + 7) + (lines.length < 2 ? 13 : 0); });
        };
        const banner = game.text('', 360, 700, { size: 34, font: 'mono-bold', color: '#ffd34d', stroke: { color: '#000000', width: 5 } });   // the day's events (rush, closed...), over the pad
        // the info slate (chalk): the rival, the match day, the stadium and its province; set once, again on a language switch
        const chalk = '#ecece0', gold = '#ffe078', dust = '#bec8bc';
        const slateTop = (cell: { x: number; w: number }) => ({
            label: game.text('', cell.x, 510, { size: 16, font: 'mono-bold', align: 'left', color: chalk }),
            value: game.text('', cell.x, 510, { size: 24, font: 'mono-bold', align: 'left', color: gold }),
        });
        const GATE_CELL = { x: 150, w: 210 }, DAY_CELL = { x: 372, w: 198 };
        const rivalCell = slateTop(GATE_CELL), dayCell = slateTop(DAY_CELL);
        const stadiumText = game.text('', 360, 536, { size: 19, font: 'mono-bold', color: chalk });
        const cityText = game.text('', 360, 556, { size: 16, font: 'mono-bold', color: dust });
        const fitCell = (c: { label: ReturnType<typeof game.text>; value: ReturnType<typeof game.text> }, cell: { x: number; w: number }, label: string, value: string): void => {
            c.label.text = label; c.value.text = value; c.label.scale = 1; c.value.scale = 1;
            const gap = 10, lw = c.label.width, vw = c.value.width, k = Math.min(1, (cell.w - gap) / (lw + vw));   // a long name shrinks both words, never the gap
            const x0 = cell.x + (cell.w - ((lw + vw) * k + gap)) / 2;
            c.label.scale = k; c.value.scale = k;
            c.label.x = x0; c.value.x = x0 + lw * k + gap;
        };
        const setSlate = (): void => {
            fitCell(rivalCell, GATE_CELL, t('slate.rival'), day.opponent.name);
            fitCell(dayCell, DAY_CELL, t('slate.day'), String(day.n));
            const st = stadiumName();
            stadiumText.text = st; stadiumText.scale = fitSize(st, 420, 19, 11) / 19;
            cityText.text = REAL_CLUBS ? (stadiumLine().split(' · ')[1] ?? '') : '';
        };
        game.text(t('slate.passes'), PASSES_TAB.x + PASSES_TAB.w / 2, PASSES_TAB.y + 14, { size: 16, font: 'mono-bold', color: '#f0e6c4' });
        const plateText = (key: Parameters<typeof t>[0], x: number, shadow: string) => game.text(t(key), x, PLATE_LABEL_Y, { size: 16, font: 'mono-bold', color: '#faf4e0', shadow: { color: shadow, x: 2, y: 2 } });
        const plateLabels = {
            approve: plateText('stamp.approved', PLATES.approve.x, '#144628'),
            book: plateText('plate.book', PLATES.book.x, '#6e481e'),
            deny: plateText('stamp.denied', PLATES.deny.x, '#641410'),
        };
        const setPlateLabels = (): void => {
            plateLabels.approve.text = t('stamp.approved'); plateLabels.book.text = t('plate.book'); plateLabels.deny.text = t('stamp.denied');
        };
        setSlate();
        const arrow = game.spawn({ id: 'arrow', texture: 'arrow', x: 0, y: 0, layer: 'front', z: 9, visible: false });
        game.tween.to(arrow, { sy: 0.8 }, { duration: 0.35, yoyo: true, loop: true });
        game.ui.pauseButton();
        game.ui.muteButton();
        stopCrowd = game.sound.loop('crowd');
        // a listed crowd chant replaces the theme on the music bus for this shift; otherwise the theme stays
        // quietly under the crowd. Either way the music ducks while the rush roar swells.
        playBoothMusic();
        let musicLevel: number = MUSIC_LEVEL.booth, duckLeft = 0;

        const refreshHud = (): void => {
            coinText.text = String(net());
            warnText.text = `${run.today.citations}/${capoWarnings(day.freeWarnings)}`;
            savedText.text = t('hud.saved', { n: run.savings });
        };
        let bannerLeft = 0;
        const showBanner = (t: string, secs = 2.2): void => { banner.text = t; banner.alpha = 1; bannerLeft = secs; };
        let bubbleLeft = 0;
        const say = (line: string, tone: 'fan' | 'caught' | 'radio' = 'fan'): void => {
            const painted = paintBubble(line, tone);
            booth.lastBubble = { ...painted, where: 'fan' };
            bubble.visible = true; bubbleLeft = BUBBLE_SECONDS;
            bubble.scale = 0.8; game.tween.to(bubble, { scale: 1 }, { duration: 0.18, ease: 'easeOutBack' });
        };
        let queueShoutLeft = 0, nextQueueShout = 9;
        const shoutFromQueue = (kind: TerraceKind = 'auto'): void => {
            if (s.queue < 1 || s.phase === 'closed') return;
            const line = terraceLine(kind, day.derby);
            const painted = paintBubble(line, 'queue', 'speech-queue', QUEUE_BUBBLE_SIZE);
            booth.lastBubble = { ...painted, where: 'queue' };
            const slot = Math.min(3, Math.max(0, s.queue - 1));
            queueBubble.x = QUEUE_BUBBLE_POS.x + game.rng.int(0, slot) * 36;
            queueBubble.y = QUEUE_BUBBLE_POS.y;
            queueBubble.visible = true; queueShoutLeft = BUBBLE_SECONDS;
            queueBubble.scale = 0.8; game.tween.to(queueBubble, { scale: 0.92 }, { duration: 0.18, ease: 'easeOutBack' });
            nextQueueShout = QUEUE_SHOUT_EVERY + game.rng.between(-4, 5);
        };
        booth.queueShout = shoutFromQueue;
        let chatterLeft = 0, nextChatter = 4;
        const radioSay = (line: string, loud = false): void => {
            chatter.text = line; chatter.scale = fitSize(line, 690, 15, 10) / 15; chatterLeft = loud ? 5 : 3.6; nextChatter = CHATTER_EVERY + game.rng.between(-3, 3);
            game.sound.play('radio');
            if (loud) { stopRoar(); stopRoar = game.sound.play('roar'); duckLeft = 2.4; }
        };
        let hintLeft = 0;
        const hint = (t: string): void => { if (s.tut >= 0) return; setPrompt(t); hintLeft = 2.2; };

        // ---------------------------------------------------------------- papers
        const docRect = (d: Doc): Rect => {
            const { w, h } = DOC_SIZE[d.kind];
            const sc = d.sprite.scale;
            return { x: d.sprite.x - (w * sc) / 2, y: d.sprite.y - (h * sc) / 2, w: w * sc, h: h * sc };
        };
        const inside = (r: Rect, x: number, y: number): boolean => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
        /**
         * The stamp lands on the ticket; a fan with no ticket (a VIP, the press, or one who forgot it) gets a rejection notice from the
         * booth printer once their papers are on the desk, and the stamp lands on that (printNotice). Never on the DNI.
         */
        const stampKind = (): StampKind => (s.fan?.docs.includes('ticket') ? 'ticket' : 'notice');
        const stampDoc = (): Doc | undefined => s.docs.find(d => d.kind === stampKind());
        const look = (): DocLook =>
            ({ faded: day.faded, lamp: has('desk-lamp'), stamp: s.stamp, stampOn: stampKind(), revealed: s.fan?.revealed ?? false, today: day.today,
                reason: s.stamp === 'denied' && s.reason ? ruleShort(s.reason) : null });
        const repaintDocs = (): void => { if (s.fan) for (const d of s.docs) paintDoc(d.kind, s.fan, look()); };
        const fieldMark = (d: Doc, key: string): Mark | null => {
            const fl = FIELDS[d.kind].find(f => f.key === key);
            if (!fl) return null;
            return { key, at: () => { const r = docRect(d); const sc = d.sprite.scale; return { x: r.x + fl.x * sc, y: r.y + fl.y * sc, w: fl.w * sc, h: fl.h * sc }; } };
        };
        const bookRect = (): Rect => ({ x: book.x - BOOK_SIZE.w / 2, y: book.y - BOOK_SIZE.h / 2, w: BOOK_SIZE.w, h: BOOK_SIZE.h });
        const ruleMark = (key: string): Mark | null => {
            const tb = TABS[s.bookTab];
            const rects = layoutRules(tb.rules.map(k => ({ key: `rule:${k}`, text: ruleText(k, day, run.lists) })));
            const rr = rects.find(r => r.key === key);
            if (!rr) return null;
            const tab = s.bookTab;
            return { key, at: () => { const b = bookRect(); return s.bookOpen && s.bookTab === tab ? { x: b.x + rr.x, y: b.y + rr.y, w: rr.w, h: rr.h } : { x: -99, y: -99, w: 0, h: 0 }; } };
        };
        const fanMark = (): Mark => ({ key: 'fan', at: () => ({ x: fanSprite.x - 110, y: fanSprite.y - 150, w: 220, h: 200 }) });

        const freeSlot = (): { x: number; y: number } => {
            for (const sl of DESK_SLOTS) if (!s.docs.some(d => d.onDesk && Math.abs(d.tx - sl.x) < 60 && Math.abs(d.ty - sl.y) < 60)) return sl;
            return { x: 360 + game.rng.between(-60, 60), y: 820 + game.rng.between(-60, 60) };
        };
        const clampPos = (d: Doc, x: number, y: number): { x: number; y: number } => {
            const { w, h } = DOC_SIZE[d.kind];
            // the whole leather pad: full width, from just under the pass tray to the prompt banner, never off the pad
            return {
                x: Math.max(w / 2, Math.min(W - w / 2, x)),
                y: Math.max(DESK_TOP + h / 2 - 20, Math.min(DESK_BOTTOM - h / 2 + 8, y)),
            };
        };
        const clampDesk = (d: Doc): void => {
            const p = clampPos(d, d.sprite.x, d.sprite.y);
            d.sprite.x = p.x; d.sprite.y = p.y;
        };
        const toDesk = (d: Doc, at?: { x: number; y: number }): void => {
            d.onDesk = true; front(d.sprite);
            const raw = at ?? freeSlot();
            const to = clampPos(d, raw.x, raw.y);
            d.tx = to.x; d.ty = to.y;
            game.sound.play('paper');
            game.tween.to(d.sprite, { x: to.x, y: to.y, scale: 1 }, { duration: 0.2, ease: 'easeOutQuad' });
            checkTutorial();
        };
        const toTray = (d: Doc): void => {
            d.onDesk = false;
            game.sound.play('slide');
            game.tween.to(d.sprite, { x: d.slot, y: TRAY_Y, scale: TRAY_SCALE }, { duration: 0.18, ease: 'easeOutQuad' });
        };

        /**
         * A fan with no ticket: once every paper they handed is on the desk, the booth printer drops a rejection notice with their
         * name and today's date on its fixed tray place (NOTICE_X), and that is what gets stamped. It never shows before the papers
         * are on the desk, so it cannot hint at a missing ticket.
         */
        const printNotice = (now = false): void => {
            const fan = s.fan;
            if (!fan || s.phase !== 'inspect' || stampKind() !== 'notice' || s.docs.some(d => d.kind === 'notice')) return;
            if (!now && (!s.docs.length || !s.docs.every(d => d.onDesk) || s.lateLeft > 0)) return;   // and no late paper still on its way
            paintDoc('notice', fan, look());
            const sp = game.spawn({ id: 'doc-notice', texture: 'paper-notice', x: PRINTER_POS.x, y: PRINTER_POS.y, layer: 'world', z: ++zTop, scale: TRAY_SCALE * 0.6, alpha: 0 });
            game.tween.to(sp, { x: NOTICE_X, y: TRAY_Y, scale: TRAY_SCALE, alpha: 1 }, { duration: 0.35, ease: 'easeOutQuad' });
            game.sound.play('print');
            s.docs.push({ kind: 'notice', sprite: sp, onDesk: false, tx: 0, ty: 0, slot: NOTICE_X });
        };

        // ---------------------------------------------------------------- the photo of Leo (confessions and winks)
        let fanTag: ReturnType<typeof game.text> | null = null;
        const tag = (text: string, color: string): void => {
            fanTag?.destroy();
            fanTag = game.text(text, FAN_POS.x, FAN_POS.y - 8, { size: 20, font: 'mono-bold', color, stroke: { color: '#000000', width: 4 } });
        };
        const clearTag = (): void => { fanTag?.destroy(); fanTag = null; };
        const markOf = (key: string): Mark | null => {
            if (key === 'fan') return fanMark();
            if (key.startsWith('rule:')) return ruleMark(key);
            const doc = s.docs.find(d => key.startsWith(`${d.kind}:`));
            return doc ? fieldMark(doc, key) : null;
        };
        /** A confession lights up the flaw on the papers and the DENY stamp; the player still stamps. */
        const flagConfession = (fan: Fan): void => {
            if (!fan.flaw || s.stamp) return;
            s.pair = fan.flaw.fields.map(markOf).filter((m): m is Mark => !!m);
            s.pairLeft = 1e9; pairCaught = true;
            if (fan.flaw.hidden) repaintDocs();
            tag(t('shop.confessed.tag'), '#7fd8ff');
            perks.confess();
            setPrompt(t('shop.confessed', { rule: ruleShort(fan.flaw.rule), n: CONFESS_DENY_BONUS })); hintLeft = 6;
            game.sound.play('question');
        };
        const flagWink = (): void => { perks.wink(); tag(t('shop.wink.tag'), '#ffd34d'); setPrompt(t('shop.wink')); hintLeft = 4.5; game.sound.play('select'); };

        // ---------------------------------------------------------------- fans
        /** A paper of the fan at the window drops onto its tray place. */
        const dropDoc = (kind: DocKind, x: number, delay: number): Doc => {
            const sp = game.spawn({ id: `doc-${kind}`, texture: `paper-${kind}`, x, y: TRAY_Y - 30, layer: 'world', z: ++zTop, scale: TRAY_SCALE, alpha: 0 });
            game.tween.to(sp, { y: TRAY_Y, alpha: 1 }, { duration: 0.25, delay, ease: 'easeOutQuad' });
            return { kind, sprite: sp, onDesk: false, tx: 0, ty: 0, slot: x };
        };
        /** The late paper turns up: the fan found it (or was asked for it). */
        const handLate = (line?: string): void => {
            const fan = s.fan;
            s.lateLeft = 0;
            if (!fan?.late || s.docs.some(d => d.kind === fan.late) || (s.phase !== 'inspect' && s.phase !== 'stamping')) return;
            s.docs.push(dropDoc(fan.late, s.lateSlot, 0.05));
            game.sound.play('paper');
            say(line ?? game.rng.pick(tl('late.found')));
        };
        const trayMark = (): Mark => ({ key: 'desk', at: () => ({ ...TRAY }) });
        const canAsk = (): boolean => day.n >= ASK_FROM_DAY && s.tut < 0 && !!s.fan && s.phase === 'inspect' && !s.stamp;
        /** Ask the fan for a paper: they hand a late one over, say it is already there, or "no me corresponde". */
        const askPaper = (kind: DocKind, rule: Mark | null): string => {
            const fan = s.fan;
            if (!fan || !canAsk()) return 'cannot ask';
            const handed = s.docs.some(d => d.kind === kind);
            const { line, gives } = askFor(fan, kind, handed);
            s.selected = null;
            if (s.pairLeft < 1e8) { s.pair = rule ? [rule, trayMark()] : [trayMark()]; s.pairLeft = MARK_SECONDS; pairCaught = false; }   // a confession keeps its marks
            game.sound.play('question');
            if (gives) handLate(line); else say(line);
            return gives ? 'handed' : handed ? 'given' : 'none';
        };
        booth.ask = kind => askPaper(kind, null);
        const arrive = (type?: FanType | null, flawed?: boolean, kind?: string): void => {
            if (s.tut === 0) { type = 'home'; flawed = false; }
            if (s.tut === 4) { type = 'home'; flawed = true; kind = 'name'; }
            const wantFlawed = flawed ?? run.nextFlawed ?? undefined;
            const wantKind = kind ?? run.nextFlawKind ?? undefined;
            run.nextFlawed = null;
            run.nextFlawKind = null;
            // El capo: a muchacho (or a fan a consequence planted) takes this place in the line, unless a debug control or the tutorial chose the fan
            const planted = s.tut < 0 && (capo.forceNext || (!type && !run.nextFan && wantFlawed === undefined && wantKind === undefined)) ? capoFan(day) : null;
            const fan = planted ?? makeFan(day, type ?? run.nextFan, wantFlawed, wantKind);
            commitShown(fan);   // remembered by the smart random (fanVariety.ts): no repeat of this face or name for a while
            capo.today.arrivals++;   // El Turco's muchachos take numbered places in the line
            run.nextFan = null;
            pairCaught = false;
            clearTag();
            thinkLeft = -1;
            s.fan = fan; s.stamp = null; s.reason = null; s.bribeTaken = false; s.selected = null; s.pair = [];
            s.queue = Math.max(0, s.queue - 1);
            paintFan(fan);
            fanSprite.visible = true; fanSprite.alpha = 0; fanSprite.x = FAN_POS.x + 160; fanSprite.y = FAN_POS.y + 30;
            game.tween.to(fanSprite, { x: FAN_POS.x, y: FAN_POS.y, alpha: 1 }, { duration: 0.45, ease: 'easeOutBack' });
            for (const kind of fan.docs) paintDoc(kind, fan, look());
            // shuffled order, random places on the tray (TRAY_SLOTS): a short row looks like any other row. A late paper
            // keeps its place free until it turns up (handLate).
            const order = game.rng.shuffle([...fan.docs]);
            const places = game.rng.shuffle(TRAY_SLOTS.slice(0, fan.bribe ? 4 : 5)).slice(0, order.length).sort((a, b) => a - b);
            s.docs = [];
            s.lateLeft = 0;
            order.forEach((kind, i) => {
                const x = places[i] ?? TRAY_SLOTS[i];
                if (kind === fan.late) { s.lateSlot = x; s.lateLeft = LATE_SECONDS + game.rng.between(0, 1); return; }
                s.docs.push(dropDoc(kind, x, 0.35 + i * 0.08));
            });
            // the photo of Leo Mattioli (upgrades.ts): a flawed fan may lose his nerve and confess, a capo muchacho may wink at it
            if (s.tut < 0) {
                const confession = rollConfession(fan);
                const wink = confession ? null : rollWink(fan);
                if (confession) { fan.hello = confession; fan.bribe = false; fan.revealed = true; game.after(0.9, () => { if (shift === s && s.fan === fan) flagConfession(fan); }); }
                if (wink) { fan.hello = wink; game.after(0.9, () => { if (shift === s && s.fan === fan) flagWink(); }); }
            }
            if (fan.bribe) {
                s.bribe = game.spawn({ id: 'banknote', texture: 'banknote', x: 556, y: TRAY_Y + 14, layer: 'world', z: 18, scale: 0.7, alpha: 0 });
                game.tween.to(s.bribe, { alpha: 1 }, { duration: 0.3, delay: 0.5 });
            }
            game.sound.play('paper');
            game.after(0.5, () => { if (shift === s) say(fan.hello); });
            if (isSoplo(fan)) game.after(0.9, () => { if (shift === s && s.fan === fan) { setPrompt(t('capo.soplo')); hintLeft = 3.6; } });
            s.phase = 'inspect';
            checkTutorial();
        };

        const leave = (): void => {
            const docs = s.docs;
            s.docs = [];
            s.lateLeft = 0;   // a late paper still in the pocket stays there
            s.phase = 'leaving';
            s.selected = null;
            docs.forEach((d, i) => {
                game.tween.to(d.sprite, { x: 360, y: TRAY_Y, scale: TRAY_SCALE }, { duration: 0.18, delay: i * 0.04, onComplete: () => {
                    game.tween.to(d.sprite, { y: 330, alpha: 0 }, { duration: 0.25, onComplete: () => d.sprite.destroy() });
                } });
            });
            if (s.bribe?.alive && !s.bribeTaken) { const b = s.bribe; game.tween.to(b, { y: 330, alpha: 0 }, { duration: 0.35, onComplete: () => b.destroy() }); }
            s.bribe = null;
            game.sound.play('slide');
            if (hasConfessed(s.fan)) { s.pair = []; s.pairLeft = 0; }
            clearTag();
            capoReaction = null;
            decide();
            const approved = s.stamp === 'approved';
            const reaction = capoReaction as { line: string; tone: 'fan' | 'caught' } | null;
            if (reaction) say(reaction.line, reaction.tone);
            else say(game.rng.pick(tl(approved ? 'approved' : 'denied')), approved ? 'fan' : 'caught');
            game.tween.to(fanSprite, approved ? { x: FAN_POS.x - 200, alpha: 0 } : { x: FAN_POS.x + 220, alpha: 0 }, { duration: 0.5, delay: 0.3, ease: 'easeInQuad' });
            game.after(0.85, () => {
                fanSprite.visible = false;
                s.fan = null;
                if (s.phase === 'closed') return;
                s.phase = 'waiting';
                s.nextArrive = s.rush ? RUSH_ARRIVE_DELAY : ARRIVE_DELAY;
                if (s.closing) closeGate();
                checkTutorial();
            });
        };

        // ---------------------------------------------------------------- the call and the citation
        const floatText = (t: string, x: number, y: number, color: string): void => {
            const ft = game.text(t, x, y, { size: 28, font: 'mono-bold', color, stroke: { color: '#000000', width: 4 } });
            game.tween.to(ft, { y: y - 70, alpha: 0 }, { duration: 1.1, ease: 'easeOutQuad', onComplete: () => ft.destroy() });
        };
        const citation = (missed: string, noWarning = false): void => {
            game.sound.play('buzz'); game.sound.play('print');
            game.feel.flash('#ff6a9a', 0.15);
            game.feel.shake(6, 0.25);
            run.today.missed.push(missed);
            let status: string;
            const practice = s.tut >= 0;
            const warnings = capoWarnings(day.freeWarnings);   // 2 a day, 1 from day 5; an Inspection day has none; Vista gorda adds one
            if (run.infiniteCitations || practice) status = t(practice ? 'slip.practice' : 'slip.test');
            else if (useProtection()) status = t('capo.protected');   // Proteccion: the barra squares this one
            else {
                run.today.citations++; run.totalCitations++;
                if (!noWarning && run.today.citations <= warnings) status = t('slip.warning', { n: run.today.citations, max: warnings });
                else {
                    const dock = citationDock(day.n, ++run.today.docks);   // from day 5 the day's docks grow: 5, 5, 10, 15
                    run.today.dock += dock; run.docked++;
                    status = t(noWarning ? 'capo.caught.status' : 'slip.docked', { pay: dock, n: run.docked, max: dismissLimit() });
                }
            }
            paintSlip(missed, status);
            slip.visible = true; slip.alpha = 1; slip.x = SLIP_FROM.x; slip.y = SLIP_FROM.y; slip.scale = 0.3;
            game.tween.to(slip, { y: SLIP_TO.y, scale: 1 }, { duration: 0.35, ease: 'easeOutBack' });
            slipLeft = SLIP_SECONDS;
            refreshHud();
            if (!practice && dismissedNow()) {
                run.outcome = 'dismissed';
                s.phase = 'closed';
                showBanner(t('banner.dismissed'), 3);
                game.after(2.2, () => game.scenes.go('end'));
            }
        };
        let slipLeft = 0;
        let capoReaction: { line: string; tone: 'fan' | 'caught' } | null = null;
        const decide = (): void => {
            const fan = s.fan;
            if (!fan) return;
            run.today.fans++;
            const muchacho = muchachoOf(fan);
            if (muchacho && muchacho.id !== 'turco') {
                if (s.stamp === 'approved') {   // let through: no pay and no slip for the flaw, but the police/club may catch it
                    const { caught } = letThrough(fan);
                    if (caught) { capoReaction = { line: capoLine('police.caught'), tone: 'caught' }; citation(t('capo.caught'), true); }
                    else capoReaction = { line: capoLine(`muchacho.${muchacho.id}.approved`), tone: 'fan' };
                    refreshHud();
                    return;
                }
                denyMuchacho(fan);   // a correct denial: the normal pay and deny bonus below
                capoReaction = { line: capoLine(`muchacho.${muchacho.id}.denied`), tone: 'caught' };
            }
            const right = (s.stamp === 'approved') === (fan.flaw === null);
            // from day 6 a deny of a flawed fan must name the rule they broke: a wrong reason is a mistake, with no pay and no +5
            if (right && s.stamp === 'denied' && fan.flaw && needReason() && s.reason !== fan.flaw.rule) {
                run.today.wrong++;
                citation(t('slip.wrongReason', { rule: ruleShort(fan.flaw.rule), picked: s.reason ? ruleShort(s.reason) : '-' }));
                refreshHud();
                return;
            }
            if (right) {
                const unpaid = s.stamp === 'approved' && unpaidAdmit();   // Sin paga: the shift's first admits pay nothing
                const pay = unpaid ? 0 : PAY_PER_FAN + PAY_PER_EXTRA_DOC * Math.max(0, fan.docs.length - 2) + (s.rush ? RUSH_BONUS : 0);
                run.today.pay += pay; run.today.correct++;
                game.sound.play('coin'); game.sound.play('correct');
                floatText(`+${pay}`, 70, 120, '#ffd34d');
                // Days 1-5 have no reason picker: denying a fan who actually has a flaw is the right reason (from day 6 it is checked above).
                if (s.stamp === 'denied' && fan.flaw) {
                    run.today.correctDenials++;
                    const owed = hasConfessed(fan);   // Leo gets the credit: a confessed denial pays CONFESS_DENY_BONUS instead
                    if (owed) { run.today.confessedDenials++; noteConfessedDenial(); }
                    floatText(`+${owed ? CONFESS_DENY_BONUS : DENY_BONUS}`, 310, 86, '#ffd34d');
                }
            } else {
                run.today.wrong++;
                if (s.stamp === 'approved' && fan.flaw) run.today.admittedFlawed++;   // one got through: the night's front page may run it
                citation(fan.flaw ? t('slip.missed', { rule: ruleShort(fan.flaw.rule) }) : t('slip.wrongDeny'), hasConfessed(fan));   // admitting a fan who just confessed: no warning
            }
            refreshHud();
        };

        // ---------------------------------------------------------------- stamping
        const stampAt = (which: 'approve' | 'deny'): void => {
            const sp = stamps[which];
            const home = STAMP_POS[which];
            if (s.phase !== 'inspect' || !s.fan) { game.tween.to(sp, { x: home.x, y: home.y }, { duration: 0.15 }); return; }
            const id = stampDoc(), sk = stampKind();
            if (!id || !id.onDesk) { hint(t(sk === 'ticket' ? 'hint.ticketfirst' : 'hint.noticefirst')); game.tween.to(sp, { x: home.x, y: home.y }, { duration: 0.15 }); return; }
            if (s.stamp) { hint(t(sk === 'ticket' ? 'hint.ticketstamped' : 'hint.noticestamped')); game.tween.to(sp, { x: home.x, y: home.y }, { duration: 0.15 }); return; }
            s.phase = 'stamping';
            const r = docRect(id);
            const spot = STAMP_SPOT[sk];
            const tx = r.x + spot.x, ty = r.y + spot.y - 36;
            const dur = has('faster-stamp') ? FAST_STAMP_TIME : STAMP_TIME;
            front(id.sprite);
            game.tween.to(sp, { x: tx, y: ty - 40 }, { duration: dur * 0.6, ease: 'easeOutQuad', onComplete: () => {
                game.tween.to(sp, { y: ty }, { duration: dur * 0.25, ease: 'easeInQuad', onComplete: () => {
                    s.stamp = which === 'approve' ? 'approved' : 'denied';
                    repaintDocs();
                    game.sound.play('stamp'); game.sound.play('thud');
                    perks.thump(which);
                    game.feel.shake(5, 0.12);
                    game.particles.burst({ x: tx, y: ty + 36, count: 14, layer: 'front', frame: 'particle:square', speed: [60, 160], lifespan: [0.2, 0.4],
                        color: which === 'approve' ? ['#18c840', '#8af0a0'] : ['#e02828', '#ff9a9a'] });
                    game.tween.to(sp, { x: home.x, y: home.y }, { duration: dur, ease: 'easeOutQuad' });
                    s.phase = 'inspect';
                    checkTutorial();
                    if (which === 'deny' && needReason()) { pickReason(); return; }   // from day 6 a deny names its reason; Faster Stamp waits for it
                    if (has('faster-stamp') && s.tut < 0) game.after(0.3, () => { if (s.phase === 'inspect' && s.stamp) leave(); });
                } });
            } });
        };
        // ---------------------------------------------------------------- the deny reason (from day 6)
        const needReason = (): boolean => day.n >= REASON_FROM_DAY && s.tut < 0;
        /** The reason picker: today's rules by their short names. The pick prints on the rejection notice; Faster Stamp slides back after it. */
        const pickReason = (): void => {
            if (noteOpen() || !s.fan) return;
            showChoice({ title: t('reason.title'), options: rulesOnDay(day.n).map(r => ({ text: ruleShort(r.key), onPick: () => {
                if (!s.fan || s.stamp !== 'denied') return;
                s.reason = r.key;
                repaintDocs();
                if (has('faster-stamp') && s.tut < 0) game.after(0.3, () => { if (s.phase === 'inspect' && s.stamp && s.reason) leave(); });
            } })) });
        };
        booth.reason = key => {
            if (!s.fan || s.stamp !== 'denied') return 'no deny';
            const want = key === 'auto' ? (s.fan.flaw?.rule ?? 'basic-docs') : key as RuleKey;
            if (!rulesOnDay(day.n).some(r => r.key === want)) return `not today: ${want}`;
            while (noteOpen() && closeTopNote()) { /* close the picker */ }
            s.reason = want; repaintDocs();
            return `reason ${want}`;
        };
        const slideBack = (): void => {
            if (s.phase !== 'inspect') return;
            if (!s.stamp) { hint(t(stampKind() === 'ticket' ? 'hint.ticketstampfirst' : 'hint.noticestampfirst')); return; }
            if (s.stamp === 'denied' && needReason() && !s.reason) { pickReason(); return; }
            leave();
        };

        // ---------------------------------------------------------------- questioning
        const pick = (m: Mark | null): void => {
            if (!m || !s.fan || s.phase !== 'inspect') return;
            if (s.selected?.key === m.key) { s.selected = null; return; }
            // picking a faint date field makes the clerk squint at it: it reads from now on
            if (s.fan.faint === m.key && !s.fan.squinted) { s.fan.squinted = true; repaintDocs(); }
            if (!s.selected) { s.selected = m; game.sound.play('select'); return; }
            const a = s.selected;
            s.selected = null;
            const { line, caught } = answer(s.fan, a.key, m.key);
            s.pair = [a, m]; s.pairLeft = MARK_SECONDS;
            game.sound.play('question');
            say(line, caught ? 'caught' : 'fan');
            if (caught && !s.fan.revealed) { s.fan.revealed = true; if (s.fan.flaw?.hidden) repaintDocs(); }
            pairCaught = caught;
            checkTutorial();
        };
        let pairCaught = false;

        // ---------------------------------------------------------------- the rulebook
        const toggleBook = (): void => {
            s.bookOpen = !s.bookOpen;
            book.visible = s.bookOpen;
            if (s.bookOpen) { front(book); paintPage(); }
            game.sound.play('rustle');
            checkTutorial();
        };
        const gotoTab = (i: number): void => {
            if (i < 0 || i >= tabs.length || i === s.bookTab) return;
            s.bookTab = i; paintPage(); game.sound.play('rustle');
            s.selected = s.selected?.key.startsWith('rule:') ? null : s.selected;
        };
        const tapBook = (x: number, y: number): void => {
            const b = bookRect();
            front(book);
            const lx = x - b.x, ly = y - b.y;
            if (ly < TAB_H + 8) {   // the tabs, with a little slack below them
                const i = Math.floor((lx - 2) / TAB_W);
                if (i >= 0 && i < tabs.length) gotoTab(i);
                return;
            }
            const tb = TABS[s.bookTab];
            const rr = layoutRules(tb.rules.map(k => ({ key: `rule:${k}`, text: ruleText(k, day, run.lists) }))).find(r => inside(r, lx, ly));
            if (rr) pick(ruleMark(rr.key));
        };

        booth.fieldAt = key => {
            const r = markOf(key)?.at();
            return r ? { x: Math.round(r.x + r.w / 2), y: Math.round(r.y + r.h / 2) } : null;
        };
        booth.ruleAt = key => {
            const i = TABS.findIndex(tb => (tb.rules as string[]).includes(key));
            if (i < 0 || i >= tabs.length) return null;
            if (!s.bookOpen) toggleBook();
            gotoTab(i);
            const r = ruleMark(`rule:${key}`)?.at();
            return r ? { x: Math.round(r.x + r.w / 2), y: Math.round(r.y + r.h / 2) } : null;
        };

        // ---------------------------------------------------------------- the rush and the gate
        const startRush = (): void => {
            if (s.rush || s.phase === 'closed') return;
            s.rush = true;
            radioSay(t('radio.rush'), true);
            showBanner(t('banner.rush'));
            game.feel.shake(8, 0.5);
            s.queue = Math.min(MAX_QUEUE, s.queue + 3);
        };
        const closeGate = (): void => {
            if (s.phase === 'closed') return;
            s.phase = 'closed';
            game.sound.play('whistle');
            radioSay(t('radio.closed'), true);
            showBanner(t('banner.closed'));
            game.after(1.8, () => game.scenes.go('ledger'));
        };
        const endShift = (): void => {   // the clock ran out: finish the fan at the window, then close
            s.closing = true;
            if (s.phase === 'waiting') closeGate();
            else hint(t('hint.last'));
        };

        booth.spawnFan = (t, flawed, kind) => {
            if (s.phase === 'closed') return;
            if (!s.started) startShift();
            if (s.phase === 'waiting') arrive(t, flawed, kind);
            else { run.nextFan = t; run.nextFlawed = flawed ?? (kind ? true : null); run.nextFlawKind = kind ?? null; }
        };
        booth.stamp = (which) => {
            if (s.phase !== 'inspect' || !s.fan) return;
            if (stampKind() === 'notice' && !stampDoc()) printNotice(true);   // debug: the printer does not wait for the desk
            const id = stampDoc();
            if (id && !id.onDesk) {   // debug: put the paper on the desk so the stamp can land
                id.onDesk = true; front(id.sprite);
                const to = freeSlot(); id.tx = to.x; id.ty = to.y;
                id.sprite.x = to.x; id.sprite.y = to.y; id.sprite.scale = 1;
            }
            stampAt(which);
        };
        booth.rush = startRush;
        let sheetObjs: { destroy: () => void }[] = [];
        booth.docSheet = page => {
            for (const o of sheetObjs) o.destroy();
            sheetObjs = [];
            if (!s.fan || page < 0) return 0;
            const every: DocKind[] = ['id', 'ticket', 'member', 'vip', 'press', 'vax'];   // page 10 and 11 show every kind of paper, for the layout checks
            const rival = page === 12;   // page 12: the membership card with the rival's crest, for the double-crest check
            const kinds = rival ? ['member' as DocKind] : page >= 10 ? every.slice((page - 10) * 3, (page - 10) * 3 + 3) : s.fan.docs.slice(page * 3, page * 3 + 3);
            if (!kinds.length) return 0;
            const back = game.graphics({ id: 'docsheet', layer: 'front' });
            back.handle.z = 80;
            back.draw(ctx => { ctx.fillStyle = '#2a2018'; ctx.fillRect(0, 0, 720, 1280); });
            sheetObjs.push(back);
            const shown = rival ? { ...s.fan, papers: { ...s.fan.papers, member: { ...s.fan.papers.member, crest: CLUBS.find(c => c.id !== 'home')?.id ?? 'home' } } } : s.fan;
            kinds.forEach((kind, i) => { paintDoc(kind, shown, look()); sheetObjs.push(game.spawn({ id: `docsheet-${kind}`, texture: `paper-${kind}`, x: 360, y: 215 + i * 420, layer: 'front', z: 81, scale: 2 })); });
            return kinds.length;
        };
        booth.winDay = () => { s.clock = 0; s.tut = -1; s.closing = true; closeGate(); };
        booth.loseCitation = () => citation(t('slip.debug'));

        // ---------------------------------------------------------------- the tutorial
        const checkTutorial = (): void => {
            if (s.tut < 0) return;
            const done = [
                () => s.docs.length > 0 && s.docs.every(d => d.onDesk),
                () => s.bookOpen,
                () => s.stamp === 'approved',
                () => s.phase === 'leaving' || s.phase === 'waiting',
                () => pairCaught,
                () => s.phase === 'leaving' || s.phase === 'waiting',
            ][s.tut];
            if (s.tut === 4 && s.fan && !s.docs.every(d => d.onDesk)) { setPrompt(TUTORIAL()[0]); return; }
            if (done()) {
                s.tut++;
                if (s.tut >= TUTORIAL_STEPS) {
                    s.tut = -1;
                    run.tutorial = false;
                    game.save.write('tutorial-seen', true);
                    setPrompt('');
                    showBanner(t('banner.shift'), 2.4);
                    radioSay(t('radio.welcome', { pay: PAY_PER_FAN }));
                    return;
                }
            }
            setPrompt(TUTORIAL()[s.tut]);
        };
        refreshHud();

        // ---------------------------------------------------------------- the morning briefing: rules first, then the clock and the queue

        // ---------------------------------------------------------------- El capo de la barra (capo.ts)
        const ct = capo.today;
        const capoToday = ct.day === day.n && s.tut < 0;
        const requestNote = (): NoteSpec => ({ title: t('capo.title.note'), paras: [capoLine(ct.requestKey ?? 'capo.request.day3', 0)], button: t('capo.ok') });
        const morningNotes = (): NoteSpec[] => {
            const notes: NoteSpec[] = [];
            if (ct.effects.inspeccion) notes.push({ title: t('capo.title.inspection'), paras: [capoLine('police.inspection', 0)], button: t('capo.ok') });
            if (!ct.plan.length) return notes;
            if (day.derby) {   // the only time El Turco comes himself
                notes.push({ title: t('capo.title.window'), paras: [capoLine('turco.day8', 0)], button: t('capo.next') });
                notes.push({ title: t('capo.title.window'), paras: [capoLine('turco.day8', 1)], button: t('capo.ok') });
                return notes;
            }
            if (ct.intro) notes.push({ title: t('capo.title.note'), paras: [capoLine('capo.intro', 0)], button: t('capo.next') });
            notes.push(requestNote());
            return notes;
        };
        let noteIcon: Sprite | null = null;
        if (capoToday && ct.plan.length) noteIcon = game.spawn({ id: 'capo-note', texture: paintNoteIcon(), x: 440, y: 606, layer: 'back', z: 13 });
        const reopenNote = (): void => {   // the folded note on the desk: today's word again (on the derby, the morning's written request)
            if (noteOpen()) return;
            showNotes([{ ...requestNote(), title: t('capo.title.note') }]);
        };
        const startShift = (): void => {
            if (s.started) return;
            s.started = true;
            closeBrief();
            perks.shiftStart();   // the estampita snuffs out / relights once the rules are confirmed (perkProps.ts)
            if (shiftBonus() > 0) game.after(0.7, () => floatText(`+${shiftBonus()}s`, 138, 350, '#8fd8ff'));
            s.queue = START_QUEUE;
            s.nextArrive = 1.6;
            if (s.tut >= 0) setPrompt(TUTORIAL()[0]);
            if (day.n > 1) game.after(1.2, () => shift === s && radioSay(t('radio.newtab', { tab: tabTitle(TABS[day.n - 1]) })));
            game.after(5.2, () => shift === s && radioSay(t(day.derby ? 'radio.fixtureDerby' : day.n >= BAN_FROM_DAY ? 'radio.fixture' : 'radio.fixtureOpen',
                { opp: day.opponent.name, stadium: stadiumName(), tag: day.derbyKind ? t(day.derbyKind === 'clasico' ? 'tag.clasico' : 'tag.caliente') : '' })));
            if (day.sharedGround) game.after(11, () => shift === s && radioSay(t('radio.shared', { opp: day.opponent.name })));
            if (capoToday) {
                const notes = morningNotes();
                if (notes.length) game.after(0.7, () => {
                    if (shift !== s || s.phase !== 'waiting') return;
                    const turco = day.derby && ct.plan.length ? makeTurco(day) : null;
                    if (turco) {
                        paintFan(turco);
                        fanSprite.visible = true; fanSprite.alpha = 0; fanSprite.x = FAN_POS.x + 160; fanSprite.y = FAN_POS.y + 30;
                        game.tween.to(fanSprite, { x: FAN_POS.x, y: FAN_POS.y, alpha: 1 }, { duration: 0.45, ease: 'easeOutBack' });
                    }
                    showNotes(notes, () => {
                        s.nextArrive = Math.max(s.nextArrive, 1.2);
                        if (turco && !s.fan) game.tween.to(fanSprite, { x: FAN_POS.x - 200, alpha: 0 }, { duration: 0.5, ease: 'easeInQuad', onComplete: () => { if (!s.fan) fanSprite.visible = false; } });
                    });
                });
                if (ct.effects.inspeccion) game.after(8, () => shift === s && radioSay(t('capo.radio.inspection')));
            }
        };
        showDayBrief({ day, lists: run.lists, onStart: startShift });
        if (run.autopilot) startShift();
        // the muchachos' tells in the line outside (capoArt.ts): one sprite per muchacho still to come, over his place in the queue
        const queueTells = new Map<string, { sprite: Sprite; ahead: number }>();
        const showQueueTells = (): void => {
            const seen = new Set<string>();
            const shown = Math.min(6, s.queue);
            for (const u of upcoming()) {
                const visible = s.phase !== 'closed' && u.ahead < shown;
                const old = queueTells.get(u.id);
                if (!visible) { if (old) { old.sprite.destroy(); queueTells.delete(u.id); } continue; }
                seen.add(u.id);
                const q = queue[u.ahead];
                if (!old || old.ahead !== u.ahead) {
                    old?.sprite.destroy();
                    queueTells.set(u.id, { ahead: u.ahead, sprite: game.spawn({ id: 'capo-qtell', texture: queueTell(u.id, u.ahead % 4, day.derby), x: q.x, y: q.y, layer: 'back', z: 3 }) });
                } else { old.sprite.x = q.x; old.sprite.y = q.y; }
            }
            for (const [id, v] of queueTells) if (!seen.has(id)) { v.sprite.destroy(); queueTells.delete(id); }
        };
        if (booth.openPause) { booth.openPause = false; game.after(0.3, () => { if (game.scenes.current === 'play') game.scenes.push('pause'); }); }

        // the Pause menu's language switch: everything already on screen is said again in the new language
        booth.relang = () => {
            setDayLabel(); setDayName(); refreshHud(); setSlate(); setPlateLabels();
            if (s.tut >= 0 && s.started) setPrompt(TUTORIAL()[Math.min(s.tut, TUTORIAL_STEPS - 1)]);
            paintPage();
            if (briefOpen()) refreshBrief();
            repaintDocs();
        };

        // ---------------------------------------------------------------- input
        const press = (x: number, y: number): Held | null => {
            // the topmost paper or the open book under the cursor — papers win over the stamps and the closed book so a document can be picked up anywhere on the table
            const under: { z: number; held: Held }[] = [];
            for (const d of s.docs) if (inside(docRect(d), x, y) && s.phase !== 'leaving')
                under.push({ z: d.sprite.z, held: { kind: 'doc', doc: d, sx: x, sy: y, ox: d.sprite.x - x, oy: d.sprite.y - y, moved: false } });
            if (s.bookOpen && inside(bookRect(), x, y)) under.push({ z: book.z, held: { kind: 'tap', sx: x, sy: y, moved: false, tap: () => tapBook(x, y) } });
            if (under.length) return under.sort((a, b) => b.z - a.z)[0].held;
            for (const w of ['approve', 'deny'] as const) {
                const sp = stamps[w];
                if (Math.abs(x - sp.x) < 55 && Math.abs(y - sp.y) < 62) return { kind: 'stamp', which: w, sx: x, sy: y, moved: false };
            }
            if (Math.abs(x - bookClosed.x) < 75 && Math.abs(y - bookClosed.y) < 55) return { kind: 'tap', sx: x, sy: y, moved: false, tap: toggleBook };
            const b = s.bribe;
            if (b?.alive && !s.bribeTaken && Math.abs(x - b.x) < 45 && Math.abs(y - b.y) < 25) return { kind: 'bribe', sx: x, sy: y, ox: b.x - x, oy: b.y - y, moved: false };
            if (noteIcon && Math.abs(x - noteIcon.x) < 48 && Math.abs(y - noteIcon.y) < 32) return { kind: 'tap', sx: x, sy: y, moved: false, tap: reopenNote };
            if (s.fan && s.phase === 'inspect' && inside(fanMark().at(), x, y)) return { kind: 'tap', sx: x, sy: y, moved: false, tap: () => pick(fanMark()) };
            if (inside(TRAY, x, y) && s.stamp) return { kind: 'tap', sx: x, sy: y, moved: false, tap: slideBack };
            // a rule picked in the book, then the empty tray: ask the fan for that rule's paper (from ASK_FROM_DAY)
            if (inside(TRAY, x, y) && canAsk()) {
                const sel = s.selected;
                if (sel?.key.startsWith('rule:')) return { kind: 'tap', sx: x, sy: y, moved: false, tap: () => { askPaper(RULE_PAPER[sel.key.slice(5) as keyof typeof RULE_PAPER], sel); } };
                return { kind: 'tap', sx: x, sy: y, moved: false, tap: () => hint(t('hint.ask')) };
            }
            return null;
        };

        const release = (h: Held, x: number, y: number): void => {
            if (h.kind === 'tap') { if (!h.moved) h.tap(); return; }
            if (h.kind === 'stamp') {
                const id = stampDoc();
                if (!h.moved || (id && inside(docRect(id), x, y))) stampAt(h.which);
                else game.tween.to(stamps[h.which], { x: STAMP_POS[h.which].x, y: STAMP_POS[h.which].y }, { duration: 0.15 });
                return;
            }
            if (h.kind === 'bribe') {
                const b = s.bribe;
                if (!b?.alive) return;
                if (h.moved && y > DESK_TOP) {
                    s.bribeTaken = true; run.today.bribes += BRIBE_PAY;
                    game.sound.play('coin');
                    floatText(t('float.bribe', { n: BRIBE_PAY }), b.x, b.y, '#8ad08a');
                    game.tween.to(b, { x: -80, alpha: 0 }, { duration: 0.4, onComplete: () => b.destroy() });
                    refreshHud();
                } else {
                    game.tween.to(b, { x: 556, y: TRAY_Y + 14 }, { duration: 0.15 });
                    if (!h.moved) hint(t('hint.bribe'));
                }
                return;
            }
            const d = h.doc;
            if (!h.moved) {
                if (!d.onDesk) toDesk(d);
                else {
                    front(d.sprite);
                    const r = docRect(d);
                    const fl = FIELDS[d.kind].find(f => inside({ x: r.x + f.x, y: r.y + f.y, w: f.w, h: f.h }, x, y));
                    if (fl) pick(fieldMark(d, fl.key));
                }
                return;
            }
            if (y < TRAY.y + TRAY.h) {
                if (s.stamp && s.phase === 'inspect') { slideBack(); return; }
                if (!s.stamp && d.onDesk) hint(t(stampKind() === 'ticket' ? 'hint.ticketstampfirst' : 'hint.noticestampfirst'));
                toTray(d);
                return;
            }
            toDesk(d, { x: x + h.ox, y: y + h.oy });
        };

        // ---------------------------------------------------------------- every step
        let tickAt = 10;
        let thinkLeft = -1;
        let elapsed = 0;
        game.step('play', dt => {
            elapsed += dt;
            duckLeft = Math.max(0, duckLeft - dt);
            const musicTarget = duckLeft > 0 ? MUSIC_LEVEL.booth * 0.5 : MUSIC_LEVEL.booth;
            if (Math.abs(musicTarget - musicLevel) > 0.002) { musicLevel += (musicTarget - musicLevel) * Math.min(1, dt * 5); setMusicLevel(musicLevel); }
            if (booth.reopenPause) { booth.reopenPause = false; if (briefOpen()) setBriefVisible(false); game.scenes.push('pause'); return; }
            if (briefOpen()) {
                setBriefVisible(true);
                if (game.input.keyPressed('Escape') || game.input.keyPressed('KeyP') || padStart()) { setBriefVisible(false); game.scenes.push('pause'); return; }
                if (game.input.keyPressed('Enter') || game.input.keyPressed('Space')) confirmBrief();
                return;
            }
            if (noteOpen()) return;   // a note from El Turco (capoNote.ts) is up: the booth waits
            if (game.input.keyPressed('Escape') || game.input.keyPressed('KeyP') || padStart()) { game.scenes.push('pause'); return; }
            if (s.bookOpen) {   // the book's tabs from the keyboard as well
                if (game.input.keyPressed('ArrowLeft') || game.input.keyPressed('KeyQ')) gotoTab(s.bookTab - 1);
                if (game.input.keyPressed('ArrowRight') || game.input.keyPressed('KeyE')) gotoTab(s.bookTab + 1);
                const pt = padTab();
                if (pt) gotoTab(s.bookTab + pt);
            }
            const c = readCursor(dt);
            if (c.pressed && !s.held && s.phase !== 'closed') s.held = press(c.x, c.y);
            const h = s.held;
            if (h) {
                if (!h.moved && Math.hypot(c.x - h.sx, c.y - h.sy) > DRAG_START) {
                    h.moved = true;
                    if (h.kind === 'doc') {
                        front(h.doc.sprite);
                        if (!h.doc.onDesk) { h.doc.sprite.scale = 1; h.ox = 0; h.oy = 0; }
                        game.sound.play('paper');
                    }
                }
                if (h.moved) {
                    if (h.kind === 'doc') { h.doc.sprite.x = c.x + h.ox; h.doc.sprite.y = c.y + h.oy; clampDesk(h.doc); }
                    else if (h.kind === 'stamp' && s.phase === 'inspect') { stamps[h.which].x = c.x; stamps[h.which].y = c.y - 40; }
                    else if (h.kind === 'bribe' && s.bribe?.alive) { s.bribe.x = c.x + h.ox; s.bribe.y = c.y + h.oy; s.bribe.scale = 1; }
                }
                if (c.released || !c.down) { s.held = null; release(h, c.x, c.y); }
            }

            // the debug autopilot
            if (run.autopilot) {
                if (s.tut >= 0) { s.tut = -1; run.tutorial = false; setPrompt(''); }
                if (s.phase === 'inspect' && s.fan && !s.stamp) {
                    if (thinkLeft < 0) thinkLeft = (AUTO_BASE + AUTO_PER_DOC * s.fan.docs.length + (s.fan.flaw ? AUTO_QUESTION : 0)) * game.rng.between(0.8, 1.2);
                    thinkLeft -= dt;
                    if (thinkLeft <= 0) {
                        thinkLeft = -1;
                        const [a1, a8] = run.autoAccuracy;   // cheat autopilot-accuracy: day 1's and day 8's, a straight line between
                        const right = game.rng.chance(a1 + (a8 - a1) * (day.n - 1) / 7);
                        s.stamp = (s.fan.flaw === null) === right ? 'approved' : 'denied';
                        // from day 6: a right call names the right rule; a wrong deny of a clean fan names any rule
                        if (s.stamp === 'denied' && needReason()) s.reason = s.fan.flaw?.rule ?? game.rng.pick(rulesOnDay(day.n)).key;
                        repaintDocs();
                        leave();
                    }
                }
            }

            // a late paper turns up after a few seconds of rummaging
            if (s.lateLeft > 0 && s.phase === 'inspect') { s.lateLeft -= dt; if (s.lateLeft <= 0) handLate(); }
            if (s.fan && s.phase === 'inspect' && !s.stamp) printNotice();

            // the shift clock, the line and the rush
            if (s.phase !== 'closed') {
                const timed = s.tut < 0 && !run.unlimitedTime;
                if (timed && !s.closing) {
                    s.clock = Math.max(0, s.clock - dt);
                    if (day.rush && !s.rush && s.clock <= day.rushAt) startRush();
                    if (s.clock <= tickAt && tickAt > 0) { game.sound.play('tick'); tickAt -= 1; }
                    if (s.clock <= 0) endShift();
                }
                s.queueTimer += dt;
                const every = (s.rush ? day.rushEvery : day.arriveEvery) / lineFaster();   // Fila caliente: a busier line
                if (s.queueTimer >= every) { s.queueTimer = 0; s.queue = Math.min(MAX_QUEUE, s.queue + 1); }
                if (s.phase === 'waiting' && !s.closing) {
                    s.nextArrive -= dt;
                    if (s.nextArrive <= 0 && (s.queue > 0 || s.tut >= 0)) arrive();
                }
            }
            queue.forEach((q, i) => { q.visible = i < Math.min(6, s.queue); q.y = QUEUE_Y + (i % 2) * 10 + (s.rush ? Math.sin(elapsed * 12 + i) * 3 : 0); });
            showQueueTells();

            // timers for words on screen
            if (bubbleLeft > 0) { bubbleLeft -= dt; if (bubbleLeft <= 0) bubble.visible = false; }
            if (queueShoutLeft > 0) { queueShoutLeft -= dt; if (queueShoutLeft <= 0) queueBubble.visible = false; }
            else if (s.phase !== 'closed' && s.queue > 0 && bubbleLeft <= 1.2) {
                nextQueueShout -= dt;
                if (nextQueueShout <= 0) shoutFromQueue('auto');
            }
            if (chatterLeft > 0) { chatterLeft -= dt; if (chatterLeft <= 0) chatter.text = ''; }
            else if (s.phase !== 'closed') {
                nextChatter -= dt;
                if (nextChatter <= 0) radioSay(game.rng.chance(0.28) ? radioTerrace(day.derby) : game.rng.pick(tl('chatter')));
            }
            if (hintLeft > 0) { hintLeft -= dt; if (hintLeft <= 0 && s.tut < 0) setPrompt(''); }
            if (bannerLeft > 0) { bannerLeft -= dt; if (bannerLeft < 0.5) banner.alpha = Math.max(0, bannerLeft / 0.5); if (bannerLeft <= 0) banner.text = ''; }
            if (slipLeft > 0) { slipLeft -= dt; if (slipLeft < 0.6) slip.alpha = Math.max(0, slipLeft / 0.6); if (slipLeft <= 0) slip.visible = false; }
            if (s.pairLeft > 0) { s.pairLeft -= dt; if (s.pairLeft <= 0) s.pair = []; }
            if (s.tut >= 0) {
                const tg = TUT_TARGET[s.tut === 4 && !s.docs.every(d => d.onDesk) ? 0 : s.tut];
                arrow.visible = s.phase !== 'waiting'; arrow.x = tg.x; arrow.y = tg.y;
            } else arrow.visible = false;

            // the plates: pressed while a stamp (or the rulebook) is held, faded while there is nothing to stamp; the stamp dips with its plate
            const held = s.held;
            const down = { approve: false, deny: false, book: false };
            if (held?.kind === 'stamp') { down[held.which] = true; if (!held.moved) stamps[held.which].y = STAMP_POS[held.which].y + 3; }
            else if (held?.kind === 'tap' && held.tap === toggleBook) down.book = true;
            const stampable = s.phase === 'inspect' && !!s.fan && !s.stamp;
            for (const w of ['approve', 'deny'] as const) {
                plates[w].setFrame(down[w] ? 1 : stampable ? 0 : 2);
                plateLabels[w].color = stampable || down[w] ? '#faf4e0' : '#b0aaa0';
                plateLabels[w].shadow = { color: stampable || down[w] ? (w === 'approve' ? '#144628' : '#641410') : '#00000000', x: 2, y: 2 };
            }
            plates.book.setFrame(down.book ? 1 : 0);

            // the marks, the clock and the radio's waves
            marks.clear();
            marks.draw(ctx => {
                const frame = (r: Rect, color: string): void => { ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.strokeRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4); };
                if (s.selected) { ctx.shadowColor = '#ffe040'; ctx.shadowBlur = 12; frame(s.selected.at(), '#ffe040'); ctx.shadowBlur = 0; }
                for (const m of s.pair) frame(m.at(), pairCaught ? '#ff4040' : '#60c0ff');
                if (s.fan && hasConfessed(s.fan) && !s.stamp && s.phase === 'inspect') {   // the confessed reason is pre-selected on the DENY stamp
                    const d = STAMP_POS.deny;
                    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(elapsed * 6); ctx.shadowColor = '#7fd8ff'; ctx.shadowBlur = 14;
                    frame({ x: d.x - 55, y: d.y - 62, w: 110, h: 124 }, '#7fd8ff'); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
                }
                // shift clock
                const left = Math.min(1, s.clock / s.total);
                ctx.fillStyle = '#0a1a10'; ctx.fillRect(284, 55, 176, 14);
                ctx.fillStyle = left < 0.2 ? '#ff4040' : s.rush ? '#ff9a30' : '#e8e0c0';
                ctx.fillRect(286, 57, 172 * left, 10);
                if (chatterLeft > 0) {
                    ctx.strokeStyle = '#ffe8a0'; ctx.lineWidth = 3;
                    const k = (elapsed * 3) % 1;
                    for (let i = 0; i < 3; i++) { ctx.globalAlpha = 1 - ((i / 3 + k) % 1); ctx.beginPath(); ctx.arc(radio.x + 30, radio.y - 10, 10 + ((i / 3 + k) % 1) * 30, -1.2, -0.2); ctx.stroke(); }
                    ctx.globalAlpha = 1;
                }
            });
        });
        void FAN_SIZE; void BUBBLE_SIZE;
    },
    exit(): void {
        closeBrief();
        endBoothMusic();
        stopCrowd();
        stopRoar();
        stopCrowd = () => {};
        stopRoar = () => {};
        shift = null;
        booth.spawnFan = () => {}; booth.rush = () => {}; booth.winDay = () => {}; booth.loseCitation = () => {}; booth.relang = () => {}; booth.reopenPause = false; booth.docSheet = () => 0;
        booth.queueShout = () => {}; booth.stamp = () => {}; booth.perks = null; booth.lastBubble = null;
    },
};
