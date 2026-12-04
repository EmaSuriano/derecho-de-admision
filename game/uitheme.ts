// The "Crypt" interface skin, for every button, panel and menu: crimson stone with gold rims and carved Cinzel capitals.
// It is the crypt theme the engine's ui docs describe (a `phaser-ae-ui-theme`), built on the free `ui-texture-stone` pack
// (the graveyard slabs under the fill colour) and the Cinzel + Lora fonts from the engine's font catalogue. There is no
// ready-made `ui-skin-crypt` pack: this is that theme, written out in full so every role has a style.
import { game } from './engine.js';

const GOLD = '#c9a063', GOLD_LIGHT = '#f0d28a', INK = '#f6ead0', DEEP = '#120a0c';
const CINZEL = 'https://cdn.phaser.games/gameblocks/fonts/cinzel-1cb49499a639478df899.glb';
const LORA = 'https://cdn.phaser.games/gameblocks/fonts/lora-845bdcb0d939277009a3.glb';

/** A button in one colour of the crypt: stone under the fill, a gold rim with a thin ring inside it, carved capitals. */
const button = (fill: string, fillTo: string, glow: string): Record<string, unknown> => ({
    fill, fillTo, corner: 'cut', radius: 10, designHeight: 64,
    texture: 'stone', textureScale: 128, textureStrength: 0.55, textureMode: 'overlay',
    border: 3, borderColor: GOLD, ring: 1, ringInset: 6, ringColor: '#c9a06390',
    depth: 5, depthColor: '#0a0507', press: 4,
    shadow: 0.5, shadowY: 4, shadowBlur: 10, shadowColor: '#000000',
    font: 'bold 26px Cinzel', textColor: INK, textStroke: 3, textStrokeColor: DEEP, textCase: 'upper', letterSpacing: 1,
    hover: { shadow: 0.95, shadowColor: glow, shadowY: 0, shadowBlur: 16, borderColor: GOLD_LIGHT },
    pressed: { offsetY: 2 },
    disabled: { tint: '#00000080', textColor: '#a89c84' },
});

export const CRYPT_THEME = {
    format: 'phaser-ae-ui-theme', version: 1, name: 'crypt', font: '18px Lora',
    fonts: [{ family: 'Cinzel', url: CINZEL }, { family: 'Lora', url: LORA }],
    styles: {
        default: button('#5a1a22', '#240c10', '#c0392b'),
        good: button('#2f6a34', '#12301a', '#4ccf6a'),
        warn: button('#8a5a14', '#34200a', '#f0b040'),
        bad: button('#8a1c1c', '#300808', '#ff5a4a'),
        blue: button('#244a8a', '#0e1c3c', '#5a9aff'),
        flat: button('#45444a', '#1c1b1f', '#c9a063'),
        // the named colours of the skin set, so any button asking for one wears the crypt too
        green: button('#2f6a34', '#12301a', '#4ccf6a'), red: button('#8a1c1c', '#300808', '#ff5a4a'), orange: button('#8a5a14', '#34200a', '#f0b040'),
        yellow: button('#8a7414', '#342c0a', '#f0d040'), purple: button('#5a2a7a', '#20103a', '#b070f0'), pink: button('#8a2a5a', '#34102a', '#f070b0'),
        teal: button('#1f6a6a', '#0c2e2e', '#40d0d0'), grey: button('#45444a', '#1c1b1f', '#c9a063'), brown: button('#5a3a1c', '#24160a', '#c08040'),
        icon: { base: 'default', radius: 'pill', corner: 'round', ring: 0, border: 3 },
        dark: {
            fill: '#4a4850', fillTo: '#1e1d22', corner: 'cut', radius: 16, designHeight: 64,
            texture: 'stone', textureScale: 192, textureStrength: 0.8, textureMode: 'overlay',
            border: 4, borderColor: GOLD, ring: 1, ringInset: 8, ringColor: '#c9a06380', contentInset: 10,
            shadow: 0.7, shadowY: 8, shadowBlur: 24, shadowColor: '#000000',
        },
        panel: {
            fill: '#2c2a30', fillTo: '#141317', corner: 'cut', radius: 12,
            texture: 'stone', textureScale: 192, textureStrength: 0.7, textureMode: 'overlay',
            border: 3, borderColor: GOLD, ring: 1, ringInset: 6, ringColor: '#c9a06370',
        },
        title: {
            fill: '#5a1a22', fillTo: '#2a0c10', corner: 'cut', radius: 10,
            texture: 'stone', textureScale: 128, textureStrength: 0.55, textureMode: 'overlay',
            border: 2, borderColor: GOLD, font: 'bold 26px Cinzel', textColor: GOLD_LIGHT, textStroke: 3, textStrokeColor: DEEP,
            textCase: 'upper', letterSpacing: 2,
        },
        label: { textColor: INK, font: '18px Lora', textStroke: 2, textStrokeColor: DEEP },
        heading: { textColor: GOLD_LIGHT, font: 'bold 26px Cinzel', textStroke: 3, textStrokeColor: DEEP, textCase: 'upper', letterSpacing: 1, designHeight: 64 },
        track: { fill: '#160d10', fillTo: '#241418', radius: 'pill', border: 2, borderColor: GOLD, innerShadow: 0.6 },
        fill: { fill: '#c9a063', fillTo: '#7a5a2a', radius: 'pill' },
        knob: { fill: '#f0d28a', fillTo: '#a8803a', radius: 'pill', border: 2, borderColor: '#3a2410', depth: 2, shadow: 0.5, shadowY: 2, shadowBlur: 4, shadowColor: '#000000' },
        box: { fill: '#160d10', border: 2, borderColor: GOLD, corner: 'cut', radius: 5 },
        tick: { fill: GOLD_LIGHT },
        dot: { fill: GOLD_LIGHT },
        field: { fill: '#160d10', border: 2, borderColor: GOLD, corner: 'cut', radius: 6, textColor: INK, font: '18px Lora' },
        focus: { borderColor: GOLD_LIGHT },
        row: { fill: '#00000000', textColor: INK, font: '18px Lora' },
        rowSelected: { fill: '#5a1a22', textColor: GOLD_LIGHT, font: '18px Lora' },
    },
};

/** Define the crypt theme (loading its fonts) and make it the interface skin. Call before the first asset load. */
export async function useCrypt(): Promise<void>
{
    game.ui.theme = await game.ui.loadTheme(CRYPT_THEME as unknown as Parameters<typeof game.ui.loadTheme>[0]);
}
