// Art for the booth shop: an icon per upgrade, and the stamp that greys out a card the Estampita del Gauchito Gil cancelled.
// The photos and the termos are the Artist's 16-bit sprites (assets/art/perks, the same ones that stand in the booth); the photo is the 16-bit
// redraw of Ema's Leo Mattioli sticker, which she asked for. The estampita's icon is still drawn in code (its sprite is an animated strip).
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
    if (id === 'foto-mattioli' || id === 'foto-autografiada') return id === 'foto-mattioli' ? 'perk-photo-1' : 'perk-photo-2';
    if (id === 'termo-mate' || id === 'termo-mate-ii') return id === 'termo-mate' ? 'perk-termo-1' : 'perk-termo-2';
    const key = `up-${id}`;
    if (painted.has(key)) return key;
    painted.add(key);
    game.paint(key, S, S, ctx => {
        if (id === 'estampita-gauchito') {   // a prayer card: red, a halo, a figure in a red bandana
            ctx.fillStyle = '#e6d8b0'; ctx.fillRect(10, 4, 44, 56);
            ctx.fillStyle = '#b02020'; ctx.fillRect(13, 7, 38, 50);
            ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(32, 22, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#c8935a'; ctx.beginPath(); ctx.arc(32, 22, 7, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#7a1010'; ctx.fillRect(25, 16, 14, 4);
            ctx.fillStyle = '#e6d8b0'; ctx.fillRect(24, 32, 16, 20);
            ctx.fillStyle = '#ffd34d'; ctx.fillRect(31, 36, 2, 12); ctx.fillRect(28, 40, 8, 2);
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
