// The morning briefing: today's rules on a screen, shown before the shift clock and the queue start.
// The booth stays frozen until the player confirms (Empezar / Start, or Enter / Space). Pause still works:
// Escape, P, the gamepad Start button, and the HUD pause button (the dimmer leaves the top bar free).
// The briefing widgets are hidden while the Pause menu is up so they do not sit on top of it.
import { game } from './engine.js';
import { ASK_FROM_DAY, FEWER_WARNINGS_FROM, REASON_FROM_DAY, BAN_FROM_DAY, MEMBER_SECTORS_FROM, VAX_AGE_FROM, colorsOf, formatDate, ruleText, rulesOnDay, tabTitle, type DayInfo, type DayLists, type RuleKey } from './days.js';
import { wrapProp } from './capoNote.js';
import { t } from './i18n.js';
import { DOCK_STEPS } from './run.js';

const W_BRIEF = 660, PAD = 22, LINE_H = 22, TITLE_H = 56, BUTTON_H = 68, LIST_CHROME = 28;
const SIZE = 16;
const LINE_STYLE = { base: 'label', font: `${SIZE}px Lora`, textAlign: 'left', textColor: '#e8e0c8' } as const;
const HEAD_STYLE = { base: 'label', font: '17px Cinzel', textAlign: 'left', textColor: '#f0c040' } as const;
const NEW_STYLE = { base: 'label', font: `${SIZE}px Lora`, textAlign: 'left', textColor: '#ffe8a0' } as const;
const NOTE_STYLE = { base: 'label', font: `${SIZE}px Lora`, textAlign: 'left', textColor: '#d8d0b8' } as const;

export type BriefArgs = { day: DayInfo; lists: DayLists; onStart: () => void };

let closeFn: (() => void) | null = null;
let lastArgs: BriefArgs | null = null;
let dimW: ReturnType<typeof game.ui.panel> | null = null;
let winW: ReturnType<typeof game.ui.window> | null = null;

/** The morning briefing is up: the booth holds its clock, its queue and its desk. */
export const briefOpen = (): boolean => closeFn !== null;

/** Close the briefing without starting the shift (leaving the booth, or a refresh). */
export function closeBrief(): void
{
    const c = closeFn;
    closeFn = null;
    lastArgs = null;
    dimW = null;
    winW = null;
    c?.();
}

/** Confirm the briefing and start the shift. Safe to call when none is up. */
export function confirmBrief(): void
{
    const start = lastArgs?.onStart;
    closeBrief();
    start?.();
}

/** Rebuild the open briefing in the current language (the Pause menu's language switch). */
export function refreshBrief(): void
{
    if (!lastArgs || !closeFn) return;
    const args = lastArgs;
    showDayBrief(args);
}

/** Hide or show the open briefing so the Pause menu is not covered by it. */
export function setBriefVisible(visible: boolean): void
{
    if (!dimW || !winW) return;
    const hide = !visible;
    for (const w of [dimW, winW]) {
        w.ui.hidden = hide;
        for (const child of w.ui.children) child.ui.hidden = hide;
    }
}

/** The lines the briefing shows for this day, in the current language, matching the rulebook. */
export function briefLines(day: DayInfo, lists: DayLists): { kind: 'head' | 'new' | 'rule' | 'note'; text: string }[]
{
    const out: { kind: 'head' | 'new' | 'rule' | 'note'; text: string }[] = [];
    const date = formatDate(day.today);
    const opp = day.opponent.name, colors = colorsOf(day.opponent);
    if (day.derby) out.push({ kind: 'note', text: t('book.banDerby', { opp, colors }) });
    else if (day.n >= BAN_FROM_DAY) out.push({ kind: 'note', text: t('book.ban', { opp, colors }) });
    else out.push({ kind: 'note', text: t('book.noban', { date }) });
    if (day.sharedGround) out.push({ kind: 'note', text: t('radio.shared', { opp }) });

    const rules = rulesOnDay(day.n);
    const fresh = rules.filter(r => r.isNew);
    // a rule that narrows today (conditional papers): its new words under their own head, not with the rules in force
    const changedKeys: RuleKey[] = day.n === MEMBER_SECTORS_FROM ? ['member'] : day.n === VAX_AGE_FROM ? ['vax'] : [];
    const changed = rules.filter(r => !r.isNew && changedKeys.includes(r.key));
    const prior = rules.filter(r => !r.isNew && !changedKeys.includes(r.key));
    if (fresh.length) {
        out.push({ kind: 'head', text: `${t('brief.new')} · ${tabTitle(fresh[0].tab)}` });
        for (const r of fresh) out.push({ kind: 'new', text: ruleText(r.key, day, lists) });
    }
    // These two are day-data flags, not rulebook tabs: mention them the morning they first apply.
    if (day.n === 3 && day.rush) out.push({ kind: 'new', text: t('brief.rush') });
    if (day.n === 7 && day.faded) out.push({ kind: 'new', text: t('brief.faded') });
    if (day.n === 3 && day.lateRate > 0) out.push({ kind: 'new', text: t('brief.late') });
    if (day.n === ASK_FROM_DAY) out.push({ kind: 'new', text: t('brief.ask') });
    if (day.n === FEWER_WARNINGS_FROM && day.freeWarnings === 1) out.push({ kind: 'new', text: t('brief.warnings', { docks: DOCK_STEPS.join(', ') }) });
    if (day.n === REASON_FROM_DAY) out.push({ kind: 'new', text: t('brief.reason') });
    if (changed.length) {
        out.push({ kind: 'head', text: t('brief.changed') });
        for (const r of changed) out.push({ kind: 'new', text: ruleText(r.key, day, lists) });
    }
    if (prior.length) {
        out.push({ kind: 'head', text: t('brief.active') });
        for (const r of prior) out.push({ kind: 'rule', text: ruleText(r.key, day, lists) });
    }
    return out;
}

const styleOf = (kind: 'head' | 'new' | 'rule' | 'note') => (
    kind === 'head' ? HEAD_STYLE : kind === 'new' ? NEW_STYLE : kind === 'note' ? NOTE_STYLE : LINE_STYLE
);

/** Show today's rules over the booth and wait for the player to confirm. */
export function showDayBrief(args: BriefArgs): void
{
    closeBrief();
    lastArgs = args;
    const W = game.screen.width, H = game.screen.height;
    const HUD = 96;   // leave the HUD (pause and mute) free so the player can still pause
    const dim = game.ui.panel({
        anchor: 'top', y: HUD, w: W, h: H - HUD, safeArea: false,
        style: { fill: '#000000b0', radius: 0, border: 0, bevel: 0, gloss: 0, shadow: 0 },
    });
    const title = t('book.page', { n: args.day.n, title: args.day.name });
    const inner = W_BRIEF - PAD * 2 - 24;
    const items = briefLines(args.day, args.lists);
    const blocks = items.map(it => ({ ...it, lines: wrapProp(it.text, inner) }));
    const options: { kind: 'head' | 'new' | 'rule' | 'note'; text: string }[] = [];
    for (const b of blocks) {
        if (b.kind === 'head') {
            for (const ln of b.lines) options.push({ kind: 'head', text: ln });
        } else {
            const mark = b.kind === 'new' ? '▸ ' : b.kind === 'note' ? '• ' : '  ';
            b.lines.forEach((ln, i) => options.push({ kind: b.kind, text: (i === 0 ? mark : '  ') + ln }));
        }
    }
    const maxWin = H - HUD - 16;
    const chrome = TITLE_H + PAD * 2 + BUTTON_H + 16;
    const needed = chrome + options.length * LINE_H;
    const fits = needed + 8 <= maxWin;
    const winH = Math.min(maxWin, fits ? needed + 8 : maxWin);
    const win = game.ui.window({
        anchor: 'center', w: W_BRIEF, h: winH, title, titleHeight: TITLE_H,
        layout: { padding: PAD, gap: 0, align: 'stretch' },
    });
    if (fits) {
        for (const row of options) game.ui.label({ parent: win, h: LINE_H, text: row.text, style: styleOf(row.kind) });
    } else {
        const listH = Math.max(LINE_H * 6, winH - chrome);
        const rows = Math.max(6, Math.floor((listH - LIST_CHROME) / LINE_H));
        game.ui.list({ parent: win, rows, rowHeight: LINE_H, options: options.map(o => o.text) });
        game.ui.label({ parent: win, h: 20, text: t('brief.scroll'), style: NOTE_STYLE });
    }
    game.ui.label({ parent: win, h: 8, text: ' ', style: LINE_STYLE });
    let closed = false;
    const close = (): void => {
        if (closed) return;
        closed = true;
        if (closeFn === close) closeFn = null;
        dimW = null;
        winW = null;
        win.kill(); dim.kill();
    };
    closeFn = close;
    dimW = dim;
    winW = win;
    game.ui.button({
        parent: win, h: BUTTON_H, text: t('btn.start'), style: 'good', icon: 'play',
        onClick: () => { game.sound.play('paper'); confirmBrief(); },
    });
    win.ui.relayout();
    // Keep the window optically centered in the booth under the HUD, not in the full screen.
    win.ui.y = HUD / 2;
    game.sound.play('paper');
}
