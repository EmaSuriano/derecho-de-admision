// A note on paper over the screen: El Turco's word at the start of a shift, the barra and the club at night, the epilogue.
// It is a ui modal (a dimmer, a window, one label per wrapped line and a button), so nothing beneath takes a press
// while it is up; the booth also holds its clock and its input while one is open (noteOpen).
import { game } from './engine.js';

const W_NOTE = 660, PAD = 24, LINE_H = 25, TITLE_H = 56, BUTTON_H = 68, GAP_PARA = 10;
const SIZE = 17, LETTER = 0.53;        // Lora at 17px: a letter is about half its size wide (kept wide so no line overflows)
const NOTE_STYLE = { base: 'label', font: `${SIZE}px Lora`, textAlign: 'left' } as const;

let open = 0;
const closers: (() => void)[] = [];
/** Close the note on top (debug and tests). */
export const closeTopNote = (): boolean => { const c = closers[closers.length - 1]; if (c) c(); return !!c; };
/** A note is up: the booth holds its clock and its input. */
export const noteOpen = (): boolean => open > 0;

/** Words wrapped to a width in proportional type. */
export function wrapProp(text: string, width: number): string[]
{
    const per = Math.max(10, Math.floor(width / (SIZE * LETTER)));
    const out: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/).filter(Boolean)) {
        if (!line) line = word;
        else if ((line + ' ' + word).length <= per) line += ' ' + word;
        else { out.push(line); line = word; }
    }
    if (line) out.push(line);
    return out;
}

/** A paragraph is plain text, or text in a colour (a card the estampita cancelled is greyed out). */
export type NotePara = string | { text: string; color: string };
/** An extra button above the close button (the shop's Buy): it runs, then the note closes. */
export type NoteAction = { text: string; icon?: string; disabled?: boolean; onClick: () => void };
export type NoteSpec = { title: string; paras: NotePara[]; button: string; action?: NoteAction; onClose?: () => void };
export const NOTE_SIZE = SIZE;

/** Show a note; the button (or Enter/Space, from the caller's step) closes it. Returns the close function. */
export function showNote(spec: NoteSpec): () => void
{
    const W = game.screen.width, H = game.screen.height;
    open++;
    const dim = game.ui.panel({ anchor: 'center', w: W, h: H, safeArea: false, style: { fill: '#000000b0', radius: 0, border: 0, bevel: 0, gloss: 0, shadow: 0 } });
    const inner = W_NOTE - PAD * 2 - 8;
    const blocks = spec.paras.map(p => wrapProp(typeof p === 'string' ? p : p.text, inner));
    const lines = blocks.reduce((n, b) => n + b.length, 0);
    const maxH = H - 120;
    const h = Math.min(maxH, TITLE_H + PAD * 2 + lines * LINE_H + (blocks.length - 1) * GAP_PARA + BUTTON_H * (spec.action ? 2 : 1) + (spec.action ? 10 : 0) + 16);
    const win = game.ui.window({ anchor: 'center', w: W_NOTE, h, title: spec.title, titleHeight: TITLE_H, layout: { padding: PAD, gap: 0, align: 'stretch' } });
    blocks.forEach((b, i) => {
        if (i > 0) game.ui.label({ parent: win, h: GAP_PARA, text: ' ', style: NOTE_STYLE });
        const para = spec.paras[i];
        const style = typeof para === 'string' ? NOTE_STYLE : { ...NOTE_STYLE, textColor: para.color };
        for (const l of b) game.ui.label({ parent: win, h: LINE_H, text: l, style });
    });
    game.ui.label({ parent: win, h: 16, text: ' ', style: NOTE_STYLE });
    let closed = false;
    const close = (): void => {
        if (closed) return;
        closed = true; open = Math.max(0, open - 1);
        closers.splice(closers.indexOf(close), 1);
        win.kill(); dim.kill();
        spec.onClose?.();
    };
    closers.push(close);
    if (spec.action) {
        const a = spec.action;
        game.ui.button({ parent: win, h: BUTTON_H, text: a.text, icon: a.icon, style: 'warn', disabled: a.disabled, onClick: () => { close(); a.onClick(); } });
        game.ui.label({ parent: win, h: 10, text: ' ', style: NOTE_STYLE });
    }
    game.ui.button({ parent: win, h: BUTTON_H, text: spec.button, style: spec.action ? 'flat' : 'good', onClick: () => { game.sound.play('paper'); close(); } });
    win.ui.relayout();
    game.ui.modal(win);
    game.sound.play('paper');
    return close;
}

/** Show notes one after another. */
export function showNotes(specs: NoteSpec[], done?: () => void): void
{
    const [first, ...rest] = specs;
    if (!first) { done?.(); return; }
    showNote({ ...first, onClose: () => { first.onClose?.(); showNotes(rest, done); } });
}

/** A choice on paper (the deny reason picker): a title, one button per option, and the booth waits while it is up. Returns the close function. */
export function showChoice(spec: { title: string; options: { text: string; onPick: () => void }[]; onClose?: () => void }): () => void
{
    const W = game.screen.width, H = game.screen.height;
    open++;
    const dim = game.ui.panel({ anchor: 'center', w: W, h: H, safeArea: false, style: { fill: '#000000b0', radius: 0, border: 0, bevel: 0, gloss: 0, shadow: 0 } });
    const rowH = Math.max(40, Math.min(56, Math.floor((H - 200 - TITLE_H - PAD * 2) / Math.max(1, spec.options.length)) - 6));
    const h = Math.min(H - 80, TITLE_H + PAD * 2 + spec.options.length * (rowH + 6) + 8);
    const win = game.ui.window({ anchor: 'center', w: W_NOTE, h, title: spec.title, titleHeight: TITLE_H, layout: { padding: PAD, gap: 6, align: 'stretch' } });
    let closed = false;
    const close = (): void => {
        if (closed) return;
        closed = true; open = Math.max(0, open - 1);
        closers.splice(closers.indexOf(close), 1);
        win.kill(); dim.kill();
        spec.onClose?.();
    };
    closers.push(close);
    for (const o of spec.options) game.ui.button({ parent: win, h: rowH, text: o.text, style: 'flat', onClick: () => { game.sound.play('paper'); close(); o.onPick(); } });
    win.ui.relayout();
    game.ui.modal(win);
    game.sound.play('paper');
    return close;
}
