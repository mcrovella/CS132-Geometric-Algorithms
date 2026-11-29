"""One-off: rename lecture files to the final 1-26 numbering (run once from repo root, 2026-11-29)."""
import os, re, subprocess, glob, shutil
MAP = [
 ('L01LinearEquations','L01LinearEquations'),
 ('L03RowReductions','L02RowReductions'),
 ('L04VectorEquations','L03VectorEquations'),
 ('L05Axb','L04Axb'),
 ('L06LinearIndependence','L05LinearIndependence'),
 ('L07LinearTransformations','L06LinearTransformations'),
 ('L08MatrixofLinearTransformations','L07GeometricTransformations'),
 ('L09MatrixOperations','L08MatrixOperations'),
 ('L10MatrixInverse','L09MatrixInverse'),
 ('L11MarkovChains','L10MarkovChains'),
 ('L13ComputerGraphics','L11ComputerGraphics'),
 ('L14Subspaces','L12Subspaces'),
 ('L15DimensionRank','L13DimensionRank'),
 ('L16Eigenvectors','L14Eigenvectors'),
 ('L17CharacteristicEqn','L15CharacteristicEqn'),
 ('L18Diagonalization','L16Diagonalization'),
 ('L19PageRank','L17PageRank'),
 ('L20Orthogonality','L18Orthogonality'),
 ('L20b-CosineOrthogonalSets','L19OrthogonalSets'),
 ('L21OrthogonalSets','L20Projection'),
 ('L22LeastSquares','L21LeastSquares'),
 ('L23LinearModels','L22LinearModels'),
 ('L24SymmetricMatrices','L23SymmetricMatrices'),
 ('L24b-ConstrainedOptimization','L24ConstrainedOptimization'),
 ('L25SVD','L25SVD'),
 ('L26ApplicationsOfSVD','L26ApplicationsOfSVD'),
]
old2new = dict(MAP)
assert len(set(old2new.values())) == 26
tracked = set(subprocess.run(['git','ls-files'],capture_output=True,text=True).stdout.split('\n'))
# 1. rename via temporary names (avoids any collision)
for old, new in MAP:
    if old == new: continue
    src = old + '.qmd'; tmp = 'TMP-' + new + '.qmd'
    assert os.path.exists(src), src
    if src in tracked: subprocess.run(['git','mv',src,tmp],check=True)
    else: os.rename(src,tmp)
for old, new in MAP:
    if old == new: continue
    tmp = 'TMP-' + new + '.qmd'; dst = new + '.qmd'
    assert not os.path.exists(dst), dst
    if subprocess.run(['git','ls-files','--error-unmatch',tmp],capture_output=True).returncode == 0:
        subprocess.run(['git','mv',tmp,dst],check=True)
    else: os.rename(tmp,dst)
# 2. links in all qmd files, and figure ids
pat = re.compile(r'\b(' + '|'.join(sorted((re.escape(o) for o in old2new), key=len, reverse=True)) + r')(?=\.(qmd|html)\b)')
for f in sorted(glob.glob('L[0-9][0-9]*.qmd') + glob.glob('Optional-*.qmd') + ['landing_page.qmd','postscript.qmd']):
    s = open(f).read(); orig = s
    s = pat.sub(lambda m: old2new[m.group(1)], s)
    m = re.match(r'L(\d\d)', f)
    if m:
        lec = int(m.group(1))
        if f.startswith('L20Projection'):
            k = [0]
            def seq(mm):
                k[0] += 1; return f'{mm.group(1)}(({lec}, {k[0]})'
            s = re.sub(r'(_d_figure)\(\((\d+), *(\d+)\)', seq, s)
        else:
            s = re.sub(r'(_d_figure)\(\(([1-9]\d*), *(\d+)\)', lambda mm: f'{mm.group(1)}(({lec}, {mm.group(3)})', s)
    if s != orig: open(f,'w').write(s); print('updated', f)
# 3. yml lists
for y in ('_quarto-web.yml','_quarto-slides.yml'):
    s = open(y).read()
    s = re.sub(r'\b(' + '|'.join(sorted((re.escape(o) for o in old2new), key=len, reverse=True)) + r')\.qmd', lambda m: old2new[m.group(1)] + '.qmd', s)
    open(y,'w').write(s)
# 4. keep cached execution results where possible
for old, new in MAP:
    if old != new and os.path.isdir('_freeze/' + old) and not os.path.exists('_freeze/' + new):
        os.rename('_freeze/' + old, '_freeze/' + new)
