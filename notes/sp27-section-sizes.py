"""Per-section estimated lecture minutes (same model as sp27-size-summary.py). Run from repo root."""
import re, glob, importlib.util, sys
spec = importlib.util.spec_from_file_location('ss', 'notes/sp27-size-summary.py')
src = open('notes/sp27-size-summary.py').read().split("names={}")[0]
ns = {}; exec(src, ns)
measure = ns['measure']
RATE = 0.0283
units = lambda d: d['slide'] + 12*d['s_eqs'] + 45*d['s_cells']
level = 3 if len(sys.argv) > 1 and sys.argv[1] == '3' else 2
for f in sorted(glob.glob('L[0-9][0-9]*.qmd')):
    if f.startswith('L00'): continue
    text = open(f).read()
    text = re.sub(r'\A---\n.*?\n---\n', '', text, flags=re.S)
    # split at headings, keeping code blocks intact
    parts = []; cur = ['(top)', []]; incode = False
    for line in text.split('\n'):
        if line.strip().startswith('```'): incode = not incode
        m = None if incode else re.match(r'^(#{2,%d}) +(\S.*)$' % level, line)
        if m:
            parts.append(cur); cur = [('   ' if len(m.group(1)) == 3 else '') + m.group(2).strip(), []]
        else:
            cur[1].append(line)
    parts.append(cur)
    # measure cumulative prefixes, so that divs spanning several headings are handled correctly
    cum = []; acc = []
    for h, b in parts:
        acc += b
        cum.append(units(measure('\n'.join(acc))) * RATE)
    print(f'\n{f[:-4]}  total ~{cum[-1]:.0f} min')
    prev = 0
    for (h, b), c in zip(parts, cum):
        mnt = c - prev; prev = c
        if mnt >= 0.5: print(f'   {mnt:5.1f}  {h[:75]}')
