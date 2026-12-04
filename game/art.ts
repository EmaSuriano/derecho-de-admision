import { game } from './engine.js';
import { stadiumName } from './config.js';
import { drawFace, type Ctx } from './papers.js';
import { FAMILY_STATES } from './run.js';

/**
 * Every fixed picture the game shows, painted in code as a prototype placeholder. Each is named for what it is, so
 * real art loaded later from assets.json under the same key replaces it with no code change (a loaded key wins:
 * a name already in the assets is not painted). The papers, the fan and the rulebook page are painted per fan in
 * papers.ts.
 */
export const ART_SIZES: Record<string, [number, number, number?]> = {
    'view-sunny': [600, 360], 'view-dusk': [600, 360], 'view-rain': [600, 360], 'rain': [600, 360, 3],
    'window-frame': [640, 380], 'queue-fan': [60, 110, 4], 'desk': [720, 814], 'hud-bar': [720, 96],
    'stamp-approve': [110, 120], 'stamp-deny': [110, 120], 'pad-approve': [140, 56], 'pad-deny': [140, 56],
    'book-closed': [150, 110], 'printer': [112, 64], 'radio': [100, 66], 'lamp': [90, 120], 'lamp-glow': [420, 420],
    'banknote': [120, 60], 'coin': [28, 28], 'warn': [30, 28], 'clock': [30, 30],
    'icon-rent': [48, 48], 'icon-food': [48, 48], 'icon-heat': [48, 48], 'icon-medicine': [48, 48],
    'portrait-partner': [150, 170, 5], 'portrait-parent': [150, 170, 5], 'portrait-child': [150, 170, 5],
    'arrow': [48, 48], 'pad-cursor': [36, 36], 'title-art': [720, 1280], 'newspaper': [660, 1000], 'ledger-paper': [680, 1180],
};

function paint(name: string, draw: (ctx: Ctx, i: number) => void): void
{
    if (game.assets.has(name)) return;   // real art from assets.json wins
    const [w, h, frames] = ART_SIZES[name];
    game.paint(name, w, h, (ctx, i) => { ctx.imageSmoothingEnabled = false; draw(ctx, i); }, { frames: frames ?? 1 });
}

const rect = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

function stadium(ctx: Ctx, w: number, h: number, sky: [string, string], light: string, crowd: string, pennants: boolean): void
{
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // the concrete arch of the gatehouse
    rect(ctx, 60, 120, w - 120, h - 120, '#8a8278');
    rect(ctx, 60, 120, w - 120, 18, '#a8a094');
    ctx.fillStyle = '#4a443c'; ctx.beginPath(); ctx.moveTo(180, h); ctx.lineTo(180, 230); ctx.arc(300, 230, 120, Math.PI, 0); ctx.lineTo(420, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = light; ctx.globalAlpha = 0.35; ctx.fillRect(60, 120, w - 120, h - 120); ctx.globalAlpha = 1;
    ctx.fillStyle = '#e8e4d8'; ctx.font = 'bold 22px monospace'; ctx.fillText(stadiumName(), 200, 165);
    // crowd heads along the barrier
    for (let x = 0; x < w; x += 22) { rect(ctx, x, h - 70 + ((x * 7) % 13), 18, 70, crowd); rect(ctx, x + 3, h - 86 + ((x * 7) % 13), 12, 14, crowd); }
    if (pennants) for (let x = 80; x < w - 60; x += 60) {
        ctx.fillStyle = (x / 60) % 2 < 1 ? '#2a56b0' : '#f2c218';
        ctx.beginPath(); ctx.moveTo(x, 110); ctx.lineTo(x + 40, 110); ctx.lineTo(x + 20, 140); ctx.closePath(); ctx.fill();
    }
}

export function paintArt(): void
{
    paint('view-sunny', ctx => stadium(ctx, 600, 360, ['#5ab0f0', '#bfe4ff'], '#fff2b0', '#3a4a6a', true));
    paint('view-dusk', ctx => {
        stadium(ctx, 600, 360, ['#2a2050', '#f08a40'], '#ffb040', '#20182a', true);
        for (const x of [90, 510]) { rect(ctx, x - 4, 20, 8, 100, '#303030'); rect(ctx, x - 24, 10, 48, 20, '#ffe08a'); }
    });
    paint('view-rain', ctx => {
        stadium(ctx, 600, 360, ['#0a0c18', '#2a3040'], '#c0d0ff', '#10121a', false);
        for (const x of [90, 510]) { rect(ctx, x - 4, 20, 8, 100, '#303030'); rect(ctx, x - 24, 10, 48, 20, '#e8f0ff'); }
    });
    paint('rain', (ctx, i) => {
        ctx.strokeStyle = '#b8c8ff80'; ctx.lineWidth = 2;
        for (let k = 0; k < 70; k++) {
            const x = (k * 97 + i * 31) % 640 - 20, y = (k * 53 + i * 47) % 380 - 20;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 10, y + 26); ctx.stroke();
        }
    });
    paint('window-frame', ctx => {
        rect(ctx, 0, 0, 640, 14, '#5a4030'); rect(ctx, 0, 366, 640, 14, '#5a4030');
        rect(ctx, 0, 0, 20, 380, '#5a4030'); rect(ctx, 620, 0, 20, 380, '#5a4030');
        for (let x = 80; x < 620; x += 80) { rect(ctx, x - 5, 14, 10, 352, '#3a3a3e'); rect(ctx, x - 5, 14, 3, 352, '#6a6a70'); }
        rect(ctx, 20, 200, 600, 8, '#3a3a3e');
        ctx.fillStyle = '#ffffff14'; ctx.beginPath(); ctx.moveTo(40, 14); ctx.lineTo(140, 14); ctx.lineTo(40, 140); ctx.closePath(); ctx.fill();
    });
    paint('queue-fan', (ctx, i) => {
        const jerseys = ['#2a56b0', '#c82828', '#2a56b0', '#1e2230'];
        rect(ctx, 10, 40, 40, 70, jerseys[i]); rect(ctx, 18, 8, 24, 30, '#00000080');
    });
    paint('desk', ctx => {
        rect(ctx, 0, 0, 720, 814, '#7a4e2c');
        for (let y = 0; y < 814; y += 18) rect(ctx, 0, y, 720, 2, '#6a4224');
        rect(ctx, 0, 0, 720, 12, '#4a2e18');
        // the metal pass tray
        rect(ctx, 120, 10, 460, 90, '#8a9098'); rect(ctx, 130, 18, 440, 74, '#5a6068'); rect(ctx, 120, 10, 460, 6, '#c0c6cc');
        ctx.fillStyle = '#ffffff40'; ctx.font = 'bold 12px monospace'; ctx.fillText('PASS TRAY', 310, 88);
        // the dark green blotter
        rect(ctx, 20, 110, 680, 550, '#1e4a34'); rect(ctx, 26, 116, 668, 538, '#245a40');
        rect(ctx, 0, 670, 720, 144, '#5a381e');
    });
    paint('hud-bar', ctx => { rect(ctx, 0, 0, 720, 96, '#1a1410'); rect(ctx, 0, 90, 720, 6, '#3a2a1a'); });
    for (const [name, ink] of [['approve', '#18c840'], ['deny', '#e02828']] as const) {
        paint(`stamp-${name}`, ctx => {
            rect(ctx, 40, 0, 30, 60, '#8a5a30'); rect(ctx, 44, 0, 6, 60, '#a8784a');
            ctx.fillStyle = '#6a4020'; ctx.beginPath(); ctx.arc(55, 14, 22, 0, Math.PI * 2); ctx.fill();
            rect(ctx, 10, 60, 90, 22, '#504840'); rect(ctx, 6, 82, 98, 26, ink); rect(ctx, 6, 104, 98, 6, '#00000060');
            ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px monospace'; ctx.fillText(name === 'approve' ? 'APPROVED' : 'DENIED', name === 'approve' ? 20 : 30, 100);
        });
        paint(`pad-${name}`, ctx => { rect(ctx, 0, 6, 140, 50, '#303030'); rect(ctx, 8, 12, 124, 36, ink); rect(ctx, 8, 12, 124, 6, '#ffffff40'); });
    }
    paint('book-closed', ctx => {
        // AFA-style spiral book: celeste cover, white band, small gold shield (the loaded PNG wins when present)
        rect(ctx, 8, 8, 142, 102, '#00000050');
        rect(ctx, 10, 2, 140, 106, '#5eb3e0');
        rect(ctx, 10, 40, 140, 28, '#f4f7fb');
        for (let y = 10; y < 100; y += 16) { ctx.fillStyle = '#d0d6de'; ctx.beginPath(); ctx.arc(12, y, 5, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#e8c040';
        ctx.beginPath(); ctx.moveTo(70, 46); ctx.lineTo(90, 52); ctx.lineTo(90, 72); ctx.lineTo(80, 82); ctx.lineTo(70, 72); ctx.closePath(); ctx.fill();
    });
    paint('printer', ctx => {
        rect(ctx, 0, 0, 112, 64, '#4a4e56'); rect(ctx, 4, 4, 104, 8, '#7a7e86'); rect(ctx, 16, 46, 80, 8, '#101010');
        rect(ctx, 86, 18, 10, 10, '#e04040'); ctx.fillStyle = '#c0c4cc'; ctx.font = 'bold 9px monospace'; ctx.fillText('CITATIONS', 12, 34);
    });
    paint('radio', ctx => {
        rect(ctx, 0, 10, 100, 56, '#8a3a2a'); rect(ctx, 6, 16, 52, 44, '#d8c8a0');
        for (let y = 20; y < 58; y += 6) rect(ctx, 8, y, 48, 2, '#8a7a60');
        ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(80, 30, 9, 0, Math.PI * 2); ctx.arc(80, 52, 6, 0, Math.PI * 2); ctx.fill();
        rect(ctx, 70, 0, 3, 12, '#c0c0c0');
    });
    paint('lamp', ctx => {
        rect(ctx, 10, 104, 50, 14, '#a07a30'); rect(ctx, 30, 40, 8, 66, '#b08a3a');
        ctx.fillStyle = '#c89a40'; ctx.beginPath(); ctx.moveTo(20, 10); ctx.lineTo(80, 30); ctx.lineTo(70, 54); ctx.lineTo(16, 30); ctx.closePath(); ctx.fill();
        rect(ctx, 60, 40, 14, 10, '#fff0a0');
    });
    paint('lamp-glow', ctx => {
        const g = ctx.createRadialGradient(210, 210, 10, 210, 210, 210);
        g.addColorStop(0, '#ffe8a040'); g.addColorStop(1, '#ffe8a000');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 420, 420);
    });
    paint('banknote', ctx => {
        rect(ctx, 4, 4, 116, 56, '#00000050'); rect(ctx, 0, 0, 114, 54, '#5aa05a'); rect(ctx, 6, 6, 102, 42, '#8ad08a');
        ctx.fillStyle = '#2a6a2a'; ctx.beginPath(); ctx.arc(57, 27, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px monospace'; ctx.fillText('$', 52, 32);
    });
    paint('coin', ctx => { ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(14, 14, 12, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 3; ctx.stroke(); rect(ctx, 12, 8, 4, 12, '#b8860b'); });
    paint('warn', ctx => { ctx.fillStyle = '#e03030'; ctx.beginPath(); ctx.moveTo(15, 1); ctx.lineTo(29, 27); ctx.lineTo(1, 27); ctx.closePath(); ctx.fill(); rect(ctx, 13, 9, 4, 10, '#ffffff'); rect(ctx, 13, 21, 4, 4, '#ffffff'); });
    paint('clock', ctx => { ctx.fillStyle = '#f0f0e0'; ctx.beginPath(); ctx.arc(15, 15, 13, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#303030'; ctx.lineWidth = 3; ctx.stroke(); rect(ctx, 14, 6, 3, 10, '#303030'); rect(ctx, 14, 14, 8, 3, '#303030'); });
    paint('icon-rent', ctx => { ctx.strokeStyle = '#e8c040'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(16, 24, 10, 0, Math.PI * 2); ctx.stroke(); rect(ctx, 26, 22, 20, 5, '#e8c040'); rect(ctx, 38, 26, 4, 8, '#e8c040'); });
    paint('icon-food', ctx => { ctx.fillStyle = '#d8984a'; ctx.beginPath(); ctx.ellipse(24, 26, 20, 13, 0, 0, Math.PI * 2); ctx.fill(); for (const x of [14, 24, 34]) rect(ctx, x, 18, 3, 10, '#a06020'); });
    paint('icon-heat', ctx => {
        for (const x of [6, 18, 30]) rect(ctx, x, 22, 10, 22, '#b0b0b8');
        ctx.fillStyle = '#ff8a20'; ctx.beginPath(); ctx.moveTo(24, 2); ctx.quadraticCurveTo(40, 16, 24, 22); ctx.quadraticCurveTo(10, 16, 24, 2); ctx.fill();
    });
    paint('icon-medicine', ctx => { rect(ctx, 14, 8, 20, 8, '#e8e8e8'); rect(ctx, 10, 16, 28, 26, '#f0f0f0'); rect(ctx, 20, 22, 8, 16, '#d02828'); rect(ctx, 16, 26, 16, 8, '#d02828'); });
    const faces = { partner: { skin: 1, hair: 4, style: 1, mustache: false, glasses: false }, parent: { skin: 0, hair: 3, style: 0, mustache: false, glasses: true }, child: { skin: 1, hair: 1, style: 2, mustache: false, glasses: false } };
    for (const [m, face] of Object.entries(faces)) {
        paint(`portrait-${m}`, (ctx, i) => {
            const s = FAMILY_STATES[i];
            const bg = s === 'healthy' ? '#a8d8a0' : s === 'hungry' ? '#e8c890' : s === 'cold' ? '#a0c0e8' : s === 'sick' ? '#b8c890' : '#505050';
            rect(ctx, 0, 0, 150, 170, '#3a2a1a'); rect(ctx, 6, 6, 138, 158, bg);
            rect(ctx, 30, 120, 90, 44, s === 'lost' ? '#303030' : '#7a5a8a');
            drawFace(ctx, face, 75, 78, m === 'child' ? 5 : 6);
            if (s === 'cold') { rect(ctx, 22, 112, 106, 16, '#e0e0f0'); }
            if (s === 'sick') { rect(ctx, 40, 50, 70, 4, '#6a8a40'); }
            if (s === 'lost') { ctx.fillStyle = '#00000090'; ctx.fillRect(6, 6, 138, 158); ctx.strokeStyle = '#d0d0d0'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(60, 20); ctx.lineTo(90, 20); ctx.moveTo(75, 10); ctx.lineTo(75, 60); ctx.stroke(); }
        });
    }
    paint('arrow', ctx => { ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(14, 2); ctx.lineTo(34, 2); ctx.lineTo(34, 24); ctx.lineTo(46, 24); ctx.lineTo(24, 46); ctx.lineTo(2, 24); ctx.lineTo(14, 24); ctx.closePath(); ctx.fill(); ctx.stroke(); });
    paint('pad-cursor', ctx => { ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#000000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(30, 16); ctx.lineTo(16, 20); ctx.lineTo(10, 34); ctx.closePath(); ctx.fill(); ctx.stroke(); });
    paint('title-art', ctx => {
        // Night stadium in AFA celeste and white, no club colours (the loaded PNG wins when present)
        const sky = ctx.createLinearGradient(0, 0, 0, 760);
        sky.addColorStop(0, '#07182e'); sky.addColorStop(1, '#15345a');
        ctx.fillStyle = sky; ctx.fillRect(0, 0, 720, 760);
        for (let i = 0; i < 40; i++) rect(ctx, (i * 97) % 720, (i * 53) % 200, 2, 2, '#d8e6f8');
        rect(ctx, 0, 360, 720, 400, '#1a2a44');
        for (let x = 80; x < 640; x += 90) {
            rect(ctx, x, 310, 70, 14, '#74acdf'); rect(ctx, x, 324, 70, 14, '#f4f7fb'); rect(ctx, x, 338, 70, 14, '#74acdf');
        }
        ctx.fillStyle = '#74acdf';
        ctx.beginPath(); ctx.moveTo(340, 250); ctx.lineTo(400, 250); ctx.lineTo(400, 310); ctx.lineTo(370, 330); ctx.lineTo(340, 310); ctx.closePath(); ctx.fill();
        rect(ctx, 364, 258, 12, 56, '#f4f7fb');
        rect(ctx, 40, 520, 300, 200, '#3a5a38');
        rect(ctx, 0, 760, 720, 520, '#2a2a2c');
    });
    paint('newspaper', ctx => {
        rect(ctx, 8, 8, 660, 1000, '#00000060'); rect(ctx, 0, 0, 652, 992, '#ece6d4');
        rect(ctx, 20, 20, 612, 70, '#1a1a1a'); ctx.fillStyle = '#ece6d4'; ctx.font = 'bold 40px serif'; ctx.fillText('LA HINCHADA', 160, 70);
        for (let y = 560; y < 960; y += 22) { rect(ctx, 30, y, 280, 8, '#c8c0aa'); rect(ctx, 342, y, 280, 8, '#c8c0aa'); }
    });
    paint('ledger-paper', ctx => {
        rect(ctx, 8, 8, 680, 1180, '#00000060'); rect(ctx, 0, 0, 672, 1172, '#efe6cc');
        for (let y = 60; y < 1160; y += 32) rect(ctx, 20, y, 632, 1, '#c8b890');
        rect(ctx, 60, 0, 2, 1172, '#d08080');
    });
}
