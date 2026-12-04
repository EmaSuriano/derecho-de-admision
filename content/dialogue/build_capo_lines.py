# Builds game/capoLines.ts from Hooligan's /workspace/sella-la-barra/capo-lines.json.
# Every beat becomes CAPO_LINES[key] = [en[], es[]] (index-aligned, same shape as i18n L).
import json, sys
src = sys.argv[1]; out = sys.argv[2]
d = json.load(open(src))
beats = {}   # key -> list of {en, es}
titles = {}  # key -> {en, es}
def add(key, line):
    beats.setdefault(key, []).append({'en': line['en'], 'es': line['es']})
add('capo.intro', d['intro'])
for r in d['request']:
    day = r['day']
    if 'by_count' in r:
        for n, line in r['by_count'].items(): add(f'capo.request.day{day}.{n}', line)
    else: add(f'capo.request.day{day}', r)
slug = lambda s: s.lower().replace(' ', '-').replace('ó', 'o').replace('á', 'a')
tells = {}
for mid, m in d['muchachos'].items():
    for line in m['window']: add(f'muchacho.{mid}.window', line)
    add(f'muchacho.{mid}.approved', m['approved'])
    add(f'muchacho.{mid}.denied', m['denied'])
    titles[f'muchacho.{mid}'] = m['name']
    tells[mid] = m['tell']['en']
for band, n in d['night_notes'].items():
    for line in n['lines']: add(f'capo.night.{band}', line)
for cid, c in d['consequences'].items():
    add(f'consequence.{slug(cid)}', c)
    titles[f'consequence.{slug(cid)}'] = {'en': c['title_en'], 'es': c['title_es']}
for line in d['police']['caught_window']: add('police.caught', line)
add('police.inspection', d['police']['inspection_greeting'])
for line in d['day8']['lines']: add('turco.day8', line)
for eid, e in d['epilogues'].items():
    add(f'epilogue.{slug(eid)}', e)
    titles[f'epilogue.{slug(eid)}'] = {'en': e['title_en'], 'es': e['title_es']}
j = lambda v: json.dumps(v, ensure_ascii=False)
total = sum(len(v) for v in beats.values())
with open(out, 'w') as f:
    f.write('// El capo de la barra: dialogue from Hooligan, generated from /workspace/sella-la-barra/capo-lines.json\n')
    f.write('// by build_capo_lines.py. Each beat is [en[], es[]], index-aligned like i18n L. Do not edit by hand: change the JSON and regenerate.\n')
    f.write(f'// {total} lines in {len(beats)} beats.\n')
    f.write('// Muchacho visual tells (for the Artist agent):\n')
    for mid, tl in tells.items(): f.write(f'//   {mid}: {tl}\n')
    f.write('\nexport const CAPO_LINES: { readonly [beat: string]: readonly [readonly string[], readonly string[]] } = {\n')
    for k, v in beats.items():
        f.write(f'    {j(k)}: [{j([x["en"] for x in v])}, {j([x["es"] for x in v])}],\n')
    f.write('};\n\n/** Short names: the muchachos, the consequence cards and the epilogues, as [en, es]. */\n')
    f.write('export const CAPO_TITLES: { readonly [key: string]: readonly [string, string] } = {\n')
    for k, v in titles.items(): f.write(f'    {j(k)}: [{j(v["en"])}, {j(v["es"])}],\n')
    f.write('};\n')
print(total, 'lines', len(beats), 'beats'); print('\n'.join(f'{k}: {len(v)}' for k, v in beats.items()))
