// The front page ("la tapa"): every night an Olé-style sports daily with an ORIGINAL masthead (never the real Olé logo
// or name) runs one headline about the shift, picked by the priority list in final-run-design.md v2 (first match wins).
// It is painted in code: drawTapa() draws it on any 2D canvas, so the night screen's texture and the PNG that
// "Compartir tapa" exports are the same picture. Headline copy is Hooligan's (i18n.ts `tapa.*`, two variants each).
import { game } from './engine.js';
import { homeName, homeNow, stadiumName } from './config.js';
import { clubData } from './clubs.js';
import { t, type Key } from './i18n.js';
import { CUOTAS, kickerOf, type HeadlineId } from './trip.js';
export { HEADLINES, HEADLINE_VARIANTS, pickHeadline, type HeadlineId, type TapaFacts } from './trip.js';

/** Everything printed on the page. */
export type Tapa = {
    id: HeadlineId; variant: number; night: number; date: string; rival: string; cuotasAfter: number; rentWarning: boolean;
};

export const TAPA_W = 600, TAPA_H = 300;

const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';

/** Words wrapped into lines no wider than maxW at the context's current font. */
function wrapLines(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, text: string, maxW: number): string[]
{
    const out: string[] = [];
    let line = '';
    for (const w of text.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${w}` : w;
        if (line && ctx.measureText(next).width > maxW) { out.push(line); line = w; } else line = next;
    }
    if (line) out.push(line);
    return out;
}

export const headlineText = (p: Pick<Tapa, 'id' | 'variant' | 'rival' | 'cuotasAfter'>): string =>
    t(`tapa.${p.id}.${p.variant + 1}` as Key, { club: homeName(), rival: p.rival, n: p.cuotasAfter, total: CUOTAS });

/** Paint the front page at 600×300 (scale the context first for a sharper export). */
export function drawTapa(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, p: Tapa): void
{
    const W = TAPA_W, H = TAPA_H;
    const club = clubData(homeNow.slug);
    const ink = '#15120e', paper = '#f4ecd6';
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    // the sheet
    ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
    // masthead: a slanted club-colour block with the paper's (made-up) name in heavy italic caps
    ctx.fillStyle = club.a; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 62); ctx.lineTo(0, 74); ctx.closePath(); ctx.fill();
    ctx.fillStyle = club.b; ctx.beginPath(); ctx.moveTo(0, 74); ctx.lineTo(W, 62); ctx.lineTo(W, 68); ctx.lineTo(0, 80); ctx.closePath(); ctx.fill();
    const mast = t('tapa.masthead');
    let px = 52;
    ctx.font = `italic 900 ${px}px ${SANS}`;
    while (px > 24 && ctx.measureText(mast).width > 390) { px -= 2; ctx.font = `italic 900 ${px}px ${SANS}`; }
    ctx.lineWidth = 6; ctx.strokeStyle = ink; ctx.lineJoin = 'round';
    ctx.strokeText(mast, 18, 52);
    ctx.fillStyle = '#ffffff'; ctx.fillText(mast, 18, 52);
    ctx.textAlign = 'right';
    ctx.font = `bold 13px ${SANS}`; ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 3; ctx.strokeText(t('tapa.tagline'), W - 16, 26); ctx.fillText(t('tapa.tagline'), W - 16, 26);
    ctx.font = `bold 12px ${SANS}`;
    const ed = t('tapa.edition', { n: p.night });
    ctx.strokeText(ed, W - 16, 46); ctx.fillText(ed, W - 16, 46);
    ctx.textAlign = 'left';
    // dateline
    ctx.fillStyle = ink; ctx.fillRect(0, 86, W, 22);
    ctx.fillStyle = paper; ctx.font = `bold 12px ${SANS}`;
    const dl = `${p.date.toUpperCase()} · ${stadiumName()}`;
    ctx.fillText(dl.length > 70 ? dl.slice(0, 70) : dl, 12, 101);
    // kicker
    const kicker = t(`tapa.kicker.${kickerOf(p.id)}` as Key).toUpperCase();
    ctx.font = `900 14px ${SANS}`;
    const kw = ctx.measureText(kicker).width + 16;
    ctx.fillStyle = '#c8102e'; ctx.fillRect(16, 118, kw, 22);
    ctx.fillStyle = '#ffffff'; ctx.fillText(kicker, 24, 134);
    // the headline: heavy caps, as big as fits in three lines
    const head = headlineText(p).toUpperCase();
    const maxW = W - 32, top = 148, bottom = p.rentWarning ? 246 : 266;
    let size = 46, lines: string[] = [];
    for (; size >= 20; size -= 2) {
        ctx.font = `900 ${size}px ${SANS}`;
        lines = wrapLines(ctx, head, maxW);
        if (lines.length * size * 1.02 <= bottom - top && lines.every(l => ctx.measureText(l).width <= maxW)) break;
    }
    ctx.fillStyle = ink;
    lines.forEach((l, i) => ctx.fillText(l, 16, top + size * 0.86 + i * size * 1.02));
    // footer: the trip's count, or the landlord's last warning
    if (p.rentWarning) {
        ctx.fillStyle = '#c8102e'; ctx.fillRect(0, 252, W, 26);
        ctx.fillStyle = '#ffffff'; ctx.font = `900 14px ${SANS}`;
        ctx.fillText(t('tapa.rent.warning').toUpperCase(), 12, 270);
    }
    ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, 282); ctx.lineTo(W - 12, 282); ctx.stroke();
    ctx.fillStyle = ink; ctx.font = `bold 12px ${SANS}`;
    ctx.fillText(t('tapa.footer', { n: p.cuotasAfter, total: CUOTAS }).toUpperCase(), 12, 296);
    // the frame
    ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.strokeRect(2, 2, W - 4, H - 4);
    ctx.restore();
}

/** Paint (or repaint) the night screen's texture. */
export function paintTapa(p: Tapa): string
{
    game.paint('tapa', TAPA_W, TAPA_H, ctx => drawTapa(ctx as unknown as CanvasRenderingContext2D, p));
    return 'tapa';
}

// ---------------------------------------------------------------- Compartir tapa
export type ShareResult = 'shared' | 'downloaded' | 'cancelled' | 'failed';
export const tapaFileName = (p: Tapa): string => `tapa-fecha-${p.night}-${homeNow.slug}.png`;

/** The page as a PNG at twice the size. */
export async function tapaBlob(p: Tapa, scale = 2): Promise<Blob | null>
{
    const doc = (globalThis as { document?: Document }).document;
    if (!doc) return null;
    const c = doc.createElement('canvas');
    c.width = TAPA_W * scale; c.height = TAPA_H * scale;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.scale(scale, scale);
    drawTapa(ctx, p);
    return new Promise(res => c.toBlob(b => res(b), 'image/png'));
}

export const tapaShare = { last: null as ShareResult | null, busy: false };

/**
 * Share the page as a file where the browser can (navigator.share with files: iOS / Android), otherwise download it.
 * The PNG is made ahead (`ready`) so the share runs inside the tap's user activation.
 */
export async function shareTapa(p: Tapa, ready?: Blob | null): Promise<ShareResult>
{
    if (tapaShare.busy) return 'cancelled';
    tapaShare.busy = true;
    try {
        const blob = ready ?? await tapaBlob(p);
        if (!blob) return (tapaShare.last = 'failed');
        const name = tapaFileName(p);
        const nav = (globalThis as { navigator?: Navigator }).navigator;
        const FileCtor = (globalThis as { File?: typeof File }).File;
        if (nav?.share && nav.canShare && FileCtor) {
            const file = new FileCtor([blob], name, { type: 'image/png' });
            if (nav.canShare({ files: [file] })) {
                try { await nav.share({ files: [file], title: t('tapa.masthead'), text: headlineText(p) }); return (tapaShare.last = 'shared'); }
                catch (e) { if ((e as { name?: string }).name === 'AbortError') return (tapaShare.last = 'cancelled'); }   // anything else: fall back to the download
            }
        }
        const doc = (globalThis as { document?: Document }).document;
        if (!doc) return (tapaShare.last = 'failed');
        const url = URL.createObjectURL(blob);
        const a = doc.createElement('a');
        a.href = url; a.download = name; a.style.display = 'none';
        doc.body.appendChild(a); a.click(); a.remove();
        game.after(10, () => URL.revokeObjectURL(url));
        return (tapaShare.last = 'downloaded');
    } finally { tapaShare.busy = false; }
}
