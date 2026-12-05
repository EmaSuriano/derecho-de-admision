import { game } from './engine.js';
import { chantKey, currentChant, pickChantForDay } from './chants.js';

/**
 * Every sound by name, from the Song composer's files (assets/audio/*.m4a, listed in manifest.json). A URL sound by name
 * is fetched and decoded in the preload, so `game.sound.play('stamp')` sounds at once. `theme` is music: it is an
 * `audio` item in assets.json (streamed) and plays with `game.sound.music('theme')` (see `playTheme`). `crowd` loops
 * seamlessly as the ambience (`game.sound.loop('crowd')`) and `roar` is a one-shot, never looped.
 *
 * URLs are absolute (beside game.js, /bundle/<id>/v<n>/). A relative URL would resolve against the play page and 404,
 * which is what broke v2. If a file fails to load or decode, the game still starts: playTheme and the SFX calls swallow
 * the error so a mute game is preferred to a stuck loading screen.
 *
 * The current theme is a louder AAC loop (~-14.6 LUFS, versus the old chiptune at -27.6), so the music-bus levels below
 * sit at full level on menus and drop to about half under the crowd at the booth. The file is already crossfaded, so it
 * loops with `loop: true` on the whole track (the engine streams it as an HTMLAudioElement; it has no loopStart).
 */
export const SFX = ['stamp', 'thud', 'paper', 'slide', 'rustle', 'buzz', 'print', 'coin', 'correct', 'question', 'select', 'radio', 'whistle', 'tick'] as const;
export const AMBIENCE = ['crowd', 'roar'] as const;

function audioURL(name: string): string
{
    const base = game.assets.baseURL || new URL('./', import.meta.url).href;
    return new URL(`assets/audio/${name}.m4a`, base.endsWith('/') ? base : base + '/').href;
}

export function defineSounds(): void
{
    const spec: Record<string, string> = {};
    for (const name of [...SFX, ...AMBIENCE]) spec[name] = audioURL(name);
    game.sound.defineAll(spec);
}

/**
 * The theme is background music for the whole game: it starts once (on Title, or at the first tap or key if the browser
 * held it back) and keeps going through team select, the shift, the ledger, the rulebook and the end screen. Each screen
 * sets how loud it sits on the music bus (`MUSIC_LEVEL`), so the same track is quiet under the crowd at the booth and
 * full on the menus. Never call `sound.music` again while it is playing: that would replace the element and restart it.
 */
export const MUSIC_LEVEL = { title: 1.0, teams: 1.0, booth: 0.55, ledger: 0.8, end: 0.8 } as const;
let themeOn = false;

/** Start the theme if it is not already playing, and set the music bus to `level`. A missing or undecodable theme is ignored so the game can still open, muted. */
export function playTheme(level: number = MUSIC_LEVEL.title): void
{
    try { game.sound.volume('music', level); } catch { /* music bus may be missing in a silent host */ }
    if (themeOn) return;
    try {
        game.sound.music('theme', { loop: true, volume: 1, fadeIn: 0.6 });
        themeOn = true;
    } catch {
        themeOn = false;   // try again the next time a screen asks (e.g. after the first gesture)
    }
}
/** Move the music bus (the theme keeps playing). */
export function setMusicLevel(level: number): void { try { game.sound.volume('music', level); } catch { /* ignore */ } }
export function stopTheme(): void { themeOn = false; try { game.sound.stopMusic({ fadeOut: 0.4 }); } catch { /* ignore */ } }

let chantOn = false;

/** Play the day's crowd chant as the booth music, or the theme if no chant is listed. */
export function playBoothMusic(): void
{
    const file = currentChant() ?? pickChantForDay();
    if (!file) {
        chantOn = false;
        playTheme(MUSIC_LEVEL.booth);
        return;
    }
    stopTheme();
    try {
        game.sound.volume('music', MUSIC_LEVEL.booth);
        game.sound.music(chantKey(file), { loop: true, volume: 1, fadeIn: 0.6 });
        chantOn = true;
    } catch {
        chantOn = false;
        playTheme(MUSIC_LEVEL.booth);   // a missing chant must not leave the booth silent of music
    }
}

/** Stop a day's chant so the next screen can start the theme again. No-op when the theme was left playing. */
export function endBoothMusic(): void
{
    if (!chantOn) return;
    chantOn = false;
    try { game.sound.stopMusic({ fadeOut: 0.4 }); } catch { /* ignore */ }
}
