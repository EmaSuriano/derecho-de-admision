// The papers, painted in code: each kind is one picture, painted again for every fan, with the rectangles of its
// fields so a tap can tell which field it landed on.
import { game } from './engine.js';
import { clubOf, colorsOf, formatDate, type Club } from './days.js';
import { fitSize, t, tk } from './i18n.js';
import { REAL_CLUBS, homeName, homeNow, stadiumName } from './config.js';
import { HAIRS, SKINS, type DocKind, type Face, type Fan } from './fans.js';
import { faceArt, hairArt } from './fanParts.js';
import { blit, blitCrop, blitRecolored, clubTinted, hasSource, originalOf } from './artsrc.js';
import { blitKit, blitQueueKit, kitOf, plainShirt } from './kits.js';

export type Rect = { x: number; y: number; w: number; h: number };
export type Field = Rect & { key: string };
export type Ctx = OffscreenCanvasRenderingContext2D;
type Place = 'sunny' | 'dusk' | 'rain';

export const DOC_SIZE: Record<DocKind, { w: number; h: number }> = {
    id: { w: 320, h: 200 }, ticket: { w: 320, h: 150 }, member: { w: 300, h: 170 },
    vip: { w: 300, h: 170 }, press: { w: 300, h: 190 }, vax: { w: 300, h: 160 }, notice: { w: 260, h: 184 },
};

const f = (key: string, x: number, y: number, w: number, h: number): Field => ({ key, x, y, w, h });
// Where each field's text sits on the Artist's blank cards (doc-*.png): the rectangle is what a tap lands on.
export const FIELDS: Record<DocKind, Field[]> = {
    id: [f('id:photo', 22, 58, 68, 96), f('id:name', 100, 50, 128, 26), f('id:birth', 100, 76, 128, 26), f('id:city', 100, 102, 128, 26),
        f('id:expiry', 100, 128, 84, 26), f('id:sex', 188, 128, 40, 26), f('id:badge', 100, 156, 84, 22)],
    ticket: [f('ticket:name', 108, 28, 164, 26), f('ticket:date', 108, 56, 76, 26), f('ticket:gate', 188, 56, 34, 26),
        f('ticket:section', 226, 56, 46, 26), f('ticket:crest', 34, 32, 64, 64), f('ticket:club', 28, 100, 78, 18)],
    member: [f('member:name', 134, 18, 150, 28), f('member:number', 134, 120, 76, 28), f('member:renewal', 212, 120, 74, 28),
        f('member:crest', 196, 50, 50, 62)],
    vip: [f('vip:name', 100, 48, 184, 24), f('vip:tier', 100, 74, 184, 24), f('vip:host', 100, 100, 184, 24)],
    press: [f('press:photo', 28, 60, 78, 82), f('press:name', 120, 52, 166, 26), f('press:outlet', 120, 82, 166, 26),
        f('press:date', 120, 112, 166, 26)],
    vax: [f('vax:name', 172, 10, 118, 22), f('vax:clinic', 22, 100, 200, 22), f('vax:date', 22, 124, 200, 22)],
    notice: [],   // the booth's own slip: nothing on it to question
};
/**
 * Where the stamp lands: on the ticket (centre, size), or, for a fan with no ticket (a VIP, the press, or a fan who forgot it),
 * on the rejection notice the booth printer drops once their papers are on the desk (Papers, Please style). Never on the DNI.
 */
export type StampKind = 'ticket' | 'notice';
export const STAMP_SPOT: Record<StampKind, { x: number; y: number; w: number; h: number }> = {
    ticket: { x: 190, y: 106, w: 130, h: 30 },
    notice: { x: 130, y: 160, w: 150, h: 30 },
};

/** The words at the top of each kind of paper, in the current language. */
export const docTitle = (kind: DocKind): string => tk(`doc.${kind}`);
const PAPER: Record<DocKind, string> = { id: '#deebfa', ticket: '#fbf1db', member: '#1754da', vip: '#f6d95c', press: '#f8f6f0', vax: '#d1eed2', notice: '#f4f1e8' };
const CAP_H = 11;

/** Is this colour light enough that white print on it would not read? */
export const isLight = (hex: string): boolean => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6; };
/** The club a membership pass belongs to: the crest printed on it ('home' is the followed club). */
const memberClub = (crest: string): Club => clubOf(crest);
/** Artist-blue for a Boca pass (or the fictional set); otherwise that club's own colour. */
const memberPaper = (crest: string): string => (!REAL_CLUBS || memberClub(crest).crest === 'boca' ? PAPER.member : memberClub(crest).a);


// ------------------------------------------------------------------ faces

/** A pixel face, `u` units a block, centred on cx, cy. */
export function drawFace(ctx: Ctx, face: Face, cx: number, cy: number, u: number): void
{
    const r = (x: number, y: number, w: number, h: number, c: string): void => { ctx.fillStyle = c; ctx.fillRect(cx + x * u, cy + y * u, w * u, h * u); };
    const skin = SKINS[face.skin] ?? SKINS[0], hair = HAIRS[face.hair] ?? HAIRS[0];
    r(-2, 6, 4, 3, skin);                         // neck
    if (face.style === 1) r(-7, -6, 14, 13, hair); // long hair behind
    if (face.style === 2) r(-8, -10, 16, 9, hair); // big curls
    r(-6, -7, 12, 14, skin);                      // head
    r(-7, -2, 1, 3, skin); r(6, -2, 1, 3, skin);  // ears
    if (face.style === 0) { r(-6, -8, 12, 3, hair); r(-6, -5, 2, 2, hair); }
    if (face.style === 1) { r(-6, -8, 12, 3, hair); r(-7, -6, 2, 9, hair); r(5, -6, 2, 9, hair); }
    if (face.style === 2) { r(-7, -8, 14, 3, hair); r(-8, -5, 2, 5, hair); r(6, -5, 2, 5, hair); }
    if (face.style === 3) { r(-6, -7, 12, 1, '#00000018'); }
    r(-4, -2, 2, 2, '#1a1410'); r(2, -2, 2, 2, '#1a1410');   // eyes
    r(-1, 0, 2, 2, '#00000030');                            // nose
    r(-2, 4, 4, 1, '#7a2a2a');                              // mouth
    if (face.mustache) r(-3, 2, 6, 1.5, hair);
    if (face.glasses) { r(-5, -3, 4, 3, '#101010'); r(1, -3, 4, 3, '#101010'); r(-1, -2, 2, 1, '#101010'); }
}

// ------------------------------------------------------------------ text helpers

const MONO = 0.6;   // a monospace letter is about 0.6 of its size wide
export function wrap(text: string, width: number, size: number): string[]
{
    const per = Math.max(4, Math.floor(width / (size * MONO)));
    const out: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (next.length > per && line) { out.push(line); line = word; } else line = next;
    }
    if (line) out.push(line);
    return out;
}

export function drawBadge(ctx: Ctx, x: number, y: number, w: number, h: number, clubId: string, alpha: number): void
{
    const club = clubOf(clubId);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (REAL_CLUBS && club.crest) {   // the real crest, from the 32 or 64 pixel picture (a plain striped shield when it did not load)
        const side = Math.max(w, h), name = side <= 34 ? `crest-s-${club.crest}` : `crest-${club.crest}`;
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        if (blit(ctx, name, x + w / 2 - side / 2, y + h / 2 - side / 2, side, side)) { ctx.restore(); return; }
    }
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h * 0.6); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h * 0.6); ctx.closePath();
    ctx.save(); ctx.clip();
    const a = club.a, b = club.b;
    const stripe = w / 5;
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? b : a; ctx.fillRect(x + i * stripe, y, stripe + 0.5, h); }
    ctx.restore();
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
}

// ------------------------------------------------------------------ the papers

export type DocLook = { faded: boolean; lamp: boolean; stamp: 'approved' | 'denied' | null; stampOn: StampKind; revealed: boolean; today?: number; reason?: string | null };   // today: the date the rejection notice prints; reason: the deny reason it prints (day 6+)

/** The Artist's face and hair parts for a face: `head` and `hairdo` are the part ids, with the old skin/style indexes as a fallback. */
const headOf = (face: Face): { head: string; hair: string } => ({
    head: faceArt(face.head ?? String((face.skin % 4) + 1)),
    hair: hairArt(face.hairdo ?? String((face.style % 4) + 1)),
});

/** A photo: the head and hair parts, cropped to the photo box (the crop is the same for every part, so they line up). */
function photo(ctx: Ctx, face: Face, x: number, y: number, w: number, h: number): void
{
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#9fb4c4'; ctx.fillRect(x, y, w, h);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
    const { head, hair } = headOf(face);
    // the crop keeps the box's shape: a tall box shows the head and shoulders, a wide one shows more of either side
    let sw = 144, sh = Math.min(230, 144 * h / w);
    if (w / h > 144 / 180) { sh = 180; sw = 180 * w / h; }
    const sx = 150 - sw / 2, sy = 14;
    const ok = blitCrop(ctx, head, sx, sy, sw, sh, x, y, w, h);
    if (ok) blitCrop(ctx, hair, sx, sy, sw, sh, x, y, w, h);
    else drawFace(ctx, face, x + w / 2, y + h * 0.5, Math.min(w, h) / 17);   // no art loaded: the stand-in face
    ctx.restore();
}

/** Text that shrinks to fit a width (never below `min` px). */
function put(ctx: Ctx, text: string, x: number, y: number, maxW: number, size: number, ink: string, min = 8, align: CanvasTextAlign = 'left'): void
{
    let px = size;
    ctx.font = `bold ${px}px monospace`;
    while (px > min && ctx.measureText(text).width > maxW) { px -= 0.5; ctx.font = `bold ${px}px monospace`; }
    ctx.fillStyle = ink; ctx.textAlign = align; ctx.fillText(text, x, y); ctx.textAlign = 'left';
}
const cap = (ctx: Ctx, text: string, x: number, y: number, ink = '#00000090'): void => { ctx.fillStyle = ink; ctx.font = 'bold 8px monospace'; ctx.fillText(text, x, y); };
/** A dark plate under a title so it reads on a busy band of the card. */
const plate = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

/** Wipe a patch of the card (the Artist's ghost handwriting) with the card's own paper colour so the real text reads. */
const wipe = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

/** Paint one paper of this fan as the picture `paper-<kind>`: the Artist's blank card, then this fan's text over it. */
export function paintDoc(kind: DocKind, fan: Fan, look: DocLook): void
{
    const { w, h } = DOC_SIZE[kind];
    const p = fan.papers;
    const fade = look.faded && !look.lamp;
    const ink = fade ? '#2a2a3a88' : '#1c1c26';
    const gold = fade ? '#3a2204a0' : '#2e1a04';
    game.paint(`paper-${kind}`, w, h, ctx => {
        ctx.imageSmoothingEnabled = false;
        // A membership pass is painted from the Artist's original, in the colours of the club printed on it,
        // not the globally home-tinted doc-member (artsrc.ts tintHomeArt), which is only for the followed club.
        const memberSrc = kind === 'member' && REAL_CLUBS ? (memberClub(p.member.crest).crest === 'boca' ? originalOf('doc-member') : (clubTinted('doc-member', memberClub(p.member.crest).a, memberClub(p.member.crest).b) ?? originalOf('doc-member'))) : undefined;
        if (memberSrc) ctx.drawImage(memberSrc, 0, 0, w, h);
        else if (!blit(ctx, `doc-${kind}`, 0, 0, w, h)) {   // no card art loaded: a plain stand-in
            ctx.fillStyle = kind === 'member' ? memberPaper(p.member.crest) : PAPER[kind]; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#00000080'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, w - 2, h - 2);
        }
        const fl = (key: string): Field => FIELDS[kind].find(x => x.key === key) ?? FIELDS[kind][0];
        const paper = kind === 'member' ? memberPaper(p.member.crest) : PAPER[kind];
        const memberLight = kind === 'member' && paper !== PAPER.member && isLight(paper);
        const capInk = kind === 'member' ? (memberLight ? '#30303a' : '#c8d8f0') : kind === 'vip' ? '#3a2204' : '#40404a';
        const valInk = kind === 'member' ? (memberLight ? '#101018' : '#ffffff') : kind === 'vip' ? gold : ink;
        /** A captioned value in a field: a patch over the card's ghost caption, the caption, then the value in the box below. */
        /** A date field printed faint (fans.ts Fan.faint): barely there until the player picks it, a little more under the Desk Lamp. */
        const faintness = (key: string): number => fan.faint === key && !fan.squinted ? (look.lamp ? 0.5 : 0.16) : 1;
        const slot = (key: string, name: string, value: string, size = 12, patch = true): void => {
            const r = fl(key);
            if (patch) wipe(ctx, r.x - 1, r.y - 3, r.w + 2, CAP_H + 2, paper);
            cap(ctx, name, r.x + 2, r.y + 7, capInk);
            ctx.save(); ctx.globalAlpha = faintness(key);
            put(ctx, value, r.x + 3, r.y + r.h - 4, r.w - 6, size, valInk, 8);
            ctx.restore();
        };
        /** A row with its caption on the left and its value after it, on a rule drawn in code. */
        const row = (key: string, name: string, value: string, labelW: number, size = 11): void => {
            const r = fl(key);
            cap(ctx, name, r.x + 4, r.y + r.h - 3, capInk);
            ctx.save(); ctx.globalAlpha = faintness(key);
            put(ctx, value, r.x + labelW, r.y + r.h - 3, r.w - labelW - 4, size, valInk, 8);
            ctx.restore();
            ctx.fillStyle = kind === 'vip' ? '#5a3a0a' : '#40505a'; ctx.fillRect(r.x + 2, r.y + r.h - 1, r.w - 4, 1);
        };
        /** The APPROVED / DENIED mark, tilted a little, in its reserved empty spot. */
        const stampMark = (): void => {
            if (!look.stamp || look.stampOn !== kind) return;
            const sp = STAMP_SPOT[look.stampOn];
            ctx.save();
            ctx.translate(sp.x, sp.y); ctx.rotate(-0.1);
            const c = look.stamp === 'approved' ? '#128a2c' : '#c81818';
            ctx.fillStyle = '#ffffffb0'; ctx.fillRect(-sp.w / 2, -sp.h / 2, sp.w, sp.h);
            ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.strokeRect(-sp.w / 2, -sp.h / 2, sp.w, sp.h);
            ctx.fillStyle = c;
            const word = t(look.stamp === 'approved' ? 'stamp.approved' : 'stamp.denied');
            ctx.font = `bold ${fitSize(word, sp.w - 10, 20, 11)}px monospace`; ctx.textAlign = 'center'; ctx.fillText(word, 0, 7); ctx.textAlign = 'left';
            ctx.restore();
        };
        if (kind === 'id') {
            put(ctx, docTitle('id'), 28, 33, 232, 13, '#ffffff', 8);
            photo(ctx, p.id.photo, 26, 61, 62, 90);
            wipe(ctx, 98, 46, 132, 134, paper); wipe(ctx, 238, 156, 56, 22, paper);
            slot('id:name', t('cap.name'), p.id.name.toUpperCase(), 14, false);
            slot('id:birth', t('cap.born'), formatDate(p.id.birth), 14, false);
            slot('id:city', t('cap.city'), p.id.city, 14, false);
            slot('id:expiry', t('cap.expires'), formatDate(p.id.expiry), 14, false);
            slot('id:sex', t('cap.sex'), p.id.sex, 14, false);
            const faint = p.id.faint && !look.revealed ? (look.lamp ? 0.5 : 0.14) : 1;
            drawBadge(ctx, 102, 158, 19, 18, p.id.badge, faint);
            ctx.save(); ctx.globalAlpha = faint; put(ctx, clubOf(p.id.badge).name, 126, 172, 60, 12, '#202020', 7); ctx.restore();
            stampMark();
        } else if (kind === 'ticket') {
            const bandInk = homeNow.slug !== 'boca' && REAL_CLUBS && isLight(clubOf('home').a) ? '#1c1c26' : '#ffffff';
            put(ctx, docTitle('ticket'), 12, 15, 232, 11, bandInk, 7);
            if (p.ticket.away) put(ctx, t('ticket.away'), 306, 15, 70, 10, bandInk, 7, 'right');   // an away-sector ticket
            wipe(ctx, 104, 24, 172, 100, paper);
            wipe(ctx, 26, 30, 80, 94, paper);   // the card's baked Boca crest comes off; the home club's goes on (a forged ticket carries another club's)
            drawBadge(ctx, 34, 32, 64, 64, p.ticket.crest, 1);
            put(ctx, clubOf(p.ticket.club).name, 67, 112, 76, 10, '#2a2a34', 6, 'center');   // the club line: which side the holder supports
            slot('ticket:name', t('cap.holder'), p.ticket.name.toUpperCase(), 15, false);
            slot('ticket:date', t('cap.match'), formatDate(p.ticket.date), 14, false);
            slot('ticket:gate', t('cap.gate'), p.ticket.gate, 18, false);
            slot('ticket:section', t('cap.section'), p.ticket.section, 14, false);
            stampMark();
        } else if (kind === 'member') {
            put(ctx, docTitle('member'), 34, 17, 100, 10, memberLight ? '#101018' : '#ffffff', 7);
            photo(ctx, fan.face, 40, 31, 80, 102);
            wipe(ctx, 136, 14, 146, 36, paper); wipe(ctx, 128, 114, 154, 38, paper);
            slot('member:name', t('cap.member'), p.member.name.toUpperCase(), 14, false);
            slot('member:number', t('cap.number'), p.member.number, 13, false);
            slot('member:renewal', t('cap.renew'), formatDate(p.member.renewal), 13, false);
            // the art bakes Boca's crest; keep it on a Boca pass, otherwise cover it and draw the club this pass claims
            if (REAL_CLUBS && memberClub(p.member.crest).crest !== 'boca') {
                if (memberSrc) ctx.drawImage(memberSrc, 176, 46, 4, 70, 190, 46, 62, 70);
                else blitCrop(ctx, 'doc-member', 176, 46, 4, 70, 190, 46, 62, 70);
                drawBadge(ctx, 201, 57, 40, 48, p.member.crest, 1);
                put(ctx, memberClub(p.member.crest).name, 221, 114, 58, 8, memberLight ? '#101018' : '#ffffff', 6, 'center');
            }
        } else if (kind === 'notice') {   // the booth printer's slip: a dark band with the title, the fan's name and today's date, room for the stamp
            ctx.fillStyle = '#3a3a44'; ctx.fillRect(0, 0, w, 26);
            ctx.fillStyle = '#00000030'; for (let x = 4; x < w; x += 10) ctx.fillRect(x, h - 3, 5, 2);   // the tear-off edge
            put(ctx, docTitle('notice'), w / 2, 18, w - 16, 13, '#ffffff', 8, 'center');
            cap(ctx, t('notice.name'), 14, 44, '#40404a');
            put(ctx, fan.name.toUpperCase(), 14, 62, w - 28, 14, ink, 8);
            ctx.fillStyle = '#40505a'; ctx.fillRect(12, 66, w - 24, 1);
            cap(ctx, t('notice.date'), 14, 82, '#40404a');
            put(ctx, look.today != null ? formatDate(look.today) : '', 14, 100, w - 28, 14, ink, 8);
            ctx.fillStyle = '#40505a'; ctx.fillRect(12, 104, w - 24, 1);
            // the deny reason, from day 6: printed once the player picks it
            cap(ctx, t('notice.reason'), 14, 120, '#40404a');
            put(ctx, look.reason ? look.reason.toUpperCase() : '', 14, 138, w - 28, 12, '#8a1010', 7);
            ctx.fillStyle = '#40505a'; ctx.fillRect(12, 142, w - 24, 1);
            stampMark();
        } else if (kind === 'vip') {
            put(ctx, docTitle('vip'), 16, 31, 108, 13, '#f0c850', 8);
            photo(ctx, fan.face, 32, 62, 56, 62);
            row('vip:name', t('cap.guest'), p.vip.name.toUpperCase(), 52, 13);
            row('vip:tier', t('cap.access'), tk(`tier.${p.vip.tier}`), 52, 13);
            row('vip:host', t('cap.host'), p.vip.host, 52, 13);
        } else if (kind === 'press') {
            put(ctx, docTitle('press'), 14, 32, 106, 12, '#ffffff', 8);
            photo(ctx, p.press.photo, 29, 62, 76, 78);
            wipe(ctx, 118, 50, 168, 90, paper);
            slot('press:name', t('cap.reporter'), p.press.name.toUpperCase(), 14, false);
            slot('press:outlet', t('cap.outlet'), p.press.outlet, 14, false);
            slot('press:date', t('cap.valid'), formatDate(p.press.date), 14, false);
        } else {
            put(ctx, docTitle('vax'), 14, 25, 112, 11, '#e8f8d8', 7);
            const r = fl('vax:name');
            put(ctx, p.vax.name.toUpperCase(), r.x + 2, 25, r.w - 4, 12, '#ffffff', 7);
            wipe(ctx, 20, 48, 270, 48, paper); wipe(ctx, 20, 98, 206, 50, paper);
            row('vax:clinic', t('cap.clinic'), p.vax.clinic, 52, 12);
            row('vax:date', t('cap.dose'), formatDate(p.vax.date), 66, 12);
            ctx.strokeStyle = '#2a8a3a'; ctx.lineWidth = 2;
            for (const by of [54, 68, 82]) {
                ctx.beginPath(); ctx.moveTo(30, by + 4); ctx.lineTo(34, by + 8); ctx.lineTo(41, by + 1); ctx.stroke();
                ctx.fillStyle = '#6aa07a'; ctx.fillRect(48, by + 7, 190, 1);
            }
        }
    });
}

// ------------------------------------------------------------------ the fan

export const FAN_SIZE = { w: 300, h: 320 };

/** Paint the fan at the window as the picture `fan`: body, then face, then hair (the Artist's parts share one anchor). */
export function paintFan(fan: Fan): void
{
    const { w, h } = FAN_SIZE;
    game.paint('fan', w, h, ctx => {
        ctx.imageSmoothingEnabled = false;
        const away = fan.jersey === 'away' ? clubOf(fan.club) : null;
        const bodyName = fan.jersey === 'home' || fan.jersey === 'away' ? 'fan-body-home' : fan.jersey === 'suit' ? 'fan-body-vip' : 'fan-body-press';
        const kit = fan.jersey === 'home' || fan.jersey === 'away' ? kitOf(fan.jersey === 'home' ? 'home' : fan.club) : null;
        const plain = fan.jersey === 'home' && plainShirt(fan.name);
        let drawn = false;
        if (kit) drawn = blitKit(ctx, kit, plain);   // the real kit pattern on the home body's shape
        else if (away) drawn = blitRecolored(ctx, 'fan-body-rival', 0, 0, away.a);   // fiction: the away body's sash, in that club's colour
        if (!drawn) drawn = blit(ctx, bodyName, 0, 0, w, h);
        const chest = (club: Club | null, x: number): void => {   // the little crest on the shirt: the home club's, or the away club's, over the one baked into the art
            if (!REAL_CLUBS || !club?.crest) return;
            ctx.imageSmoothingEnabled = false;
            blit(ctx, `crest-s-${club.crest}`, x - 15, 205, 30, 30);
        };
        if (drawn && fan.jersey === 'home') chest(clubOf('home'), 198);
        if (drawn && away) chest(away, 198);   // the home body's crest sits on the wearer's left chest
        if (!drawn) {   // no art loaded: the old painted stand-in
            ctx.fillStyle = away?.a ?? clubOf('home').a; ctx.fillRect(w / 2 - 110, 190, 220, 130);
            drawFace(ctx, fan.face, w / 2, 100, 9);
        } else {
            const { head, hair } = headOf(fan.face);
            blit(ctx, head, 0, 0, w, h); blit(ctx, hair, 0, 0, w, h);
        }
        if (fan.type === 'bribe') {   // a nervous sweat
            ctx.fillStyle = '#9ad8ff'; ctx.fillRect(214, 70, 8, 12); ctx.fillRect(80, 92, 6, 10);
        }
        for (const extra of fanExtras) extra(ctx, fan);
    });
}
/** Drawn over a fan at the window after the body and head (capoArt.ts adds the muchachos' tells here). */
export const fanExtras: ((ctx: Ctx, fan: Fan) => void)[] = [];

// ------------------------------------------------------------------ speech, citations, rulebook

export const BUBBLE_SIZE = { w: 460, h: 112 };
export const QUEUE_BUBBLE_SIZE = { w: 340, h: 100 };
export type BubbleTone = 'fan' | 'caught' | 'radio' | 'queue';
export type BubblePaint = { text: string; lines: string[]; size: number; fits: boolean; texture: string };

/** Paint a speech bubble, shrinking the type so the whole line fits (up to four rows, never below 11px). */
export function paintBubble(text: string, tone: BubbleTone = 'fan', texture = 'speech', box = BUBBLE_SIZE): BubblePaint
{
    const { w, h } = box;
    const inner = Math.max(80, w - 68);
    let size = 17;
    let lines = wrap(text, inner, size);
    while ((lines.length > 3 || lines.some(l => l.length * size * MONO > inner + 1)) && size > 11) {
        size -= 1;
        lines = wrap(text, inner, size);
    }
    const shown = lines.slice(0, 4);
    const allFit = lines.length <= 4;
    const startY = shown.length <= 2 ? 36 : shown.length === 3 ? 30 : 24;
    const gap = shown.length <= 3 ? 21 : 18;
    const tint = tone === 'caught' ? '#ffd86a' : tone === 'radio' ? '#9ac8f0' : tone === 'queue' ? '#c8e8a0' : '';
    game.paint(texture, w, h, ctx => {
        ctx.imageSmoothingEnabled = false;
        if (!blit(ctx, 'bubble', 0, 0, w, h)) { ctx.fillStyle = '#1a1a1a'; ctx.fillRect(4, 4, w - 8, h - 28); ctx.fillStyle = '#fbfbf2'; ctx.fillRect(8, 8, w - 16, h - 36); }
        if (tint) {   // a tint over the bubble's own pixels: caught is warm yellow, radio is cool blue, queue is terrace green
            ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = 0.5;
            ctx.fillStyle = tint; ctx.fillRect(0, 0, w, h);
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
        ctx.fillStyle = '#1a1a1a'; ctx.font = `bold ${size}px monospace`;
        shown.forEach((l, i) => ctx.fillText(l, 36, startY + i * gap));
    });
    return { text, lines: shown, size, fits: allFit, texture };
}

export const SLIP_SIZE = { w: 200, h: 230 };
export function paintSlip(missed: string, status: string): void
{
    const { w, h } = SLIP_SIZE;
    const lines = wrap(missed, 156, 13);
    game.paint('slip', w, h, ctx => {
        ctx.imageSmoothingEnabled = false;
        if (!blit(ctx, 'citation', 0, 0, w, h)) { ctx.fillStyle = '#ffd0dc'; ctx.fillRect(0, 0, w, h); }
        // the card's big baked warning triangle and its ghost lines sit behind any text: lift them off, keep the triangle as a small icon
        const PAPER_C = '#f8f6f0';
        ctx.fillStyle = PAPER_C; ctx.fillRect(22, 56, 160, 150);
        blitCrop(ctx, 'citation', 26, 60, 148, 92, 22, 58, 44, 27);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff'; ctx.font = `bold ${fitSize(t('slip.title'), 172, 17, 10)}px monospace`; ctx.fillText(t('slip.title'), 14, 46);
        ctx.fillStyle = '#1a1a1a'; ctx.font = 'bold 13px monospace';
        lines.slice(0, 5).forEach((l, i) => ctx.fillText(l, 22, 104 + i * 19));
        ctx.fillStyle = '#a0143c'; ctx.font = 'bold 12px monospace';
        const sy = 104 + Math.min(lines.length, 5) * 19 + 6;
        wrap(status, 160, 12).slice(0, 3).forEach((l, i) => ctx.fillText(l, 22, sy + i * 16));
    });
}

export const BOOK_SIZE = { w: 360, h: 540 };
export const TAB_W = 44, TAB_H = 40;
/** The open book is painted at this many pixels per unit: 360x540 at 2x is taller than the engine's own-texture limit (1024), and such a painting is not repainted when a tab turns. */
export const BOOK_RES = 1.8;
export type RuleRect = Rect & { key: string; lh?: number };   // lh: the line height the page was laid out with

/** The open rulebook on one tab: its tabs, the tab's title, and each rule's text with its rectangle. */
export const FIXTURE_TOP = TAB_H + 52, FIXTURE_H = 64;
export const RULES_TOP = FIXTURE_TOP + FIXTURE_H + 20;
export type Fixture = { opponent: string; date: number; ban: boolean; derby: boolean; venue: string; tag: string | null };   // venue: the home stadium and province; tag: 'CLÁSICO' / 'PARTIDO CALIENTE' on the derby

export function layoutRules(rules: { key: string; text: string }[]): RuleRect[]
{
    // a long page (the day-3 clarifications on tab 1) packs its lines a little tighter so it stays above the hint line
    const lay = (lh: number, pad: number, gap: number): RuleRect[] => {
        const out: RuleRect[] = [];
        let y = RULES_TOP;
        for (const r of rules) {
            const lines = wrap(r.text, BOOK_SIZE.w - 56, 15);
            const hgt = lines.length * lh + pad;
            out.push({ key: r.key, x: 18, y: y - 6, w: BOOK_SIZE.w - 36, h: hgt, lh });
            y += hgt + gap;
        }
        return out;
    };
    const roomy = lay(20, 12, 10);
    const last = roomy[roomy.length - 1];
    return !last || last.y + last.h <= BOOK_SIZE.h - 36 ? roomy : lay(18, 8, 5);
}

export function paintBook(tabs: { title: string; color: string }[], open: number, title: string, rules: { key: string; text: string }[], fixture: Fixture): void
{
    const { w, h } = BOOK_SIZE;
    const rects = layoutRules(rules);
    game.paint('rulebook-open', w, h, ctx => {
        ctx.imageSmoothingEnabled = false;
        // the Artist's page is the cover and binding; a cream sheet over it keeps the lined paper from fighting the rule text
        if (!blit(ctx, 'rulebook', 0, 0, w, h)) { ctx.fillStyle = '#00000060'; ctx.fillRect(6, TAB_H + 4, w - 6, h - TAB_H - 4); }
        tabs.forEach((t, i) => {
            ctx.fillStyle = t.color; ctx.fillRect(4 + i * TAB_W, i === open ? 0 : 8, TAB_W - 4, TAB_H);
            ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2; ctx.strokeRect(5 + i * TAB_W, (i === open ? 0 : 8) + 1, TAB_W - 6, TAB_H - 2);
            ctx.fillStyle = '#1a1a1a'; ctx.font = 'bold 15px monospace'; ctx.fillText(String(i + 1), 18 + i * TAB_W, 28);
        });
        ctx.fillStyle = '#f4ecd2'; ctx.fillRect(12, TAB_H, w - 24, h - TAB_H - 14);
        ctx.fillStyle = tabs[open]?.color ?? '#e8d26a'; ctx.fillRect(12, TAB_H, w - 24, 44);
        ctx.fillStyle = '#1a1a1a'; ctx.font = 'bold 18px monospace'; ctx.fillText(title, 20, TAB_H + 29);
        // the fixture card, at the top of every page
        const op = clubOf(fixture.opponent);
        ctx.fillStyle = '#00000050'; ctx.fillRect(20, FIXTURE_TOP + 3, w - 40, FIXTURE_H);
        ctx.fillStyle = '#1e2a3a'; ctx.fillRect(18, FIXTURE_TOP, w - 40, FIXTURE_H);
        ctx.strokeStyle = fixture.derby ? '#f0c040' : '#8aa0c0'; ctx.lineWidth = 2; ctx.strokeRect(19, FIXTURE_TOP + 1, w - 42, FIXTURE_H - 2);
        drawBadge(ctx, 30, FIXTURE_TOP + 6, 24, 26, 'home', 1);
        drawBadge(ctx, w - 70, FIXTURE_TOP + 6, 24, 26, op.id, 1);
        ctx.fillStyle = '#ffffff';
        const vs = `${homeName()} vs ${op.name}`;
        ctx.font = `bold ${fitSize(vs, w - 140, 14, 8)}px monospace`;
        ctx.fillText(vs, 62, FIXTURE_TOP + 22);
        const venue = fixture.tag ? `${fixture.tag} · ${fixture.venue}` : fixture.venue;
        ctx.fillStyle = fixture.tag ? '#f0c040' : '#c8d4e8';
        ctx.font = `bold ${fitSize(venue, w - 56, 10, 7)}px monospace`;
        ctx.fillText(venue, 28, FIXTURE_TOP + 38);
        ctx.fillStyle = fixture.ban ? '#ff9a8a' : '#a8b8d0';
        const banLine = fixture.ban ? t(fixture.derby ? 'book.banDerby' : 'book.ban', { opp: op.name, colors: colorsOf(op) }) : t('book.noban', { date: formatDate(fixture.date) });
        ctx.font = `bold ${fitSize(banLine, w - 56, 10, 7)}px monospace`;
        ctx.fillText(banLine, 28, FIXTURE_TOP + 54);
        rules.forEach((r, i) => {
            const rc = rects[i];
            ctx.fillStyle = '#00000012'; ctx.fillRect(rc.x, rc.y, rc.w, rc.h);
            ctx.fillStyle = '#1a1a1a'; ctx.font = 'bold 15px monospace';
            const lh = rc.lh ?? 20;
            wrap(r.text, w - 56, 15).forEach((l, j) => ctx.fillText(l, rc.x + 10, rc.y + (lh === 20 ? 22 : 19) + j * lh));
        });
        ctx.fillStyle = '#00000090'; ctx.font = 'bold 11px monospace';
        ctx.fillText(t('book.hint'), 18, h - 22);
    }, { res: BOOK_RES });   // kept under the engine's own-texture size: a bigger painting cannot be repainted in place, so the tabs would not turn
}

// ------------------------------------------------------------------ the stadium through the window
/**
 * Paint the view (sunny / dusk / rain) for the home club: its colours (artsrc.ts tint), its crest on the stand where the Artist drew Boca's,
 * and a banner with the stadium's name. Returns the picture's name (the plain view when the source did not load).
 */
export function paintView(place: 'sunny' | 'dusk' | 'rain'): string
{
    const src = `view-${place}`;
    if (!hasSource(src)) return src;
    const out = `view-${place}-club`;
    const real = REAL_CLUBS, club = clubOf('home');
    game.paint(out, 600, 360, ctx => {
        ctx.imageSmoothingEnabled = false;
        blit(ctx, src, 0, 0, 600, 360);
        if (real && homeNow.slug !== 'boca' && club.crest) {
            blitCrop(ctx, src, 102, 99, 141, 141, 246, 99, 141, 141);   // the stand's own seats over Boca's crest
            blit(ctx, `crest-${club.crest}`, 267, 123, 96, 96);
        }
        if (real) {   // the banner on the stand: the stadium's name
            const name = stadiumName();
            const size = fitSize(name, 176, 13, 8), tw = Math.min(190, name.length * size * 0.62 + 18);
            ctx.fillStyle = '#000000a0'; ctx.fillRect(34, 58, tw + 4, 26);
            ctx.fillStyle = '#140a0c'; ctx.fillRect(32, 56, tw + 4, 26);
            ctx.strokeStyle = '#c9a063'; ctx.lineWidth = 2; ctx.strokeRect(33, 57, tw + 2, 24);
            ctx.fillStyle = '#f0d28a'; ctx.font = `bold ${size}px monospace`; ctx.textAlign = 'center'; ctx.fillText(name, 32 + (tw + 4) / 2, 74); ctx.textAlign = 'left';
        }
    });
    return out;
}

/** The line of fans outside the window, in the home club's kit: a 4-frame strip (60x110 each). Returns the picture's name. */
export function paintQueue(): string
{
    if (!hasSource('queue-fan')) return 'queue-fan';
    const kit = kitOf('home');
    // Each frame is one fan (60x110). Painting the whole 240-wide strip as the frame size made every
    // sprite 4 fans wide, so the leftmost fan was drawn on the booth wall outside the window frame.
    game.paint('queue-fan-club', 60, 110, (ctx, i) => {
        ctx.imageSmoothingEnabled = false;
        if (kit) {
            const sheet = new OffscreenCanvas(240, 110);
            const sc = sheet.getContext('2d')!;
            if (blitQueueKit(sc, kit)) { ctx.drawImage(sheet, i * 60, 0, 60, 110, 0, 0, 60, 110); return; }
        }
        blitCrop(ctx, 'queue-fan', i * 60, 0, 60, 110, 0, 0, 60, 110);
    }, { frames: 4 });
    return 'queue-fan-club';
}
