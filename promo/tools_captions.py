# Build word-timed caption groups from the faster-whisper transcript.
import json, re, sys
VO_OFFSET = 0.9
words = [w for s in json.load(open('audio/transcript.json')) for w in s['words']]
toks = []
for w in words:
    t = w['w'].strip()
    if t.startswith('.') and toks:   # merge "ShotByMason" + ".com"
        toks[-1]['w'] += t; toks[-1]['e'] = w['e']; continue
    toks.append({'w': t, 's': w['s'], 'e': w['e']})
fix = {'ShotByMason.com': 'shotbymason.com', 'ShotByMason.com.': 'shotbymason.com.', 'ShotByMason': 'Shot by Mason'}
for t in toks:
    t['w'] = fix.get(t['w'], t['w'])
    t['s'] = round(t['s'] + VO_OFFSET, 3); t['e'] = round(t['e'] + VO_OFFSET, 3)
# "ShotByMason" expands to 3 words: keep as one token, display text is fine.
groups, cur = [], []
for i, t in enumerate(toks):
    cur.append(t)
    nxt = toks[i+1] if i+1 < len(toks) else None
    end_punct = re.search(r'[.,?!]$', t['w'])
    gap = (nxt['s'] - t['e']) if nxt else 9
    chars = sum(len(x['w'])+1 for x in cur)
    if nxt is None or gap > 0.45 or (end_punct and len(cur) >= 2) or len(cur) >= 4 or chars > 22:
        groups.append({'s': cur[0]['s'], 'e': cur[-1]['e'], 'words': cur}); cur = []
merged = []
for g in groups:  # merge dangling single words ("address.", "win.") into the previous line
    if merged and len(g['words']) == 1 and g['s'] - merged[-1]['e'] < 0.45 and not merged[-1]['words'][-1]['w'].endswith(('.', '?')):
        merged[-1]['words'] += g['words']; merged[-1]['e'] = g['e']
    else: merged.append(g)
groups = merged
for i, g in enumerate(groups):  # hold each group until the next starts (max +0.6s)
    nxt = groups[i+1]['s'] if i+1 < len(groups) else g['e'] + 1.5
    g['hold'] = round(min(nxt, g['e'] + 0.6), 3)
json.dump(groups, open('video/src/captions.json', 'w'), indent=1)
for g in groups: print(f"{g['s']:6.2f}-{g['hold']:6.2f}  " + ' '.join(w['w'] for w in g['words']))
