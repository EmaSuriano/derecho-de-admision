// The booth perks you can see: desk props for what you own (the Artist's 16-bit sprites in assets/art/perks, listed in assets.json)
// and the little effects when a perk kicks in. Positions are the Artist's, top-left in the 720x1280 booth (a spawn takes the centre).
// No HUD icon row: the props are the indicator. The estampita's state (ready / spent the morning after it saved you) is decided in upgrades.ts.
import { game, type Sprite } from './engine.js';
import { estampitaLook, owns, type EstampitaLook } from './upgrades.js';
import { has } from './run.js';

type Frame = { x: number; y: number; w: number; h: number };
const centre = (f: Frame): { x: number; y: number } => ({ x: f.x + f.w / 2, y: f.y + f.h / 2 });
const PHOTO: Frame = { x: 528, y: 222, w: 72, h: 80 };           // over the right pane's glass; the wood (60x68) and gold (64x72) frames share this canvas
const PHOTO_CENTRE = { x: 560, y: 266 };                         // the frame's centre: the halo and the glints sit on it
const ESTAMPITA: Frame = { x: 42, y: 252, w: 54, h: 80 };        // on the left window border
const TERMO: Record<1 | 2, Frame> = { 1: { x: 110, y: 342, w: 56, h: 72 }, 2: { x: 110, y: 326, w: 84, h: 88 } };   // on the sill, both stand on y 414
const STEAM: Record<1 | 2, Frame> = { 1: { x: 118, y: 308, w: 16, h: 40 }, 2: { x: 116, y: 290, w: 24, h: 48 } };
const HALO: Frame = { x: 496, y: 198, w: 128, h: 136 };
const GLINTS = [{ dx: -34, dy: -34, at: 0 }, { dx: 38, dy: 18, at: 0.06 }, { dx: -26, dy: 40, at: 0.12 }];
const MARK_AT: Frame = { x: 504, y: 216, w: 30, h: 24 };         // the floating check / star
const Z_PROP = 9, Z_FX = 9.5;                                    // above the window frame (8) and the queue fans, under the desk (10)
const STAMP_FAST_SEQUENCE = [0, 1, 2, 1, 0], STAMP_FAST_FPS = 12;
export const SNUFF_FPS = 8, FLAME_FPS = 5, SMOKE_FPS = 2;

export type PerkState = {
    photo: 0 | 1 | 2; termo: 0 | 1 | 2; estampita: EstampitaLook; collar: boolean;
    fx: { confess: number; wink: number };   // times each trigger has played this shift
};
export type Perks = {
    state: PerkState;
    /** A flawed fan confessed: the photo glints, a halo, a green check. */
    confess: () => void;
    /** A capo muchacho winked at the photo: the same in cool white-blue, with a gold star. */
    wink: () => void;
    /** A stamp thumped down: the Sello rapido collar pulses. */
    thump: (which: 'approve' | 'deny') => void;
    /** Show the estampita in a state (debug and the shift start). */
    estampita: (look: EstampitaLook) => void;
    /** The morning briefing is confirmed and the shift starts: the estampita snuffs out (or relights) a beat in, so the player sees it. */
    shiftStart: () => void;
};

type Anim = { sp: Sprite; n: number; fps: number; mode: 'loop' | 'once' | 'rev' | 'seq'; seq?: number[]; t: number; done?: () => void };

export function spawnPerks(stamps: Record<'approve' | 'deny', Sprite>, day: number): Perks
{
    const state: PerkState = { photo: 0, termo: 0, estampita: 'hidden', collar: false, fx: { confess: 0, wink: 0 } };
    const anims = new Set<Anim>();
    const run = (a: Anim): Anim => { anims.add(a); return a; };
    const at = (f: Frame): { x: number; y: number } => centre(f);
    const strip = (id: string, key: string, f: Frame, z: number, frame = 0): Sprite => game.spawn({ id, texture: key, frame, x: at(f).x, y: at(f).y, layer: 'back', z });

    // ---- the photo: tier II (Foto autografiada) replaces tier I; the same canvas, so no offset
    state.photo = owns('foto-autografiada') ? 2 : owns('foto-mattioli') ? 1 : 0;
    const photo = state.photo ? strip('perk-photo', `perk-photo-${state.photo}`, PHOTO, Z_PROP) : null;

    // ---- the termo: tier II replaces tier I; a steam loop over the mouth
    state.termo = owns('termo-mate-ii') ? 2 : owns('termo-mate') ? 1 : 0;
    if (state.termo) {
        const k = state.termo;
        strip('perk-termo', `perk-termo-${k}`, TERMO[k], Z_PROP);
        const steam = strip('perk-steam', `perk-steam-${k}`, STEAM[k], Z_PROP + 0.1);
        run({ sp: steam, n: 4, fps: k === 1 ? 5 : 6, mode: 'loop', t: game.rng.between(0, 2) });
    }

    // ---- the estampita
    const card = owns('estampita-gauchito') ? strip('perk-estampita', 'perk-estampita-ready', ESTAMPITA, Z_PROP) : null;
    let cardAnim: Anim | null = null;
    const show = (look: EstampitaLook): void => {
        if (!card) return;
        if (cardAnim) anims.delete(cardAnim);
        state.estampita = look;
        const spent = (): void => { card.setTexture('perk-estampita-spent', 0); state.estampita = 'spent'; cardAnim = run({ sp: card, n: 2, fps: SMOKE_FPS, mode: 'loop', t: 0 }); };
        const ready = (): void => { card.setTexture('perk-estampita-ready', 0); state.estampita = 'ready'; cardAnim = run({ sp: card, n: 4, fps: FLAME_FPS, mode: 'loop', t: game.rng.between(0, 4 / FLAME_FPS) }); };
        if (look === 'spent') spent();
        else if (look === 'ready') ready();
        else if (look === 'snuff') { card.setTexture('perk-estampita-snuff', 0); cardAnim = run({ sp: card, n: 4, fps: SNUFF_FPS, mode: 'once', t: 0, done: spent }); }
        else if (look === 'relight') { card.setTexture('perk-estampita-snuff', 3); cardAnim = run({ sp: card, n: 4, fps: SNUFF_FPS, mode: 'rev', t: 0, done: ready }); }
    };
    // The booth opens with the card as it was last shift; the morning briefing sits on top and the booth is frozen, so the change (snuff / relight) waits for
    // shiftStart() - the player confirms the rules, then watches the flame go out.
    let pending: EstampitaLook | null = null;
    if (card) {
        const look = estampitaLook(day);
        if (look === 'snuff' || look === 'relight') { show(look === 'snuff' ? 'ready' : 'spent'); pending = look; }
        else show(look);
    }

    // ---- Sello rapido: a brass collar and bolt tag on each stamp, following it
    const collars = has('faster-stamp')
        ? (['approve', 'deny'] as const).map(which => ({ which, sp: game.spawn({ id: `perk-stamp-fast-${which}`, texture: 'perk-stamp-fast', frame: 0, x: stamps[which].x, y: stamps[which].y, layer: 'world', z: 5001 }) }))
        : [];
    state.collar = collars.length > 0;

    // ---- the triggers
    const flare = (kind: 'confess' | 'wink'): void => {
        if (!photo?.alive) return;
        const wink = kind === 'wink', sfx = wink ? '-wink' : '';
        state.fx[kind]++;
        const halo = game.spawn({ id: 'fx-halo', texture: `fx-photo-halo${sfx}`, frame: 0, x: at(HALO).x, y: at(HALO).y, layer: 'back', z: Z_PROP - 0.1 });
        run({ sp: halo, n: 4, fps: 10, mode: 'once', t: 0, done: () => halo.destroy() });
        for (const g of GLINTS) game.after(g.at, () => {
            const sp = game.spawn({ id: 'fx-glint', texture: `fx-photo-glint${sfx}`, frame: 0, x: PHOTO_CENTRE.x + g.dx, y: PHOTO_CENTRE.y + g.dy, layer: 'back', z: Z_FX });
            run({ sp, n: 5, fps: 15, mode: 'once', t: 0, done: () => sp.destroy() });
        });
        const y0 = photo.y;   // the photo hops 2 px, then settles
        game.tween.to(photo, { y: y0 - 2 }, { duration: 0.08, ease: 'easeOutQuad', onComplete: () => { if (photo.alive) game.tween.to(photo, { y: y0 }, { duration: 0.08 }); } });
        game.after(0.05, () => {   // the check (a confession) or the star (a wink) floats up and fades
            const mark = game.spawn({ id: 'fx-mark', texture: wink ? 'fx-star' : 'fx-check', x: at(MARK_AT).x, y: at(MARK_AT).y, layer: 'back', z: Z_FX + 0.1 });
            game.tween.to(mark, { y: mark.y - 24 }, { duration: 0.7, ease: 'easeOutQuad' });
            game.after(0.45, () => { if (mark.alive) game.tween.to(mark, { alpha: 0 }, { duration: 0.25, onComplete: () => mark.destroy() }); });
        });
    };

    const pulse = new Map<string, Anim>();
    const perks: Perks = {
        state,
        confess: () => flare('confess'),
        wink: () => flare('wink'),
        thump: which => {
            const c = collars.find(x => x.which === which);
            if (!c) return;
            const old = pulse.get(which); if (old) anims.delete(old);
            pulse.set(which, run({ sp: c.sp, n: STAMP_FAST_SEQUENCE.length, fps: STAMP_FAST_FPS, mode: 'seq', seq: STAMP_FAST_SEQUENCE, t: 0 }));
        },
        estampita: look => { pending = null; show(look); },
        shiftStart: () => {
            const look = pending; pending = null;
            if (look) game.after(0.5, () => { if (card?.alive && state.estampita !== 'hidden') show(look); });
        },
    };

    game.step('perks', dt => {
        for (const a of anims) {
            if (!a.sp.alive) { anims.delete(a); continue; }
            a.t += dt;
            const f = Math.floor(a.t * a.fps);
            if (a.mode === 'loop') a.sp.setFrame(f % a.n);
            else if (a.mode === 'seq') { if (f >= a.n) { a.sp.setFrame(0); anims.delete(a); } else a.sp.setFrame(a.seq![f]); }
            else if (f >= a.n) { anims.delete(a); a.sp.setFrame(a.mode === 'rev' ? 0 : a.n - 1); a.done?.(); }
            else a.sp.setFrame(a.mode === 'rev' ? a.n - 1 - f : f);
        }
        for (const c of collars) {   // "parented" to its stamp: it goes wherever the stamp is dragged
            const s = stamps[c.which];
            c.sp.x = s.x; c.sp.y = s.y; c.sp.visible = s.visible;
        }
    });
    return perks;
}

// ---------------------------------------------------------------- the ledger: the estampita cancels a card
export const SAVE_FX = { flyAt: 0, flyFor: 0.5, flashAt: 0.5, greyAt: 0.55, stampAt: 0.7, noteAt: 1.5 };   // seconds from the ledger opening (Artist's timings, noteAt is ours: the note waits for the effect)
/**
 * The estampita card flies onto the cancelled card's line, a flash ring goes off, the line greys out and then the stamp thuds in.
 * `line` is where the cancelled card's name sits (its centre), `endX` the right end of that name. The ledger is on the 3x pixel grid, so these are shown 1:1.
 */
export function ledgerSaveFx(line: { x: number; y: number }, endX: number, greyOut: () => void, stampIn: () => void): void
{
    const anims = new Set<Anim>();
    const fly = game.spawn({ id: 'fx-fly', texture: 'fx-estampita-fly', frame: 0, x: Math.min(endX + 150, 640), y: line.y - 150, layer: 'world', z: 40 });
    anims.add({ sp: fly, n: 6, fps: 12, mode: 'once', t: 0 });
    game.tween.to(fly, { x: endX - 10, y: line.y - 34 }, { duration: SAVE_FX.flyFor, ease: 'easeInQuad' });
    game.after(SAVE_FX.flashAt, () => {
        fly.destroy();
        const flash = game.spawn({ id: 'fx-flash', texture: 'fx-ledger-flash', frame: 0, x: line.x, y: line.y, layer: 'world', z: 41 });
        anims.add({ sp: flash, n: 5, fps: 14, mode: 'once', t: 0, done: () => flash.destroy() });
        game.sound.play('stamp');
    });
    game.after(SAVE_FX.greyAt, greyOut);
    game.after(SAVE_FX.stampAt, () => { game.sound.play('thud'); stampIn(); });
    game.step('perk-fx', dt => {
        for (const a of anims) {
            if (!a.sp.alive) { anims.delete(a); continue; }
            a.t += dt;
            const f = Math.floor(a.t * a.fps);
            if (f >= a.n) { anims.delete(a); a.sp.setFrame(a.n - 1); a.done?.(); } else a.sp.setFrame(f);
        }
    });
}
