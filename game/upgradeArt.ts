// Placeholder art for the booth shop, drawn in code (the Artist will replace it; see the PR's art requests):
// an icon per upgrade, and the stamp that greys out a card the Estampita del Gauchito Gil cancelled.
// To swap in real pictures: register `up-<id>` (64x64) in assets.json and upgradeIcon() returns it instead.
// The Leo Mattioli photo is a generic frame with an anonymous silhouette: it is NOT based on the real sticker.
import { game } from './engine.js';
import { lang } from './i18n.js';
import type { UpgradeId } from './upgrades-data.js';

const S = 64;
const painted = new Set<string>();

/** The name of the picture for an upgrade, for a button's `icon`. Engine icons stand in for the two older upgrades. */
export function upgradeIcon(id: UpgradeId): string
{
    if (id === 'faster-stamp') return 'lightning';
    if (id === 'desk-lamp') return 'sun';
    const key = `up-${id}`;
    if (painted.has(key)) return key;
    painted.add(key);
    game.paint(key, S, S, ctx => {
        const frame = (): void => {   // a wooden photo frame with a cream mat and an anonymous bust
            ctx.fillStyle = '#6b3f1d'; ctx.fillRect(6, 4, 52, 56);
            ctx.fillStyle = '#e9d9b0'; ctx.fillRect(11, 9, 42, 46);
            ctx.fillStyle = '#9fb3c8'; ctx.fillRect(14, 12, 36, 40);
            ctx.fillStyle = '#4a3a2a'; ctx.beginPath(); ctx.arc(32, 28, 8, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(32, 52, 15, 12, 0, Math.PI, 0); ctx.fill();
        };
        if (id === 'termo-mate' || id === 'termo-mate-ii') {
            const big = id === 'termo-mate-ii';
            ctx.fillStyle = '#c9ccd2'; ctx.fillRect(big ? 12 : 16, big ? 6 : 12, big ? 24 : 20, big ? 52 : 46);   // the thermos
            ctx.fillStyle = '#b02020'; ctx.fillRect(big ? 12 : 16, big ? 6 : 12, big ? 24 : 20, 8);
            ctx.fillStyle = '#8a8d94'; ctx.fillRect(big ? 17 : 20, big ? 24 : 26, 3, big ? 28 : 26);
            ctx.fillStyle = '#3a7a2a'; ctx.beginPath(); ctx.arc(46, 46, 11, 0, Math.PI * 2); ctx.fill();         // the mate gourd
            ctx.fillStyle = '#7ab04a'; ctx.beginPath(); ctx.ellipse(46, 38, 9, 3, 0, 0, Math.PI * 2); ctx.fill(); // the yerba
            ctx.fillStyle = '#d8d8d8'; ctx.fillRect(48, 22, 3, 18);                                              // the bombilla
            if (big) { ctx.fillStyle = '#ffd34d'; ctx.font = 'bold 13px monospace'; ctx.fillText('II', 50, 14); }
        } else if (id === 'estampita-gauchito') {   // a prayer card: red, a halo, a figure in a red bandana
            ctx.fillStyle = '#e6d8b0'; ctx.fillRect(10, 4, 44, 56);
            ctx.fillStyle = '#b02020'; ctx.fillRect(13, 7, 38, 50);
            ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(32, 22, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#c8935a'; ctx.beginPath(); ctx.arc(32, 22, 7, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#7a1010'; ctx.fillRect(25, 16, 14, 4);
            ctx.fillStyle = '#e6d8b0'; ctx.fillRect(24, 32, 16, 20);
            ctx.fillStyle = '#ffd34d'; ctx.fillRect(31, 36, 2, 12); ctx.fillRect(28, 40, 8, 2);
        } else {
            frame();
            if (id === 'foto-autografiada') {   // the signature
                ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2; ctx.beginPath();
                ctx.moveTo(16, 46); ctx.bezierCurveTo(22, 36, 26, 56, 32, 44); ctx.bezierCurveTo(38, 34, 42, 54, 50, 40); ctx.stroke();
            }
        }
    });
    return key;
}

/** "El Gauchito te cuidó" in a red-and-gold stamp, slanted over a cancelled card (ledger). */
export function paintSaveStamp(word: string): string
{
    const key = `up-save-stamp-${lang()}`;
    game.paint(key, 250, 84, ctx => {
        ctx.translate(125, 42); ctx.rotate(-0.1);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 4; ctx.strokeRect(-112, -28, 224, 56);
        ctx.lineWidth = 1.5; ctx.strokeRect(-106, -22, 212, 44);
        ctx.fillStyle = '#b8860b'; ctx.textAlign = 'center';
        let px = 20; ctx.font = `bold ${px}px monospace`;
        while (px > 9 && ctx.measureText(word).width > 196) { px -= 1; ctx.font = `bold ${px}px monospace`; }
        ctx.fillText(word, 0, 7);
    });
    return key;
}
