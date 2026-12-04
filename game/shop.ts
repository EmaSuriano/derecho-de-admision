// The booth upgrades shop, a window over the ledger (opened from the ledger's shop button). One card per upgrade:
// its name and price, a "What does it do?" button and the state it is in (locked, needs a first tier, owned, can't afford).
// Everything says what it does before the player buys: the info button, a tap or a long press on the card and the
// mouse hovering it (or the gamepad focusing it) open or preview the same detail text (Hooligan's `detail`).
import { game } from './engine.js';
import { t } from './i18n.js';
import { run } from './run.js';
import { noteOpen, showNote, wrapProp } from './capoNote.js';
import { UPGRADES, defOf, type UpgradeId } from './upgrades-data.js';
import { buy, infoLabel, shopState, stateText, upgradeBark, upgradeDetail, upgradeName, type ShopState } from './upgrades.js';
import { upgradeIcon } from './upgradeArt.js';

const W_SHOP = 676, PAD = 14, CARD_H = 52, SUB_H = 32, GAP = 6, PANE_LINES = 9, LINE_H = 22, LONG_PRESS = 0.45;
const COLORS: Record<ShopState, string> = { owned: '#7fd88a', locked: '#e8b04a', needs: '#e8b04a', 'cant-afford': '#ff8a80', buyable: '#e8e0c0' };

export type ShopContext = {
    funds: () => number;            // coins free after the bills chosen on the ledger
    pay: (coins: number) => void;   // take them out of the savings
    changed: () => void;            // the ledger refreshes its figures
};

/** What the ledger on screen offers the debug controls: its shop context, set by the ledger (null away from it). */
export const shopBridge = { ctx: null as ShopContext | null };

let openShops = 0;
/** The shop window is up (debug and tests). */
export const shopIsOpen = (): boolean => openShops > 0;
/** A fresh ledger has no shop window up (a scene change can drop one without its close running). */
export const resetShop = (): void => { openShops = 0; };

/** The detail text of an upgrade as a note: the effect and limits, the prerequisite, the cost and the unlock night, then the state. */
export function showDetail(id: UpgradeId, ctx: ShopContext, after?: () => void): void
{
    const st = shopState(id, ctx.funds());
    const paras: Parameters<typeof showNote>[0]['paras'] = upgradeDetail(id).split('\n').filter(Boolean);
    if (st !== 'buyable') paras.push({ text: stateText(id, st), color: COLORS[st] });
    showNote({
        title: upgradeName(id), paras, button: t('shop.close'), onClose: after,
        action: st === 'buyable' ? { text: t('shop.buy', { n: defOf(id).cost }), icon: 'coin', onClick: () => { purchase(id, ctx); } } : undefined,
    });
}

function purchase(id: UpgradeId, ctx: ShopContext): string | null
{
    const d = defOf(id);
    if (!buy(id, ctx.funds())) { game.sound.play('buzz'); return null; }
    ctx.pay(d.cost);
    game.sound.play('coin');
    ctx.changed();
    return upgradeBark(id);
}

/** Open the shop window; returns its close function. */
export function openShop(ctx: ShopContext, onClose?: () => void): () => void
{
    const W = game.screen.width, H = game.screen.height;
    openShops++;
    const dim = game.ui.panel({ anchor: 'center', w: W, h: H, safeArea: false, style: { fill: '#000000b0', radius: 0, border: 0, bevel: 0, gloss: 0, shadow: 0 } });
    const inner = W_SHOP - PAD * 2 - 8;
    const bodyH = UPGRADES.length * (CARD_H + SUB_H + GAP * 2) + PANE_LINES * LINE_H + 24;
    const winH = Math.min(H - 40, 56 + PAD * 2 + 30 + bodyH + 68 + 10);
    const win = game.ui.window({ anchor: 'center', w: W_SHOP, h: winH, title: t('ledger.upgrades'), titleHeight: 56, layout: { padding: PAD, gap: GAP, align: 'stretch' } });
    const label = (parent: typeof win, text: string, h: number, color = '#e8e0c0') =>
        game.ui.label({ parent, h, text, style: { base: 'label', font: '16px Lora', textAlign: 'left', textColor: color } });
    const funds = label(win, '', 26, '#ffd34d');

    type Row = { id: UpgradeId; card: ReturnType<typeof game.ui.button>; info: ReturnType<typeof game.ui.button>; buy: ReturnType<typeof game.ui.button>; sub: ReturnType<typeof game.ui.label>; held: number; fired: boolean };
    const rows: Row[] = [];
    let previewId: UpgradeId | null = null, barkLeft = 0, barkText = '';
    const paneLabels: ReturnType<typeof game.ui.label>[] = [];

    const refresh = (): void => {
        funds.ui.text = t('ledger.left', { n: ctx.funds() });
        for (const r of rows) {
            const st = shopState(r.id, ctx.funds());
            r.sub.ui.text = st === 'buyable' ? ' ' : stateText(r.id, st);
            r.sub.ui.style = `shop-${st}`;
            r.buy.ui.text = st === 'buyable' || st === 'cant-afford' ? String(defOf(r.id).cost) : '';
            r.buy.ui.icon = st === 'owned' ? 'check' : st === 'locked' || st === 'needs' ? 'lock' : 'coin';
            r.buy.ui.disabled = st !== 'buyable';
            r.card.ui.disabled = false;
        }
    };

    for (const id of ['owned', 'locked', 'needs', 'cant-afford', 'buyable'] as ShopState[])
        game.ui.defineStyle(`shop-${id}`, { base: 'label', font: '15px Lora', textAlign: 'left', textColor: COLORS[id] });

    for (const d of UPGRADES) {
        const line1 = game.ui.panel({ parent: win, h: CARD_H, style: { fill: '#00000000', border: 0, bevel: 0, gloss: 0, shadow: 0 }, layout: { direction: 'row', padding: 0, gap: 8, align: 'center' } });
        const card = game.ui.button({ parent: line1, w: inner - 128, h: CARD_H, text: upgradeName(d.id), icon: upgradeIcon(d.id), style: 'flat', onClick: () => { if (row.fired) { row.fired = false; return; } openDetail(d.id); } });
        const buyBtn = game.ui.button({ parent: line1, w: 120, h: CARD_H, text: String(d.cost), icon: 'coin', style: 'warn', onClick: () => {
            const bark = purchase(d.id, ctx);
            if (bark) { barkText = t('shop.bark', { line: bark }); barkLeft = 6; renderPane(); }
            refresh();
        } });
        const line2 = game.ui.panel({ parent: win, h: SUB_H, style: { fill: '#00000000', border: 0, bevel: 0, gloss: 0, shadow: 0 }, layout: { direction: 'row', padding: 0, gap: 8, align: 'center' } });
        const sub = game.ui.label({ parent: line2, w: inner - 218, h: SUB_H, text: ' ', style: `shop-buyable` });
        const infoBtn = game.ui.button({ parent: line2, w: 210, h: SUB_H, text: infoLabel(), icon: 'info', style: 'flat', onClick: () => openDetail(d.id) });
        const row: Row = { id: d.id, card, info: infoBtn, buy: buyBtn, sub, held: 0, fired: false };
        rows.push(row);
    }

    // the preview: what the upgrade under the mouse, or focused by the gamepad or keyboard, does
    const pane = game.ui.panel({ parent: win, h: PANE_LINES * LINE_H + 16, style: { fill: '#00000066', border: 1, borderColor: '#c9a063', radius: 6, bevel: 0, gloss: 0, shadow: 0 },
        layout: { direction: 'column', padding: 8, gap: 0, align: 'stretch' } });
    for (let i = 0; i < PANE_LINES; i++) paneLabels.push(label(pane, ' ', LINE_H));
    const renderPane = (): void => {
        const text = barkLeft > 0 ? barkText : previewId ? [upgradeName(previewId), ...upgradeDetail(previewId).split('\n')].join('\n') : t('shop.hint');
        const lines = text.split('\n').flatMap(p => wrapProp(p, inner - 28));
        paneLabels.forEach((l, i) => { l.ui.text = lines[i] ?? ' '; });
    };

    let closed = false;
    const close = (): void => {
        if (closed) return;
        closed = true; openShops = Math.max(0, openShops - 1);
        win.kill(); dim.kill();
        onClose?.();
    };
    const spacer = game.ui.label({ parent: win, h: 2, text: ' ', style: { base: 'label', font: '10px Lora' } });
    void spacer;
    game.ui.button({ parent: win, h: 64, text: t('shop.close'), style: 'good', onClick: () => { game.sound.play('paper'); close(); } });
    const openDetail = (id: UpgradeId): void => { game.sound.play('paper'); showDetail(id, ctx, refresh); };

    refresh(); renderPane();
    win.ui.relayout();
    game.ui.modal(win);
    game.sound.play('paper');

    // hover and focus preview the detail; a long press on a card opens it (a tap does too, through the card's click)
    game.step('shop', dt => {
        if (closed || noteOpen()) return;
        let want: UpgradeId | null = null;
        for (const r of rows) {
            if (r.card.ui.hover || r.card.ui.focused || r.info.ui.hover || r.info.ui.focused || r.buy.ui.hover || r.buy.ui.focused) want = r.id;
            if (r.card.ui.pressed) {
                r.held += dt;
                if (r.held >= LONG_PRESS && !r.fired) { r.fired = true; openDetail(r.id); }
            } else r.held = 0;
        }
        if (barkLeft > 0) { barkLeft -= dt; if (barkLeft <= 0) renderPane(); }
        if (want !== previewId && want) { previewId = want; renderPane(); }
    });
    return close;
}
