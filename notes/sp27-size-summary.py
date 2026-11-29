import re, subprocess, glob, os, statistics, json
BASE='4537374'
def measure(text):
    text=re.sub(r'\A---\n.*?\n---\n','',text,flags=re.S)
    text=re.sub(r'<!--.*?-->','',text,flags=re.S)
    book=0; slide=0; eqs=0; cells=0; s_eqs=0; s_cells=0
    stack=[]; incode=False; inmath=False
    for line in text.split('\n'):
        st=line.strip()
        if st.startswith('```'):
            if not incode:
                incode=True; cells+=1
                if not any(stack): s_cells+=1
            else: incode=False
            continue
        if incode: continue
        m=re.match(r'^:{3,}\s*\{(.*)\}\s*$',st)
        if m:
            a=m.group(1)
            hidden=('content-hidden' in a and 'slides' in a) or ('content-visible' in a and 'web' in a)
            stack.append(hidden); continue
        if re.match(r'^:{3,}\s*$',st):
            if stack: stack.pop()
            continue
        vis=not any(stack)
        if st.startswith('$$') or inmath:
            # display math: count once per block
            if not inmath:
                eqs+=1
                if vis: s_eqs+=1
            n=st.count('$$')
            if n%2==1: inmath=not inmath
            continue
        if st in ('##',) or st.startswith('#|'): continue
        w=len(re.findall(r"[A-Za-z0-9][A-Za-z0-9'\-]*", re.sub(r'\$[^$]*\$',' X ',re.sub(r'!\[.*?\]\(.*?\)(\{.*?\})?',' ',st))))
        book+=w
        if vis: slide+=w
    return dict(book=book, slide=slide, eqs=eqs, s_eqs=s_eqs, cells=cells, s_cells=s_cells)
def base(f):
    r=subprocess.run(['git','show',f'{BASE}:{f}'],capture_output=True,text=True)
    return measure(r.stdout) if r.returncode==0 else None
def cur(f):
    return measure(open(f).read()) if os.path.exists(f) else None
names={}
for f in subprocess.run(['git','ls-tree','--name-only',BASE],capture_output=True,text=True).stdout.split():
    m=re.match(r'L(\d\d)\w+\.qmd$',f)
    if m and m.group(1)!='00': names[m.group(1)]=f
units=lambda d: d['slide']+12*d['s_eqs']+45*d['s_cells'] if d else 0
rows=[]
for k in sorted(names):
    f=names[k]; b=base(f); c=cur(f)
    rows.append((k,f,b,c))
med=statistics.median([units(b) for _,_,b,_ in rows])
rate=75/med
print('median baseline units',med,'-> minutes per unit',round(rate,4))
tb=tc=wb=wc=0
for k,f,b,c in rows:
    bw=b['book']; cw=c['book'] if c else 0
    bm=units(b)*rate; cm=units(c)*rate
    tb+=bm; tc+=cm; wb+=bw; wc+=cw
    print(f"L{k} {f[3:-4]:32s} words {bw:5d} -> {cw:5d} ({cw-bw:+5d})   min {bm:5.0f} -> {cm:5.0f} ({cm-bm:+4.0f})")
print('TOTAL words',wb,wc,wc-wb,' minutes',round(tb),round(tc),round(tc-tb))
for f in sorted(glob.glob('Optional-*.qmd')):
    c=cur(f); print(f, c['book'])
