# newviz: new visualization strategy

Branch `newviz` (from `master` at `5eb97bc`, 2026-11-29). Nothing committed yet.

## Status (2026-11-29)

All eight rotating figures in `L01LinearEquations.qmd` are converted (1.1-1.5,
1.9, 1.10, 1.14); Mark approved the look of 1.1 first. L01 has no jshtml
animations left. The six formerly static 3D figures in L01 (1.6-1.8, 1.11-1.13,
three across) use the same renderer with `spin = False`, so all fourteen 3D
figures in L01 share one style (Mark asked for matching style; they are now
also draggable, which he has not yet commented on). No other lecture is
touched. Nothing committed.

L02 (`L02RowReductions.qmd`) done 2026-11-29: its only figure, rotating
Figure 2.1, is converted (no 2D figures there). Book page 7.9 MB -> 77 KB.
Lectures still to do: L03 onward.

L03 (`L03VectorEquations.qmd`) 3D figures done 2026-11-29: all eight rotating
figures 3.1-3.8. Book page 47.7 MB -> 79 KB. Its seven 2D figures (one is
slides-only) are also done: they used `ut.plotSetup` + raw `ax.arrow/plot/text`,
and Mark agreed to rewriting such cells onto `two_d_figure`. L03 now has no
matplotlib images. Lectures still to do: L04 onward.

L04-L06 done 2026-11-29 (Mark: "same updates"):
- L04 (`L04Axb.qmd`): 3D figures 4.1, 4.2 converted. LEFT AS MATPLOTLIB: the
  inputs/outputs network diagram (not an axes figure). Book page 12.4 MB -> 70 KB.
- L05 (`L05LinearIndependence.qmd`): 3D figures 5.1-5.4 (5.1 is shown twice; the
  second cell just calls `fig.interactive()` again) and all four 2D figures
  (one is slides-only). Book page 31.8 MB -> 75 KB.
- L06 (`L06LinearTransformations.qmd`, no 3D): converted the (0,1)/(1,0) points
  figure and the u,v -> T(u),T(v) figure; the rotating-parallelogram figure is
  interactive (`exploreRotation`) and, at Mark's follow-up request, so is the
  unit-circle cos/sin figure (`exploreUnitRotation`). LEFT AS MATPLOTLIB at
  Mark's instruction: the `dm.` "linear mapping" images (unit square + shear,
  and the two musical-note cells, which have `echo: true` so their code is
  shown to students).
Lectures still to do: L07 onward.

L07-L10 done 2026-11-29:
- L07: all 29 `dm.` 2D figures (redrawn automatically, see "Automatic redraw"
  below; no cell changes) and the unit-cube 3D figure (cell rewritten onto
  `three_d_figure((7, 1), ...)` with new `plotPolygon`). 5.2 MB -> 146 KB.
- L08: the two side-by-side note figures (automatic) and the book-rotation
  figure, now `ut.rotation_order_figure(...)` with a slider (Mark asked that it
  keep a slider). Mark also asked that the side-by-side figures fit without a
  scrollbar: on the slides I added a slide break before each of those two
  figures' lead-in fragments, capped side-by-side figure size on slides in
  `viz3d.css`, and changed the note figures' ymin from -2 to -1. Both slides
  now measure zero overflow. 2.8 MB -> 92 KB.
- L09: three `dm.` figures (automatic; cells unchanged).
- L10: the three rows of line charts (`plt.tight_layout()` -> `ut.render_figure()`)
  and 3D Figure 10.1. 4.0 MB -> 107 KB.
- L06 was re-rendered so its four `dm.` images are redrawn too (Mark had said
  they could be left; they now match). L06 has no matplotlib images.
Lectures still to do: L11 onward. Only matplotlib image left in L01-L10: the
L04 network diagram.

L11 (`L11ComputerGraphics.qmd`) converted 2026-11-29, per Mark's instructions:
- 2D view of the ball: `ut.render_figure()` (standard style).
- Rotating ball and perspective cube: `ut.wireframe_spin_figure(ax, shapes,
  project=, lines=)` -- keeps a slider (0-360 degrees) plus a play button.
- The four triangle panels are ONE figure:
  `ut.transformation_steps_figure(ax, tri, steps=[...])` with four buttons
  (Start, Scale, Rotate, Translate); the blue original and each intermediate
  result stay in view; the three captions moved into the figure; three slide
  breaks between the old panels were removed.
- LEFT ALONE at Mark's instruction: the Homework 7 video (he will work on it
  separately) -- and the YouTube embed.
- Book page 9.5 MB -> 0.49 MB (what remains is the embedded homework video).
- Tested in headless Chrome (book and slides): sliders, play, all four buttons.

L12-L14 converted 2026-11-29 (Mark: "standard visualizations"):
- L12: four rotating 3D figures, four still 3D figures (`interactive(spin =
  False)`), three raw-matplotlib 2D figures (`ut.render_figure()`). The
  standard-basis figure's `quiver` call became `plotArrow` from the origin
  (the old call drew arrows starting at the tips). 25.7 MB -> 85 KB.
- L13: still 3D Figure 13.2 converted. LEFT ALONE at Mark's instruction: the
  Standard/B-Basis tab widget. Also left: the four-subspaces box diagram (a
  schematic, like the L04 network diagram).
- L14: two pandas line charts (legend, axis titles, dotted reference line),
  the two-vector and eigenspace 2D figures, 3D Figure 14.1, and the three
  vector-field figures -- the last only restyled as they were. 7.2 MB -> 137 KB.
- RESOLVED 2026-11-29: Mark had the three book-only vector-field figures (and
  their text: the shear example and "a more complicated situation") REMOVED
  from the book; eigshow takes their place. The original request was:
- (was OPEN) (Mark, 2026-11-29): "For L14, I need a better way of illustrating the
  vector fields implied by the matrices." Options were proposed to him; no
  choice made yet. The three cells are the ones at "ut.plotVec" /
  "ut.plotArrowVec" loops near the top of L14.
- L07 re-rendered: arrows drawn with `ax.arrow` now take their FILL color
  (blue by default), matching the hand-ported L03 figures.
- Checked in headless Chrome, book and slides: all figures build, no script
  errors.
- L11 YouTube embed: Mark reported "video player configuration error". The
  embed HTML was unchanged from the published site; YouTube now rejects embeds
  that send no referrer (always the case from file://). The cell now writes
  the iframe itself with `referrerpolicy="strict-origin-when-cross-origin"`
  and a responsive width. NOT verified to play (cannot test YouTube here);
  nothing can make it play from file://.

L15-L17 converted 2026-11-29:
- L15: the three opening trajectory animations keep a slider (Mark's request):
  `ut.trajectory_figure(ax, A, x[0], 75, lines=lines, interval=100)` -- slider
  for the step k, play button (plays once), readout of k and x_k. The still
  trajectory on the title slide and the "Initial State" figure use
  `ut.render_figure()`. The LAST figure (Markov chain to steady state) has a
  slider at Mark's request: `ut.trajectory_figure(ax, points=v, color='b',
  connect=False, labels={4: ..., 10: ...})` -- starts at x_0, ends at x_39;
  the x_4 / x_10 labels appear when reached; the points are now one blue
  (they used to cycle through matplotlib's colors). 3.9 MB -> 79 KB.
- L16: four still 2D figures (`ut.render_figure()`; a stray `plt.show();` was
  dropped) and the two trajectory animations (`trajectory_figure`, 50 steps,
  150 ms). 2.5 MB -> 90 KB.
  Mark then asked (2026-11-29) to keep only ONE figure at the end of L16: the
  static image `images/L16-ex1-static.png` was removed from the lecture (the
  file itself is still in `images/`), and its "Span {(2, 1)}" / "Span {(1, 4)}"
  lines were added under the two "Eigenspace for ..." labels of the animated
  figure, with the labels enlarged (size 13). Text labels may now contain a
  newline.
- L17: nothing to convert (no figure cells, only images).
- The reader now keeps the TEXT of an `annotate(...)` call as well as its arrow.
- Unused `animate()` helper definitions were removed from those cells.
- Checked in headless Chrome (book, slides, L15 slides as file://).

L18-L22 converted 2026-11-29 (script: the session's `edit12.py` recipe, now
described here because the scratchpad is not kept):
- 2D cells using `ut.plotSetup` + raw matplotlib: append `ut.render_figure()`.
- still 3D cells: the top-level `fig.ax.view_init(azim=A, elev=E)` line is
  removed and the closing `fig.save()` becomes
  `fig.interactive(azim = A, elev = E, spin = False)` (same viewpoint).
- rotating 3D cells: everything from `fig.save()` on becomes
  `fig.interactive(azim = A, elev = E)`.
- NOTE some cells are fenced as "``` {python}" (with a space); three such cells
  in L21 were missed at first. Check for that variant in later lectures.
- L18: 10 2D + 2 still 3D. L19: 4 rotating 3D. L20: 7 2D (one slides-only) +
  2 still + 1 rotating 3D. L21: 9 still 3D. L22: 9 2D (incl. the house-price
  scatter, 1460 points, with legend and axis titles) + 2 still 3D (axis labels
  u, v, y are read from the matplotlib axes).
- LEFT AS MATPLOTLIB: the L19 bar chart (categorical axis; the reader does not
  handle bars) and the L20 box diagram (a schematic).
- Sizes: L19 18.2 MB -> 82 KB, L20 4.2 MB -> 93 KB; L18/L21/L22 had no
  animations (L22 grew 72 KB -> 305 KB: the scatter's points are in the page).
- Checked in headless Chrome, book and slides: every figure builds, no errors.

L23 converted 2026-11-29 (quadric surfaces):
- `plotQF` now also records `{'type': 'quadric', 'A': ...}`; the browser draws
  z = x^T A x itself: a 72x72 grid, lit (Phong, light fixed relative to the
  viewer), with a mesh drawn on it, cut at the top and bottom of the box with
  clipping planes that follow the figure as it turns.
- Mark's decisions: the four classification figures stay SEPARATE (no combined
  slider figure); level curves and principal axes only where the lecture talks
  about them. I found no place in L23 that does, so neither is drawn anywhere
  (and neither is implemented yet).
- The 3D scene builder was reworked: everything is mapped into box coordinates
  up front. `equalAxes = False` figures (L19, L22, L23 title, L24) are now a
  cube with a separate scale per axis, as in matplotlib; L19 and L22 were
  re-rendered for this. Figures with more than 150 points draw them small.
- L23: 4 rotating + 6 still surfaces (+1 on the title slide, slides only).
  22.5 MB -> 67 KB. The side-by-side P(x) / Q(x) pair uses `display(...)` twice.
- Checked: L23 in book, slides and file://; 3D figures of L01, L03, L07, L10,
  L12, L19, L21, L22 re-checked after the rework.

L24-L26 converted 2026-11-29. ALL 26 LECTURES HAVE NOW BEEN THROUGH THE
CONVERSION (nothing committed yet).
- These three lectures call `ut.redraw_all_figures()` in their setup cell: at
  the end of every cell, each open matplotlib figure of 2D plots is redrawn
  automatically (no per-cell edits; one L26 cell's code is shown to students
  and is unchanged). The 3D cells in L24 were converted with the usual recipe.
- Reader additions for these: scatter plots (`PathCollection`, with per-group
  legend entries), contour plots (`ContourSet`; plus centered text for the
  contour labels), tick positions set with `plt.xticks(...)`, and a guard that
  refuses 3D axes.
- 2D lettering now shrinks when a figure is shown below 80% of its natural
  width (`--viz2d-scale`, floor 0.5), and axis titles stand a fixed distance
  from the tick numbers.
- L24: 3 quadric 3D figures + 5 2D (theta plots, level curves, the two
  unit-circle figures). 9.4 MB -> 280 KB.
- L25: the two line plots; eigshow (added earlier). LEFT AS IMAGES: the boat
  photograph and the rank-k approximation panels (they are images).
- L26: 5 scatter figures (two with ~1,600 documents each; page 68 KB -> 630 KB).
- Checked in headless Chrome, book and slides; earlier data plots re-checked.

FULL RENDER AND LINK CHECK, 2026-11-29 (Mark asked for it):
- Every page re-executed from scratch (`--cache-refresh`, one file at a time):
  34 book pages + 26 slide decks, then `quarto render --profile web` and
  `--profile slides`. 62 of 62 steps succeeded.
- Link check over `_site` (35 pages) and `_revealjs` (27 pages): every local
  src/href and #anchor resolves. One broken link found and fixed: the Ceres
  image credit in L21 had its link text and URL swapped (it was already broken
  on the published site).
- Per-lecture figure counts match what was converted; no figure fell back to a
  matplotlib image; no jshtml animations remain anywhere.
- All 26 lectures loaded in headless Chrome, book and slides: every figure
  builds, no script errors.
- NOT done: `docs/` (the published site) has not been updated -- no rsync, no
  commit, no push. `_site` is 156 MB; `docs/` is still the old 1.9 GB site.
- The checker and scan scripts lived in the session scratchpad (not kept):
  a link checker walking every src/href in built pages, and a headless-Chrome
  scan that loads each lecture and compares figures built against containers.

PUBLISHED 2026-11-29: `master` pushed at `f721de8` (commits `a6dc1bf` new
visualizations, `1539040` resource-path fix, `f721de8` docs/ update). `newviz`
merged and deleted. `docs/` was updated with `rsync -a --exclude
'figure-revealjs/' _site/ docs/` (no --delete; docs/ still carries ~1.8 GB of
pre-Quarto material and `~` backups -- cleaning that is Mark's call).

docs/ CLEANED 2026-11-29 (Mark asked for the old and outdated material to be
removed): `rsync -a --delete --delete-excluded --exclude 'figure-revealjs/'
_site/ docs/`, `.nojekyll` re-created, then per-lecture figure files that no
page references were pruned. docs/ went from 1.9 GB (pre-Quarto Jupyter Book
output `_sources`, `_images`, `_static`, 845 `~` backups, old pages) to 54 MB,
209 files. All 35 pages identical to the build, every link resolves, all 26
lectures scanned from docs/ with no errors. `make pushbook` no longer uses
rsync's `-b`, which is what had been creating the `~` backups.

SHARED FREEZE BETWEEN PROFILES (found while publishing):
- Quarto names a page's frozen result after the OUTPUT FILE EXTENSION
  (`_freeze/<page>/execute-results/html.json`; see `freezeResultFile` in
  quarto.js, Quarto 1.11.9). Book and slides both write `.html`, so they share
  one frozen result per lecture: whichever profile executed last wins, and a
  project render of the other profile silently reuses it (wrong default figure
  sizes, image paths in the other profile's `figure-*` folder).
- Consequence for publishing: execute every page with `--profile web` LAST,
  then `quarto render --profile web`, then copy to docs/. That is what was done.
- Fix, ADOPTED by Mark 2026-11-29 and committed: in
  `_quarto-slides.yml`, `format: revealjs: output-ext: htm`. Slides are then
  written as `.htm` and frozen as `htm.json`, separate from the book's
  `html.json`. Verified: a slides render no longer changes `html.json`; a
  slides project render produced all 26 `.htm` decks with no errors. Slide
  decks are therefore `_revealjs/L01LinearEquations.htm` etc.; the stale
  `.html` decks were deleted from `_revealjs/`.
- Also found and fixed (commit `1539040`): unanchored `resources:` globs made
  each profile's render copy the other profile's output folder into its own.

What is still matplotlib across the book: L04 network diagram, L13
Standard/B-Basis tabs (Mark: leave) and four-subspaces diagram, L19 bar chart,
L20 box diagram, L25 photographs. Also untouched by Mark's instruction: the
L11 Homework 7 video.

## Decision: three.js for rotatable 3D figures (not manim)

- manim renders a fixed video, so it cannot give mouse rotation. It remains a
  candidate for scripted "showcase" animations later; it is not installed.
- Plotly was the other candidate: less code, but a ~4.5 MB library, a generic
  look, and less control over rotation and styling. Not installed either.
- three.js r160 is vendored in `viz3d/src/three.module.min.js` (670 KB, MIT, no
  CDN, shared by every figure on every page).

## How it works

- `laUtilities.three_d_figure.interactive(azim, elev, spin)` returns an HTML
  block: a `<div class="viz3d">` holding the scene as JSON (the `self.desc`
  structure that used to feed the DiagramAR export), plus a stylesheet link and
  a module script tag. Figures are still authored with the same Python calls
  (`plotLinEqn`, `plotIntersection`, ...).
- Pages must work when opened as `file://` (Mark, 2026-11-29). Browsers refuse
  to load JS modules from file://, so pages load ONE ordinary script,
  `viz3d/viz3d.bundle.js`, generated by `python viz3d/build.py` from
  `viz3d/src/viz3d.js` + three.js (pure Python, no bundler). EDIT
  `src/viz3d.js`, THEN RUN build.py; never edit the bundle.
- After changing `laUtilities.py`, render with `--cache-refresh`: the cell
  cache keys on cell source and otherwise serves stale HTML.
- `viz3d/src/viz3d.js` draws each such div: translucent planes with outlined edges,
  lines as thin tubes (dashed supported), points as spheres, bounding box,
  HTML axis labels. Drag rolls the figure freely about its center; double-click
  resets; it spins slowly about x_3 until first dragged (off when the reader
  prefers reduced motion). No zoom or pan, so page scrolling is unaffected.
- A WebGL context exists only while a figure is on screen (browsers allow about
  16 at once; a lecture can have more figures than that).
- `_quarto-web.yml` and `_quarto-slides.yml` list `viz3d/viz3d.bundle.js` and
  `viz3d/viz3d.css` under `project: resources` so they are copied into
  `_site` / `_revealjs`.
- Each labelled edge has small tick marks (about ten, at round values) pointing
  toward its label, and a "0" at the zero of each axis (Mark's requests,
  2026-11-29). No other tick values are shown.
- `PALETTE` in `src/viz3d.js` substitutes softer colors for matplotlib's named
  ones, in one muted style (Mark's request, 2026-11-29): Blue #244b9e, Green
  #268245, Brown #8a3d2e, Red #ba2c2c. Red is not yet seen in any converted figure.
- `set_title()` shows as two centered lines above the figure: figure number,
  then title. A title of the form `$...$` gets subscripts and minus signs
  typeset (enough for `formatEqn` output); other LaTeX is not rendered.
- Lettering shrinks and labels stand further off in small figures (three
  across). `.viz3d` is `width:100%; max-width:540px`, with a fixed 540px
  override inside reveal's `.r-stack`, where a percentage width collapses.
- Lettering: `typeset()` in `src/viz3d.js` is a small hand-written TeX subset
  (sub/superscripts, `\bf`, `\mathbf`, a few symbols, crude `\hat`/`\sqrt`).
  `text()` and `set_title()` now pass the matplotlib TeX string (`tex` field).
  Later lectures use `\hat`, `\sqrt`, `\Vert`, `\perp` in labels; when we get
  there, consider handing math to the page's own renderer (KaTeX on slides,
  MathJax in the book) instead of extending this.
- Arrows: `three_d_figure.plotArrow(start, v, color, length)` (records the
  arrow and still calls matplotlib's quiver). Raw `fig.ax.quiver(...)` calls
  are invisible to the renderer and must be rewritten to `plotArrow`.
- One tick spacing is used for all three axes (from the longest edge).
- Handles object types: polygonsurface, line, point, text, title, arrow. Not
  yet: `plotQF` surfaces.

## 2D figures (Mark's choices, 2026-11-29)

Mark chose: draw 2D figures in the browser with the same script (not a
matplotlib restyle); frameless legend with each equation in its line's color;
tick marks every unit with numbers on every other tick; no interaction.

- `two_d_figure` now records lines (`plotLinEqn`) and points (`plotPoint`,
  `plotVec`) in `self.desc`; `fig.render(legend = True)` returns a
  `<div class="viz2d">` drawn by `Figure2D` in `viz3d/src/viz3d.js`: SVG for
  axes, ticks, lines; HTML for all lettering (same CSS as 3D). Legend goes in
  the corner the lines cross least.
- Added for L03: `plotArrowVec` is recorded (note: `v` is the arrow's END
  point), plus new `plotLine(ptlist, format, color)`, `text(x, y, label, size,
  color)` and `hideTicks()`. Still not recorded: `plotArrow`.
- Porting recipe for cells written as `ax = ut.plotSetup(...)` + raw matplotlib:
  `ut.plotSetup(a,b,c,d,size=)` -> `ut.two_d_figure(name, a,b,c,d, size=)`;
  `ut.centerAxes(ax)` -> `fig.centerAxes()`; `ax.arrow(0,0,x,y,...)` ->
  `fig.plotArrowVec([x,y], color='b')`; `ax.plot([..],[..],'--')` ->
  `fig.plotLine([[x,y],..], '--', color=)`; `ax.text` -> `fig.text`;
  `ut.plotPoint(ax,..)` -> `fig.plotPoint(..)`; `ax.set_xticks([])` ->
  `fig.hideTicks()`; drop the invisible `ax.plot(x, y, '')` autoscale hacks
  and the trailing `print('')`/`;`; end with `fig.render()`. Put numbers that
  prefix a vector inside the math (`r'${}{{\bf v}}$'.format(f)`).
- Colors chosen in the port (matplotlib's were accidental defaults): vector
  arrows 'b' (as the 3D arrows); parallelogram construction lines 'gray'.
- Points and arrows are not clipped at the plot edge; lines are. The right
  margin widens for labels near the right edge.
- Done: the three 2D figures in L01 ('Figure 1.2d.1'-'1.2d.3'). L01 now has no
  matplotlib images at all.

## Click-to-explore 2D figure (Mark's request, 2026-11-29)

L03 "Linear Combinations, Geometrically": the two figures there are now ONE
figure. Mark asked: click anywhere -> the point is shown, labelled with its
"a u + b v" (a, b computed from the click), parallelogram shown faintly; the
upper figure is the base. The lower figure (and the slide break before it) were
removed; the three fragment equations under the figure were kept, and at
Mark's request sit side by side in three columns (each still a fragment).

- `two_d_figure.exploreCombinations(u, v, named={label: (a, b)})` then
  `render()`; drawn by `Figure2D.explore` in `src/viz3d.js`.
- Click or tap picks a point; a mouse can also drag it (touch drags are left
  alone so the page scrolls). Within 9 px of a half-integer combination it
  settles on it, so w, p, q can be hit exactly and show as e.g. "w = 2u + v".
  Coefficients are shown to 2 decimals.

## More 2D pieces added for L04-L06

- `two_d_figure`: `equalAxes()` (one scale on both axes; the figure gives up
  unused height), `plotArc(center, radius, theta1, theta2, format, color)`,
  `plotCurvedArrow(start, end, rad)` (replaces `ax.annotate(... arc3 ...)`).
- `exploreRotation(u, v, angle)`: parallelogram 0,u,u+v,v plus a darker copy
  the reader grabs and turns about the origin; labels T(u), T(v), T(u+v)
  follow; angle shown under the figure; settles on multiples of 15 degrees.
- `exploreUnitRotation(angle, min_angle, max_angle)`: e1, e2 and their images
  on the unit circle; drag a blue point; shows [cos, sin] / [-sin, cos] and
  the numeric values under the figure. Draws everything itself.
- Both use `touch-action: none` only on the grabbable shape, so the page still
  scrolls elsewhere on a phone. Touch NOT yet tried on a real phone.
- Lettering now also handles `\frac`, `\{ \}`, `\;`, `\left`/`\right`
  (ignored), `\cos`/`\sin` etc. (upright), italic Greek.
- Palette additions: 'cyan'/'c' -> #2a9aa0, 'y' -> #b08a1e, 'gray' -> #777777,
  'k' -> #333333.
- Testing: `shotany.mjs`-style headless-Chrome script (in the session
  scratchpad, not kept) visits every `.viz2d`/`.viz3d`, screenshots it and
  drags any `.viz2d-grab`.

## Automatic redraw of matplotlib 2D figures (added for L07-L10)

- `ut.describe_axes(ax)` reads a FINISHED matplotlib Axes (lines, markers,
  `plt.fill` polygons, `ax.arrow`, `annotate` arc3 arrows, text, title, limits,
  centered spines, equal aspect, hidden ticks) into a viz2d description. It
  raises `UnsupportedFigure` for anything else (images, scatters, legends...),
  and such figures are then left as matplotlib images. This is the route for
  the remaining lectures' raw-matplotlib 2D figures.
- `dm.plotSetup()` registers each figure; a `post_execute` callback
  (`demoUtilities._redraw_pending`, inserted AHEAD of matplotlib's inline
  flush) redraws it and closes the matplotlib figure at the end of the cell.
  So cells using `dm.plotSetup/plotSquare/plotShape` plus raw `plt.`/`ax.`
  calls need no edits, including the `echo: true` ones shown to students.
- `ut.render_figure()` as the last line of a cell does the same for any
  figure, including a row of subplots (drawn side by side in `.viz2d-row`).
- Data plots (axes ranges very different) get separate tick spacing per axis;
  planes keep one spacing.
- `ut.rotation_order_figure(dims, face_colors, orders, azim, elev)`: the
  `Turns` class in `src/viz3d.js`; one canvas, one scene per order, slider
  0..2 (first quarter turn, then second) and a play button.

## Added for L11-L14

- Reader (`describe_axes`) also handles: legends (entries from line labels),
  plain-text axis titles (`xtitle`/`ytitle`, for plots of data), `axhline` /
  `axvline`, line widths; calls `ax.apply_aspect()` first.
- `ut.wireframe_spin_figure`, `ut.transformation_steps_figure` (see L11).
- Lettering: `\mathbb`, `\mathcal`, `\operatorname`.
- Lettering (Mark asked to fix the L18 square roots, 2026-11-29): `\sqrt{...}`
  is drawn as a radical sign with a bar over the radicand, and a sub- and
  superscript on the same letter (`v_1^2`) are stacked instead of set side by side.
- Palette: the whole matplotlib default cycle (tab colors) has muted versions.
  The L08 book keeps the exact colors it is given.

## eigshow in JavaScript (Mark's request, 2026-11-29)

Mark: read `eigshow.py`, reimplement it in JavaScript so it can be embedded in
slides and book, and add it to the slides before the vector-field illustration.

- `ut.eigshow_figure(A=None, matrices=None, mode='eigen', svd=False)`; class
  `Eigshow` in `src/viz3d.js` (it builds a `Figure2D` for the axes, rebuilt
  when the matrix changes because the limits depend on the matrix).
- Kept from eigshow.py: x on the unit circle and Ax; the trail of where both
  have been; the dashed columns of A; the matrix menu (same 15 matrices plus
  "random"); Reset; show/hide eigenvectors; the goal line "Make Ax parallel to
  x"; the complex-eigenvalue notice (det and trace were shown at first; Mark
  had them removed 2026-11-29); SVD mode (y perpendicular
  to x, Ay, "make Ax perpendicular to Ay", singular vectors).
- Added: dragging (not only clicking); settling on an eigenvector within 2
  degrees; a green "Ax = lambda x" line with the value when reached; live x
  and Ax coordinates.
- Start/Reset position of x (Mark, 2026-11-29: Ax must not sit on a_1): `startX()`
  picks, from 15..165 degrees, the direction that keeps Ax furthest from both
  columns of A while staying 12 degrees clear of any direction that already
  achieves the aim.
- In L14 it is called with defaults, so eigen mode only (no SVD button; pass
  `svd = True` to show it, e.g. for the SVD lecture). It replaced the
  slides-only "Demo: eigshow" placeholder slide and now also appears in the
  book at the same point, before the (book-only) vector-field figures.
- Position in L14 (Mark moved it, 2026-11-29): its own slide AFTER the
  "special vectors ... Example u, v ... Today we will be studying" slide and
  BEFORE "Definitions"; in the book it follows the u/v example.
- Tested in headless Chrome, book / slides / file://: drag, both eigenvectors
  of the lecture example found (1.25 and -0.5), buttons, several matrices.
- L25 (`L25SVD.qmd`): added at Mark's request with `mode = 'svd', svd = True`,
  on its own slide after the Fig25-1 image and before the Theorem ("{Av_i} is
  an orthogonal basis for Col A"), with a one-sentence lead-in that I wrote.
  SVD mode checked against numpy for the lecture example (1.279, 0.489).
  Nothing else in L25 has been converted.

## Labels are typeset by the page's own math renderer (Mark, 2026-11-29)

- `typeset()` in `src/viz3d.js` now sends each `$...$` segment of a label to
  the renderer the page already loads for its text: KaTeX on the slides
  (`katex.render`, synchronous), MathJax 4 in the book
  (`MathJax.tex2chtmlPromise`, asynchronous, results cached per TeX string).
  The hand-written `texMath()` is kept as the fallback: it is used until the
  renderer has loaded, for good when offline, and for any segment the
  renderer rejects (as `\hat\mathbf{b}` in one L21 title was, before it was fixed).
- MathJax must not be used before `MathJax.startup.promise` resolves: calling
  `startup.document.clear()` / `updateDocument()` earlier left the PAGE's own
  math unrendered (seen as a raw `\(\mathbb{R}^2\)` heading). After each
  batch of labels those two calls run once per animation frame so MathJax adds
  the CSS its output needs.
- MathJax 4 would wrap inline math and makes every formula a tab stop; labels
  are forced onto one line in `viz3d.css` and `tabindex` is removed.
- A label is only re-typeset when its text or the available renderer changes
  (`el.__vizKey`), which keeps dragging smooth in eigshow and the sliders.
- Checked: all 26 lectures in book and slides -- every label in the book goes
  through MathJax and on the slides through KaTeX (1 fallback, in L21); page
  math intact; interactive figures re-tested. NOT checked: offline behaviour.
- The L21 title was rewritten as `\hat{\mathbf{b}}`, so no label falls back
  any more. Committed, pushed, and `docs/` updated the same day.

## JSON export retired, and swept out (Mark, 2026-11-29)

The DiagramAR export is gone completely. What the sweep removed:
- from the lectures (31 `.qmd` files): `qr_setting = None`; the `qr=` and
  `displayAxes=` arguments of `ut.three_d_figure(...)`; the plain-text second
  argument of `fig.text(...)` and `fig.set_title(...)`; `fig.desc[...] = ...`
  lines (axis labels are read from `fig.ax.set_xlabel` etc.); `fig.hideAxes()`.
- from `laUtilities.py`: the `qr` and `displayAxes` parameters, `hideAxes`,
  `showAxes`, `save`, `dont_save`, `json`, the figure-server address and unused
  imports, and the app-only fields `FigureType`, `displayAxes`,
  `triangleIndices`, `content`.
- the tracked `json/` folder, its ignore rule, and the `movefigures` Makefile
  target.
- NEW SIGNATURES: `fig.text(x, y, z, label, size, color='k')` and
  `fig.set_title(title, size=12)` for 3D figures. `self.desc` remains: it is
  what `interactive()` hands to the browser.
- Verified by re-executing every page in both profiles and comparing every
  figure description in the built pages before and after: 61 pages, 404
  figures, identical except the point coordinates in L22 and L26, which use
  unseeded random data and differ on every run. Link check and page scans clean.
- The sweep's call rewriter missed one call that passes its coordinates with a
  star (`fig.text(*(...), label, json, ...)` in L07); fixed by hand. Watch for
  starred arguments if a similar rewrite is ever done again.
- STATUS: in the working tree, not committed, `docs/` not updated, when this
  note was written.

## Verified

Rendered L01 in both profiles; drove headless Chrome against both outputs:
figure builds, no script errors, drag rotates, spin stops after a drag,
double-click resets, context is released off screen, renders sharp on scaled
slides. Same checks pass with both pages opened as file://. Touch works on a phone (Mark, 2026-11-29). Not yet checked: Safari/Firefox on the desktop, print/PDF of slides
(no static fallback image exists yet).

Book page for L01: 52.1 MB before, 80 KB with all eight animations replaced
(plus the shared 685 KB bundle).

Known layout point (same as before the change): on the slides, Figures 1.9/1.10
(two columns under two equation blocks) and 1.14 (under three static figures)
extend below the slide and need scrolling.

## Next steps (each needs Mark's go-ahead)

1. Mark reviews Figure 1.1 in book and slides; adjust look (colors, line
   weights, size, spin, labels).
2. Convert the 3D figures in the other lectures.
3. Decide whether figures where values matter (1.6 onward) need more tick
   values than the zero.
4. Decide on a static fallback for print.
5. Sweep out the retired JSON/QR code.
