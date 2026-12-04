import { game } from './engine.js';
import { t } from './i18n.js';

/** Sound on or off with one press, remembered next time. */
export function applySavedMute(): void
{
    if (game.save.read('muted', false)) game.commands.mute();
}

export function setMuted(on: boolean): void
{
    if (on) game.commands.mute(); else game.commands.unmute();
    game.save.write('muted', on);
}

/** A Mute button in a menu: its icon follows the sound. */
export function muteToggle(spec: { parent?: ReturnType<typeof game.ui.window>; anchor?: 'center'; y?: number; h?: number }): void
{
    const icon = (): 'sound-off' | 'sound-on' => game.sound.muted ? 'sound-off' : 'sound-on';
    const b = game.ui.button({ ...spec, h: spec.h ?? 72, text: t('btn.mute'), icon: icon(), onClick: () => { setMuted(!game.sound.muted); b.ui.icon = icon(); } });
}

/** Keep the saved choice in step with the HUD's own sound button. */
export function trackMute(): void
{
    const saved = game.save.read('muted', false);
    if (saved !== game.sound.muted) game.save.write('muted', game.sound.muted);
}
