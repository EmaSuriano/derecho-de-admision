// GENERATED from art/fan/parts.json (Artist). Gender tags for the fan's face and hair parts: pick the sex first, then parts from the allowed pools.
export type Sex = 'M' | 'F';
export type PartSex = Sex | 'any';
export type FacePart = { id: string; sex: PartSex; skinIdx: number; facialHair: boolean };
export type HairPart = { id: string; sex: PartSex; styleIdx: number; bald: boolean; cap: boolean; long: boolean };

/** Faces: `fan-face-<id>.png`. skinIdx indexes SKINS (fans.ts) for the painted stand-in when the art did not load. */
export const FACE_PARTS: readonly FacePart[] = [
    { id: '1', sex: 'M', skinIdx: 0, facialHair: false },
    { id: '2', sex: 'M', skinIdx: 1, facialHair: true },
    { id: '3', sex: 'M', skinIdx: 3, facialHair: true },
    { id: '4', sex: 'F', skinIdx: 1, facialHair: false },
    { id: 'f1', sex: 'F', skinIdx: 0, facialHair: false },
    { id: 'f2', sex: 'F', skinIdx: 1, facialHair: false },
    { id: 'f3', sex: 'F', skinIdx: 3, facialHair: false },
    { id: 'f4', sex: 'F', skinIdx: 1, facialHair: false },
    { id: 'f5', sex: 'F', skinIdx: 2, facialHair: false },
    { id: 'f6', sex: 'F', skinIdx: 0, facialHair: false },
    { id: 'f7', sex: 'F', skinIdx: 1, facialHair: false },
    { id: 'f8', sex: 'F', skinIdx: 3, facialHair: false },
    { id: 'm1', sex: 'M', skinIdx: 1, facialHair: true },
    { id: 'm2', sex: 'M', skinIdx: 2, facialHair: false },
    { id: 'm3', sex: 'M', skinIdx: 0, facialHair: true },
    { id: 'm4', sex: 'M', skinIdx: 0, facialHair: false },
    { id: 'm5', sex: 'M', skinIdx: 1, facialHair: false },
    { id: 'm6', sex: 'M', skinIdx: 0, facialHair: true },
    { id: 'm7', sex: 'M', skinIdx: 1, facialHair: true },
    { id: 'm8', sex: 'M', skinIdx: 2, facialHair: true },
    { id: 'm9', sex: 'M', skinIdx: 1, facialHair: false },
    { id: 'm10', sex: 'M', skinIdx: 1, facialHair: true },
    { id: 'm11', sex: 'M', skinIdx: 3, facialHair: true },
    { id: 'm12', sex: 'M', skinIdx: 0, facialHair: false },
    { id: 'f9', sex: 'F', skinIdx: 1, facialHair: false },
    { id: 'f10', sex: 'F', skinIdx: 1, facialHair: false },
    { id: 'f11', sex: 'F', skinIdx: 2, facialHair: false },
    { id: 'f12', sex: 'F', skinIdx: 0, facialHair: false },
];

/** Hair: `fan-hair-<id>.png`. styleIdx is the old Face.style (0 short, 1 long, 2 curls, 3 bald) for the stand-in painter. */
export const HAIR_PARTS: readonly HairPart[] = [
    { id: '1', sex: 'any', styleIdx: 0, bald: false, cap: false, long: false },
    { id: '2', sex: 'any', styleIdx: 1, bald: false, cap: false, long: true },
    { id: '3', sex: 'M', styleIdx: 3, bald: true, cap: false, long: false },
    { id: '4', sex: 'any', styleIdx: 2, bald: false, cap: false, long: false },
    { id: 'f1', sex: 'F', styleIdx: 1, bald: false, cap: false, long: true },
    { id: 'f2', sex: 'F', styleIdx: 0, bald: false, cap: false, long: false },
    { id: 'f3', sex: 'F', styleIdx: 0, bald: false, cap: false, long: false },
    { id: 'f4', sex: 'F', styleIdx: 0, bald: false, cap: false, long: false },
    { id: 'f5', sex: 'F', styleIdx: 1, bald: false, cap: false, long: true },
    { id: 'f6', sex: 'F', styleIdx: 2, bald: false, cap: false, long: true },
    { id: 'f7', sex: 'F', styleIdx: 1, bald: false, cap: true, long: true },
    { id: 'f8', sex: 'F', styleIdx: 0, bald: false, cap: false, long: false },
    { id: 'm1', sex: 'M', styleIdx: 0, bald: false, cap: false, long: false },
    { id: 'm2', sex: 'M', styleIdx: 0, bald: false, cap: false, long: false },
    { id: 'm3', sex: 'any', styleIdx: 0, bald: false, cap: true, long: false },
    { id: 'm4', sex: 'M', styleIdx: 0, bald: false, cap: false, long: false },
    { id: 'm5', sex: 'any', styleIdx: 2, bald: false, cap: false, long: false },
    { id: 'm6', sex: 'M', styleIdx: 0, bald: false, cap: false, long: false },
    { id: 'm7', sex: 'any', styleIdx: 0, bald: false, cap: true, long: false },
    { id: 'm8', sex: 'M', styleIdx: 0, bald: false, cap: false, long: false },
];

const ok = (p: { sex: PartSex }, sex: Sex): boolean => p.sex === sex || p.sex === 'any';
export const facesFor = (sex: Sex): FacePart[] => FACE_PARTS.filter(p => ok(p, sex));
export const hairsFor = (sex: Sex): HairPart[] => HAIR_PARTS.filter(p => ok(p, sex));
export const faceArt = (id: string): string => `fan-face-${id}`;
export const hairArt = (id: string): string => `fan-hair-${id}`;
export const facePart = (id: string): FacePart => FACE_PARTS.find(p => p.id === id) ?? FACE_PARTS[0];
export const hairPart = (id: string): HairPart => HAIR_PARTS.find(p => p.id === id) ?? HAIR_PARTS[0];
/** True when this head and hair may be worn by `sex` (the audit). */
export const partsOk = (sex: Sex, head: string, hairdo: string): boolean => ok(facePart(head), sex) && ok(hairPart(hairdo), sex);
/** Source names to add to artsrc.ts SOURCES, and files to list in assets.json / manifest.json. */
export const NEW_PART_SOURCES: readonly string[] = [...FACE_PARTS.filter(p => !/^[1-4]$/.test(p.id)).map(p => `fan/fan-face-${p.id}`), ...HAIR_PARTS.filter(p => !/^[1-4]$/.test(p.id)).map(p => `fan/fan-hair-${p.id}`)];
