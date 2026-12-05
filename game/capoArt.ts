// The muchachos' tells, drawn in code over the existing fan art until the Artist's pictures exist. Each is a small,
// readable mark: El Tano's knotted barra scarf, Chueco's low black cap, La Pulga's flea tattoo, Gordo Mario's toothpick
// and stained shirt, El Turco's dark glasses and gold chain, and on the derby a flare in the hand.
// ART HOOK: when the Artist delivers `tell-<id>` overlays (300x320, same frame as the fan body) and `qtell-<id>` (60x110,
// one per queue frame), drawTell() blits them instead of drawing (see blit below), with no other change.
import { game } from './engine.js';
import { blit, blitRecolored } from './artsrc.js';
import { clubOf } from './days.js';
import { fanExtras, type Ctx } from './papers.js';
import { muchachoOf } from './capo.js';
import type { Fan } from './fans.js';
import type { MuchachoId } from './capo-data.js';
import { lang } from './i18n.js';

const rect = (ctx: Ctx, c: string, x: number, y: number, w: number, h: number): void => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

/** A flare held up at the right edge of the window, its tip spitting sparks. */
function flare(ctx: Ctx, x: number, y: number, s = 1): void
{
    rect(ctx, '#1a1010', x - 2 * s, y - 2 * s, 16 * s, 74 * s);
    rect(ctx, '#d42020', x, y, 12 * s, 70 * s);
    rect(ctx, '#f4f0e0', x, y + 18 * s, 12 * s, 8 * s);
    rect(ctx, '#ffd040', x + 2 * s, y - 10 * s, 8 * s, 10 * s);
    rect(ctx, '#ff7a20', x - 4 * s, y - 18 * s, 6 * s, 6 * s); rect(ctx, '#ffe080', x + 10 * s, y - 22 * s, 5 * s, 5 * s); rect(ctx, '#ff4020', x + 3 * s, y - 28 * s, 4 * s, 4 * s);
}

/** The tell on the fan at the window. The window shows the 300x320 fan picture down to about y 210: hair from y ~50,
 * eyes ~100, mouth ~140, chin ~160, neck and collar 160-210. */
function drawTell(ctx: Ctx, fan: Fan): void
{
    const m = muchachoOf(fan);
    if (!m) return;
    ctx.imageSmoothingEnabled = false;
    // the Artist's overlay, when it exists (El Tano's scarf is drawn in the club's colour: its red marker pixels are recoloured)
    const drawn = m.id === 'el-tano' ? blitRecolored(ctx, 'tell-el-tano', 0, 0, clubOf('home').a) : blit(ctx, `tell-${m.id}`, 0, 0, 300, 320);
    if (drawn) { if (m.flare && !blit(ctx, 'tell-flare', 0, 0, 300, 320)) flare(ctx, 204, 128); return; }
    const home = clubOf('home');
    switch (m.id) {
        case 'el-tano': {   // a barra scarf in the club's colours, a tight double knot at his left shoulder (our right)
            for (let x = 88; x < 212; x += 12) rect(ctx, (x / 12) % 2 < 1 ? home.a : home.b, x, 178, 12, 16);
            rect(ctx, '#00000070', 88, 192, 124, 3);
            rect(ctx, '#140c08', 172, 168, 34, 34); rect(ctx, home.b, 175, 171, 28, 28); rect(ctx, home.a, 181, 177, 16, 16); rect(ctx, home.b, 186, 182, 6, 6);
            rect(ctx, '#140c08', 178, 200, 28, 14); rect(ctx, home.a, 180, 200, 11, 14); rect(ctx, home.b, 193, 200, 11, 14);
            break;
        }
        case 'chueco': {    // a faded black cap pulled low over his right ear (our left)
            ctx.fillStyle = '#26262a';
            ctx.beginPath(); ctx.ellipse(152, 76, 64, 32, -0.1, Math.PI, 0); ctx.fill();
            rect(ctx, '#26262a', 86, 70, 132, 12);
            rect(ctx, '#3a3a40', 58, 78, 62, 10);      // the brim, low over the right ear
            rect(ctx, '#55555e', 116, 52, 40, 4);      // the fade on the crown
            rect(ctx, '#d02020', 148, 42, 8, 6);       // the button
            break;
        }
        case 'la-pulga': {  // a little flea tattoo on the neck, just above his left collar (our right)
            ctx.fillStyle = '#1c2a6a';
            ctx.beginPath(); ctx.ellipse(186, 184, 11, 7, 0.4, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(175, 177, 5, 5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#1c2a6a'; ctx.lineWidth = 3;
            for (const [x1, y1, x2, y2] of [[181, 189, 172, 198], [188, 190, 185, 201], [194, 188, 201, 198], [172, 174, 165, 167], [176, 173, 178, 164]]) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
            break;
        }
        case 'gordo-mario': {   // a toothpick in the corner of his mouth, a stain by the collar of the stretched shirt
            ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(166, 146); ctx.lineTo(206, 134); ctx.stroke();
            ctx.strokeStyle = '#f0d8a0'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(166, 146); ctx.lineTo(206, 134); ctx.stroke();
            ctx.fillStyle = '#5a3a1aa0';
            ctx.beginPath(); ctx.ellipse(112, 202, 15, 8, 0.3, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(132, 208, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
            break;
        }
        case 'turco': {     // dark glasses and a gold chain
            rect(ctx, '#0a0a0a', 100, 92, 44, 20); rect(ctx, '#0a0a0a', 156, 92, 44, 20); rect(ctx, '#0a0a0a', 140, 96, 20, 5);
            rect(ctx, '#ffffff50', 106, 96, 10, 4); rect(ctx, '#ffffff50', 162, 96, 10, 4);
            ctx.strokeStyle = '#e8c040'; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.arc(150, 162, 40, 0.22 * Math.PI, 0.78 * Math.PI); ctx.stroke();
            rect(ctx, '#e8c040', 144, 198, 12, 12);
            break;
        }
    }
    if (m.flare) flare(ctx, 204, 128);
}
fanExtras.push(drawTell);

// The queue fans (queue-fan, 60x110 a frame) are seen from behind: where each frame's head and neck sit.
const QUEUE_HEADS = [{ x: 29, top: 8, neck: 24 }, { x: 29, top: 36, neck: 50 }, { x: 30, top: 8, neck: 26 }, { x: 17, top: 33, neck: 46 }];

/** The picture of a muchacho's tell over one queue frame, by name (painted once per muchacho, frame and derby). */
export function queueTell(id: MuchachoId, frame: number, derby: boolean): string
{
    const key = `qtell-${id}-${frame}${derby ? '-f' : ''}`;
    const hd = QUEUE_HEADS[frame % 4];
    const home = clubOf('home');
    game.paint(key, 60, 110, ctx => {
        ctx.imageSmoothingEnabled = false;
        if (id === 'el-tano' ? blitRecolored(ctx, `qtell-el-tano-${frame % 4}`, 0, 0, home.a) : blit(ctx, `qtell-${id}-${frame % 4}`, 0, 0, 60, 110)) { /* the Artist's version */ }
        else if (id === 'el-tano') { rect(ctx, home.b, hd.x - 9, hd.neck - 3, 18, 5); rect(ctx, home.b, hd.x + 5, hd.neck, 4, 12); rect(ctx, home.a, hd.x + 1, hd.neck, 4, 10); }
        else if (id === 'chueco') { rect(ctx, '#26262a', hd.x - 8, hd.top - 1, 16, 6); rect(ctx, '#3a3a40', hd.x - 13, hd.top + 3, 7, 3); }
        else if (id === 'la-pulga') { rect(ctx, '#f1c9a5', hd.x - 5, hd.neck - 5, 10, 6); rect(ctx, '#1c2a6a', hd.x - 3, hd.neck - 4, 6, 4); }
        else { rect(ctx, '#f4f0e0', hd.x + 10, hd.neck + 12, 10, 7); rect(ctx, '#c8b890', hd.x + 10, hd.neck + 12, 10, 2); }
        if (derby && !blit(ctx, `qflare-${frame % 4}`, 0, 0, 60, 110)) { rect(ctx, '#1a1010', hd.x + 11, hd.neck - 11, 7, 23); rect(ctx, '#e02020', hd.x + 12, hd.neck - 10, 5, 21); rect(ctx, '#ffd040', hd.x + 10, hd.neck - 17, 9, 7); rect(ctx, '#ff7a20', hd.x + 7, hd.neck - 22, 4, 4); rect(ctx, '#ffe080', hd.x + 17, hd.neck - 24, 3, 3); }
    });
    return key;
}

/** The folded note on the desk that brings today's word from El Turco back up. */
export function paintNoteIcon(): string
{
    const key = `capo-note-${lang()}`;
    game.paint(key, 96, 64, ctx => {
        ctx.fillStyle = '#00000060'; ctx.fillRect(6, 8, 88, 54);
        ctx.fillStyle = '#efe4c4'; ctx.fillRect(2, 2, 88, 54);
        ctx.fillStyle = '#d8caa0'; ctx.beginPath(); ctx.moveTo(62, 2); ctx.lineTo(90, 2); ctx.lineTo(90, 26); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#6a5a40'; for (let y = 32; y < 52; y += 6) ctx.fillRect(10, y, 70, 2);
        ctx.fillStyle = '#8a1a1a'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'left';
        ctx.fillText(lang() === 'es' ? 'RECADO' : 'NOTE', 10, 22);
    });
    return key;
}

/** The club's rubber stamp on the ledger, which hints at Confianza: low, mid or high. */
export function paintClubStamp(band: 'low' | 'mid' | 'high', word: string): string
{
    const key = `capo-stamp-${band}-${lang()}`;
    const ink = band === 'low' ? '#b02020' : band === 'high' ? '#1f7a3a' : '#2a4a8a';
    game.paint(key, 230, 84, ctx => {
        ctx.translate(115, 42); ctx.rotate(-0.12);
        ctx.globalAlpha = 0.82;
        ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.strokeRect(-100, -26, 200, 52);
        ctx.lineWidth = 1.5; ctx.strokeRect(-94, -20, 188, 40);
        ctx.fillStyle = ink; ctx.textAlign = 'center';
        let px = 20; ctx.font = `bold ${px}px monospace`;
        while (px > 10 && ctx.measureText(word).width > 176) { px -= 1; ctx.font = `bold ${px}px monospace`; }
        ctx.fillText(word, 0, 7);
    });
    return key;
}
