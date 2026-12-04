# Builds game/upgradeLines.ts from Hooligan's /workspace/sella-la-barra/upgrade-lines.json (every string is his, unedited).
import json, sys
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src))
j = lambda v: json.dumps(v, ensure_ascii=False)
pair = lambda o: [o['en'], o['es']]
n_lines = 0
with open(out, 'w') as f:
    f.write("// Booth upgrades: dialogue and shop texts from Hooligan, generated from /workspace/sella-la-barra/upgrade-lines.json\n")
    f.write("// by build_upgrade_lines.py. Pairs are [en, es]; lists are [en[], es[]], index-aligned like i18n L. Do not edit by hand: change the JSON and regenerate.\n\n")
    f.write("export type Pair = readonly [string, string];\n\n")
    f.write("/** Name, blurb, the `detail` panel text and the purchase barks of each shop item (ids as in upgrades-data.ts). */\n")
    f.write("export const UPGRADE_TEXT: { readonly [id: string]: { readonly name: Pair; readonly description: Pair; readonly detail: Pair; readonly barks: readonly [readonly string[], readonly string[]] } } = {\n")
    for it in d['shop']:
        barks = it['purchase_barks']; n_lines += len(barks) + 3
        f.write(f"    {j(it['id'])}: {{ name: {j(pair(it['name']))}, description: {j(pair(it['description']))}, detail: {j(pair(it['detail']))},\n")
        f.write(f"        barks: [{j([b['en'] for b in barks])}, {j([b['es'] for b in barks])}] }},\n")
    f.write("};\n\n")
    g = d['gauchito_save']; n_lines += 2
    f.write("/** The estampita cancelled a card: the stamp over the greyed card, and the line under it. */\n")
    f.write(f"export const GAUCHITO_SAVE: {{ readonly stamp: Pair; readonly line: Pair }} = {{ stamp: {j(pair(g['stamp']))}, line: {j([g['en'], g['es']])} }};\n\n")
    f.write("/** What a flawed fan says when the photo of Leo makes him confess, by flaw kind (game/fans.ts FLAWS). Kinds with no line cannot confess. */\n")
    f.write("export const MATTIOLI_CONFESSIONS: { readonly [kind: string]: Pair } = {\n")
    for c in d['mattioli_confessions']:
        n_lines += 1
        f.write(f"    {j(c['kind'])}: {j([c['en'], c['es']])},\n")
    f.write("};\n\n")
    f.write("/** A capo muchacho winks at the photo: he outs himself, never his flaw. */\n")
    w = d['muchacho_winks']; n_lines += len(w)
    f.write(f"export const MUCHACHO_WINKS: readonly [readonly string[], readonly string[]] = [{j([x['en'] for x in w])}, {j([x['es'] for x in w])}];\n\n")
    ui = d['shop_ui']
    f.write("/** The shop's own words: the info button, a locked item ({night}), a prerequisite ({item}), owned, can't afford. */\n")
    f.write("export const SHOP_UI: { readonly [k: string]: Pair } = {\n")
    for k, v in ui.items():
        n_lines += 1
        f.write(f"    {j(k)}: {j(pair(v))},\n")
    f.write("};\n")
print('strings', n_lines)
