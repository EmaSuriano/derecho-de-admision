import { game } from '../engine.js';
import assets from '../assets.json';
import { REAL_CLUBS } from '../config.js';
import { CAPACITY_TIERS, PICKABLE, capacityOf, clubData, fmtCapacity, tierOf, type ClubData } from '../clubs.js';
import { rivalOf } from '../days.js';
import { fitSize, lang, t } from '../i18n.js';
import { resetRun, savedClub } from '../run.js';
import { blit, hasSource } from '../artsrc.js';
import { MUSIC_LEVEL, playTheme } from '../sounds.js';

/**
 * Team select, after Start / How to Play: the clubs we have a crest and a stadium for, as a grid of crests (the Crypt skin). Tap, click, arrow keys
 * or the gamepad pick one: the panel below shows its stadium, capacity, province and day-8 derby; Confirm (or a second tap, Enter, gamepad A or Start)
 * starts the run with that club at home. The choice is saved with the game (run.ts chooseClub) so the next launch offers it first.
 */
let tutorialRun = false;

/** Open team select for a new run (a guided first shift or not). Without real clubs there is nothing to pick, so the run just starts. */
export function newGame(tutorial: boolean): void
{
    tutorialRun = tutorial;
    if (!REAL_CLUBS) { begin(tutorial, undefined); return; }
    game.scenes.go('teams');
}

let starting = false;
function begin(tutorial: boolean, club: string | undefined): void
{
    if (starting) return;
    starting = true;
    resetRun(tutorial, club);
    void game.assets.load(assets, { pack: 'game', baseURL: new URL('./', import.meta.url).href }).then(() => { starting = false; game.scenes.go('play'); });
}

const COLS = 4, CELL_W = 156, CELL_H = 92, GAP_X = 10, ROW_PITCH = 124, GRID_TOP = 172;

export const TeamSelect = {
    name: 'teams',
    enter(): void {
        starting = false;
        const W = game.screen.width, H = game.screen.height;
        playTheme(MUSIC_LEVEL.teams);   // same track as the title, no restart
        game.background.color('#120a0c');
        game.text(t('teams.title'), W / 2, 62, { size: fitSize(t('teams.title'), 600, 44, 24), font: 'mono-bold', color: '#f0d28a', stroke: { color: '#2a0c10', width: 6 } });
        game.text(t('teams.sub'), W / 2, 112, { size: fitSize(t('teams.sub'), 660, 20, 12), font: 'mono-bold', color: '#d8cdb0', stroke: { color: '#000000', width: 3 } });
        game.ui.button({ anchor: 'top-left', x: 16, y: 16, h: 56, icon: 'back', style: 'flat', onClick: () => game.scenes.go('title') });

        const es = lang() === 'es';
        const clubs = PICKABLE;
        let chosen = Math.max(0, clubs.findIndex(c => c.slug === savedClub()));
        const cells: ReturnType<typeof game.ui.button>[] = [];

        // the detail panel under the grid
        const panel = game.ui.panel({ anchor: 'top-left', x: 20, y: 922, w: W - 40, h: 224, style: 'panel', layout: { padding: 16, gap: 6, align: 'stretch', justify: 'center' } });
        const nameL = game.ui.label({ parent: panel, h: 50, text: ' ', style: 'heading' });
        const stadL = game.ui.label({ parent: panel, h: 28, text: ' ', style: 'label' });
        const capL = game.ui.label({ parent: panel, h: 28, text: ' ', style: 'label' });
        const rivL = game.ui.label({ parent: panel, h: 28, text: ' ', style: 'label' });
        const tierL = game.ui.label({ parent: panel, h: 28, text: ' ', style: 'label' });

        const show = (c: ClubData): void => {
            const st = c.stadium!;
            const rv = rivalOf(c.slug), tier = tierOf(c);
            nameL.ui.text = c.name;
            if (hasSource(`crest-${c.slug}`)) nameL.ui.icon = `club-${c.slug}`;
            stadL.ui.text = st.name;
            capL.ui.text = t('teams.capacity', { n: fmtCapacity(st.capacity, es), province: st.province });
            rivL.ui.text = t('teams.rival', { rival: clubData(rv.slug).name, tag: t(rv.kind === 'clasico' ? 'tag.clasico' : 'tag.caliente') });
            tierL.ui.text = t(`teams.${tier}`, { rent: CAPACITY_TIERS[tier].rent });
            void capacityOf;
        };
        const select = (i: number): void => {
            chosen = i;
            cells.forEach((b, k) => { b.ui.style = k === i ? 'warn' : 'flat'; });
            show(clubs[i]);
        };
        const confirm = (): void => begin(tutorialRun, clubs[chosen].slug);

        clubs.forEach((c, i) => {
            const col = i % COLS, row = Math.floor(i / COLS);
            const x = (W - (COLS * CELL_W + (COLS - 1) * GAP_X)) / 2 + col * (CELL_W + GAP_X), y = GRID_TOP + row * ROW_PITCH;
            const pic = `club-${c.slug}`;
            if (hasSource(`crest-${c.slug}`)) game.paint(pic, 96, 96, ctx => { ctx.imageSmoothingEnabled = false; blit(ctx, `crest-${c.slug}`, 0, 0, 96, 96); });
            const b = game.ui.button({ anchor: 'top-left', x, y, w: CELL_W, h: CELL_H, style: 'flat', icon: hasSource(`crest-${c.slug}`) ? pic : undefined, iconSize: 76,
                text: hasSource(`crest-${c.slug}`) ? undefined : c.name, onClick: () => { if (chosen === i && cells[i].ui.style === 'warn') confirm(); else select(i); } });
            cells.push(b);
            const label = game.text(c.name, x + CELL_W / 2, y + CELL_H + 17, { size: fitSize(c.name, CELL_W - 6, 15, 9), font: 'mono-bold', color: '#e8dcc0', stroke: { color: '#000000', width: 3 } });
            void label;
        });
        select(chosen);

        game.ui.button({ anchor: 'top-left', x: 20, y: 1156, w: W - 40, h: 92, text: t('teams.confirm'), style: 'good', icon: 'play', onClick: confirm });

        game.step('teams', () => {
            if (game.input.keyPressed('Escape')) game.scenes.go('title');
            const pad = game.input.gamepads[0];
            if (pad?.connected && pad.button('start')) confirm();
        });
        void H;
    },
};
