// The game starts here. Files from assets.json load first, so any real art or sound there wins over the painted and
// synthesized placeholders by the same names; then the placeholders are made, the scenes registered and the title begins.
import './saveMigration.js';   // first: moves old save keys to the derecho-de-admision: prefix before anything reads them
import { game } from './engine.js';
import assets from './assets.json';
import { paintArt } from './art.js';
import { decodeSources } from './artsrc.js';
import { defineSounds } from './sounds.js';
import { addChantAssets } from './chants.js';
import { addDebugControls } from './debug.js';
import { applySavedMute } from './mute.js';
import { initLang } from './i18n.js';
import { chooseClub, savedClub } from './run.js';
import { useCrypt } from './uitheme.js';
import { Title } from './scenes/Title.js';
import { TeamSelect } from './scenes/TeamSelect.js';
import { Play } from './scenes/Play.js';
import { Ledger } from './scenes/Ledger.js';
import { End } from './scenes/End.js';
import { Pause } from './scenes/Pause.js';

await useCrypt();   // the Crypt interface skin: stone, gold rims, Cinzel capitals (uitheme.ts)
addChantAssets(assets);   // streamed crowd chants, if any are listed in chants.ts
// Files are fetched relative to game.js itself, not to the page: a published game runs in a page at /play/<id> while its
// files sit beside the bundle (/bundle/<id>/v<n>/), so a bare 'assets/...' would 404 there (the v2 'theme' failure).
const base = new URL('./', import.meta.url).href;
game.assets.baseURL = base;   // the sounds' URLs (defineSounds) use this one
await game.assets.load(assets, { pack: 'title', baseURL: base });
await game.assets.load(assets, { pack: 'game', baseURL: base });
await decodeSources();
paintArt();
defineSounds();

game.scenes.register(Title);
game.scenes.register(TeamSelect);
game.scenes.register(Play);
game.scenes.register(Ledger);
game.scenes.register(End);
game.scenes.register(Pause);
addDebugControls();

await game.start();
applySavedMute();
initLang();
chooseClub(savedClub());   // the club saved from the last game is at home from the start (team select offers it first)
game.scenes.go('title');
