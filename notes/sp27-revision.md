# Spring 2027 revision — working notes

Branch: `Sp27`.  Instructions: `revision-instructions.md` (phase 1 = remove/revise; phase 2 = new material, later).
Process: one bullet at a time; implement, then get Mark's approval before the next bullet.
Baseline for the final grow/shrink summary: commit `4537374` (compare word counts per lecture against it).

## Conventions
- Same `.qmd` sources build book (`--profile web`) and slides (`--profile slides`); keep the
  `::: {.fragment}` / `content-visible|hidden when-profile="slides"` div structure intact.
- Render with the `quarto` conda env:
  `PATH=/Users/crovella/miniforge3/envs/quarto/bin:$PATH QUARTO_PYTHON=.../envs/quarto/bin/python quarto render <file>.qmd --profile web|slides`
- Optional ("not required") pages: `Optional-<Topic>.qmd`, listed in `_quarto-web.yml` `render:` only
  (not in the sidebar, not in the slides profile); linked from the lecture inside a
  `content-hidden when-profile="slides"` block.
- Lectures are not being renumbered yet.

## Status
| Bullet | Status |
|---|---|
| L02 shorten, move to end of L03 | DONE, approved 2026-11-29 (incl. slides-only pointer line at top of the L03 section) |
| L03 reduce (suggestions first) | DONE, approved 2026-11-29 (items 1-5; item 6 Gauss photos declined) |
| L07 remove "A Non-Geometric Example" | DONE, approved 2026-11-29 |
| L08 onto/one-to-one + determinants | DONE, approved 2026-11-29: entire "Existence and Uniqueness" section (onto AND one-to-one, incl. Q8.3 slide) moved to `Optional-OntoOneToOne.qmd`, linked book-only from end of L08; larger-determinants section moved in from L17 (see below). Follow-up for the L10 bullet: L10:687-688 example lines still say onto/one-to-one; L15:373 defines "one-to-one correspondence" inline (fine) |
| L09 non-commutativity | DONE, approved 2026-11-29 (new section "Matrix Multiplication is Not Commutative" after the rules list: numeric check, composition explanation, 2D rotate/stretch figure pair, 3D book-rotation animation, R1/R3 matrices; 2D figure has step arrows and stretch factor 2; 3D axes drawn solid/dotted via ray-box visibility test, ortho projection) |
| L10 remove onto/one-to-one bullets from IMT | DONE, approved 2026-11-29 (also folded the two onto/one-to-one lines in the projection example into the span / null-solution bullets) |
| L12 remove entirely | DONE, approved 2026-11-29 (`git rm` + removed from web render list, sidebar, slides list; no other lecture referenced it). Stale outputs remain: `_site/`, `_revealjs/`, `docs/` L12MatrixFactorizations.html |
| L13 optional projective geometry page | implemented 2026-11-29: `Optional-ProjectiveGeometry.qmd` (points vs directions via h=1/h=0; direction = difference of points; points at infinity; parallel lines / vanishing point via the lecture's perspective matrix), book-only callout link placed at the end of the Perspective Projections section (moved there at Mark's request). DONE, approved 2026-11-29 |
| L16 better intro example of vector-valued growth | Mark chose the exposed/infectious/recovered epidemic model. Implemented 2026-11-29: opening (model, 2 plots) and closing section rewritten; A=[[.8,.6,0],[.2,.7,0],[0,.3,1]], eigenvalues 1.1/1/0.4, eigenvectors (2,1,3),(0,0,1),(3,-2,1), x0=(70,0,0)=20u1-70u2+10u3; beta .6->.3 makes 1.1->1. CS-majors example fully removed. DONE, approved 2026-11-29. (Idea, not requested: reuse this 3x3 as a characteristic-equation example in L17) |
| L19 | implemented 2026-11-29: removed "Absorbing Boundaries" and "Random Walks on Undirected Graphs" (incl. Q19.2 slide); Power Method moved to `Optional-PowerMethod.qmd` (book-only link at end of L19); directed-graph intro reworded + one sentence on equal outgoing probabilities. Leftover absorbing/reflecting-boundary definitions in the Random Walks intro also removed at Mark's request. DONE, approved 2026-11-29 |
| L20 cosine similarity | implemented 2026-11-29 (plan approved by Mark): section rewritten as "## Example Application: Cosine Similarity" - hand example (3 docs, 5 words), angle-vs-distance, real data (20 Newsgroups hockey/med/space, 1739 posts in R^26442, raw counts), search demo, nearest-neighbour experiment (cosine 87% same-topic vs distance 59%), embeddings remark. NOTE: pairwise-cosine heatmap was tried and dropped (topic blocks too faint with raw counts). DONE, approved 2026-11-29 |
| L24 constrained optimization | implemented 2026-11-29: new motivation (why constrain; Q(cx)=c^2 Q(x)), "walk around the circle" plot, explicit minimum argument, min theorem stated, margin proof promoted to main-text section "Why Eigenvalues Solve the Problem", cross-term example with B=[[3,2],[2,3]] (level curves + circle plot), 3x3 numpy example (eigenvalues 1,3,6), Summary + pointer to SVD. DONE, approved 2026-11-29 (incl. plotQF eigh fix) |
| L25 pseudoinverse | implemented 2026-11-29: appended after existing pseudoinverse text - "How is A+ like an Inverse?" (reverse-the-steps view; Facts: A+=A^-1 if invertible, A+=(A^TA)^-1 A^T if independent columns, A+b is min-norm LS solution w/ margin proof), hand example A=[[1,1],[1,1]], b=(1,3) with figure, Summary. The numpy "redundant model" example (baseline + 2 group effects; x_hat=(3,-1,4)) was moved at Mark's request to `Optional-PseudoinverseExample.qmd`, linked book-only as "a further illustration" just before the Summary. DONE, approved 2026-11-29 |
| L26 Weissman score | implemented 2026-11-29: passage added at end of "Signal Compression" (origin of the score, what it rewards, formula + lossless/lossy caveat in margin). IMAGE NOT ADDED: a commented-out image block expects `images/silicon-valley-weissman.jpg` - Mark to supply the still (copyrighted HBO image; his call) and uncomment. "5.2" and "used in courses/papers" are from memory - Mark to verify. DONE, approved 2026-11-29 (image still to be supplied by Mark) |
| final summary | delivered 2026-11-29 (script: `notes/sp27-size-summary.py`, run from repo root; compares against 4537374) |
| Final size/time summary | not started |

## Decisions
- L02: `L02Numerics.qmd` was `git mv`'d to `Optional-FloatingPoint.qmd` and kept whole (plus a
  "not required" note at top) rather than holding only the excised sections — the principles depend
  on the earlier examples, so the full original reads better as a standalone detailed page.
  Principle 3 (subtraction magnifies relative error) lives only on the optional page.
- L03 gained `## Computing with Real Numbers` at the end (floating-point summary, Principles 1 and 2,
  link to the optional page). Rendered OK in both profiles.

## Loose ends
- Stale generated output for the old page remains: `_site/L02Numerics.html`, `_freeze/L02Numerics/`,
  `docs/L02Numerics.html` (docs is tracked and published by `make pushbook`).
- L03's flop-count section refers to IEEE-754 before floating point is now introduced — handle in the L03 bullet.
- `_toc.yml` (legacy jupyter-book) still lists L02Numerics; untouched.

## L03 reduction — proposals sent to Mark 2026-11-29 — Mark chose 1-5, NOT 6; implemented, renders OK in both profiles
Overlap with L01 (L01 already covers: the three row operations, a full step-by-step elimination +
backsubstitution example, recognizing 0 = k, the two fundamental questions).
1. Drop the "Row Reduction Operations" recap slide (L03 ~176–182); one-clause reference to L01 instead.
2. Worked example (~237–331): keep Stage 1 (shows swap, pivots, non-pivot column — new vs L01);
   collapse Stage 2's four steps into one before/after.
3. "A Note about Inconsistent Systems": cut to the one new claim (converse of L01's observation).
4. Trim restatement of fundamental questions at the top of "Using the Echelon Form".
Not L01 overlap, but where the time is (optional):
5. Cost section (~351–545): keep flop definition + result ~(2/3)n^3 + row-1 count; move the summation
   algebra to the margin; shorten big-O remark; reword IEEE-754 mention (floating point now comes later).
   Flops ARE used later (L09, L10, L19) so definition and result must stay.
6. Gauss photo appears twice in slides (title slide and next slide).

Word counts (source, incl. code): L03 baseline 3370, L02 baseline 2569; L03 now 3912 (holds both lectures).

## L08 addition (requested by Mark 2026-11-29; approved)
- "Determinants of Larger Matrices" moved from L17 to the end of L08's "Area is Scaled by the
  Determinant" section, preceded by a new rotating 3D figure (unit cube + its image under a 3x3 matrix;
  plain matplotlib, self-contained in the cell).
- Because L08 precedes the matrix inverse (L10), the definition there is phrased with "n pivots"
  instead of "invertible". L17 now recalls the formula in one fragment (book-only margin link back to
  L08) and its Invertibility section derives "invertible iff det != 0" via pivots + IMT.
- The Q17.2 question slide moved with the section and is labelled Q8.3 in L08 (the old Q8.3 went to the
  optional onto/one-to-one page). Mark needs to confirm clicker-question numbering.
- Cross-file `.qmd` links do NOT resolve in the slides profile; keep them inside
  `content-hidden when-profile="slides"` blocks.

## Plotting library (asked 2026-11-29)
Recommendation given to Mark: defer any move away from the home-grown matplotlib library
(laUtilities/demoUtilities) to a separate phase; prototype one lecture in both profiles first
(candidates: manim for showcase animations, Plotly/three.js for interactive 3D). `fig.save()` /
`qr_setting` feed a JSON/DiagramAR export that a replacement must keep or retire. Not yet confirmed by Mark.
New figures in phase 1: plain matplotlib, self-contained per cell.

## L16 intro example — options put to Mark 2026-11-29
Current intro: BU CS majors by cohort year, 4x4 A fitted by least squares (not yet taught; entries opaque).
It is referenced again in the closing section "Eigenvectors Solve Difference Equations" (largest eigenvalue 1.19).
Candidates (eigenvalues verified numerically):
1. Northern spotted owl (Lande 1988, via Lay 5.6): 3 stages, A=[[0,0,.33],[.18,0,0],[0,.71,.94]],
   dominant eigenvalue 0.984 (decline); juvenile survival .30 -> 1.009, .50 -> 1.047 (growth). Other two eigenvalues complex.
2. Fibonacci rabbits: A=[[0,1],[1,1]], dominant eigenvalue 1.618; idealized, not "real".
3. Early-epidemic (exposed/infectious) 2x2 linear model; real process but parameters are my choice, no data on hand.
4. Keep CS-majors data, restructure presentation.

## L17 follow-on (approved by Mark 2026-11-29)
The 4x4 triangular example in L17 "The Characteristic Equation" was replaced by the L16 epidemic matrix
(det via one row replacement -> (lambda-1.1)(lambda-0.4)(1-lambda)); the definition of multiplicity now
uses a hypothetical polynomial (lambda-5)^2(lambda-3)(lambda-1) just before the 6x6 example. Rendered OK; Mark has not objected.

## Library fix (2026-11-29) - tell Mark
`laUtilities.three_d_figure.plotQF` was broken under the current env (numpy 2.5.5): `np.linalg.eig` now returns
complex eigenvectors, which made every quadratic-form surface plot raise "Invalid RGBA argument". Hidden until now by
frozen outputs. Fixed by switching that one call to `np.linalg.eigh` (matrix is symmetric). Any lecture using plotQF
(L24, possibly L25) would have failed on its next re-execution.

## Phase 1 complete (2026-11-29) - nothing committed yet
Final size summary (prose words, book view; est. minutes = slide-visible words + 12/display eq + 45/code cell,
scaled so the median pre-revision lecture = 75 min):
L02 1974->0 (moved; -80 min), L03 2354->2817 (+22), L07 1032->854 (-6), L08 1615->1456 (-5), L09 1951->2450 (+19),
L10 2674->2628 (-1), L12 2381->0 (-79), L13 +16 words (0), L16 1685->2289 (+15), L17 1742->1820 (+2),
L19 3030->1928 (-41), L20 1595->2455 (+37), L24 1811->2758 (+38), L25 2251->2948 (+21), L26 2733->2961 (+4).
Total required text 52,020 -> 50,572 words; est. 1975 -> 1920 min. Optional pages: ~5,100 words.
By this estimate L24 (~123 min) and L20 (~112 min) are now well over one class; L03, L09, L25, L26 ~85-100.
Open items for Mark: commit; supply Silicon Valley still; verify Weissman "5.2" + "used in courses" claims;
clicker-question renumbering (Q8.3 now the determinant question, Q17.2 / Q19.2 gone); stale docs/ pages for
L02 and L12; `_toc.yml` (legacy) still lists removed lectures; phase 2 (new material) and lecture renumbering.

## After phase 1: rebalancing + renumbering (2026-11-29)
See `notes/sp27-rebalance-plan.md` (plan, implementation log, old->new file map). Lecture numbers in the sections above are the OLD numbers.
