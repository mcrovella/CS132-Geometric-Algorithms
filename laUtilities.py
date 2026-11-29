import numpy as np
import matplotlib as mp
import matplotlib.colors as colors
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d import Axes3D
import itertools
import json
# no longer used; there is still some code left to clean up
# import qrcode
import hashlib

url_base = 'https://www.cs.bu.edu/faculty/crovella/cs132-figures'

def viz2d_html(descs):
    """
    The HTML for one or more 2D figure descriptions (several are set side by
    side), to be drawn in the browser by viz3d/viz3d.bundle.js.
    """
    divs = []
    for d in descs:
        payload = json.dumps(d).replace('</', '<\\/')
        import html
        name = html.escape(str(d.get('FigureName', 'figure')), quote = True)
        divs.append(f'<div class="viz2d" role="img" aria-label="{name}">'
                    f'<script type="application/json">{payload}</script></div>')
    body = divs[0] if len(divs) == 1 else '<div class="viz2d-row">' + ''.join(divs) + '</div>'
    return ('<link rel="stylesheet" href="viz3d/viz3d.css">\n' + body + '\n'
            '<script src="viz3d/viz3d.bundle.js"></script>')


class UnsupportedFigure(Exception):
    """raised by describe_axes for a figure it cannot redraw faithfully"""


def describe_axes(ax):
    """
    Read a finished matplotlib 2D Axes and return a description of it that
    viz3d can draw: lines, markers, filled polygons, arrows (ax.arrow),
    curved arrows (annotate with arc3), text and the title.  Raises
    UnsupportedFigure if the Axes holds anything else (an image, a scatter,
    a legend...), so that such figures are left as they are.
    """
    from matplotlib.lines import Line2D
    from matplotlib.patches import Polygon, FancyArrow, Rectangle
    from matplotlib.text import Annotation, Text
    from matplotlib.spines import Spine
    from matplotlib.axis import Axis
    from matplotlib.legend import Legend
    from matplotlib.collections import PathCollection
    from matplotlib.contour import ContourSet
    from matplotlib.ticker import FixedLocator
    if getattr(ax, 'name', '') == '3d':
        raise UnsupportedFigure('a 3D axes')

    def hexcolor(c):
        return colors.to_hex(c)

    fig = ax.figure
    ax.apply_aspect()         # settle the limits if the aspect was set to 'equal'
    w, h = fig.get_size_inches()
    rows, cols = 1, 1
    spec = ax.get_subplotspec()
    if spec is not None:
        rows, cols = spec.get_gridspec().get_geometry()
    xmin, xmax = sorted(float(v) for v in ax.get_xlim())
    ymin, ymax = sorted(float(v) for v in ax.get_ylim())
    centered = ax.spines['left'].get_position() in ('zero', ('data', 0), ('data', 0.0))
    aspect = ax.get_aspect()
    desc = {'FigureName': ax.get_title() or 'figure',
            'xmin': xmin, 'xmax': xmax, 'ymin': ymin, 'ymax': ymax,
            'width': w * 96 / cols, 'height': h * 96 / rows,
            # centered axes are the plane, labelled x_1 and x_2; a label set
            # on the axes themselves is the title of a plot of data
            'xlabel': 'x_1' if centered and not ax.get_xlabel() else '',
            'ylabel': 'x_2' if centered and not ax.get_ylabel() else '',
            'xtitle': ax.get_xlabel(), 'ytitle': ax.get_ylabel(),
            'centered': centered,
            'ticks': len(ax.get_xticks()) > 0 or len(ax.get_yticks()) > 0,
            'equal': aspect == 'equal' or aspect == 1.0,
            'legend': False, 'objects': []}
    if ax.get_title():
        desc['title'] = {'tex': ax.get_title(), 'size': float(ax.title.get_fontsize())}
    # tick positions chosen by the figure itself (plt.xticks(...)) are kept
    if desc['ticks'] and isinstance(ax.xaxis.get_major_locator(), FixedLocator):
        desc['xticks'] = [float(v) for v in ax.get_xticks()]
    if desc['ticks'] and isinstance(ax.yaxis.get_major_locator(), FixedLocator):
        desc['yticks'] = [float(v) for v in ax.get_yticks()]
    objs = desc['objects']
    for art in ax.get_children():
        if isinstance(art, (Spine, Axis)) or art is ax.patch:
            continue
        if isinstance(art, Legend):
            desc['legend'] = True          # entries come from the lines' labels
            continue
        if isinstance(art, Annotation):
            if art.arrow_patch is None:
                raise UnsupportedFigure('annotation without an arrow')
            style = art.arrow_patch.get_connectionstyle()
            objs.append({'type': 'curve', 'color': hexcolor(art.arrow_patch.get_facecolor()),
                         'rad': float(getattr(style, 'rad', 0.0)),
                         'points': [[float(art.xyann[0]), float(art.xyann[1])],
                                    [float(art.xy[0]), float(art.xy[1])]]})
            if art.get_text():
                objs.append({'type': 'text', 'tex': art.get_text(),
                             'size': float(art.get_fontsize()),
                             'color': hexcolor(art.get_color()),
                             'x': float(art.xyann[0]), 'y': float(art.xyann[1])})
        elif isinstance(art, Text):
            if art in (ax.title, ax._left_title, ax._right_title) or not art.get_text():
                continue
            x, y = art.get_position()
            text = {'type': 'text', 'tex': art.get_text(), 'size': float(art.get_fontsize()),
                    'color': hexcolor(art.get_color()), 'x': float(x), 'y': float(y)}
            if art.get_ha() == 'center' and art.get_va() == 'center':
                text['anchor'] = 'center'
            objs.append(text)
        elif isinstance(art, Line2D):
            x = np.asarray(art.get_xdata(), dtype=float)
            y = np.asarray(art.get_ydata(), dtype=float)
            # axhline and axvline run the full width or height of the plot
            if art.get_transform() == ax.get_yaxis_transform():
                x = xmin + x * (xmax - xmin)
            elif art.get_transform() == ax.get_xaxis_transform():
                y = ymin + y * (ymax - ymin)
            ok = ~(np.isnan(x) | np.isnan(y))
            pts = [[float(a), float(b)] for a, b in zip(x[ok], y[ok])]
            alpha = art.get_alpha()
            alpha = 1.0 if alpha is None else float(alpha)
            if art.get_linestyle() not in ('None', 'none', '', ' ') and len(pts) >= 2:
                line = {'type': 'polyline', 'color': hexcolor(art.get_color()),
                        'alpha': alpha, 'linetype': art.get_linestyle(), 'points': pts,
                        'width': 1.5 * float(art.get_linewidth())}
                label = art.get_label()
                if label and not str(label).startswith('_'):
                    line['label'] = str(label)
                objs.append(line)
            if art.get_marker() not in ('None', 'none', '', ' ', None):
                mc = art.get_markerfacecolor()
                for a, b in pts:
                    objs.append({'type': 'point', 'color': hexcolor(mc), 'x': a, 'y': b,
                                 'r': (0.4 if art.get_marker() == '.' else 0.75)
                                      * float(art.get_markersize())})
        elif isinstance(art, ContourSet):
            # level curves: one polyline per piece of each level
            ec = art.get_edgecolor()
            lw = art.get_linewidths()
            for k, path in enumerate(art.get_paths()):
                color = hexcolor(ec[k % len(ec)]) if len(ec) else '#808080'
                width = 1.5 * float(lw[k % len(lw)]) if len(lw) else 1.5
                # split the path into its pieces at each MOVETO, keeping every
                # vertex (to_polygons would thin them out and leave the curves jagged)
                pieces, current = [], []
                codes = path.codes if path.codes is not None else [2] * len(path.vertices)
                for (a, b), code in zip(path.vertices, codes):
                    if code == 1 and current:
                        pieces.append(current)
                        current = []
                    if code == 79:              # CLOSEPOLY: back to the start of this piece
                        if current:
                            current.append(current[0])
                        continue
                    current.append([float(a), float(b)])
                if current:
                    pieces.append(current)
                for piece in pieces:
                    if len(piece) >= 2:
                        objs.append({'type': 'polyline', 'color': color, 'alpha': 1.0,
                                     'linetype': '-', 'width': width, 'points': piece})
        elif isinstance(art, PathCollection):
            # a scatter plot
            offsets = np.asarray(art.get_offsets(), dtype = float)
            fc = art.get_facecolors()
            sizes = art.get_sizes()
            alpha = art.get_alpha()
            label = art.get_label()
            for k, (a, b) in enumerate(offsets):
                rgba = fc[k % len(fc)] if len(fc) else (0.12, 0.47, 0.71, 1.0)
                size = float(sizes[k % len(sizes)]) if len(sizes) else 36.0
                point = {'type': 'point', 'color': hexcolor(rgba), 'x': float(a), 'y': float(b),
                         'r': 0.75 * size ** 0.5,
                         'alpha': float(rgba[3] if alpha is None else alpha)}
                if k == 0 and label and not str(label).startswith('_'):
                    point['label'] = str(label)
                objs.append(point)
        elif isinstance(art, FancyArrow):
            objs.append({'type': 'arrow', 'color': hexcolor(art.get_facecolor()),
                         'points': [[float(art._x), float(art._y)],
                                    [float(art._x + art._dx), float(art._y + art._dy)]]})
        elif isinstance(art, Polygon):
            fc = art.get_facecolor()
            alpha = art.get_alpha()
            objs.append({'type': 'polygon', 'color': hexcolor(fc),
                         'alpha': float(fc[3] if alpha is None else alpha),
                         'points': [[float(a), float(b)] for a, b in art.get_xy()]})
        else:
            raise UnsupportedFigure(type(art).__name__)
    return desc


def render_figure(fig = None):
    """
    Redraw a finished matplotlib figure of 2D plots (one Axes, or a row of
    them) in the style of the other figures, and close it.  Use as the last
    line of a cell.  A figure that cannot be redrawn is left alone.
    """
    from IPython.display import HTML
    fig = plt.gcf() if fig is None else fig
    try:
        descs = [describe_axes(ax) for ax in fig.axes]
    except UnsupportedFigure:
        return None
    plt.close(fig)
    return HTML(viz2d_html(descs))


def trajectory_figure(ax, A = None, x0 = None, nsteps = None, points = None,
                      lines = None, color = 'r', connect = True, labels = None,
                      interval = 100, name = 'x', start = 0):
    """
    A sequence of points shown one step at a time, with a slider (and a play
    button) for the step k.  ax is a matplotlib Axes that sets the frame and
    holds anything that should always be in view.  Give either
       A, x0 and nsteps: the points are x0, A x0, A^2 x0, ...  (nsteps steps), or
       points: the sequence itself, one point per row.
    lines, if given, is a list whose first matplotlib line gives the color;
    connect says whether the points are joined; labels maps a step k to a
    label (text with $math$) that appears beside point k once it is reached;
    interval is the time per step, in milliseconds, when playing.
    """
    from IPython.display import HTML
    if points is None:
        A = np.asarray(A, dtype = float)
        x = np.asarray(x0, dtype = float)
        points = [x]
        for _ in range(nsteps):
            x = A @ x
            points.append(x)
    pts = [[float(p[0]), float(p[1])] for p in points]
    if lines is not None:
        color = lines[0].get_color()
    desc = describe_axes(ax)
    desc['path'] = {'points': pts, 'color': colors.to_hex(color), 'connect': bool(connect),
                    'interval': float(interval), 'name': name, 'start': int(start),
                    'labels': [{'k': int(k), 'tex': tex, 'size': 12}
                               for k, tex in (labels or {}).items()]}
    plt.close(ax.figure)
    return HTML(viz2d_html([desc]))


def wireframe_spin_figure(ax, shapes, project = None, lines = None, start = 0):
    """
    A wireframe turned about the y axis by a slider.  ax is a matplotlib Axes
    that sets the frame (limits, aspect); shapes is a list of arrays whose
    columns are the vertices of one face, in 3D or homogeneous coordinates.
    The picture drawn is  project @ rotation(angle) @ shape, divided by its
    last coordinate, keeping x and y; project (4x4) defaults to the identity.
    lines, if given, are matplotlib lines whose colors are used, face by face.
    """
    from IPython.display import HTML
    desc = describe_axes(ax)
    faces = []
    for f in shapes:
        f = np.asarray(f, dtype = float)
        if f.shape[0] == 3:
            f = np.concatenate((f, np.ones((1, f.shape[1]))))
        faces.append([[round(float(v), 5) for v in col] for col in f.T])
    if lines is not None:
        cols = [colors.to_hex(l.get_color()) for l in lines]
    else:
        cols = [colors.to_hex(c) for c in plt.rcParams['axes.prop_cycle'].by_key()['color']]
    P = np.eye(4) if project is None else np.asarray(project, dtype = float)
    desc['spin'] = {'shapes': faces, 'colors': cols, 'start': float(start),
                    'project': [[float(v) for v in row] for row in P]}
    plt.close(ax.figure)
    return HTML(viz2d_html([desc]))


def transformation_steps_figure(ax, shape, steps, name = 'X', color = 'b',
                                button = 'Start', caption = ''):
    """
    One figure, with a row of buttons that apply a sequence of 2D
    transformations to a shape, one after another.  The original shape and
    each intermediate result stay in view.  ax is a matplotlib Axes that sets
    the frame; shape is an array whose columns are the shape's vertices (2D
    or homogeneous).  Each step is a dict with
       name (e.g. 'S'), button (its label), color, caption, and
       kind and value: 'scale' and a factor, 'rotate' and an angle in
       degrees about the origin, or 'translate' and a vector.
    """
    from IPython.display import HTML
    desc = describe_axes(ax)
    shape = np.asarray(shape, dtype = float)
    if shape.shape[0] == 3:
        shape = shape[:2] / shape[2]
    desc['steps'] = {
        'shape': [[float(a), float(b)] for a, b in shape.T],
        'name': name, 'color': colors.to_hex(color), 'button': button, 'caption': caption,
        'steps': [{'name': st['name'], 'button': st['button'],
                   'color': colors.to_hex(st['color']), 'caption': st.get('caption', ''),
                   'kind': st['kind'],
                   'value': ([float(v) for v in st['value']] if st['kind'] == 'translate'
                             else float(st['value']))}
                  for st in steps]}
    plt.close(ax.figure)
    return HTML(viz2d_html([desc]))


# the matrices offered by eigshow, as in eigshow.py
EIGSHOW_MATRICES = [
    ('[[5/4, 0], [0, 3/4]]', [[5/4, 0], [0, 3/4]]),
    ('[[5/4, 0], [0, -3/4]]', [[5/4, 0], [0, -3/4]]),
    ('[[1, 0], [0, 1]]  (identity)', [[1, 0], [0, 1]]),
    ('[[0, 1], [1, 0]]  (reflection)', [[0, 1], [1, 0]]),
    ('[[0, 1], [-1, 0]]  (rotation by 90 degrees)', [[0, 1], [-1, 0]]),
    ('[[1, 6], [5, 2]]', [[1, 6], [5, 2]]),
    ('[[1/4, 3/4], [1, 1/2]]  (lecture example)', [[1/4, 3/4], [1, 1/2]]),
    ('[[1/4, 3/4], [1/2, 1]]', [[1/4, 3/4], [1/2, 1]]),
    ('[[3/4, 1/4], [1, 1/2]]', [[3/4, 1/4], [1, 1/2]]),
    ('[[3/4, 1/4], [-1/2, 1]]', [[3/4, 1/4], [-1/2, 1]]),
    ('[[1/2, 1], [1/2, 1]]', [[1/2, 1], [1/2, 1]]),
    ('[[1/2, 1], [-1/4, -1/2]]', [[1/2, 1], [-1/4, -1/2]]),
    ('[[3/2, 1], [-1/4, -1/2]]', [[3/2, 1], [-1/4, -1/2]]),
    ('[[0.5, 0.5], [0.5, 0.5]]  (projection)', [[0.5, 0.5], [0.5, 0.5]]),
    ('[[0.8, 0.3], [0.2, 0.7]]  (Markov matrix)', [[0.8, 0.3], [0.2, 0.7]]),
    ('random 2 x 2 matrix', None)]


def eigshow_figure(A = None, matrices = None, mode = 'eigen', svd = False):
    """
    eigshow: the reader drags a unit vector x and watches Ax; the aim is to
    make Ax parallel to x.  A JavaScript version (Eigshow in
    viz3d/src/viz3d.js) of the classic demo, after eigshow.py.
    A is the matrix to start with (default: the lecture example);
    matrices is a list of (label, 2x2 matrix) to choose from, a matrix of
    None meaning "a new random matrix" (default: the list from eigshow.py).
    mode is 'eigen' or 'svd'; svd = True adds a button to switch between them.
    """
    from IPython.display import HTML
    entries = list(EIGSHOW_MATRICES if matrices is None else matrices)
    start = 6 if matrices is None else 0
    if A is not None:
        A = [[float(v) for v in row] for row in np.asarray(A, dtype = float)]
        entries.insert(0, (f'[[{A[0][0]:g}, {A[0][1]:g}], [{A[1][0]:g}, {A[1][1]:g}]]', A))
        start = 0
    scene = {'mode': mode, 'svd': bool(svd), 'start': start,
             'matrices': [{'label': label,
                           'random': M is None,
                           'A': None if M is None else [[float(v) for v in row] for row in M]}
                          for label, M in entries]}
    payload = json.dumps(scene).replace('</', '<\\/')
    return HTML(
        '<link rel="stylesheet" href="viz3d/viz3d.css">\n'
        '<div class="viz-eigshow" role="application" aria-label="eigshow: drag the vector x '
        'and watch Ax (interactive)">'
        f'<script type="application/json">{payload}</script></div>\n'
        '<script src="viz3d/viz3d.bundle.js"></script>')


def redraw_all_figures():
    """
    Call once, in a lecture's setup cell.  From then on, at the end of every
    cell, each open matplotlib figure of 2D plots is redrawn in the style of
    the book's other figures (as render_figure would do), with no change to
    the cell.  Figures that cannot be redrawn (images, 3D axes, bar charts...)
    are left to matplotlib.
    """
    try:
        ip = get_ipython()
    except NameError:
        return
    if ip is None:
        return

    def redraw():
        from IPython.display import display, HTML
        for num in plt.get_fignums():
            fig = plt.figure(num)
            if not fig.axes:
                continue
            try:
                descs = [describe_axes(ax) for ax in fig.axes]
            except UnsupportedFigure:
                continue
            plt.close(fig)
            display(HTML(viz2d_html(descs)))

    callbacks = ip.events.callbacks['post_execute']
    for old in [cb for cb in callbacks if getattr(cb, '_viz_redraw_all', False)]:
        callbacks.remove(old)
    redraw._viz_redraw_all = True
    # ahead of matplotlib's own end-of-cell display
    callbacks.insert(0, redraw)


def rotation_order_figure(dims, face_colors, orders, azim = 25, elev = 20,
                          names = ('x_1', 'x_2', 'x_3')):
    """
    Two (or more) side-by-side views of a box with half-sizes dims and one
    color per face, with a slider that turns the box a quarter turn about
    one coordinate axis and then a quarter turn about another.  orders lists,
    for each view, (axis of first rotation, axis of second rotation).
    face_colors are in the order -x1, +x1, -x2, +x2, -x3, +x3.
    """
    from IPython.display import HTML
    scene = {'dims': [float(d) for d in dims],
             'colors': [colors.to_hex(c) for c in face_colors],
             'orders': [[int(a), int(b)] for a, b in orders],
             'azim': float(azim), 'elev': float(elev), 'names': list(names)}
    payload = json.dumps(scene).replace('</', '<\\/')
    return HTML(
        '<link rel="stylesheet" href="viz3d/viz3d.css">\n'
        '<div class="viz3d-turns" role="img" aria-label="A box rotated about two axes, '
        'in each of the two possible orders (interactive)">'
        f'<script type="application/json">{payload}</script></div>\n'
        '<script src="viz3d/viz3d.bundle.js"></script>')


class two_d_figure:

    def __init__(self,
                     fig_name,
                     xmin = -6.0,
                     xmax = 6.0,
                     ymin = -2.0,
                     ymax = 4.0,
                     size=(6,4)):
        """
        basics of 2D plot setup
        defaults: xmin = -6.0, xmax = 6.0, ymin = -2.0, ymax = 4.0, size=(6,4)
        size is by default 6 inches by 4 inches
        """
        self.fig = plt.figure(figsize=size)
        self.ax = self.fig.add_subplot(1, 1, 1)
        plt.xlim([xmin, xmax])
        plt.ylim([ymin, ymax])
        self.ax.axes.set_xlim([xmin, xmax])
        # a description of the figure, used by render()
        self.desc = {'FigureName': fig_name,
                     'xmin': xmin, 'xmax': xmax, 'ymin': ymin, 'ymax': ymax,
                     'width': size[0] * 96, 'height': size[1] * 96,
                     'xlabel': 'x_1', 'ylabel': 'x_2',
                     'centered': False, 'ticks': True, 'equal': False,
                     'objects': []}

    def render(self, legend = True):
        """
        Return the figure as a vector drawing made in the browser by
        viz3d/viz3d.bundle.js, in the same style as the 3D figures.
        Whatever was added with this class's own methods (plotLinEqn,
        plotLine, plotArrowVec, plotPoint, plotVec, text) is drawn;
        anything drawn directly with matplotlib (fig.ax...) is not.
        If legend is True the equations of the lines are listed.
        """
        from IPython.display import HTML
        plt.close(self.fig)
        return HTML(viz2d_html([dict(self.desc, legend = legend)]))

    def plotPoint (self, x1, x2, color='r'):
        self.ax.plot(x1, x2, '{}o'.format(color))
        self.desc['objects'].append({'type': 'point', 'color': colors.to_hex(color),
                                     'x': float(x1), 'y': float(x2)})

    def plotVec (self, x1, color='r'):
        self.ax.plot(x1[0], x1[1], '{}o'.format(color))
        self.desc['objects'].append({'type': 'point', 'color': colors.to_hex(color),
                                     'x': float(x1[0]), 'y': float(x1[1])})

    def plotArrow (self, x1, x2):
        self.ax.arrow(0.0, 0.0, x1, x2)

    def plotArrowVec(self,
                         v,
                         start = [0,0],
                         head_width=0.2,
                         head_length=0.2,
                         length_includes_head = True,
                         color='Red'):
        try:
            self.ax.arrow(start[0],
                        start[1],
                        v[0]-start[0],
                        v[1]-start[1],
                        head_width=head_width,
                        head_length=head_length,
                        length_includes_head = length_includes_head,
                        color=color)
        # if the arrow length is zero, raises an IndexError
        except IndexError:
            pass
        self.desc['objects'].append(
            {'type': 'arrow', 'color': colors.to_hex(color),
             'points': [[float(start[0]), float(start[1])],
                        [float(v[0]), float(v[1])]]})

    def plotLine(self, ptlist, format='-', color='b', alpha=1.0):
        """
        plot the line through the points in ptlist, each [x, y]
        """
        pts = [[float(p[0]), float(p[1])] for p in ptlist]
        self.ax.plot([p[0] for p in pts], [p[1] for p in pts], format,
                     color=color, alpha=alpha)
        for a, b in zip(pts[:-1], pts[1:]):
            self.desc['objects'].append(
                {'type': 'line', 'color': colors.to_hex(color), 'alpha': alpha,
                 'linetype': format, 'points': [a, b]})

    def text(self, x, y, label, size=12, color='k'):
        """
        put a label (plain text, with TeX between $ signs) at (x, y)
        """
        self.ax.text(x, y, label, size=size, color=color)
        self.desc['objects'].append(
            {'type': 'text', 'tex': label, 'size': size,
             'color': colors.to_hex(color), 'x': float(x), 'y': float(y)})

    def exploreCombinations(self, u, v, named = None,
                            hint = 'click anywhere to see that point as a combination of u and v'):
        """
        Make the rendered figure respond to clicks: the point clicked is
        shown, labelled as a u + b v, with its parallelogram drawn faintly.
        named gives labels for particular combinations, as {label: (a, b)};
        clicking one of those shows, for example, 'w = 2u + v'.
        This affects only render(), not the matplotlib figure.
        """
        self.desc['explore'] = {
            'u': [float(i) for i in u], 'v': [float(i) for i in v], 'hint': hint,
            'named': [{'label': k, 'a': float(a), 'b': float(b)}
                      for k, (a, b) in (named or {}).items()]}

    def equalAxes(self):
        """
        use the same scale on both axes, so that shapes are not distorted
        """
        self.ax.set_aspect('equal')
        self.desc['equal'] = True

    def plotArc(self, center, radius, theta1, theta2, format='-', color='r'):
        """
        plot the part of the circle with the given center and radius that
        runs counterclockwise from angle theta1 to angle theta2 (degrees)
        """
        import matplotlib.patches as patches
        self.ax.add_patch(patches.Arc(center, 2 * radius, 2 * radius, angle=0.,
                                      theta1=theta1, theta2=theta2, linewidth=2,
                                      color=color, linestyle=format))
        self.desc['objects'].append(
            {'type': 'arc', 'color': colors.to_hex(color), 'linetype': format,
             'cx': float(center[0]), 'cy': float(center[1]), 'r': float(radius),
             't1': float(theta1), 't2': float(theta2)})

    def plotCurvedArrow(self, start, end, rad=0.3, color='k'):
        """
        plot a curved arrow from start to end; rad sets how much it bows
        (as in matplotlib's connectionstyle arc3)
        """
        self.ax.annotate("", xy=(end[0], end[1]), xycoords='data',
                         xytext=(start[0], start[1]), textcoords='data',
                         size=20, va="center", ha="center",
                         arrowprops=dict(arrowstyle="simple", color=color,
                                         connectionstyle=f"arc3,rad={rad}"))
        self.desc['objects'].append(
            {'type': 'curve', 'color': colors.to_hex(color), 'rad': float(rad),
             'points': [[float(start[0]), float(start[1])],
                        [float(end[0]), float(end[1])]]})

    def exploreRotation(self, u, v, angle = 90,
                        hint = 'drag the darker parallelogram to rotate it'):
        """
        Show the parallelogram with sides u and v, and a copy of it rotated
        about the origin by angle (degrees) that the reader can grab and
        turn.  This affects only render(), not the matplotlib figure.
        """
        self.desc['rotate'] = {'u': [float(i) for i in u],
                               'v': [float(i) for i in v],
                               'angle': float(angle), 'hint': hint}

    def exploreUnitRotation(self, angle = 30, min_angle = -20, max_angle = 110,
                            hint = 'drag a blue point to change the angle'):
        """
        Show e1 and e2 on the unit circle and their images under a rotation
        by angle (degrees), which the reader can change by dragging:
        e1 goes to [cos, sin] and e2 to [-sin, cos].  The whole figure is
        drawn by render(); nothing needs to be plotted first.
        """
        self.desc['unit'] = {'angle': float(angle), 'min': float(min_angle),
                             'max': float(max_angle), 'hint': hint}

    def hideTicks(self):
        """
        show the axes without tick marks or numbers
        """
        self.ax.set_xticks([])
        self.ax.set_yticks([])
        self.desc['ticks'] = False


    def plotLinEqn (self, a1, a2, b, format='-', color='r', alpha=1.0):
        """
        plot line line corresponding to the linear equation
        a1 x + a2 y = b
        """
        if (a2 != 0):
            # line is not parallel to y axis
            [xmin, xmax] = plt.xlim()
            x1 = xmin
            y1 = (b - (x1 * a1))/float(a2)
            x2 = xmax
            y2 = (b - (x2 * a1))/float(a2)
            plt.plot([x1, x2],
                     [y1, y2],
                     format,
                     label='${}$'.format(formatEqn([a1, a2],b)),
                     color=color,
                     alpha=alpha)
            self.desc['objects'].append(
                {'type': 'line', 'color': colors.to_hex(color), 'alpha': alpha,
                 'linetype': format, 'label': '${}$'.format(formatEqn([a1, a2],b)),
                 'points': [[float(x1), float(y1)], [float(x2), float(y2)]]})
        else:
            # line is parallel to y axis
            [ymin, ymax] = plt.ylim()
            y1 = ymin
            x1 = b / float(a1)
            y2 = ymax
            x2 = b /float(a1)
            plt.plot([x1, x2],
                     [y1, y2],
                     format,
                     label='${}$'.format(formatEqn([a1, a2],b)),
                     color=color,
                     alpha=alpha)
            self.desc['objects'].append(
                {'type': 'line', 'color': colors.to_hex(color), 'alpha': alpha,
                 'linetype': format, 'label': '${}$'.format(formatEqn([a1, a2],b)),
                 'points': [[float(x1), float(y1)], [float(x2), float(y2)]]})
            

    def centerAxes (self):
        self.desc['centered'] = True
        self.ax.spines['left'].set_position('zero')
        self.ax.spines['right'].set_color('none')
        self.ax.spines['bottom'].set_position('zero')
        self.ax.spines['top'].set_color('none')
        # self.ax.spines['left'].set_smart_bounds(True)
        # self.ax.spines['bottom'].set_smart_bounds(True)
        self.ax.xaxis.set_ticks_position('bottom')
        self.ax.yaxis.set_ticks_position('left')
        bounds = np.array([self.ax.axes.get_xlim(),
                               self.ax.axes.get_ylim()])
        self.ax.plot(bounds[0][0],bounds[1][0],'')
        self.ax.plot(bounds[0][1],bounds[1][1],'')

def set_axes_equal(ax):
    '''Make axes of 3D plot have equal scale so that spheres appear as spheres,
    cubes as cubes, etc..  This is one possible solution to Matplotlib's
    ax.set_aspect('equal') and ax.axis('equal') not working for 3D.

    Input
      ax: a matplotlib axis, e.g., as output from plt.gca().

      from https://stackoverflow.com/questions/13685386/matplotlib-equal-unit-length-with-equal-aspect-ratio-z-axis-is-not-equal-to
    '''
    x_limits = ax.get_xlim3d()
    y_limits = ax.get_ylim3d()
    z_limits = ax.get_zlim3d()

    x_range = abs(x_limits[1] - x_limits[0])
    x_middle = np.mean(x_limits)
    y_range = abs(y_limits[1] - y_limits[0])
    y_middle = np.mean(y_limits)
    z_range = abs(z_limits[1] - z_limits[0])
    z_middle = np.mean(z_limits)

    # The plot bounding box is a sphere in the sense of the infinity
    # norm, hence I call half the max range the plot radius.
    plot_radius = 0.5*max([x_range, y_range, z_range])

    ax.set_xlim3d([x_middle - plot_radius, x_middle + plot_radius])
    ax.set_ylim3d([y_middle - plot_radius, y_middle + plot_radius])
    ax.set_zlim3d([z_middle - plot_radius, z_middle + plot_radius])

def perp_sym(vertex, pt1, pt2, size):
    ''' Construct the two lines needed to create a perpendicular-symbol
    at vertex vertex and heading toward points pt1 and pt2, given size
    Usage: 
    perpline1, perpline2 = perp_sym(...)
    plt.plot(perpline1[0], perpline1[1], 'k', lw = 1)
    plt.plot(perpline2[0], perpline2[1], 'k', lw = 1)
    '''
    arm1 = pt1 - vertex
    arm2 = pt2 - vertex
    arm1unit = arm1 / np.linalg.norm(arm1)
    arm2unit = arm2 / np.linalg.norm(arm2)
    leg1 = np.array([vertex, vertex + (size * arm1unit)]) + (size * arm2unit)
    leg2 = np.array([vertex, vertex + (size * arm2unit)]) + (size * arm1unit)
    return((leg1.T, leg2.T))
    
class three_d_figure:
    
    def __init__ (self,
                      fig_num,
                      fig_desc = '',
                      xmin = -3.0,
                      xmax = 3.0,
                      ymin = -3.0,
                      ymax = 3.0,
                      zmin = -3.0,
                      zmax = 3.0,
                      figsize=(6,4),
                      qr = None,
                      displayAxes = True,
                      equalAxes = True):

        if len(fig_num) != 2:
            raise ValueError('fig_num should be (lec, fig)')

        fig_name = f'Figure {fig_num[0]}.{fig_num[1]}'
        self.fig_num = fig_num
        
        # possible values: None (no QR code displayed),
        # url (url based QR code displayed), direct
        valid_qr = [None, 'url', 'direct']
        self.qr = qr  
        if self.qr not in valid_qr:
            raise ValueError('Invalid qr argument')
        self.fig = plt.figure(figsize=figsize)
        if self.qr == None:
            # only plot the figure, no QR code
            self.ax = self.fig.add_subplot(111, projection='3d')
                                               #, proj_type='ortho')
            # this is not implemented in mp3d as of Apr 2020
            # self.ax.set_aspect('equal')
            if equalAxes:
                set_axes_equal(self.ax)
        else:
            # plot the figure and the QR code next to it
            self.ax = self.fig.add_subplot(121, projection='3d', position=[0,0,1,1])
            self.ax2 = self.fig.add_subplot(122,position=[1.2, 0.125, 0.75, 0.75])
        # self.ax.axes.set_title(fig_desc)
        self.equalAxes = equalAxes
        self.ax.axes.set_xlim([xmin, xmax])
        self.ax.axes.set_ylim([ymin, ymax])
        self.ax.axes.set_zlim([zmin, zmax])
        self.ax.axes.set_xlabel('$x_1$',size=15)
        self.ax.axes.set_ylabel('$x_2$',size=15)
        self.ax.axes.set_zlabel('$x_3$',size=15)
        self.desc = {}
        self.desc['FigureName'] = fig_name
        self.desc['FigureType'] = 'three_d_with_axes'
        self.desc['FigureDescription'] = fig_desc
        self.desc['xmin'] = xmin
        self.desc['xmax'] = xmax
        self.desc['ymin'] = ymin
        self.desc['ymax'] = ymax
        self.desc['zmin'] = zmin
        self.desc['zmax'] = zmax
        self.desc['xlabel'] = 'x_1'
        self.desc['ylabel'] = 'x_2'
        self.desc['zlabel'] = 'x_3'
        self.desc['objects'] = []
        self.desc['displayAxes'] = displayAxes

    # at present, this only hides axes in the json (app)
    # axes are draw in matplotlib in all cases
    def hideAxes(self):
        self.desc['displayAxes'] = False
        # can we use plt.axes('off') here? 

    def showAxes(self):
        self.desc['displayAxes'] = True
        
    def plotPoint (self, x1, x2, x3, color='r', alpha=1.0,
                       marker = '{}o'):
        # do the plotting
        self.ax.plot([x1], [x2], marker.format(color), zs=[x3])
        # save the graphics element
        hex_color = colors.to_hex(color)
        self.desc['objects'].append(
            {'type': 'point',
             'transparency': alpha,
             'color': hex_color,
             'points': [{'x': float(x1), 'y': float(x2), 'z': float(x3)}]})

    def plotLinEqn(self, l1, color='Green', alpha=0.3):
        """
        plot the plane corresponding to the linear equation
        a1 x + a2 y + a3 z = b
        where l1 = [a1, a2, a3, b]
        """
        pts = self.intersectionPlaneCube(l1)
        ptlist = np.array([np.array(i) for i in pts])
        x = ptlist[:,0]
        y = ptlist[:,1]
        z = ptlist[:,2]
        if (len(x) > 2):
            try:
                triang = mp.tri.Triangulation(x, y)
            except:
                # this happens where there are triangles parallel to
                # the z axis so some points in the x,y plane are
                # repeated (which is illegal for a triangulation)
                # this is a hack but it works!
                try:
                    triang = mp.tri.Triangulation(x, z)
                    triang.y = y
                except:
                    triang = mp.tri.Triangulation(z, y)
                    triang.x = x
            # save the graphics element
            hex_color = colors.to_hex(color)
            self.desc['objects'].append(
                {'type': 'polygonsurface',
                 'color': hex_color,
                 'transparency': alpha,
                 'points': [{'x': p[0], 'y': p[1], 'z': p[2]} for p in pts],
                 'triangleIndices': [int(y) for x in triang.triangles
                                         for y in x]})
            # do the plotting
            self.ax.plot_trisurf(triang,
                                     z,
                                     color=color,
                                     alpha=alpha,
                                     linewidth=0,
                                     shade=False)

    def plotPolygon(self, pts, color='Blue', alpha=0.3):
        """
        plot a flat, convex polygon given its corners (in order)
        """
        from mpl_toolkits.mplot3d.art3d import Poly3DCollection
        pts = [[float(i) for i in p] for p in pts]
        self.ax.add_collection3d(Poly3DCollection([pts], facecolor=color,
                                                  edgecolor=color, alpha=alpha))
        self.desc['objects'].append(
            {'type': 'polygonsurface', 'color': colors.to_hex(color),
             'transparency': alpha,
             'points': [{'x': p[0], 'y': p[1], 'z': p[2]} for p in pts],
             'triangleIndices': []})

    def intersectionPlaneCube(self, l1):
        ''' 
        returns the vertices of the polygon defined
        by the intersection of a plane
        and the rectangular prism defined by the limits of the axes
        '''
        bounds = np.array([self.ax.axes.get_xlim(),
                               self.ax.axes.get_ylim(),
                               self.ax.axes.get_zlim()])
        coefs = l1[:3]
        b = l1[3]
        points = []
        for x, y, z in itertools.product([0,1],repeat=3):
            corner = [x, y, z]
            # 24 corner-pairs 
            for i in range(3):
                # but only consider each edge once (12 unique edges)
                if corner[i] == 1:
                    continue
                # we are looking for the intesection of the line defined by
                # the two constant values with the plane
                if coefs[i] == 0.0:
                    continue
                isect = (b - np.sum([coefs[k] * bounds[k][corner[k]]
                            for k in range(3) if k != i]))/float(coefs[i])
                if ((isect >= bounds[i][0]) & (isect <= bounds[i][1])):
                    pt = [bounds[k][corner[k]] for k in range(3)]
                    pt[i] = isect
                    points.append(tuple(pt))
        return set(points)

    def text(self, x, y, z, mpl_label, json_label, size, color='k'):
        hex_color = colors.to_hex(color)
        self.desc['objects'].append({
            'type': 'text', 
            'content': json_label,
            'tex': mpl_label,
            'size': size,
            'color': hex_color,
            'points': [{'x': float(x), 'y': float(y), 'z': float(z)}]})
        self.ax.text(x, y, z, mpl_label, size=size)

    def set_title(self, mpl_title, json_title = None, size = 12):
        self.fig.suptitle(f'Figure {self.fig_num[0]:d}.{self.fig_num[1]:d}')
        self.ax.set_title(mpl_title, size=size)
        if json_title == None:
            json_title = mpl_title
        self.desc['objects'].append({'type': 'title', 'label': json_title,
                                     'tex': mpl_title})

    def plotLine(self, in_ptlist, color, line_type='-', alpha=1.0):
        ptlist = [[float(i) for i in j] for j in in_ptlist]
        hex_color = colors.to_hex(color)
        self.desc['objects'].append({'type': 'line',
                                     'color': hex_color,
                                     'transparency': alpha,
                                     'linetype': line_type,
             'points': [{'x': p[0], 'y': p[1], 'z': p[2]} for p in ptlist]})
        ptlist = np.array(ptlist).T
        self.ax.plot(ptlist[0,:],
                         ptlist[1,:],
                         line_type,
                         zs = ptlist[2,:],
                         color=color)

    def plotArrow(self, start, v, color='Blue', length=1.0, **kwargs):
        """
        Plot an arrow from the point start, in the direction of v, of
        length times the length of v.  Other arguments go to matplotlib's
        quiver (e.g. lw, arrow_length_ratio).
        """
        start = [float(i) for i in start]
        end = [s + length * float(i) for s, i in zip(start, v)]
        self.ax.quiver(*start, *[float(i) for i in v], length=length,
                       color=color, **kwargs)
        self.desc['objects'].append({'type': 'arrow',
                                     'color': colors.to_hex(color),
                                     'points': [{'x': p[0], 'y': p[1], 'z': p[2]}
                                                for p in (start, end)]})

    def plotPerpSym(self, vertex, pt1, pt2, size):
        ''' Plot in 3D the two lines needed to create a perpendicular-symbol
        at vertex vertex and heading toward points pt1 and pt2, given size
        '''
        perpline1, perpline2 = perp_sym(vertex, pt1, pt2, size)
        self.plotLine([perpline1[:,0], perpline1[:,1]], 'k', '-')
        self.plotLine([perpline2[:,0], perpline2[:,1]], 'k', '-')
        
    def plotIntersection(self, eq1, eq2, line_type='-',color='Blue'):
        """
        plot the intersection of two linear equations in 3d
        """
        hex_color = colors.to_hex(color)
        bounds = np.array([self.ax.axes.get_xlim(),
                               self.ax.axes.get_ylim(),
                               self.ax.axes.get_zlim()])
        tmp = np.array([np.array(eq1), np.array(eq2)])
        A = tmp[:,:-1]
        b = tmp[:,-1]
        ptlist = []
        for i in range(3):
            vars = [k for k in range(3) if k != i]
            A2 = A[:][:,vars]
            for j in range(2):
                b2 = b - bounds[i,j] * A[:,i]
                try:
                    pt = np.linalg.inv(A2).dot(b2)
                except:
                    continue
                if ((pt[0] >= bounds[vars[0]][0])
                    & (pt[0] <= bounds[vars[0]][1])
                    & (pt[1] >= bounds[vars[1]][0])
                    & (pt[1] <= bounds[vars[1]][1])):
                    point = [0,0,0]
                    point[vars[0]] = pt[0]
                    point[vars[1]] = pt[1]
                    point[i] = bounds[i,j]
                    ptlist.append(point)
        self.plotLine(ptlist, color, line_type)

    def plotCube(self, pt, color='Blue'):
        """
        plot a 3d wireframe parallelipiped with one corner on the origin
        """
        endpoints = np.concatenate((np.array([[0,0,0]]),np.array([pt])))
        for x, y, z in itertools.product([0, 1], repeat=3):
            # we are plotting each line twice; not bothering to fix this
            corner = [endpoints[x,0],endpoints[y,1], endpoints[z,2]]
            # from each corner, plot the edges adjacent to that corner
            if (x == 0):
                ptlist = [[endpoints[x,0], endpoints[y,1], endpoints[z,2]],
                        [endpoints[1-x,0], endpoints[y,1], endpoints[z,2]]]
                self.plotLine(ptlist, color)
            if (y == 0):
                ptlist = [[endpoints[x,0], endpoints[y,1], endpoints[z,2]],
                        [endpoints[x,0], endpoints[1-y,1], endpoints[z,2]]]
                self.plotLine(ptlist, color)
            if (z == 0):
                ptlist = [[endpoints[x,0], endpoints[y,1], endpoints[z,2]],
                        [endpoints[x,0], endpoints[y,1], endpoints[1-z,2]]]
                self.plotLine(ptlist, color)

    def plotSpan(self, u, v, color='Blue'):
        """
        Plot the plane that is the span of u and v
        """
        # we are looking for a single equation ax1 + bx2 + cx3 = 0
        # it is homogeneous because it is a subspace (span)
        # we have two solutions [a b c]'u = 0 and [a b c]'v = 0
        # this corresponds to a linear system in [a b c]
        # with coefficient matrix [u; v; 0]
        A = np.array([u, v])
        # put A in reduced row echelon form
        # assumes the line connecting the two points is
        # not parallel to any axes!
        A[0] = A[0]/A[0][0]
        A[1] = A[1] - A[1][0] * A[0]
        A[1] = A[1] / A[1][1]
        A[0] = A[0] - A[0][1] * A[1]
        # now use c=1 to fix a single solution
        a = -A[0][2]
        b = -A[1][2]
        c = 1.0
        self.plotLinEqn([a, b, c, 0.0], color)

    def plotQF(self, qf_mat, color='Red', alpha=1.0):
        """
        Plot the quadratic form that is given by 2x2 symmetric matrix qf_mat
        """
        # for interactive(): the browser draws the surface z = x^T A x itself
        self.desc['objects'].append(
            {'type': 'quadric', 'color': colors.to_hex(color), 'transparency': alpha,
             'A': [[float(v) for v in row] for row in np.asarray(qf_mat, dtype = float)]})
        # helper functions
        
        # evaluate the qf at a particular x, y
        def eval_qf(qf, x, y):
            xvec = np.array([x, y])
            return xvec.T @ qf @ xvec

        # find the portion that is contained within two ranges r1 and r2
        def range_intersect(r1, r2):
            if np.all(np.isnan([r1[0], r2[0]])):
                lo = np.nan
            else:
                lo = np.nanmax([r1[0], r2[0]])
            if np.all(np.isnan([r1[1], r2[1]])):
                hi = np.nan
            else:
                hi = np.nanmin([r1[1], r2[1]])
            return [lo, hi]

        # find the union of two ranges r1 and r2
        def range_union(r1, r2):
            if np.all(np.isnan([r1[0], r2[0]])):
                lo = np.nan
            else:
                lo = np.nanmin([r1[0], r2[0]])
            if np.all(np.isnan([r1[1], r2[1]])):
                hi = np.nan
            else:
                hi = np.nanmax([r1[1], r2[1]])
            return [lo, hi]

        xmin, xmax = self.ax.axes.get_xlim()
        ymin, ymax = self.ax.axes.get_ylim()
        zmin, zmax = self.ax.axes.get_zlim()

        # first find the limits of x and y for grid creation
        # the limits will occur along the eigenvectors of the QF
        # qf_mat is symmetric, so use eigh, which always returns real values
        # (np.linalg.eig returns a complex result in recent versions of numpy)
        e, v = np.linalg.eigh(qf_mat)

        # we will build a grid on which we'll evaluate the QF.
        # to draw the boundary of the surface precisely,
        # the boundaries of the grid need to exactly fall where
        # the QF crosses either the upper or lower Z bounding planes.
        # furthermore, it is important for the boundary to exactly
        # hit the points where the most extreme points of the ellipse
        # fall.

        # first we find the points where the extreme points of the ellipse
        # fall.  If this is an indefinite QF, this will find the point
        # where the saddle intersects the z planes

        # this helper function computes those extreme points, ie,
        # x_limit is the +/- value of x that lies on a given eigenvector
        # and for which the qf = some_z.
        # note that when we are on a line, the QF becomes a stanard
        # quadratic, and we solve for where it equals z by using the
        # quadratic formula (-b +/ sqrt(b2 - 4ac))/2a.
        # this fn may return nans, which we handle in range computation later
        def axes_limit(qf, z, evec):
            if evec[0] != 0:
                # for any eigenvector evec, y = alpha x,
                # so alpha = y/x = evec[1]/evec[0]
                alf = evec[1]/evec[0]
                # substituting y = alf x into the quadratric form yields
                denom = (qf[0, 0] + alf * (qf[0, 1] + qf[1, 0])
                             + alf**2 * qf[1, 1])
                if (denom == 0) or ((z / denom) < 0):
                    return [[np.nan, np.nan],[np.nan, np.nan]]
                else:
                    x = np.sqrt(z / denom)
                    return [[-x, -alf*x], [x, alf*x]]
            else:
                # if evec[0] = 0, the evec is parallel to the y axis, so
                # switch places of x and y since y can't be given in terms of x
                alf = evec[0]/evec[1]
                denom = (qf[1, 1] + alf * (qf[0, 1] + qf[1, 0])
                            + alf**2 * qf[0, 0])
                if (denom == 0) or ((z / denom) < 0) :
                    return [[np.nan, np.nan],[np.nan, np.nan]]
                else:
                    y = np.sqrt(z / denom)
                    return [[-alf*y, -y], [alf*y, y]]

        # considering both eigenvectors, find the range of x for y = zmax
        r1 = axes_limit(qf_mat, zmax, v[:,0])
        r2 = axes_limit(qf_mat, zmax, v[:,1])
        # take the union of the x ranges given by the two eignvectors
        xrange_max = range_union([r1[0][0], r1[1][0]], [r2[0][0], r2[1][0]])
        # same thing for zmin
        r1 = axes_limit(qf_mat, zmin, v[:,0])
        r2 = axes_limit(qf_mat, zmin, v[:,1])
        xrange_min = range_union([r1[0][0], r1[1][0]], [r2[0][0], r2[1][0]])
        # final xrange is union of ranges for zmin and zmax
        final_xrange = range_union(xrange_max, xrange_min)
        # but not extending beyond the plotting box
        final_xrange = range_intersect([xmin, xmax], final_xrange)

        gridsize = 50

        # the x values of the grid
        x_vals = np.linspace(final_xrange[0], final_xrange[1], gridsize)

        # now for each x value, we need to compute the y bounds of the grid
        # making sure the fall (if needed) on the exact point where the
        # sruface passes through the zmin or zmax planes

        # helper function to solve a single quadratic equation
        # a x**2 + b x + c = 0
        def quad_zeros(a, b, c):
            disc = b**2 - 4*a*c
            if disc < 0:
                return [np.nan, np.nan]
            elif a == 0:
                return [np.nan, np.nan]
            else:
                return sorted([(-b - np.sqrt(disc))/(2*a),
                                   (-b + np.sqrt(disc))/(2*a)])

        # helper function to find the y values for which the QF
        # evaluated along a given constant x line crosses a given z value
        def solve_y(qf_in, x, z):
            A = qf_in[1, 1]
            B = (qf_in[1, 0] + qf_in[0, 1]) * x
            C = (qf_in[0, 0] * x**2) - z
            return quad_zeros(A, B, C)

        # the grid points
        X = []
        Y = []
        Z = []


        for x in x_vals:
            y_min_intcpt, y_max_intcpt = solve_y(qf_mat, x, zmax)
            if np.isnan(y_min_intcpt):
                # surface does not cross the zmax plane
                y_min_intcpt, y_max_intcpt = solve_y(qf_mat, x, zmin)
                if np.isnan(y_min_intcpt):
                    # surface does not cross the zmin plane
                    ztest = eval_qf(qf_mat, x, ymin)
                    if ((ztest <= zmax) & (ztest >= zmin)):
                        # surface lies entirely within z boundaries
                        # (this should not happen)
                        X += gridsize*[x]
                        valids = list(np.linspace(ymin, ymax, gridsize))
                        Y += valids
                        Z += [eval_qf(qf_mat, x, y)
                                for x, y in zip(gridsize*[x], valids)]
                    else:
                        # surface lies entirely outside z boundaries
                        pass
                else:
                    # surface crosses zmin but not zmax plane
                    X += gridsize*[x]
                    y_start, y_end = range_intersect(
                        [y_min_intcpt, y_max_intcpt], [ymin, ymax])
                    valids = list(np.linspace(y_start, y_end, gridsize))
                    Y += valids 
                    Z += [eval_qf(qf_mat, x, y)
                              for x, y in zip(gridsize*[x], valids)] 
            else:
                # surface does cross zmax plane
                # need to decide if range in between crossings
                # is in or out of visualization cube
                # WORK ON THIS -- GENERALIZE to zmin plane --
                # THEN generalize notion of axes_limits computed above
                # note that triangulation may have trouble
                # dealing with region between, where surface is out of box
                # perhaps put one point in between, with a zvalue of nan?
                y_start, y_end = range_intersect(
                    [y_min_intcpt, y_max_intcpt], [ymin, ymax])
                y_min_intcpt, y_max_intcpt = solve_y(qf_mat, x, zmin)
                if np.isnan(y_min_intcpt):
                    # surface does not cross the zmin plane
                    X += gridsize*[x]
                    valids = list(np.linspace(y_start, y_end, gridsize))
                    Y += valids 
                    Z += [eval_qf(qf_mat, x, y)
                              for x, y in zip(gridsize*[x], valids)] 
                else:
                    # surface crosses zmin and zmax planes
                    # have already taken zmax crossings into account
                    # in y_start, y_end
                    y_start, y_end = range_intersect(
                        [y_min_intcpt, y_max_intcpt], [y_start, y_end])
                    X += gridsize*[x]
                    valids = list(np.linspace(y_start, y_end, gridsize))
                    Y += valids 
                    Z += [eval_qf(qf_mat, x, y)
                              for x, y in zip(gridsize*[x], valids)]

        # now that we have the grid defined, define the triangles
        # to form the triangulation for the surface.   We do our
        # own triangulation because the standard (delaunay) triangulation
        # introduces artifacts at the edge of a concave surface.
        # trigulation scheme used ensures that triangles are only formed
        # among adjacent points on the grid (never further away)
        def coord_to_ndx(i, j):
            return i*gridsize + j

        def triang1(i, j):
            return [coord_to_ndx(i, j), coord_to_ndx(i+1, j),
                        coord_to_ndx(i, j+1)]

        def triang2(i, j):
            return [coord_to_ndx(i+1, j), coord_to_ndx(i+1, j+1),
                        coord_to_ndx(i, j+1)]

        triangles = []
        for i in range(gridsize-1):
            for j in range(gridsize-1):
                triangles.append(triang1(i,j))
                triangles.append(triang2(i,j))  

        triang = mp.tri.Triangulation(X, Y, triangles=triangles)

        # and plot it!
        self.ax.plot_trisurf(triang,
                            Z,
                            color=color,
                            alpha=alpha,
                            linewidth=0)

        hex_color = colors.to_hex(color)
        self.desc['objects'].append(
                {'type': 'quadraticform',
                     'color': hex_color,
                 'transparency': alpha,
                 'a11': qf_mat[0][0],
                 'a12': qf_mat[0][1],
                 'a21': qf_mat[1][0],
                 'a22': qf_mat[1][1]
                })


    def rotate(self, start=0, end=360, increment=5):
        from matplotlib import animation
        # return an animation that rotates the figure using
        # this nifty js viewer
        mp.rcParams['animation.html'] = 'jshtml'

        # putting plt.show() works for %matplotlib notebook
        def display(angle, *fargs):
            fargs[0].view_init(azim=angle)
            # plt.show()

        return mp.animation.FuncAnimation(self.fig, 
                                    display, 
                                    frames=np.arange(start, end, increment), 
                                    fargs=[self.ax],
                                    interval=100, 
                                    repeat=False)
        
    def interactive(self, azim = -60, elev = 30, spin = True):
        """
        Return the figure as an interactive 3D view (rendered in the
        browser by viz3d/viz3d.bundle.js; source in viz3d/src/) that can be rotated with the mouse.
        azim and elev set the starting view, as in matplotlib's view_init.
        If spin is True the figure turns slowly until it is first dragged.
        """
        from IPython.display import HTML
        plt.close(self.fig)
        scene = dict(self.desc, azim = azim, elev = elev, spin = spin,
                     equal = bool(self.equalAxes))
        # axis labels may have been changed on the matplotlib axes
        for key, get in (('xlabel', self.ax.get_xlabel), ('ylabel', self.ax.get_ylabel),
                         ('zlabel', self.ax.get_zlabel)):
            if get():
                scene[key] = get().strip('$')
        # '</' must not appear inside a script element
        payload = json.dumps(scene).replace('</', '<\\/')
        return HTML(
            '<link rel="stylesheet" href="viz3d/viz3d.css">\n'
            f'<div class="viz3d" role="img" aria-label="{self.desc["FigureName"]}: '
            f'{self.desc["FigureDescription"]} (interactive 3D figure)">'
            f'<script type="application/json">{payload}</script></div>\n'
            # an ordinary script (not a module) so that pages also work when
            # opened as file://; it is built by viz3d/build.py
            '<script src="viz3d/viz3d.bundle.js"></script>')

    def save(self, qrviz = None):
        # The JSON export (json/Fig<lec>.<k>.json, for the DiagramAR app)
        # was retired in November 2026.  This method is kept only so that
        # existing calls continue to work.
        if self.equalAxes:
            set_axes_equal(self.ax)

    def dont_save(self):
        return

    def json(self):
        return(json.dumps(self.desc))

def plotSetup(xmin = -6.0, xmax = 6.0, ymin = -2.0, ymax = 4.0, size=(6,4)):
    """
    basics of 2D plot setup
    defaults: xmin = -6.0, xmax = 6.0, ymin = -2.0, ymax = 4.0, size=(6,4)
    size is by default 6 inches by 4 inches
    """
    fig = plt.figure(figsize=size)
    ax = fig.add_subplot(1, 1, 1)
    plt.xlim([xmin, xmax])
    plt.ylim([ymin, ymax])
    ax.axes.set_xlim([xmin, xmax])
    return ax

def formatEqn(coefs, b):
    """
    format a set of coefficients as a linear equation in text
    """
    leadingLabel = {-1: '-{} x_{}', 0: '', 1: '{} x_{}'}
    followingLabel = {-1: ' - {} x_{}', 0: '', 1: ' + {} x_{}'}
    nterms = len(coefs)
    i = 0
    # skip initial terms with coefficient zero
    while ((i < nterms) and (np.sign(coefs[i]) == 0)):
        i += 1
    # degenerate equation 
    if (i == nterms):
        return '0 = {}'.format(b)
    # first term is formatted slightly differently
    if (np.abs(coefs[i]) == 1):
        label = leadingLabel[np.sign(coefs[i])].format('',i+1)
    else:
        label = leadingLabel[np.sign(coefs[i])].format(np.abs(coefs[i]),i+1)
    # and the rest of the terms if any exist
    for j in range(i+1,len(coefs)):
        if (np.abs(coefs[j]) == 1):
            label = label + followingLabel[np.sign(coefs[j])].format('',j+1)
        else:
            label = label + followingLabel[np.sign(coefs[j])].format(np.abs(coefs[j]),j+1)
    label = label + ' = {}'.format(b)
    return label

def plotPoint (ax, x1, x2, color='r'):
    ax.plot(x1, x2, '{}o'.format(color))

def plotVec (ax, x1, color='r'):
    ax.plot(x1[0], x1[1], '{}o'.format(color))

def plotArrow (ax, x1, x2):
    ax.arrow(0.0, 0.0, x1, x2)

def plotArrowVec(ax, v, start = [0,0], head_width=0.2, head_length=0.2, length_includes_head = True, color='Red'):
    try:
        ax.arrow(start[0],start[1],v[0]-start[0],v[1]-start[1],head_width=head_width, head_length=head_length, length_includes_head = length_includes_head, color=color)
    # if the arrow length is zero, raises an IndexError
    except IndexError:
        pass

def plotLinEqn (a1, a2, b, format='-', color='r'):
    """
    plot line line corresponding to the linear equation
    a1 x + a2 y = b
    """
    [xmin, xmax] = plt.xlim()
    x1 = xmin
    y1 = (b - (x1 * a1))/float(a2)
    x2 = xmax
    y2 = (b - (x2 * a1))/float(a2)
    plt.plot([x1, x2],[y1, y2], format, label='${}$'.format(formatEqn([a1, a2],b)),color=color)

def centerAxes (ax):
    ax.spines['left'].set_position('zero')
    ax.spines['right'].set_color('none')
    ax.spines['bottom'].set_position('zero')
    ax.spines['top'].set_color('none')
    #ax.spines['left'].set_smart_bounds(True)
    #ax.spines['bottom'].set_smart_bounds(True)
    ax.xaxis.set_ticks_position('bottom')
    ax.yaxis.set_ticks_position('left')
    bounds = np.array([ax.axes.get_xlim(), ax.axes.get_ylim()])
    ax.plot(bounds[0][0],bounds[1][0],'')
    ax.plot(bounds[0][1],bounds[1][1],'')

def noAxes(ax):
    ax.axes.get_yaxis().set_visible(False)
    ax.axes.get_xaxis().set_visible(False)
    ax.set_frame_on(False)
        
def plotSetup3d(xmin = -3.0, xmax = 3.0, ymin = -3.0, ymax = 3.0, zmin = -3.0, zmax = 3.0, figsize=(6,4)):
    fig = plt.figure(figsize=figsize)
    ax = fig.add_subplot(111, projection='3d')
    ax.axes.set_xlim([xmin, xmax])
    ax.axes.set_ylim([ymin, ymax])
    ax.axes.set_zlim([zmin, zmax])
    ax.axes.set_xlabel('$x_1$',size=15)
    ax.axes.set_ylabel('$x_2$',size=15)
    ax.axes.set_zlabel('$x_3$',size=15)
    return ax

def plotPoint3d (ax, x1, x2, x3, color='r'):
    ax.plot([x1], [x2], '{}o'.format(color), zs=[x3])
    
def plotLinEqn3d(ax, l1, color='Green'):
    """
    plot the plane corresponding to the linear equation
    a1 x + a2 y + a3 z = b
    where l1 = [a1, a2, a3, b]
    """
    pts = intersectionPlaneCube(ax, l1)
    ptlist = np.array([np.array(i) for i in pts])
    x = ptlist[:,0]
    y = ptlist[:,1]
    z = ptlist[:,2]
    if (len(x) > 2):
        try:
            triang = mp.tri.Triangulation(x, y)
        except:
            # this happens where there are triangles parallel to the z axis
            # so some points in the x,y plane are repeated (which is illegal for a triangulation)
            # this is a hack but it works!
            try:
                triang = mp.tri.Triangulation(x, z)
                triang.y = y
            except:
                triang = mp.tri.Triangulation(z, y)
                triang.x = x
        ax.plot_trisurf(triang, z, color=color, alpha=0.3, linewidth=0, shade=False)

def intersectionPlaneCube(ax, l1):
    # returns the vertices of the polygon defined by the intersection of a plane
    # and the rectangular prism defined by the limits of the axes
    bounds = np.array([ax.axes.get_xlim(),
                           ax.axes.get_ylim(),
                           ax.axes.get_zlim()])
    coefs = l1[:3]
    b = l1[3]
    points = []
    for x, y, z in itertools.product([0,1],repeat=3):
        corner = [x, y, z]
        # 24 corner-pairs 
        for i in range(3):
            # but only consider each edge once (12 unique edges)
            if corner[i] == 1:
                continue
            # we are looking for the intersection of the line defined by
            # the two constant values with the plane
            if coefs[i] == 0.0:
                continue
            isect = (b - np.sum([coefs[k] * bounds[k][corner[k]]
                                     for k in range(3) if k != i]))/float(coefs[i])
            if ((isect >= bounds[i][0]) & (isect <= bounds[i][1])):
                pt = [bounds[k][corner[k]] for k in range(3)]
                pt[i] = isect
                points.append(tuple(pt))
    return set(points)

def plotIntersection3d(ax, eq1, eq2, type='-',color='Blue'):
    """
    plot the intersection of two linear equations in 3d
    """
    bounds = np.array([ax.axes.get_xlim(), ax.axes.get_ylim(), ax.axes.get_zlim()])
    tmp = np.array([np.array(eq1), np.array(eq2)])
    A = tmp[:,:-1]
    b = tmp[:,-1]
    ptlist = []
    for i in range(3):
        vars = [k for k in range(3) if k != i]
        A2 = A[:][:,vars]
        for j in range(2):
            b2 = b - bounds[i,j] * A[:,i]
            try:
                pt = np.linalg.inv(A2).dot(b2)
            except:
                continue
            if (pt[0] >= bounds[vars[0]][0]) & (pt[0] <= bounds[vars[0]][1]) & (pt[1] >= bounds[vars[1]][0]) & (pt[1] <= bounds[vars[1]][1]):
                point = [0,0,0]
                point[vars[0]] = pt[0]
                point[vars[1]] = pt[1]
                point[i] = bounds[i,j]
                ptlist.append(point)
    ptlist = np.array(ptlist).T
    ax.plot(ptlist[0,:], ptlist[1,:], type, zs = ptlist[2,:], color=color)

def plotCube(ax, pt, color='Blue'):
    """
    plot a 3d wireframe parallelipiped with one corner on the origin
    """
    endpoints = np.concatenate((np.array([[0,0,0]]),np.array([pt])))
    for x in [0, 1]:
        for y in [0, 1]:
            for z in [0, 1]:
                # we are plotting each line twice; not bothering to fix this
                corner = [endpoints[x,0],endpoints[y,1], endpoints[z,2]]
                # from each corner, plot the edges adjacent to that corner
                ax.plot([endpoints[x,0],endpoints[1-x,0]],[endpoints[y,1],endpoints[y,1]],zs=[endpoints[z,2],endpoints[z,2]],color=color)
                ax.plot([endpoints[x,0],endpoints[x,0]],[endpoints[y,1],endpoints[1-y,1]],zs=[endpoints[z,2],endpoints[z,2]],color=color)
                ax.plot([endpoints[x,0],endpoints[x,0]],[endpoints[y,1],endpoints[y,1]],zs=[endpoints[z,2],endpoints[1-z,2]],color=color)
                
def plotSpan3d(ax, u, v, color='Blue'):
    """
    Plot the plane that is the span of u and v
    """
    # we are looking for a single equation ax1 + bx2 + cx3 = 0
    # it is homogeneous because it is a subspace (span)
    # we have two solutions [a b c]'u = 0 and [a b c]'v = 0
    # this corresponds to a linear system in [a b c]
    # with coefficient matrix [u; v; 0]
    A = np.array([u, v])
    # put A in reduced row echelon form
    # assumes the line connecting the two points is
    # not parallel to any axes!
    A[0] = A[0]/A[0][0]
    A[1] = A[1] - A[1][0] * A[0]
    A[1] = A[1] / A[1][1]
    A[0] = A[0] - A[0][1] * A[1]
    # now use c=1 to fix a single solution
    a = -A[0][2]
    b = -A[1][2]
    c = 1.0
    plotLinEqn3d(ax, [a, b, c, 0.0], color)
    
