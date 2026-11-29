# Rebalancing plan (proposed to Mark 2026-11-29; NOT yet approved or implemented)

Goal: 26 lectures, ~75 min each. Currently 24 lectures (L02, L12 gone). Minutes are from
`notes/sp27-section-sizes.py` (same model as the size summary; median pre-revision lecture = 75).
Mark also wants, if space allows: row rank = column rank, the four subspaces, a neural-net-layer example.

Block totals now: L01-L11 (10 lectures) 750; L13-L19 (7) 482; L20-L26 (7) 683  -> the late block needs both new slots.

## Proposed 26 lectures (new # : contents : est. min)
 1  Linear Equations (L01 unchanged) 79
 2  Gaussian Elimination (L03 minus flop-count section) 71
 3  Vector Equations (L04) 67
 4  Ax=b (L05 + "How many operations does GE require?" from L03) 73
 5  Linear Independence (L06) 72
 6  Linear Transformations (L07 + "The Matrix of a Linear Transformation" from L08) 65
 7  Geometric Transformations and Determinants (rest of L08 + "Composing Linear Transformations" from L09) 77
 8  Matrix Multiplication (L09 minus Composing, minus Parallelization/Libraries; + NEW neural-net layer ~10) 75
 9  Matrix Inverse (L10 unchanged) 90   <- still heavy
10  Markov Chains (L11 unchanged) 84
11  Computer Graphics (L13 + Parallelization/Libraries from L09, joined to GPU section) 74
12  Subspaces (L14) 79
13  Dimension and Rank (L15 + NEW row space, row rank = column rank, four subspaces & their dimensions ~20) 70
14  Eigenvectors (L16) 77
15  Characteristic Equation (L17) 71
16  Diagonalization (L18) 73
17  PageRank (L19) 65
18  Geometry of R^n: norm, distance, orthogonality, angle (L20 through "Angle Between Two Vectors") 68
19  Cosine Similarity + Orthogonal Sets (L20 cosine section + L21 "Orthogonal Sets") 75
20  Projection and Orthonormal Matrices (rest of L21 + NEW orthogonal complements / four subspaces are
    orthogonal ~10 + Orthogonal Decomposition & Best Approximation theorems from L22) 72
21  Least Squares (L22 minus those two theorems) 76
22  Linear Models (L23 unchanged) 89   <- still heavy
23  Symmetric Matrices and Quadratic Forms (L24 through "Classifying Quadratic Forms") 66
24  Constrained Optimization and Singular Values (L24 constrained opt + L25 "Maximizing ||Ax||") 76
25  The SVD and Low-Rank Approximation (L25 singular values, SVD, reduced SVD + NEW SVD gives bases for the
    four subspaces ~8 + L26 "Approximating a Matrix" and "Signal Compression") ~80
26  Using the SVD: Pseudoinverse and PCA (L25 pseudoinverse + L26 dimensionality reduction, PCA, visualization) ~82

## Dependency checks done
- flops: defined in new 4, first used in new 8 (ok). L03 sentence "floating point ... at the end of this lecture" must be reworded.
- Composing Linear Transformations uses the reflections from the geometric-transformations section (same lecture now).
- Row space / rank in new 13 needs transpose (new 8) and basis/rank (new 12-13): ok. No lecture currently
  mentions row space or orthogonal complements, so nothing earlier refers to them.
- Orthogonal part of the four subspaces placed after orthogonality (new 18) and before least squares (new 21),
  which uses b - Ax_hat in Nul A^T; pseudoinverse Fact 3 (new 26) can then cite Row A perp Nul A.
- Pseudoinverse needs only the reduced SVD (new 25). PCA needs low-rank approximation (new 25).
- np.isclose / floating point not used between L03 and L10.
- Many "in the last lecture" phrases will need a wording pass after moves; L25:188 refers to "the last lecture" for
  constrained optimization and would become "earlier in this lecture".

## Still heavy after the plan
New 9 (Matrix Inverse, ~90): nothing in it can move earlier; ill-conditioning demo (12 min) is the candidate to trim/optional.
New 22 (Linear Models, ~89): "Multiple Regression in Practice" (23 min) is the candidate.
New 10 (Markov, ~84).

## Mechanics (if approved)
Do moves first under current filenames, renumber/rename files last (links, Q-slide labels, figure numbers like
three_d_figure((24, n)), image names, sidebar order).

## Mark's fine-tuning (2026-11-29)
- Composition must still INTRODUCE matrix multiplication. Move only the first half of "Composing Linear
  Transformations" (reflection example, B(Ax) and C are the same transformation) to new 7. Do NOT ask
  "given A and B, could we find C directly?" in 7; that question opens new 8 after a brief recap.
  Revised estimates: new 7 ~75, new 8 ~79.
- Operation-count section: Mark finds the move to new 4 out of place. Leaving it in new 2 gives
  new 2 ~86 and new 4 ~58 (vs 71 / 73). My recommendation: leave it in 2. Awaiting his decision.
- DECIDED 2026-11-29: operation count stays in new 2 (GE ~86, Ax=b ~58). Ill-conditioning demonstration in
  Matrix Inverse to be made very short, current material moved to an optional page. Mark said: start implementing.

## Implementation log
- 2026-11-29 DONE (awaiting Mark's review): "The Matrix of a Linear Transformation" moved L08 -> end of L07
  (L08 now opens with new heading "Geometric Transformations and Determinants"; `note = dm.mnote()` moved to L08 setup cell).
- 2026-11-29 DONE (awaiting review): first half of "Composing Linear Transformations" moved L09 -> end of L08 (before
  Further Reading); L09's section now = short recap (one figure) + the "could we find C directly?" question + derivation.
- 2026-11-29 DONE (awaiting review): L10 ill-conditioning. CORRECTION: the two ill-conditioning sections were already
  book-only (inside a `content-hidden when-profile="slides"` "Further Reading" block), so L10 was ~68 min, not ~90.
  The per-section script had a bug (div nesting lost across headings) - fixed. Now: full material moved to
  `Optional-IllConditioning.qmd`; L10 has a short in-lecture "## Ill-Conditioned Matrices" section (~7 min) + link.
- Current estimates after these steps: L07 64, L08 74, L09 81 (before NN example +10 and Parallelization/Libraries -7), L10 75.
- Remaining steps: (a) L09: add NN-layer example, move Parallelization/Libraries to L13; (b) L15: row space / rank /
  four subspaces (dimensions); (c) split L20/L21/L22 into new 18-21 incl. orthogonal complements; (d) split L24/L25/L26
  into new 23-26 incl. SVD + four subspaces; (e) wording pass on "last lecture"; (f) rename/renumber files last.
- 2026-11-29: Mark approved L07/L08/L09 moves and keeping the short ill-conditioning section in L10 slides.
- 2026-11-29 DONE (awaiting review): L09 gained "## Matrix Multiplication in Machine Learning" (layer = Wx, diagram,
  batch WX, stacking = composition collapses, ReLU demo, bias in margin) at the end; "Parallelization" moved to the
  start of L13's GPU section (with lead-in + GPU sentence), "The Importance of Libraries" moved to the end of L13.
- 2026-11-29: L09 came out ~95 min; Mark chose option 1: split the NN example - 'a layer is Wx' part to L05 (Ax=b), stacking/nonlinearity stays in L09. (Recap figure in L09: no decision given; left in.)
- 2026-11-29 DONE (awaiting review): NN example split. L05 gained '## Matrix-Vector Multiplication in Machine Learning' (before 'An (I)nteresting matrix'); L09 section now recalls it and covers batches, stacking, ReLU. Estimates: L05 68, L09 90, L13 77.
- 2026-11-29 DONE: L09 recap made text-only, NN batch subsection removed (Mark's choice). L09 now ~83.
- 2026-11-29: Mark: leave transpose in L09 (L09 stays ~85). Go ahead with L15 additions.
- 2026-11-29 DONE (awaiting review): L15 gained '## The Row Space' (definition, row ops preserve row space, basis = nonzero rows of echelon form, example), '### Row Rank Equals Column Rank' (pivot-count argument, theorem, 3x100 remark, numpy check), '## The Four Subspaces of a Matrix' (left null space, dimension table, box diagram, example, forward pointer to orthogonality). L15 now ~79 (was 50).
- 2026-11-29: Mark approved L15 with numpy rank check removed. Next: orthogonality block.
- 2026-11-29 DONE (awaiting review): orthogonality block split into four files.
  * L20Orthogonality.qmd: through "The Angle Between Two Vectors" (~69).
  * NEW L20b-CosineOrthogonalSets.qmd (temp name; in both yml lists after L20): title + intro, "## Cosine Similarity"
    (from L20), "## Orthogonal Sets" (from L21, through "Finding Coordinates in an Orthogonal Basis") (~77). Carries Q21.1.
  * L21OrthogonalSets.qmd: retitled "Orthogonal Projection"; projection sections, NEW "## Projection onto a Subspace"
    (ODT + BAT moved from L22), NEW "## Orthogonal Complements" + "### The Four Subspaces of a Matrix, Revisited"
    (W-perp definition, line/plane rotating figure, (Row A)-perp = Nul A, (Col A)-perp = Nul A^T, box diagram with
    perp marks), then Orthonormal Sets (~83; planned 72 - complements came out ~17 min).
  * L22LeastSquares.qmd: ODT/BAT replaced by a 3-fragment recall; margin note ties normal equations to
    (Col A)-perp = Nul A^T (~77).
  All four render in both profiles.
- 2026-11-29: Mark approved orthogonality block, no trimming. Next: L24-26 -> four lectures.
- 2026-11-29 DONE (awaiting review): SVD block split into four files; all render in both profiles.
  * L24SymmetricMatrices.qmd: through "Classifying Quadratic Forms" (~66).
  * NEW L24b-ConstrainedOptimization.qmd (temp name; in both yml lists): new intro, all constrained-optimization
    material, then "Maximizing ||Ax||" from L25 (~79). `anim` helper defined in its setup cell. Carries Q24.3.
  * L25SVD.qmd: title + recap of max ||Ax||, singular values, SVD theorem, "## The Reduced SVD",
    NEW "## The SVD and the Four Subspaces", "## Matrices as Data" (from L26 intro), "Approximating a Matrix",
    "Signal Compression" incl. Weissman (~95; planned ~80).
  * L26ApplicationsOfSVD.qmd: retitled "Using the SVD"; intro, Recap of SVD, "## The Pseudoinverse" (+subsections,
    optional link), Dimensionality Reduction, PCA, Visualization, course closing (~93; planned ~82).
  Block total ~333 min for 4 lectures (avg 83): my plan under-counted title/recap/intro pieces. Options put to Mark.
- 2026-11-29 DONE per Mark: dropped "Recap of SVD" from L26; "SVD and the Four Subspaces" shortened (table + A v_i
  statement; derivation in margin); by-hand pseudoinverse example REMOVED from L26 (not made optional); L15 "The Row Space"
  now explains that rows are being treated as vectors (written as columns; rows of A = columns of A^T) before the definition.
  Estimates now: L15 83, L25 91, L26 79. All 26 lectures exist (temp names L20b-, L24b-).
- Remaining: wording pass on "last lecture" references; rename/renumber files 1-26 (links, Q-slide labels, figure numbers,
  sidebar order, optional-page back-links); stale docs/ cleanup; commit.
- 2026-11-29: wording pass done on 'last lecture' references: fixed L09:729 and L16:527 (now 'an earlier lecture'); all others checked and still correct. L18:784 ('beginning of the last lecture ... trajectories') predates this work and was left.
- 2026-11-29: Mark: go ahead with renumbering; do NOT renumber question-slide labels yet; clean up old published pages.
- 2026-11-29: RENUMBERED via `notes/sp27-renumber.py` (one-off). Old -> new file stems:
  L01LinearEquations=same; L03RowReductions->L02RowReductions; L04VectorEquations->L03; L05Axb->L04; L06LinearIndependence->L05;
  L07LinearTransformations->L06; L08MatrixofLinearTransformations->L07GeometricTransformations; L09MatrixOperations->L08;
  L10MatrixInverse->L09; L11MarkovChains->L10; L13ComputerGraphics->L11; L14Subspaces->L12; L15DimensionRank->L13;
  L16Eigenvectors->L14; L17CharacteristicEqn->L15; L18Diagonalization->L16; L19PageRank->L17; L20Orthogonality->L18;
  L20b-CosineOrthogonalSets->L19OrthogonalSets; L21OrthogonalSets->L20Projection; L22LeastSquares->L21; L23LinearModels->L22;
  L24SymmetricMatrices->L23; L24b-ConstrainedOptimization->L24ConstrainedOptimization; L25SVD, L26ApplicationsOfSVD same.
  Also updated: cross-links in lectures and Optional pages, both yml lists + sidebar, figure ids in three_d_figure((lec, k))
  (lecture component = new number; L20Projection renumbered 1..3), absolute link in L11 to the L07 page, _freeze dir names.
  NOT changed (by Mark's instruction): question-slide labels (still Q3.x, Q7.x ... per OLD lecture numbers).
  NOT changed: image filenames (e.g. images/L03-GE-1.jpg, 'L7 F4.jpg'), `_toc.yml` (legacy), section-size scripts' assumptions.
  Earlier sections of these notes use the OLD numbers.
  Full rebuild of both profiles started in background (log: scratchpad fullrender.log); docs/ cleanup to follow it.
- 2026-11-29: full rebuild of both profiles succeeded (exit 0, no errors); all internal links and cross-link anchors in
  _site resolve; sidebar lists the 26 lectures in order. docs/ cleaned: 67 old-named lecture pages / _files dirs / ~ backups
  removed (staged deletions), then `rsync -a _site/ docs/` so docs matches the new build. NOT committed or pushed.
  Left in docs on purpose: L13ComputerGraphics-Spring2021.html, old jupyter-book dirs (html/, _images/, _sources/ ...),
  and the three `~` backups for pages whose names did not change (L01, L25, L26).
  Side effect to tell Mark: rendering rewrote tracked json/Fig*.json files; because figure ids now use the new lecture
  numbers, e.g. json/Fig03.1.json now holds a Vector Equations figure. Matters only for the DiagramAR export.
- OPEN: question-slide labels (old numbers); commit; `_toc.yml` legacy; image filenames with old numbers.
- 2026-11-29 (Mark's request): `_toc.yml` rewritten to list the 26 new file stems. Image/video files in images/ whose
  names carried old lecture numbers renamed by the old->new map (git mv): L03-GE-* -> L02-GE-*; "L7 F1-4.jpg" -> "L6 F1-4.jpg";
  "L8 F3.png" -> "L7 F3.png"; "L10 F1.png" -> "L9 F1.png"; L15f1-* -> L13f1-*; L17-ex1..3.mp4 -> L15-ex*;
  L18-ex* -> L16-ex*; "L21 F1/F2.png" -> "L20 F1/F2.png". L25-F1..3 and L0-overview-* unchanged.
  References updated in L02, L06, L09, L13 (incl. the savefig/from_file paths), L16, L20, Optional-OntoOneToOne.
  Six of the renamed files are not referenced by any current lecture (L7 F3.png, L15-ex1..3.mp4, L16-ex1.mp4,
  L16-ex2-static.png, L16-ex2.mp4). Legacy material (Old-Notebooks/, docs-sv/, root .ipynb) still refers to the old names.
  Full rebuild of both profiles OK (exit 0), no missing images in _site/_revealjs; docs/ re-synced, stale image copies removed.
- 2026-11-29 (Mark's request): branch `Fall26` created from master @4537374 (the pre-revision book) and pushed to GitHub,
  so GitHub Pages can be pointed back at it. Whole revision committed on Sp27, merged into master, pushed; Sp27 then deleted.
  Not committed (left untracked): `.claude/` and root-level `L*_files/` preview folders.
- 2026-11-29 BUG FOUND after publishing: figures missing on GitHub for L07GeometricTransformations (29 images),
  L08MatrixOperations (2), L24ConstrainedOptimization (6). Cause: `notes/sp27-renumber.py` renamed `_freeze/<old>` to
  `_freeze/<new>` to save execution time; for the three lectures whose source text did not change in the renumbering,
  quarto reused the cached results, whose image paths still used the OLD file stems, so no figure folder was built.
  My post-build link check only looked at `images/` and `.html` links, so it missed this.
  Fix: deleted those three _freeze dirs, rebuilt both profiles (0 missing asset references in _site and _revealjs,
  all figure/script/link refs checked), re-synced docs/ (0 missing). LESSON: never rename _freeze dirs; after any
  rebuild check ALL src/href references, not just images/.
