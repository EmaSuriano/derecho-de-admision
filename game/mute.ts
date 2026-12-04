import { game } from './engine.js';
import { t } from './i18n.js';

/** Sound on or off with one press, remembered next time. The master volume is applied first. */
export function applySavedMute(): void
{
    applyVolume();
    if (game.save.read('muted', false)) game.commands.mute();
}

export function setMuted(on: boolean): void
{
    if (on) game.commands.mute(); else game.commands.unmute();
    if (!on) applyVolume();   // in case unmute puts the master bus back at the engine default
    game.save.write('muted', on);
}

/** A Mute button in a menu: its icon follows the sound. `refresh` repaints it after the volume slider unmutes. */
export function muteToggle(spec: { parent?: ReturnType<typeof game.ui.window>; anchor?: 'center'; y?: number; h?: number }): { refresh(): void }
{
    const icon = (): 'sound-off' | 'sound-on' => game.sound.muted ? 'sound-off' : 'sound-on';
    const b = game.ui.button({ ...spec, h: spec.h ?? 72, text: t('btn.mute'), icon: icon(), onClick: () => { setMuted(!game.sound.muted); b.ui.icon = icon(); } });
    return { refresh: () => { b.ui.icon = icon(); } };
}

/** Keep the saved choice in step with the HUD's own sound button. */
export function trackMute(): void
{
    const saved = game.save.read('muted', false);
    if (saved !== game.sound.muted) game.save.write('muted', game.sound.muted);
}

// Master volume, 0-100. It scales only the master bus, so the music and sfx buses and every per-sound level (the theme
// ducked at the booth, crowd, radio, SFX) keep their mix. 100% is the loudness the game always had: the audio pack's
// default master gain of 0.25.
const BASE_MASTER = 0.25;
export const DEFAULT_VOLUME = 100;

export function volumeLevel(): number
{
    const v = Number(game.save.read('volume', DEFAULT_VOLUME));
    return Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : DEFAULT_VOLUME;
}

export function applyVolume(): void
{
    try { game.sound.volume('master', BASE_MASTER * volumeLevel() / 100); } catch { /* no master bus in a silent host */ }
}

/** Set the master volume 0-100, remembered. Raising it above 0 while muted unmutes. */
export function setVolume(level: number): void
{
    const v = Math.max(0, Math.min(100, Math.round(level)));
    game.save.write('volume', v);
    if (v > 0 && game.sound.muted) setMuted(false);
    applyVolume();
}

/** "Volumen 80%" and a 0-100 slider in one row. Mouse, touch, and arrows / D-pad when focused. */
export function volumeSlider(spec: { parent?: ReturnType<typeof game.ui.window>; anchor?: 'center'; y?: number; w?: number; h?: number }, mute?: { refresh(): void }): void
{
    const w = spec.w ?? 412, h = spec.h ?? 56;
    const row = game.ui.panel({ parent: spec.parent, anchor: spec.anchor, y: spec.y, w, h, style: { fill: '#0a1a3ab0', radius: 14, border: 0, bevel: 0, gloss: 0, shadow: 0 }, layout: { direction: 'row', padding: { left: 16, right: 16, top: 0, bottom: 0 }, gap: 14, align: 'center', justify: 'start' } });
    const text = (v: number): string => `${t('btn.volume')} ${v}%`;
    const label = game.ui.label({ parent: row, w: 170, h, text: text(volumeLevel()), style: { base: 'label', font: '20px Cinzel', textAlign: 'left', textColor: '#ffd34d' } });
    game.ui.slider({ parent: row, w: w - 216, h: 28, min: 0, max: 100, step: 5, value: volumeLevel(), onChange: (v: number) => {
        setVolume(v);
        label.ui.text = text(volumeLevel());
        mute?.refresh();
    } });
    row.ui.relayout();
}