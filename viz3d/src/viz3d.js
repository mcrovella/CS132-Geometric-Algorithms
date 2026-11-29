// viz3d.js -- 3D (interactive) and 2D (still) figures for the CS132 book and slides.
//
// Each figure is a <div class="viz3d"> holding a <script type="application/json">
// scene description (written by laUtilities.three_d_figure.interactive()).
// The figure can be dragged to rotate it freely about its center.
//
// A WebGL context is created only while a figure is on screen, and released
// when it leaves, so a page can hold many figures without hitting the
// browser's limit on simultaneous contexts.

import * as THREE from './three.module.min.js';

const CAMERA_DISTANCE = 7.6;   // far enough that the box never leaves the frame
const FOV = 30;
const TUBE = 0.012;          // line radius, in units of the half-width of the box
const SPIN_RATE = 0.25;      // radians per second, before the reader takes over

// Softer stand-ins for matplotlib's named colors, which are harsh on screen.
// Keys are the hex values matplotlib gives; anything not listed is used as is.
const PALETTE = {
    '#0000ff': '#244b9e',     // 'Blue', 'b'
    '#008000': '#268245',     // 'Green', 'g'
    '#a52a2a': '#8a3d2e',     // 'Brown'
    '#ff0000': '#ba2c2c',     // 'Red', 'r'
    '#bfbf00': '#b08a1e',     // 'y'
    '#808080': '#777777',     // 'gray'
    '#00ffff': '#2a9aa0',     // 'cyan', 'c'
    '#00bfbf': '#2a9aa0',     // 'c'
    '#000000': '#333333',     // 'k'
    '#bf00bf': '#8a4a9e',     // 'm'
    // matplotlib's default color cycle ('tab:blue', 'tab:orange', ...)
    '#1f77b4': '#244b9e', '#ff7f0e': '#c9772b', '#2ca02c': '#268245', '#d62728': '#ba2c2c',
    '#9467bd': '#7a5aa6', '#8c564b': '#8f4f2e', '#e377c2': '#c06a9f', '#7f7f7f': '#777777',
    '#bcbd22': '#9a9a2c', '#17becf': '#2a9aa0',
};
function shade(hex) { return PALETTE[String(hex).toLowerCase()] ?? hex; }

function vec(p) { return new THREE.Vector3(p.x, p.y, p.z); }

// order the vertices of a planar convex polygon around its centroid
function orderPolygon(pts) {
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
    let n = new THREE.Vector3();
    for (let i = 1; i < pts.length && n.lengthSq() < 1e-12; i++)
        for (let j = i + 1; j < pts.length && n.lengthSq() < 1e-12; j++)
            n.crossVectors(pts[i].clone().sub(pts[0]), pts[j].clone().sub(pts[0]));
    n.normalize();
    const u = pts[0].clone().sub(c).normalize();
    const v = new THREE.Vector3().crossVectors(n, u);
    const ang = p => { const d = p.clone().sub(c); return Math.atan2(d.dot(v), d.dot(u)); };
    return pts.slice().sort((a, b) => ang(a) - ang(b));
}

function tube(a, b, radius, material) {
    const d = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(radius, radius, d.length(), 10, 1, false);
    const m = new THREE.Mesh(g, material);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return m;
}

function addLine(group, a, b, radius, material, dashed, unit) {
    if (!dashed) { group.add(tube(a, b, radius, material)); return; }
    const len = a.distanceTo(b), dash = 0.07 * unit, gap = 0.05 * unit;
    const dir = b.clone().sub(a).normalize();
    for (let s = 0; s < len; s += dash + gap) {
        const e = Math.min(s + dash, len);
        group.add(tube(a.clone().addScaledVector(dir, s), a.clone().addScaledVector(dir, e),
                       radius, material));
    }
}

// Lettering.  Labels and titles are written as for matplotlib: plain text
// with TeX between dollar signs, e.g.  'Span{$\bf v$}'  or  '$x_1 - 2x_2 = 5$'.
// typeset() handles the small part of TeX the figures use: sub/superscripts,
// bold (\bf, \mathbf), a few symbols, and equation spacing.  Anything it does
// not know is dropped rather than shown as raw TeX.
const TEX_GREEK = {          // set in italic, like variables
    lambda: 'λ', theta: 'θ', alpha: 'α', beta: 'β', gamma: 'γ',
    phi: 'φ', sigma: 'σ', mu: 'μ', pi: 'π', epsilon: 'ε',
};
const TEX_SYMBOLS = {
    perp: '⊥', Vert: '‖', cdot: '·', times: '×', ldots: '…',
    dots: '…', le: '≤', ge: '≥', ne: '≠', in: '∈',
};
const TEX_BLACKBOARD = { R: '\u211d', C: '\u2102', N: '\u2115', Z: '\u2124', Q: '\u211a' };
const TEX_SCRIPT = { B: '\u212c', H: '\u210b', L: '\u2112', R: '\u211b', E: '\u2130', F: '\u2131' };
const TEX_FUNCTIONS = ['cos', 'sin', 'tan', 'log', 'det', 'dim', 'min', 'max'];

function texMath(src) {
    const out = document.createElement('span');
    out.className = 'viz3d-math';
    let i = 0;
    const piece = (cls, text) => {
        const s = document.createElement('span');
        if (cls) s.className = cls;
        s.textContent = text;
        return s;
    };
    // parse until the end of the current {group}; returns the nodes made
    const group = (bold, upright) => {
        const nodes = [];
        let afterOp = true;                       // for telling unary from binary minus
        let scripted = -1;                        // where the last sub/superscript was added
        const atom = (b, u) => {                  // one argument: {group} or a single item
            while (src[i] === ' ') i++;
            if (src[i] === '{') { i++; const g = group(b, u); i++; return g; }
            return item(b, u);
        };
        const item = (b, u) => {
            const ch = src[i++];
            if (ch === '\\') {
                const m = /^[A-Za-z]+/.exec(src.slice(i));
                if (!m) {
                    const c = src[i++];
                    if (c === '{' || c === '}') return [piece('viz3d-upright', c)];
                    if (c === ';' || c === ',' || c === ' ' || c === ':') return [piece('', ' ')];
                    return [];
                }
                const name = m[0];
                i += name.length;
                if (name === 'bf') { bold = true; return []; }
                if (name === 'mathbf' || name === 'boldsymbol' || name === 'textbf') return atom(true, u);
                if (name === 'mathrm' || name === 'text' || name === 'operatorname') return atom(b, true);
                if (name === 'mathbb' || name === 'mathcal') {
                    const made = atom(b, true);
                    const table = name === 'mathbb' ? TEX_BLACKBOARD : TEX_SCRIPT;
                    for (const node of made) if (table[node.textContent]) node.textContent = table[node.textContent];
                    return made;
                }
                if (name === 'hat') { const a = atom(b, u); a.push(piece('', '̂')); return a; }
                if (name === 'sqrt') {
                    // a radical sign, with a bar over what is under the root
                    const root = document.createElement('span');
                    root.className = 'viz3d-sqrt';
                    const inside = document.createElement('span');
                    inside.className = 'viz3d-radicand';
                    inside.append(...atom(b, u));
                    root.append(piece('viz3d-upright viz3d-radical', '√'), inside);
                    return [root];
                }
                if (name === 'frac') {
                    const f = document.createElement('span');
                    f.className = 'viz3d-frac';
                    const top = document.createElement('span'), bot = document.createElement('span');
                    top.append(...atom(b, u));
                    bot.append(...atom(b, u));
                    f.append(top, bot);
                    return [f];
                }
                if (TEX_FUNCTIONS.includes(name)) return [piece('viz3d-upright', `${name} `)];
                if (name in TEX_GREEK) return [piece(b ? 'viz3d-bold' : '', TEX_GREEK[name])];
                if (name in TEX_SYMBOLS) return [piece('viz3d-upright', TEX_SYMBOLS[name])];
                return [];
            }
            if (ch === '{') { const g = group(b, u); i++; return g; }
            if (/[A-Za-z]/.test(ch)) return [piece(b ? 'viz3d-bold' : u ? 'viz3d-upright' : '', ch)];
            return [piece(b ? 'viz3d-bold' : 'viz3d-upright', ch)];
        };
        while (i < src.length && src[i] !== '}') {
            const ch = src[i];
            if (ch === ' ') { i++; continue; }
            if (ch === '_' || ch === '^') {
                i++;
                const e = document.createElement(ch === '_' ? 'sub' : 'sup');
                e.append(...atom(bold, upright));
                // a subscript and a superscript on the same letter (v_1^2) are
                // set one above the other, not side by side
                const prev = nodes[nodes.length - 1];
                if (prev && scripted === nodes.length && prev.tagName && prev.tagName !== e.tagName
                    && (prev.tagName === 'SUB' || prev.tagName === 'SUP')) {
                    const both = document.createElement('span');
                    both.className = 'viz3d-scripts';
                    const sup = e.tagName === 'SUP' ? e : prev, sub = e.tagName === 'SUB' ? e : prev;
                    nodes.pop();
                    both.append(sup, sub);
                    nodes.push(both);
                } else {
                    nodes.push(e);
                    scripted = nodes.length;          // a script was just added here
                }
                afterOp = false;
            } else if ('+-=<>'.includes(ch)) {
                i++;
                const sign = ch === '-' ? '−' : ch;
                nodes.push(piece('viz3d-upright', afterOp && ch === '-' ? sign : `\u2004${sign}\u2004`));
                afterOp = true;
            } else if (ch === ',') {
                i++;
                nodes.push(piece('viz3d-upright', ', '));
                afterOp = true;
            } else {
                const made = item(bold, upright);
                if (made.length) afterOp = ch === '(' || ch === '[';
                nodes.push(...made);
            }
        }
        return nodes;
    };
    out.append(...group(false, false));
    return out;
}

// Which of the page's own math renderers is ready: KaTeX (the slides) or
// MathJax (the book).  Both are loaded from the network by the page itself,
// so for a moment after loading -- or for good, offline -- there is neither.
function mathRenderer() {
    if (window.katex && typeof window.katex.render === 'function') return 'katex';
    const MJ = window.MathJax;
    if (MJ && typeof MJ.tex2chtmlPromise === 'function' && MJ.startup && MJ.startup.document) {
        // MathJax must first finish typesetting the page's own math: asking it
        // to refresh its styles before then leaves the page's math unset
        if (mathJaxSettled === null) {
            mathJaxSettled = false;
            Promise.resolve(MJ.startup.promise).then(() => { mathJaxSettled = true; },
                                                     () => { mathJaxSettled = true; });
        }
        if (mathJaxSettled) return 'mathjax';
    }
    return null;
}
let mathJaxSettled = null;

// MathJax output for a piece of TeX, kept so that a label that is set again
// and again (while something is being dragged) costs nothing after the first time
const mathJaxCache = new Map();
function mathJaxNode(tex) {
    if (mathJaxCache.has(tex)) return mathJaxCache.get(tex).then(n => n && n.cloneNode(true));
    const made = window.MathJax.tex2chtmlPromise(tex, { display: false }).then(node => {
        if (node.querySelector('mjx-merror, [data-mjx-error]')) return null;
        // a label is not a place to tab to, or to open MathJax's menu from
        node.removeAttribute('tabindex');
        return node;
    }).catch(() => null);
    if (mathJaxCache.size > 400) mathJaxCache.clear();
    mathJaxCache.set(tex, made);
    return made.then(n => n && n.cloneNode(true));
}

// labels set before the page's renderer was ready, to be set again when it is
const mathWaiting = new Map();

// MathJax adds the styles its output needs when asked; ask once per frame
let mathJaxStylesPending = false;
function refreshMathJaxStyles() {
    if (mathJaxStylesPending) return;
    mathJaxStylesPending = true;
    requestAnimationFrame(() => {
        mathJaxStylesPending = false;
        try {
            window.MathJax.startup.document.clear();
            window.MathJax.startup.document.updateDocument();
        } catch (e) { /* the labels are still readable without it */ }
    });
}

// Set a label.  text: plain text with $math$ in it; if allMath, the whole
// string is math.  The math is typeset by the page's own renderer, so that
// it matches the math in the surrounding text; texMath() above is used until
// that renderer is ready, and for anything the renderer rejects.
function typeset(el, text, allMath) {
    text = String(text);
    const how = mathRenderer();
    const key = `${how}|${allMath ? 'M' : 'T'}|${text}`;
    if (el.__vizKey === key) return;                 // already shows exactly this
    el.__vizKey = key;
    const parts = allMath ? [{ math: true, s: text }]
        : text.split('$').map((s, k) => ({ math: k % 2 === 1, s })).filter(p => p.s);
    const build = nodes => {
        el.textContent = '';
        parts.forEach((p, i) => {
            if (p.math) { el.append(nodes[i]); return; }
            p.s.split('\n').forEach((piece, n) => {          // a newline starts a new line
                if (n) el.append(document.createElement('br'));
                el.append(piece);
            });
        });
    };
    const plain = () => build(parts.map(p => p.math ? texMath(p.s) : null));
    if (!how) {
        plain();
        mathWaiting.set(el, [text, allMath]);
        return;
    }
    mathWaiting.delete(el);
    const wrap = node => {
        const span = document.createElement('span');
        span.className = 'viz-tex';
        if (node) span.append(node);
        return span;
    };
    const tex = s => s.replace(/°/g, '^\\circ');
    if (how === 'katex') {
        build(parts.map(p => {
            if (!p.math) return null;
            const span = wrap();
            try {
                window.katex.render(tex(p.s), span, { throwOnError: true, strict: 'ignore' });
                return span;
            } catch (e) { return texMath(p.s); }
        }));
        return;
    }
    // MathJax answers asynchronously.  Until it does, keep what is already
    // shown if that came from MathJax (no flicker while a label is changing).
    if (!el.__vizRendered) plain();
    Promise.all(parts.map(p => !p.math ? null
        : mathJaxNode(tex(p.s)).then(node => node ? wrap(node) : texMath(p.s))))
        .then(nodes => {
            if (el.__vizKey !== key) return;          // the label has changed again since
            build(nodes);
            el.__vizRendered = true;
            refreshMathJaxStyles();
        });
}

// once the page's renderer arrives, set the waiting labels again
function upgradeMathWhenReady() {
    let tries = 0;
    const timer = setInterval(() => {
        if (mathRenderer()) {
            clearInterval(timer);
            const waiting = [...mathWaiting];
            mathWaiting.clear();
            for (const [el, [text, allMath]] of waiting) if (el.isConnected) typeset(el, text, allMath);
        } else if (++tries > 120) clearInterval(timer);       // half a minute: give up, keep texMath
    }, 250);
}

class Figure {
    constructor(el) {
        this.el = el;
        this.desc = JSON.parse(el.querySelector('script[type="application/json"]').textContent);
        this.stage = document.createElement('div');
        this.stage.className = 'viz3d-stage';
        this.stage.setAttribute('data-prevent-swipe', '');   // reveal.js: don't change slide on drag
        el.appendChild(this.stage);
        this.hint = document.createElement('div');
        this.hint.className = 'viz3d-hint';
        this.hint.textContent = 'drag to rotate · double-click to reset';
        el.appendChild(this.hint);

        this.clips = [];
        this.buildScene();
        this.spinning = this.desc.spin !== false &&
            !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.renderer = null;
        this.visible = false;
        this.dragging = false;
        this.attachEvents();

        new IntersectionObserver(entries => {
            this.visible = entries[entries.length - 1].isIntersecting;
            if (this.visible) this.start(); else this.stop();
        }, { rootMargin: '200px' }).observe(this.stage);
        new ResizeObserver(() => this.resize()).observe(this.stage);
    }

    buildScene() {
        const d = this.desc;
        const lo = new THREE.Vector3(d.xmin, d.ymin, d.zmin);
        const hi = new THREE.Vector3(d.xmax, d.ymax, d.zmax);
        const center = lo.clone().add(hi).multiplyScalar(0.5);
        // Figure coordinates are mapped into a box centered on the origin.
        // Normally one scale serves all three axes (the longest edge gets
        // half-width 1).  If the figure asks for unequal axes, each axis is
        // scaled separately and the box is a cube, as in matplotlib.
        const ext = hi.clone().sub(lo).multiplyScalar(0.5);
        const longest = Math.max(ext.x, ext.y, ext.z);
        const unit = d.equal === false ? ext.clone() : new THREE.Vector3(longest, longest, longest);
        const V = p => new THREE.Vector3((p.x - center.x) / unit.x, (p.y - center.y) / unit.y,
                                         (p.z - center.z) / unit.z);
        const half = 1, radius = TUBE;           // sizes below are in units of the box's half-width

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
        this.camera.position.set(0, 0, CAMERA_DISTANCE);

        // rotor turns under the mouse; model holds everything, in box coordinates
        this.rotor = new THREE.Group();
        this.model = new THREE.Group();
        this.rotor.add(this.model);
        this.scene.add(this.rotor);
        this.home = this.viewQuaternion(d.azim ?? -60, d.elev ?? 30);
        this.rotor.quaternion.copy(this.home);

        // the bounding box
        this.model.add(new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(2 * ext.x / unit.x, 2 * ext.y / unit.y,
                                                          2 * ext.z / unit.z)),
            new THREE.LineBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.55 })));

        // each labelled edge carries small tick marks pointing out toward
        // its label (HTML, positioned each frame), so it is clear which
        // edge the label names; the zero of each axis is marked
        this.labels = [];
        const tickLen = 0.045, zeroOff = 0.10, off = 0.29;
        const ticks = [];
        // one tick spacing for all three axes when they share a scale;
        // otherwise each axis has its own
        const nice = raw => {
            const mag = Math.pow(10, Math.floor(Math.log10(raw)));
            return [1, 2, 5, 10].map(m => m * mag).find(m => m >= raw - 1e-9);
        };
        const axis = (label, k, base, out) => {
            // k: index of the coordinate that varies along this edge
            // base: a point on the edge; out: unit direction away from the box
            const key = 'xyz'[k], a = lo[key], b = hi[key];
            const step = nice(2 * (d.equal === false ? ext[key] : longest) / 10);
            for (let t = Math.ceil(a / step - 1e-9) * step; t <= b + 1e-9 * step; t += step) {
                const p = base.clone(); p[key] = t;
                const q = V(p);
                ticks.push(q.x, q.y, q.z);
                q.addScaledVector(out, tickLen);
                ticks.push(q.x, q.y, q.z);
                if (Math.abs(t) < 1e-9 * step) {
                    // mark the zero of each axis
                    const z = base.clone(); z[key] = 0;
                    this.addLabel('0', V(z), undefined, out, zeroOff);
                    this.labels[this.labels.length - 1].span.classList.add('viz3d-tick');
                }
            }
            const mid = base.clone(); mid[key] = (a + b) / 2;
            this.addLabel(label, V(mid), undefined, out, off, 'math');
        };
        const r = Math.SQRT1_2;
        axis(d.xlabel, 0, new THREE.Vector3(0, lo.y, lo.z), new THREE.Vector3(0, -r, -r));
        axis(d.ylabel, 1, new THREE.Vector3(hi.x, 0, lo.z), new THREE.Vector3(r, 0, -r));
        axis(d.zlabel, 2, new THREE.Vector3(hi.x, hi.y, 0), new THREE.Vector3(r, r, 0));
        const tg = new THREE.BufferGeometry();
        tg.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
        this.model.add(new THREE.LineSegments(tg,
            new THREE.LineBasicMaterial({ color: 0x555555, transparent: true, opacity: 0.8 })));

        const manyPoints = d.objects.filter(o => o.type === 'point').length > 150;
        for (const obj of d.objects) {
            const color = new THREE.Color(shade(obj.color));
            const alpha = obj.transparency ?? 1.0;
            if (obj.type === 'polygonsurface') {
                const pts = orderPolygon(obj.points.map(V));
                const pos = [];
                for (let i = 1; i + 1 < pts.length; i++)
                    for (const p of [pts[0], pts[i], pts[i + 1]]) pos.push(p.x, p.y, p.z);
                const g = new THREE.BufferGeometry();
                g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
                this.model.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({
                    color, transparent: true, opacity: Math.min(1, alpha + 0.08),
                    side: THREE.DoubleSide, depthWrite: false })));
                const edge = new THREE.MeshBasicMaterial({ color });
                pts.forEach((p, i) => addLine(this.model, p, pts[(i + 1) % pts.length],
                                              0.6 * radius, edge, false, half));
            } else if (obj.type === 'line') {
                const pts = obj.points.map(V);
                const mat = new THREE.MeshBasicMaterial({
                    color, transparent: alpha < 1, opacity: alpha });
                const dashed = (obj.linetype ?? '-').includes('--') || obj.linetype === ':';
                for (let i = 0; i + 1 < pts.length; i++)
                    addLine(this.model, pts[i], pts[i + 1], radius, mat, dashed, half);
            } else if (obj.type === 'point') {
                const mat = new THREE.MeshBasicMaterial({
                    color, transparent: alpha < 1, opacity: alpha });
                for (const p of obj.points) {
                    // a curve traced out with many points is drawn with small ones
                    const s = new THREE.Mesh(new THREE.SphereGeometry((manyPoints ? 1.7 : 3.5) * radius,
                                                                      manyPoints ? 10 : 24, manyPoints ? 8 : 16), mat);
                    s.position.copy(V(p));
                    this.model.add(s);
                }
            } else if (obj.type === 'quadric') {
                // the surface z = x^T A x over the floor of the box, lit, with a
                // mesh drawn on it; it is cut off where it leaves the box
                const [[qa, qb], [, qd]] = obj.A;
                const n = 72, pos = [], idx = [];
                const zOf = (x, y) => qa * x * x + 2 * qb * x * y + qd * y * y;
                const at = (i, k) => {
                    const x = lo.x + (hi.x - lo.x) * i / n, y = lo.y + (hi.y - lo.y) * k / n;
                    return V({ x, y, z: zOf(x, y) });
                };
                for (let k = 0; k <= n; k++) for (let i = 0; i <= n; i++) {
                    const p = at(i, k);
                    pos.push(p.x, p.y, p.z);
                }
                for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
                    const p = k * (n + 1) + i;
                    idx.push(p, p + 1, p + n + 1, p + 1, p + n + 2, p + n + 1);
                }
                const g = new THREE.BufferGeometry();
                g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
                g.setIndex(idx);
                g.computeVertexNormals();
                // clip at the top and bottom of the box (the planes follow the figure as it turns)
                const top = ext.z / unit.z;
                const planes = [new THREE.Plane(new THREE.Vector3(0, 0, -1), top),
                                new THREE.Plane(new THREE.Vector3(0, 0, 1), top)];
                this.clips.push(...planes.map(p => ({ base: p.clone(), live: p })));
                this.model.add(new THREE.Mesh(g, new THREE.MeshPhongMaterial({
                    color, side: THREE.DoubleSide, transparent: alpha < 1, opacity: alpha,
                    shininess: 18, specular: 0x222222, clippingPlanes: planes,
                    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
                const mesh = [], every = 6;
                for (let k = 0; k <= n; k += every) for (let i = 0; i < n; i++) {
                    for (const p of [at(i, k), at(i + 1, k), at(k, i), at(k, i + 1)]) mesh.push(p.x, p.y, p.z);
                }
                const mg = new THREE.BufferGeometry();
                mg.setAttribute('position', new THREE.Float32BufferAttribute(mesh, 3));
                this.model.add(new THREE.LineSegments(mg, new THREE.LineBasicMaterial({
                    color: color.clone().multiplyScalar(0.55), transparent: true, opacity: 0.45,
                    clippingPlanes: planes })));
                if (!this.lit) {
                    // light comes from the viewer's upper left, and stays put as the figure turns
                    this.lit = true;
                    this.scene.add(new THREE.AmbientLight(0xffffff, 1.5));
                    const sun = new THREE.DirectionalLight(0xffffff, 1.9);
                    sun.position.set(-2.5, 3.5, 6);
                    this.scene.add(sun);
                }
            } else if (obj.type === 'title') {
                // as set_title() did in matplotlib: figure number, then title
                const head = document.createElement('div');
                head.className = 'viz3d-title';
                const num = document.createElement('div');
                num.className = 'viz3d-fignum';
                num.textContent = d.FigureName;
                const title = document.createElement('div');
                typeset(title, obj.tex ?? obj.label);
                head.append(num, title);
                this.el.insertBefore(head, this.stage);
            } else if (obj.type === 'text') {
                this.addLabel(obj.tex ?? obj.content, V(obj.points[0]), shade(obj.color),
                              undefined, undefined, 'text');
                if (obj.size) this.labels[this.labels.length - 1].span.style
                    .setProperty('--viz3d-size', `${(obj.size * 1.2).toFixed(1)}px`);
            } else if (obj.type === 'arrow') {
                const [a, b] = obj.points.map(V);
                const mat = new THREE.MeshBasicMaterial({ color });
                const len = a.distanceTo(b), head = Math.min(0.14 * half, 0.4 * len);
                const dir = b.clone().sub(a).normalize();
                const neck = b.clone().addScaledVector(dir, -head);
                this.model.add(tube(a, neck, 1.4 * radius, mat));
                const cone = new THREE.Mesh(new THREE.ConeGeometry(4 * radius, head, 20), mat);
                cone.position.copy(neck).addScaledVector(dir, head / 2);
                cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
                this.model.add(cone);
            }
        }
    }

    // orientation matching matplotlib's view_init(elev, azim), with x_3 up
    viewQuaternion(azim, elev) {
        const a = azim * Math.PI / 180, e = elev * Math.PI / 180;
        const zc = new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e));
        const xc = new THREE.Vector3(0, 0, 1).cross(zc).normalize();
        const yc = new THREE.Vector3().crossVectors(zc, xc);
        const m = new THREE.Matrix4().makeBasis(xc, yc, zc).transpose();
        return new THREE.Quaternion().setFromRotationMatrix(m);
    }

    // out, dist: optional direction and distance to stand off from position;
    // the distance grows in small figures so that lettering does not collide
    // kind: 'math' (all of it is math, e.g. an axis label), 'text' (a label
    // placed by the figure: text with $math$, set beside its point), or
    // nothing (plain, centered on the position)
    addLabel(text, position, color, out, dist, kind) {
        if (!text) return;
        const span = document.createElement('span');
        span.className = 'viz3d-label';
        if (kind === 'math') typeset(span, text, true);
        else if (kind === 'text') { typeset(span, text); span.classList.add('viz3d-text'); }
        else span.textContent = text;
        if (color) span.style.color = color;
        this.stage.appendChild(span);
        this.labels.push({ span, position, out, dist });
    }

    attachEvents() {
        const s = this.stage;
        let last = null;
        s.addEventListener('pointerdown', ev => {
            if (ev.button !== 0) return;
            s.setPointerCapture(ev.pointerId);
            last = [ev.clientX, ev.clientY];
            this.dragging = true;
            this.spinning = false;
            this.el.classList.add('viz3d-used');
            ev.preventDefault();
        });
        s.addEventListener('pointermove', ev => {
            if (!this.dragging) return;
            const dx = ev.clientX - last[0], dy = ev.clientY - last[1];
            last = [ev.clientX, ev.clientY];
            const dist = Math.hypot(dx, dy);
            if (dist === 0) return;
            // roll the figure like a ball under the pointer
            const size = s.getBoundingClientRect().width || 1;
            const axis = new THREE.Vector3(dy, dx, 0).normalize();
            const q = new THREE.Quaternion().setFromAxisAngle(axis, 3.2 * dist / size);
            this.rotor.quaternion.premultiply(q).normalize();
        });
        const end = () => { this.dragging = false; };
        s.addEventListener('pointerup', end);
        s.addEventListener('pointercancel', end);
        s.addEventListener('dblclick', () => {
            this.rotor.quaternion.copy(this.home);
            this.spinning = false;
        });
    }

    start() {
        if (this.renderer) return;
        try {
            this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        } catch (e) {
            this.el.classList.add('viz3d-failed');
            this.hint.textContent = 'This figure needs WebGL, which is not available.';
            return;
        }
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.localClippingEnabled = this.clips.length > 0;
        this.stage.prepend(this.renderer.domElement);
        this.resize();
        this.clock = performance.now();
        const loop = now => {
            if (!this.renderer) return;
            this.frame = requestAnimationFrame(loop);
            const dt = Math.min(0.1, (now - this.clock) / 1000);
            this.clock = now;
            if (this.spinning) {
                // turn about the figure's own vertical (x_3) axis
                const q = new THREE.Quaternion().setFromAxisAngle(
                    new THREE.Vector3(0, 0, 1), SPIN_RATE * dt);
                this.rotor.quaternion.multiply(q);
            }
            this.draw();
        };
        this.frame = requestAnimationFrame(loop);
    }

    stop() {
        if (!this.renderer) return;
        cancelAnimationFrame(this.frame);
        this.renderer.dispose();
        this.renderer.forceContextLoss();
        this.renderer.domElement.remove();
        this.renderer = null;
    }

    resize() {
        const w = this.stage.clientWidth, h = this.stage.clientHeight;
        if (!this.renderer || w === 0 || h === 0) return;
        // reveal.js scales its slides, so the size on screen can differ
        // from the layout size; render at the size actually displayed
        const shown = this.stage.getBoundingClientRect().width / w || 1;
        this.renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * shown, 3));
        this.renderer.setSize(w, h, false);
        // shrink the lettering in small figures (several side by side)
        this.el.style.setProperty('--viz3d-scale', Math.max(0.65, Math.min(1, w / 540)).toFixed(3));
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    }

    draw() {
        const w = this.stage.clientWidth, h = this.stage.clientHeight;
        if (w === 0 || h === 0) return;
        const shown = this.stage.getBoundingClientRect().width;
        if (w !== this.lastW || h !== this.lastH || shown !== this.lastShown) {
            this.lastW = w; this.lastH = h; this.lastShown = shown;
            this.resize();
        }
        if (this.clips.length) {
            this.rotor.updateMatrixWorld();
            for (const c of this.clips) c.live.copy(c.base).applyMatrix4(this.rotor.matrixWorld);
        }
        this.renderer.render(this.scene, this.camera);
        const p = new THREE.Vector3();
        const spread = Math.min(1.8, Math.max(1, 540 / w));
        for (const { span, position, out, dist } of this.labels) {
            p.copy(position);
            if (out) p.addScaledVector(out, dist * spread);
            this.model.localToWorld(p).project(this.camera);
            span.style.left = `${(p.x + 1) / 2 * w}px`;
            span.style.top = `${(1 - p.y) / 2 * h}px`;
        }
    }
}

// ---------------------------------------------------------------------------
// 2D figures: a still vector drawing in the same style.  Lines are SVG;
// all lettering is HTML placed over it, so it shares the 3D figures' type.

const SVG = 'http://www.w3.org/2000/svg';
function svgEl(name, attrs) {
    const e = document.createElementNS(SVG, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
}

class Figure2D {
    constructor(el, desc) {
        const d = desc ?? JSON.parse(el.querySelector('script[type="application/json"]').textContent);
        const W = d.width;
        let H = d.height;
        const m = { left: 30, right: 38, top: 30, bottom: 26 };     // room for lettering
        // labels placed near the right edge need more room there
        for (const obj of d.objects) if (obj.type === 'text') {
            const chars = String(obj.tex).replace(/\\[A-Za-z]+|[${}\s]/g, '').length;
            const wide = chars * (obj.size || 12) * 1.25 * 0.6;
            const at = m.left + (obj.x - d.xmin) / (d.xmax - d.xmin) * (W - m.left - m.right);
            m.right += Math.max(0, Math.min(90, at + wide + 14 - W));
        }
        if (d.xtitle) m.bottom += 24;
        if (d.ytitle) m.left += 30;
        // when the vertical axis is at the left edge, long tick numbers need room
        let tickRoom = 14;                         // width taken by the tick numbers, in px
        if (!(d.centered && d.xmin < 0 && d.xmax > 0)) {
            const longest = Math.max(...[d.ymin, d.ymax].map(v => String(parseFloat(v.toPrecision(2))).length));
            m.left += Math.max(0, longest - 3) * 6;
            tickRoom = 8 + 6.5 * Math.max(2, longest);
        }
        let sx = (W - m.left - m.right) / (d.xmax - d.xmin);
        let sy = (H - m.top - m.bottom) / (d.ymax - d.ymin);
        let padX = 0;
        if (d.equal) {
            // one scale for both axes; give up unused height, center unused width
            const s = Math.min(sx, sy);
            padX = (W - m.left - m.right - s * (d.xmax - d.xmin)) / 2;
            H = m.top + m.bottom + s * (d.ymax - d.ymin);
            sx = sy = s;
        }
        const X = x => m.left + padX + (x - d.xmin) * sx;
        const Y = y => H - m.bottom - (y - d.ymin) * sy;
        el.style.maxWidth = `${W}px`;
        if (d.title) {
            const title = document.createElement('div');
            title.className = 'viz2d-title';
            typeset(title, d.title.tex);
            el.appendChild(title);
        }
        const stage = document.createElement('div');
        stage.className = 'viz2d-stage';
        stage.style.aspectRatio = `${W} / ${H}`;
        const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}` });
        stage.appendChild(svg);
        el.appendChild(stage);
        // when a figure is shown at well under its natural size (several side by
        // side, say), shrink its lettering too, so that labels do not collide
        new ResizeObserver(() => {
            const shown = stage.clientWidth / W;
            if (shown > 0) el.style.setProperty('--viz2d-scale', Math.max(0.5, Math.min(1, shown / 0.8)).toFixed(3));
        }).observe(stage);

        // lettering is positioned in percent, so it follows the drawing
        // when the figure is shown smaller
        const letter = (x, y, cls) => {
            const span = document.createElement('span');
            span.className = `viz3d-label ${cls}`;
            span.style.left = `${x / W * 100}%`;
            span.style.top = `${y / H * 100}%`;
            stage.appendChild(span);
            return span;
        };
        const mathLabel = (text, x, y, cls) => { if (text) typeset(letter(x, y, cls), text, true); };

        // axes run through the origin if asked (and it is in view),
        // otherwise along the left and bottom edges
        const inX = d.xmin <= 0 && 0 <= d.xmax, inY = d.ymin <= 0 && 0 <= d.ymax;
        const ax = d.centered && inX ? 0 : d.xmin;     // x position of the vertical axis
        const ay = d.centered && inY ? 0 : d.ymin;     // y position of the horizontal axis
        const grey = { stroke: '#888888', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' };
        svg.append(svgEl('line', { x1: X(d.xmin), y1: Y(ay), x2: X(d.xmax), y2: Y(ay), ...grey }),
                   svgEl('line', { x1: X(ax), y1: Y(d.ymin), x2: X(ax), y2: Y(d.ymax), ...grey }));
        // titles along the axes stand a fixed distance clear of the tick numbers,
        // however small the figure is shown
        if (d.xtitle) {
            const s = letter((X(d.xmin) + X(d.xmax)) / 2, 0, 'viz2d-axis-title viz2d-n');
            s.style.top = `calc(${Y(ay) / H * 100}% + 24px * var(--viz2d-scale, 1))`;
            typeset(s, d.xtitle);
        }
        if (d.ytitle) {
            const s = letter(0, (Y(d.ymin) + Y(d.ymax)) / 2, 'viz2d-axis-title viz2d-turned');
            s.style.left = `calc(${X(ax) / W * 100}% - ${18 + tickRoom}px * var(--viz2d-scale, 1))`;
            typeset(s, d.ytitle);
        }
        mathLabel(d.xlabel, X(d.xmax) + 8, Y(ay), 'viz2d-w');
        mathLabel(d.ylabel, X(ax), Y(d.ymax) - 8, 'viz2d-s');

        // one tick spacing for both axes when their ranges are comparable (a
        // plane); separate spacings when they are not (a plot of data).
        // A number goes on every other tick.
        const nice = raw => {
            const mag = Math.pow(10, Math.floor(Math.log10(raw)));
            return [1, 2, 5, 10].map(k => k * mag).find(k => k >= raw - 1e-9);
        };
        const xr = d.xmax - d.xmin, yr = d.ymax - d.ymin;
        const alike = d.equal || Math.max(xr, yr) / Math.min(xr, yr) <= 3;
        const stepX = nice((alike ? Math.max(xr, yr) : xr) / (alike ? 14 : 8));
        const stepY = nice((alike ? Math.max(xr, yr) : yr) / (alike ? 14 : 8));
        const fmt = v => String(parseFloat(v.toPrecision(10))).replace('-', '\u2212');
        const tick = { stroke: '#555555', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' };
        const each = (lo, hi, step, f) => {
            for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + 1e-9 * step; k++) f(k * step, k);
        };
        const crossing = ax === 0 && ay === 0;       // the axes meet at the origin
        // a figure may name its own tick positions; then each one gets a number
        const given = (list, lo, hi) => (f => list.filter(v => v >= lo - 1e-9 && v <= hi + 1e-9)
                                                  .forEach(v => f(v, 0)));
        const eachX = d.xticks ? given(d.xticks, d.xmin, d.xmax) : f => each(d.xmin, d.xmax, stepX, f);
        const eachY = d.yticks ? given(d.yticks, d.ymin, d.ymax) : f => each(d.ymin, d.ymax, stepY, f);
        if (d.ticks !== false) eachX((v, k) => {
            if (crossing && Math.abs(v) < 1e-9 * stepX) return;
            svg.append(svgEl('line', { x1: X(v), y1: Y(ay), x2: X(v), y2: Y(ay) + 4, ...tick }));
            if (k % 2 === 0) letter(X(v), Y(ay) + 7, 'viz3d-tick viz2d-n').textContent = fmt(v);
        });
        if (d.ticks !== false) eachY((v, k) => {
            if (crossing && Math.abs(v) < 1e-9 * stepY) return;
            svg.append(svgEl('line', { x1: X(ax), y1: Y(v), x2: X(ax) - 4, y2: Y(v), ...tick }));
            if (k % 2 === 0) letter(X(ax) - 7, Y(v), 'viz3d-tick viz2d-e').textContent = fmt(v);
        });
        if (d.ticks !== false && crossing)
            letter(X(ax) - 6, Y(ay) + 6, 'viz3d-tick viz2d-ne').textContent = '0';

        // the data, clipped to the plotting area
        const id = `viz2d-clip-${Figure2D.count = (Figure2D.count || 0) + 1}`;
        const clip = svgEl('clipPath', { id });
        clip.append(svgEl('rect', { x: X(d.xmin), y: Y(d.ymax),
                                    width: X(d.xmax) - X(d.xmin), height: Y(d.ymin) - Y(d.ymax) }));
        svg.append(clip);
        const plot = svgEl('g', { 'clip-path': `url(#${id})` });     // lines: clipped
        const marks = svgEl('g', {});                                // points, arrows: not
        svg.append(plot, marks);
        const dashes = lt => (lt || '').includes('-.') ? '9 5 2 5' : (lt || '').includes('--') ? '8 6'
            : (lt || '').includes(':') ? '2 5' : null;
        const lines = [];
        for (const obj of d.objects) {
            const color = shade(obj.color);
            if (obj.type === 'line') {
                const [[x1, y1], [x2, y2]] = obj.points;
                const line = svgEl('line', { x1: X(x1), y1: Y(y1), x2: X(x2), y2: Y(y2),
                    stroke: color, 'stroke-width': 2.2, 'stroke-linecap': 'round',
                    opacity: obj.alpha ?? 1, 'vector-effect': 'non-scaling-stroke' });
                if (dashes(obj.linetype)) line.setAttribute('stroke-dasharray', dashes(obj.linetype));
                plot.append(line);
                lines.push({ obj, color, a: [X(x1), Y(y1)], b: [X(x2), Y(y2)] });
            } else if (obj.type === 'point') {
                marks.append(svgEl('circle', { cx: X(obj.x), cy: Y(obj.y), r: obj.r ?? 4.5, fill: color,
                                               'fill-opacity': obj.alpha ?? 1 }));
                if (obj.label) lines.push({ obj: { label: obj.label, dot: true }, color,
                                            a: [X(obj.x), Y(obj.y)], b: [X(obj.x), Y(obj.y)] });
            } else if (obj.type === 'arrow') {
                const [[x1, y1], [x2, y2]] = obj.points;
                const ax1 = X(x1), ay1 = Y(y1), ax2 = X(x2), ay2 = Y(y2);
                const len = Math.hypot(ax2 - ax1, ay2 - ay1);
                if (len < 1e-9) continue;
                const ux = (ax2 - ax1) / len, uy = (ay2 - ay1) / len;
                const head = Math.min(12, 0.5 * len), wide = 0.42 * head;
                const bx = ax2 - ux * head, by = ay2 - uy * head;      // base of the head
                marks.append(svgEl('line', { x1: ax1, y1: ay1, x2: bx, y2: by, stroke: color,
                    'stroke-width': 2.2, 'vector-effect': 'non-scaling-stroke' }));
                marks.append(svgEl('polygon', { fill: color, points:
                    `${ax2},${ay2} ${bx - uy * wide},${by + ux * wide} ${bx + uy * wide},${by - ux * wide}` }));
            } else if (obj.type === 'polyline') {
                const pl = svgEl('polyline', {
                    points: obj.points.map(p => `${X(p[0])},${Y(p[1])}`).join(' '),
                    fill: 'none', stroke: color, 'stroke-width': obj.width ?? 2.2, 'stroke-linejoin': 'round',
                    'stroke-linecap': 'round', opacity: obj.alpha ?? 1,
                    'vector-effect': 'non-scaling-stroke' });
                if (dashes(obj.linetype)) pl.setAttribute('stroke-dasharray', dashes(obj.linetype));
                plot.append(pl);
                // for the legend, and for choosing where it goes
                for (let k = 0; k + 1 < obj.points.length; k++) {
                    const p = obj.points[k], q = obj.points[k + 1];
                    lines.push({ obj: k === 0 ? obj : {}, color, a: [X(p[0]), Y(p[1])], b: [X(q[0]), Y(q[1])] });
                }
            } else if (obj.type === 'polygon') {
                plot.append(svgEl('polygon', {
                    points: obj.points.map(p => `${X(p[0])},${Y(p[1])}`).join(' '),
                    // the palette colors are softer than matplotlib's, so a fill
                    // needs more opacity than was asked for to show as clearly
                    fill: color, 'fill-opacity': Math.min(1, 1.8 * (obj.alpha ?? 0.15)) }));
            } else if (obj.type === 'arc') {
                // part of a circle, from angle t1 to t2 (degrees, counterclockwise)
                let t2 = obj.t2;
                while (t2 <= obj.t1) t2 += 360;
                const pts = [];
                for (let k = 0; k <= 96; k++) {
                    const a = (obj.t1 + (t2 - obj.t1) * k / 96) * Math.PI / 180;
                    pts.push(`${X(obj.cx + obj.r * Math.cos(a))},${Y(obj.cy + obj.r * Math.sin(a))}`);
                }
                const arc = svgEl('polyline', { points: pts.join(' '), fill: 'none', stroke: color,
                    'stroke-width': 2.2, 'vector-effect': 'non-scaling-stroke' });
                if (dashes(obj.linetype)) arc.setAttribute('stroke-dasharray', dashes(obj.linetype));
                plot.append(arc);
            } else if (obj.type === 'curve') {
                // a curved arrow from one point to another, bowed as matplotlib's arc3
                const [[x1, y1], [x2, y2]] = obj.points;
                const p1 = [X(x1), Y(y1)], p2 = [X(x2), Y(y2)];
                const c = [X((x1 + x2) / 2 + obj.rad * (y2 - y1)), Y((y1 + y2) / 2 - obj.rad * (x2 - x1))];
                const len = Math.hypot(p2[0] - c[0], p2[1] - c[1]) || 1;
                const ux = (p2[0] - c[0]) / len, uy = (p2[1] - c[1]) / len;
                const head = 11, wide = 4.6, bx = p2[0] - ux * head, by = p2[1] - uy * head;
                marks.append(svgEl('path', { d: `M${p1[0]},${p1[1]} Q${c[0]},${c[1]} ${bx},${by}`,
                    fill: 'none', stroke: color, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }));
                marks.append(svgEl('polygon', { fill: color, points:
                    `${p2[0]},${p2[1]} ${bx - uy * wide},${by + ux * wide} ${bx + uy * wide},${by - ux * wide}` }));
            } else if (obj.type === 'text') {
                // starts at its point and sits on it, as matplotlib text does
                const span = letter(X(obj.x), Y(obj.y), obj.anchor === 'center' ? 'viz2d-c' : 'viz2d-text');
                typeset(span, obj.tex);
                if (obj.anchor === 'center') span.classList.add('viz2d-onpaper');
                // with several lines, it is the first line that sits on the point
                const rows = String(obj.tex).split('\n').length;
                if (rows > 1) {
                    span.style.lineHeight = '1.25';
                    span.style.transform = `translate(0, ${(-85 / rows).toFixed(1)}%)`;
                }
                span.style.color = color === '#333333' ? '' : color;
                if (obj.size) span.style.fontSize = `calc(${(obj.size * 1.25).toFixed(1)}px * var(--viz2d-scale, 1))`;
            }
        }

        // the legend goes in whichever corner the lines cross least
        const labelled = lines.filter(l => l.obj.label);
        if (d.legend && labelled.length) {
            const legend = document.createElement('div');
            legend.className = 'viz2d-legend';
            for (const l of labelled) {
                const row = document.createElement('div');
                const key = document.createElement('span');
                key.className = 'viz2d-key';
                key.style.borderTopColor = l.color;
                if (dashes(l.obj.linetype)) key.style.borderTopStyle = 'dashed';
                if (l.obj.dot) {                       // a group of points, not a line
                    key.classList.add('viz2d-key-dot');
                    key.style.background = l.color;
                }
                const text = document.createElement('span');
                text.style.color = l.color;
                typeset(text, l.obj.label);
                row.append(key, text);
                legend.append(row);
            }
            const bw = 0.46 * W, bh = 26 * labelled.length + 12;
            const x0 = X(d.xmin), x1 = X(d.xmax), y0 = Y(d.ymax), y1 = Y(d.ymin);
            const corners = [
                { cls: 'viz2d-nw', box: [x0, y0, x0 + bw, y0 + bh] },
                { cls: 'viz2d-ne', box: [x1 - bw, y0, x1, y0 + bh] },
                { cls: 'viz2d-se', box: [x1 - bw, y1 - bh, x1, y1] },
                { cls: 'viz2d-sw', box: [x0, y1 - bh, x0 + bw, y1] },
            ];
            const crossed = ([bx0, by0, bx1, by1]) => {
                let n = 0;
                for (const l of lines) for (let i = 0; i <= 200; i++) {
                    const px = l.a[0] + (l.b[0] - l.a[0]) * i / 200, py = l.a[1] + (l.b[1] - l.a[1]) * i / 200;
                    if (px >= bx0 && px <= bx1 && py >= by0 && py <= by1) n++;
                }
                // the axes count too, a little
                if (X(ax) >= bx0 && X(ax) <= bx1) n += 8;
                if (Y(ay) >= by0 && Y(ay) <= by1) n += 8;
                return n;
            };
            let best = corners[0], least = Infinity;
            for (const c of corners) { const n = crossed(c.box); if (n < least) { least = n; best = c; } }
            legend.classList.add(best.cls);
            legend.style.setProperty('--mx', `${m.left / W * 100}%`);
            legend.style.setProperty('--mr', `${m.right / W * 100}%`);
            legend.style.setProperty('--mt', `${m.top / H * 100}%`);
            legend.style.setProperty('--mb', `${m.bottom / H * 100}%`);
            stage.appendChild(legend);
        }

        this.ctx = { W, H, X, Y, svg, stage, plot, marks, letter };
        if (d.explore) this.explore(el, d, { W, H, X, Y, svg, stage, marks, letter });
        if (d.rotate) this.rotate(el, d, { W, H, X, Y, svg, stage, letter });
        if (d.unit) this.unit(el, d, { W, H, X, Y, svg, stage, letter });
        if (d.spin) this.spin(el, d, { X, Y, plot });
        if (d.path) this.path(el, d, { W, H, X, Y, plot, marks, letter });
        if (d.steps) this.steps(el, d, { X, Y, plot, stage });
    }

    // A sequence of points x_0, x_1, ... (a trajectory), shown up to step k,
    // where k is set by a slider or advanced by the play button.
    path(el, d, { W, H, X, Y, plot, marks, letter }) {
        const s = d.path, pts = s.points, n = pts.length - 1, color = shade(s.color);
        const line = svgEl('polyline', { fill: 'none', stroke: color, 'stroke-width': 1.6,
            'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' });
        if (s.connect) plot.append(line);
        const dots = pts.map(p => {
            const c = svgEl('circle', { cx: X(p[0]), cy: Y(p[1]), r: 3.4, fill: color });
            plot.append(c);
            return c;
        });
        // the point reached most recently stands out
        const head = svgEl('circle', { r: 6, fill: color, stroke: '#ffffff', 'stroke-width': 1.5 });
        marks.append(head);
        const notes = (s.labels || []).map(lab => {
            const p = pts[lab.k];
            const span = letter(X(p[0]) + 7, Y(p[1]) - 5, 'viz2d-text');
            typeset(span, lab.tex);
            if (lab.size) span.style.fontSize = `calc(${(lab.size * 1.25).toFixed(1)}px * var(--viz2d-scale, 1))`;
            return { span, k: lab.k };
        });

        const bar = document.createElement('div');
        bar.className = 'viz3d-turns-bar';
        bar.setAttribute('data-prevent-swipe', '');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = '▶';
        button.setAttribute('aria-label', 'play');
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = 0; slider.max = n; slider.step = 1; slider.value = s.start;
        slider.setAttribute('aria-label', 'step');
        const status = document.createElement('div');
        status.className = 'viz2d-caption';
        bar.append(button, slider);
        el.append(bar, status);

        const num = v => {
            const a = Math.abs(v);
            return (a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(3))
                .replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
        };
        let k = s.start;
        const set = to => {
            k = Math.max(0, Math.min(n, Math.round(to)));
            slider.value = k;
            dots.forEach((c, i) => { c.style.display = i <= k ? '' : 'none'; });
            line.setAttribute('points', pts.slice(0, k + 1).map(p => `${X(p[0])},${Y(p[1])}`).join(' '));
            // the newest point is drawn even if it has left the plotting area's edge
            head.setAttribute('cx', X(pts[k][0]));
            head.setAttribute('cy', Y(pts[k][1]));
            const out = pts[k][0] < d.xmin || pts[k][0] > d.xmax || pts[k][1] < d.ymin || pts[k][1] > d.ymax;
            head.style.display = out ? 'none' : '';
            for (const note of notes) note.span.style.display = note.k <= k ? '' : 'none';
            typeset(status, `$k = ${k}$:   $\\mathbf{${s.name}}_{${k}} = (${num(pts[k][0])}, ${num(pts[k][1])})$`);
        };
        set(k);
        let playing = false;
        slider.addEventListener('input', () => { playing = false; set(+slider.value); });
        button.addEventListener('click', () => {
            if (playing) { playing = false; return; }
            playing = true;
            button.textContent = '⏸';
            if (k >= n) set(0);
            let last = performance.now();
            const tick = now => {
                if (!playing || !el.isConnected || el.getBoundingClientRect().width === 0) {
                    playing = false;
                    button.textContent = '▶';
                    return;
                }
                if (now - last >= s.interval) {
                    last = now;
                    set(k + 1);
                    if (k >= n) playing = false;      // play once, as the old animations did
                }
                requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        });
    }

    // A wireframe (polylines in homogeneous 3D coordinates) turned about the
    // y axis by a slider, then projected by a given 4x4 matrix onto the page.
    spin(el, d, { X, Y, plot }) {
        const s = d.spin, P = s.project;
        const lines = s.shapes.map((pts, k) => {
            const pl = svgEl('polyline', { fill: 'none', stroke: shade(s.colors[k % s.colors.length]),
                'stroke-width': 1.6, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' });
            plot.append(pl);
            return pl;
        });
        const bar = document.createElement('div');
        bar.className = 'viz3d-turns-bar';
        bar.setAttribute('data-prevent-swipe', '');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = '▶';
        button.setAttribute('aria-label', 'play the rotation');
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = 0; slider.max = 360; slider.step = 1; slider.value = s.start;
        slider.setAttribute('aria-label', 'rotation angle in degrees');
        const status = document.createElement('div');
        status.className = 'viz3d-turns-status';
        bar.append(button, slider);
        el.append(bar, status);

        const set = deg => {
            const a = deg * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
            // rotation about the y axis, then the projection:  M = P R
            const R = [[c, 0, -n, 0], [0, 1, 0, 0], [n, 0, c, 0], [0, 0, 0, 1]];
            const M = P.map(row => [0, 1, 2, 3].map(k => row[0] * R[0][k] + row[1] * R[1][k]
                                                        + row[2] * R[2][k] + row[3] * R[3][k]));
            s.shapes.forEach((pts, i) => {
                lines[i].setAttribute('points', pts.map(p => {
                    const x = M[0][0] * p[0] + M[0][1] * p[1] + M[0][2] * p[2] + M[0][3] * p[3];
                    const y = M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * p[2] + M[1][3] * p[3];
                    const w = M[3][0] * p[0] + M[3][1] * p[1] + M[3][2] * p[2] + M[3][3] * p[3];
                    return `${X(x / w)},${Y(y / w)}`;
                }).join(' '));
            });
            slider.value = deg;
            status.textContent = `rotation angle: ${Math.round(deg)}°`;
        };
        let angle = s.start;
        set(angle);
        let playing = false;
        slider.addEventListener('input', () => { playing = false; angle = +slider.value; set(angle); });
        button.addEventListener('click', () => {
            if (playing) { playing = false; return; }
            playing = true;
            button.textContent = '⏸';
            let last = performance.now();
            const step = now => {
                // stop when asked, or when the figure is no longer on the page or in view
                if (!playing || !el.isConnected || el.getBoundingClientRect().width === 0) {
                    playing = false;
                    button.textContent = '▶';
                    return;
                }
                const dt = Math.min(0.1, (now - last) / 1000);
                last = now;
                angle = (angle + 36 * dt) % 360;              // one turn in ten seconds
                set(angle);
                requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        });
    }

    // A shape and a sequence of transformations (scale, rotate, translate),
    // applied one after another by a row of buttons.  The original shape and
    // each intermediate result stay in view.
    steps(el, d, { X, Y, plot, stage }) {
        const s = d.steps, n = s.steps.length;
        // the 2D transformation for step k, a fraction u of the way through
        const apply = (k, u, p) => {
            const st = s.steps[k];
            if (st.kind === 'scale') { const f = 1 + (st.value - 1) * u; return [f * p[0], f * p[1]]; }
            if (st.kind === 'rotate') {
                const a = st.value * u * Math.PI / 180, c = Math.cos(a), m = Math.sin(a);
                return [c * p[0] - m * p[1], m * p[0] + c * p[1]];
            }
            return [p[0] + st.value[0] * u, p[1] + st.value[1] * u];      // translate
        };
        // the shape after the first k steps, the last of them a fraction u done
        const after = (k, u) => s.shape.map(p => {
            for (let i = 0; i < k; i++) p = apply(i, i === k - 1 ? u : 1, p);
            return p;
        });
        const colors = [s.color, ...s.steps.map(st => st.color)].map(shade);
        let name = s.name;
        const names = [name, ...s.steps.map(st => (name = `${st.name}(${name})`))];
        const outlines = colors.map(col => {
            const pl = svgEl('polyline', { fill: col, 'fill-opacity': 0.12, stroke: col,
                'stroke-width': 2.2, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' });
            plot.append(pl);
            return pl;
        });
        const legend = document.createElement('div');
        legend.className = 'viz2d-legend viz2d-ne';
        legend.style.setProperty('--mr', '4%');
        legend.style.setProperty('--mt', '3%');
        const rows = names.map((nm, k) => {
            const row = document.createElement('div');
            const key = document.createElement('span');
            key.className = 'viz2d-key';
            key.style.borderTopColor = colors[k];
            const text = document.createElement('span');
            text.style.color = colors[k];
            typeset(text, `$${nm}$`);
            row.append(key, text);
            legend.append(row);
            return row;
        });
        stage.appendChild(legend);

        const bar = document.createElement('div');
        bar.className = 'viz2d-buttons';
        bar.setAttribute('data-prevent-swipe', '');
        const caption = document.createElement('div');
        caption.className = 'viz2d-caption';
        el.append(bar, caption);
        const labels = [s.button, ...s.steps.map(st => st.button)];
        const captions = [s.caption, ...s.steps.map(st => st.caption)];
        let stage_k = 0, run = 0;
        const draw = (k, u) => {
            outlines.forEach((pl, i) => {
                const shown = i <= k;
                pl.style.display = shown ? '' : 'none';
                rows[i].style.visibility = shown ? '' : 'hidden';
                if (shown) pl.setAttribute('points',
                    after(i, i === k ? u : 1).map(p => `${X(p[0])},${Y(p[1])}`).join(' '));
            });
        };
        const buttons = labels.map((text, k) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = text;
            b.addEventListener('click', () => go(k));
            bar.append(b);
            return b;
        });
        const go = k => {
            const from = stage_k, mine = ++run;
            stage_k = k;
            buttons.forEach((b, i) => b.classList.toggle('viz2d-on', i === k));
            typeset(caption, captions[k] || '');
            el.classList.add('viz3d-used');
            // going one step forward shows the transformation happening
            if (k !== from + 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                draw(k, 1);
                return;
            }
            const t0 = performance.now();
            const tick = now => {
                if (mine !== run) return;                     // another button was pressed
                const u = Math.min(1, (now - t0) / 900);
                draw(k, u * u * (3 - 2 * u));                 // ease in and out
                if (u < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        };
        buttons[0].classList.add('viz2d-on');
        typeset(caption, captions[0] || '');
        draw(0, 1);
    }

    // The unit vectors e1 and e2 and their images under a rotation by theta,
    // which the reader sets by dragging: T(e1) = [cos, sin], T(e2) = [-sin, cos].
    unit(el, d, { W, H, X, Y, svg, stage, letter }) {
        const RED = shade('#ff0000'), BLUE = shade('#0000ff'), GREEN = shade('#008000');
        const INK = '#333333', lo = d.unit.min, hi = d.unit.max;
        let deg = d.unit.angle;
        const still = svgEl('g', { 'pointer-events': 'none' });
        const arcs = svgEl('g', { 'pointer-events': 'none' });
        const turned = svgEl('g', { class: 'viz2d-grab' });
        svg.append(still, arcs, turned);
        stage.setAttribute('data-prevent-swipe', '');
        const P = (r, a) => [X(r * Math.cos(a * Math.PI / 180)), Y(r * Math.sin(a * Math.PI / 180))];
        const sweep = (r, a0, a1) => {
            const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 3)), pts = [];
            for (let k = 0; k <= n; k++) pts.push(P(r, a0 + (a1 - a0) * k / n));
            return pts;
        };
        const tip = (g, e, b, color, hd, wd) => {
            const len = Math.hypot(e[0] - b[0], e[1] - b[1]) || 1;
            const ux = (e[0] - b[0]) / len, uy = (e[1] - b[1]) / len;
            const bx = e[0] - ux * hd, by = e[1] - uy * hd;
            g.append(svgEl('polygon', { fill: color, points:
                `${e[0]},${e[1]} ${bx - uy * wd},${by + ux * wd} ${bx + uy * wd},${by - ux * wd}` }));
            return [bx, by];
        };
        // what does not move: the circle, e1 and e2
        still.append(svgEl('polyline', { points: sweep(1, lo, hi + 90).map(p => p.join(',')).join(' '),
            fill: 'none', stroke: RED, 'stroke-width': 2, 'stroke-dasharray': '9 5 2 5',
            'vector-effect': 'non-scaling-stroke' }));
        for (const a of [0, 90]) {
            const p = P(1, a);
            still.append(svgEl('circle', { cx: p[0], cy: p[1], r: 6, fill: GREEN }));
        }
        const fixed = (tex, x, y) => {
            const s = letter(X(x), Y(y), 'viz2d-text viz2d-big');
            typeset(s, tex);
        };
        fixed('$\\mathbf{e}_1 = (1, 0)$', 1.08, 0.08);
        fixed('$\\mathbf{e}_2 = (0, 1)$', 0.08, 1.08);
        const lab1 = letter(0, 0, 'viz2d-text viz2d-big'), lab2 = letter(0, 0, 'viz2d-big viz2d-text-left');
        typeset(lab1, '$[\\cos\\theta, \\sin\\theta]$');
        typeset(lab2, '$[-\\sin\\theta, \\cos\\theta]$');
        const th1 = letter(0, 0, 'viz2d-c viz2d-big'), th2 = letter(0, 0, 'viz2d-c viz2d-big');
        typeset(th1, '$\\theta$');
        typeset(th2, '$\\theta$');
        const readout = document.createElement('div');
        readout.className = 'viz2d-caption';
        el.appendChild(readout);
        const hint = document.createElement('div');
        hint.className = 'viz3d-hint';
        hint.textContent = d.unit.hint;
        el.appendChild(hint);
        const at = (span, p) => { span.style.left = `${p[0] / W * 100}%`; span.style.top = `${p[1] / H * 100}%`; };

        const draw = () => {
            turned.textContent = '';
            arcs.textContent = '';
            const O = P(0, 0), A = P(1, deg), B = P(1, deg + 90);
            for (const e of [A, B]) {
                const g = svgEl('g', {});
                const base = tip(g, e, O, INK, 14, 5.5);
                g.prepend(svgEl('line', { x1: O[0], y1: O[1], x2: base[0], y2: base[1], stroke: INK,
                    'stroke-width': 2.6, 'vector-effect': 'non-scaling-stroke' }));
                // a wide invisible stroke, so the arrow is easy to grab
                g.append(svgEl('line', { x1: O[0], y1: O[1], x2: e[0], y2: e[1],
                    stroke: 'transparent', 'stroke-width': 24, 'stroke-linecap': 'round' }));
                g.append(svgEl('circle', { cx: e[0], cy: e[1], r: 7.5, fill: BLUE,
                                           stroke: '#ffffff', 'stroke-width': 1.5 }));
                turned.append(g);
            }
            const small = Math.abs(deg) < 7;
            for (const a0 of [0, 90]) {
                if (small) break;
                const pts = sweep(0.7, a0, a0 + deg), n = pts.length - 1;
                const base = tip(arcs, pts[n], pts[n - 1], '#555555', 10, 4.2);
                pts[n] = base;
                arcs.append(svgEl('polyline', { points: pts.map(p => p.join(',')).join(' '),
                    fill: 'none', stroke: '#555555', 'stroke-width': 1.8,
                    'vector-effect': 'non-scaling-stroke' }));
            }
            at(th1, P(0.52, deg / 2));
            at(th2, P(0.52, 90 + deg / 2));
            at(lab1, [A[0] + 10, A[1] - 8]);
            at(lab2, [B[0] - 10, B[1] - 8]);
            for (const s of [th1, th2, lab1, lab2]) s.style.visibility = small ? 'hidden' : '';
            const r = deg * Math.PI / 180, f = x => (Math.abs(x) < 0.005 ? 0 : x).toFixed(2);
            typeset(readout, `$\\theta = ${Math.round(deg)}°\\;\\;\\;\\; ` +
                `T(\\mathbf{e}_1) = [${f(Math.cos(r))}, ${f(Math.sin(r))}]\\;\\;\\;\\; ` +
                `T(\\mathbf{e}_2) = [${f(-Math.sin(r))}, ${f(Math.cos(r))}]$`);
        };
        draw();

        const pointerAngle = ev => {
            const r = svg.getBoundingClientRect();
            const px = (ev.clientX - r.left) / r.width * W, py = (ev.clientY - r.top) / r.height * H;
            return Math.atan2(-(py - Y(0)), px - X(0)) * 180 / Math.PI;
        };
        let grab = null;
        turned.addEventListener('pointerdown', ev => {
            if (ev.button !== 0) return;
            grab = { at: pointerAngle(ev), deg };
            turned.setPointerCapture(ev.pointerId);
            turned.classList.add('viz2d-grabbing');
            el.classList.add('viz3d-used');
            ev.preventDefault();
        });
        turned.addEventListener('pointermove', ev => {
            if (!grab) return;
            let delta = pointerAngle(ev) - grab.at;
            while (delta > 180) delta -= 360;
            while (delta <= -180) delta += 360;
            let a = Math.min(hi, Math.max(lo, grab.deg + delta));
            const near = Math.round(a / 15) * 15;
            if (Math.abs(a - near) < 1.5 && near >= lo && near <= hi) a = near;
            deg = a;
            draw();
        });
        const end = () => { grab = null; turned.classList.remove('viz2d-grabbing'); };
        turned.addEventListener('pointerup', end);
        turned.addEventListener('pointercancel', end);
    }

    // A parallelogram with sides u and v, and a copy of it that can be grabbed
    // and turned about the origin: T(u + v) = T(u) + T(v) for a rotation T.
    rotate(el, d, { W, H, X, Y, svg, stage, letter }) {
        const u = d.rotate.u, v = d.rotate.v, w = [u[0] + v[0], u[1] + v[1]];
        const BLUE = shade('#0000ff');
        const corner = ['#ff0000', '#008000', '#00ffff', '#bfbf00'].map(shade);   // 0, u, u+v, v
        let theta = d.rotate.angle * Math.PI / 180;
        const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a),
                               p[0] * Math.sin(a) + p[1] * Math.cos(a)];
        const still = svgEl('g', { 'pointer-events': 'none' });
        const arcG = svgEl('g', { 'pointer-events': 'none' });
        const turned = svgEl('g', { class: 'viz2d-grab' });
        svg.append(still, arcG, turned);
        stage.setAttribute('data-prevent-swipe', '');

        const shape = (g, a, strong) => {
            const pts = [[0, 0], u, w, v].map(p => rot(p, a));
            g.textContent = '';
            g.append(svgEl('polygon', { points: pts.map(p => `${X(p[0])},${Y(p[1])}`).join(' '),
                fill: BLUE, 'fill-opacity': strong ? 0.24 : 0.09, stroke: BLUE, 'stroke-width': 2,
                'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }));
            pts.forEach((p, k) => g.append(svgEl('circle', {
                cx: X(p[0]), cy: Y(p[1]), r: 5, fill: corner[k] })));
        };
        shape(still, 0, false);

        // lettering stands a little outside each corner, away from the origin
        const names = [['u', u], ['v', v], ['u + v', w]];
        const place = (span, p) => {
            const r = Math.hypot(p[0], p[1]) || 1, out = 0.34 / r;
            span.style.left = `${X(p[0] * (1 + out)) / W * 100}%`;
            span.style.top = `${Y(p[1] * (1 + out)) / H * 100}%`;
        };
        const fixed = names.map(([n, p]) => {
            const s = letter(0, 0, 'viz2d-c');
            typeset(s, `$\\mathbf{${n}}$`);
            place(s, p);
            return s;
        });
        const moving = names.map(([n]) => {
            const s = letter(0, 0, 'viz2d-c');
            typeset(s, `$T(\\mathbf{${n}})$`);
            return s;
        });
        // the angle is reported under the figure, where it cannot hide anything
        const angleLabel = document.createElement('div');
        angleLabel.className = 'viz2d-caption viz2d-angle';
        el.appendChild(angleLabel);
        const hint = document.createElement('div');
        hint.className = 'viz3d-hint';
        hint.textContent = d.rotate.hint;
        el.appendChild(hint);

        const draw = () => {
            shape(turned, theta, true);
            names.forEach(([, p], k) => {
                place(moving[k], rot(p, theta));
                // do not print T(u) on top of u when the copy is hardly turned
                moving[k].style.visibility = fixed[k].style.visibility = '';
                if (Math.abs(theta) < 0.2) moving[k].style.visibility = 'hidden';
            });
            // an arc from u + v round to T(u + v), with an arrowhead
            arcG.textContent = '';
            const r = 0.6, a0 = Math.atan2(w[1], w[0]);     // marked near the origin
            const n = Math.max(2, Math.ceil(Math.abs(theta) * 20));
            const pts = [];
            for (let k = 0; k <= n; k++) {
                const a = a0 + theta * k / n;
                pts.push([X(r * Math.cos(a)), Y(r * Math.sin(a))]);
            }
            if (Math.abs(theta) > 0.12) {
                arcG.append(svgEl('polyline', { points: pts.map(p => p.join(',')).join(' '),
                    fill: 'none', stroke: '#555555', 'stroke-width': 1.6,
                    'vector-effect': 'non-scaling-stroke' }));
                const e = pts[n], b = pts[n - 1];
                const len = Math.hypot(e[0] - b[0], e[1] - b[1]) || 1;
                const ux = (e[0] - b[0]) / len, uy = (e[1] - b[1]) / len, hd = 10, wd = 4.2;
                const bx = e[0] - ux * hd, by = e[1] - uy * hd;
                arcG.append(svgEl('polygon', { fill: '#555555', points:
                    `${e[0]},${e[1]} ${bx - uy * wd},${by + ux * wd} ${bx + uy * wd},${by - ux * wd}` }));
            }
            typeset(angleLabel, `$\\theta = ${Math.round(theta * 180 / Math.PI)}°$`);
        };
        draw();

        const pointerAngle = ev => {
            const r = svg.getBoundingClientRect();
            const px = (ev.clientX - r.left) / r.width * W, py = (ev.clientY - r.top) / r.height * H;
            return Math.atan2(-(py - Y(0)), px - X(0));
        };
        let grab = null;
        turned.addEventListener('pointerdown', ev => {
            if (ev.button !== 0) return;
            grab = { at: pointerAngle(ev), theta };
            turned.setPointerCapture(ev.pointerId);
            turned.classList.add('viz2d-grabbing');
            el.classList.add('viz3d-used');
            ev.preventDefault();
        });
        turned.addEventListener('pointermove', ev => {
            if (!grab) return;
            let t = grab.theta + pointerAngle(ev) - grab.at;
            // keep within one turn either way of zero, and settle on round angles
            while (t > Math.PI) t -= 2 * Math.PI;
            while (t <= -Math.PI) t += 2 * Math.PI;
            const deg = t * 180 / Math.PI, near = Math.round(deg / 15) * 15;
            theta = (Math.abs(deg - near) < 1.5 ? near : deg) * Math.PI / 180;
            draw();
        });
        const end = () => { grab = null; turned.classList.remove('viz2d-grabbing'); };
        turned.addEventListener('pointerup', end);
        turned.addEventListener('pointercancel', end);
    }

    // Click (or drag with a mouse) anywhere: the point is shown as a
    // combination a u + b v of two given vectors, with its parallelogram.
    explore(el, d, { W, H, X, Y, svg, stage, marks, letter }) {
        const [u1, u2] = d.explore.u, [v1, v2] = d.explore.v;
        const det = u1 * v2 - u2 * v1;
        if (Math.abs(det) < 1e-12) return;
        const INK = '#222222', BLUE = shade('#0000ff');
        const layer = svgEl('g', { 'pointer-events': 'none' });
        svg.insertBefore(layer, marks);              // under the figure's own points
        const top = svgEl('g', { 'pointer-events': 'none' });
        svg.append(top);
        const label = letter(0, 0, 'viz2d-readout');
        label.style.display = 'none';
        stage.classList.add('viz2d-explore');
        stage.setAttribute('data-prevent-swipe', '');
        const hint = document.createElement('div');
        hint.className = 'viz3d-hint';
        hint.textContent = d.explore.hint;
        el.appendChild(hint);

        const num = x => String(parseFloat(x.toFixed(2)));
        const term = (c, name, first) => {
            const mag = Math.abs(c);
            const coef = Math.abs(mag - 1) < 1e-9 ? '' : num(mag);
            const sign = c < 0 ? '-' : '';
            return first ? `${sign}${coef}{\\bf ${name}}` : `${c < 0 ? '-' : '+'} ${coef}{\\bf ${name}}`;
        };

        const show = (x, y) => {
            // keep the point inside the plot
            x = Math.min(d.xmax, Math.max(d.xmin, x));
            y = Math.min(d.ymax, Math.max(d.ymin, y));
            let a = (x * v2 - y * v1) / det, b = (u1 * y - u2 * x) / det;
            // settle on a nearby half-integer combination, so that exact
            // points (such as the labelled ones) can be picked
            const sa = Math.round(a * 2) / 2, sb = Math.round(b * 2) / 2;
            const sx = sa * u1 + sb * v1, sy = sa * u2 + sb * v2;
            if (Math.hypot(X(sx) - X(x), Y(sy) - Y(y)) < 9 &&
                sx >= d.xmin && sx <= d.xmax && sy >= d.ymin && sy <= d.ymax) {
                a = sa; b = sb; x = sx; y = sy;
            }
            const O = [X(0), Y(0)], P = [X(x), Y(y)];
            const A = [X(a * u1), Y(a * u2)], B = [X(b * v1), Y(b * v2)];
            layer.textContent = '';
            top.textContent = '';
            const pts = [O, A, P, B].map(p => p.join(',')).join(' ');
            layer.append(svgEl('polygon', { points: pts, fill: BLUE, 'fill-opacity': 0.07 }));
            const edge = (p, q, extra) => layer.append(svgEl('line', {
                x1: p[0], y1: p[1], x2: q[0], y2: q[1], 'stroke-width': 1.6,
                'vector-effect': 'non-scaling-stroke', ...extra }));
            edge(O, A, { stroke: BLUE, 'stroke-opacity': 0.5 });
            edge(O, B, { stroke: BLUE, 'stroke-opacity': 0.5 });
            edge(A, P, { stroke: '#777777', 'stroke-opacity': 0.7, 'stroke-dasharray': '6 5' });
            edge(B, P, { stroke: '#777777', 'stroke-opacity': 0.7, 'stroke-dasharray': '6 5' });
            for (const c of [A, B])
                layer.append(svgEl('circle', { cx: c[0], cy: c[1], r: 3, fill: BLUE, 'fill-opacity': 0.5 }));
            top.append(svgEl('circle', { cx: P[0], cy: P[1], r: 6, fill: INK,
                                         stroke: '#ffffff', 'stroke-width': 1.5 }));

            const named = (d.explore.named || []).find(
                n => Math.abs(n.a - a) < 1e-9 && Math.abs(n.b - b) < 1e-9);
            typeset(label, `$${named ? `{\\bf ${named.label}} = ` : ''}` +
                           `${term(a, 'u', true)} ${term(b, 'v', false)}$`);
            // beside the point, on whichever side has room
            const right = P[0] < 0.7 * W, up = P[1] > 0.16 * H;
            label.style.display = '';
            label.style.left = `${P[0] / W * 100}%`;
            label.style.top = `${P[1] / H * 100}%`;
            label.style.transform =
                `translate(${right ? '12px' : 'calc(-100% - 12px)'}, ${up ? 'calc(-100% - 8px)' : '10px'})`;
            el.classList.add('viz3d-used');
        };

        const at = ev => {
            const r = svg.getBoundingClientRect();
            const px = (ev.clientX - r.left) / r.width * W, py = (ev.clientY - r.top) / r.height * H;
            // invert X and Y
            const x = d.xmin + (px - X(d.xmin)) / (X(d.xmax) - X(d.xmin)) * (d.xmax - d.xmin);
            const y = d.ymin + (py - Y(d.ymin)) / (Y(d.ymax) - Y(d.ymin)) * (d.ymax - d.ymin);
            show(x, y);
        };
        // a tap or click picks a point; a mouse can also drag it around.
        // (touch drags are left alone so that the page still scrolls)
        let dragging = false;
        stage.addEventListener('click', at);
        stage.addEventListener('pointerdown', ev => {
            if (ev.pointerType !== 'mouse' || ev.button !== 0) return;
            dragging = true;
            stage.setPointerCapture(ev.pointerId);
            at(ev);
            ev.preventDefault();
        });
        stage.addEventListener('pointermove', ev => { if (dragging) at(ev); });
        const end = () => { dragging = false; };
        stage.addEventListener('pointerup', end);
        stage.addEventListener('pointercancel', end);
    }
}

// ---------------------------------------------------------------------------
// eigshow: drag the unit vector x and watch Ax.  A JavaScript version of the
// classic MATLAB demo, after the Python version by Indranil Sinharoy
// (eigshow.py in this repository, BSD licence).  In eigen mode the aim is to
// make Ax parallel to x; in SVD mode a second vector y, perpendicular to x,
// is shown as well, and the aim is to make Ax perpendicular to Ay.

class Eigshow {
    constructor(el) {
        this.el = el;
        this.d = JSON.parse(el.querySelector('script[type="application/json"]').textContent);
        this.mode = this.d.mode;
        this.showVecs = false;
        this.index = this.d.start;

        this.figure = document.createElement('div');
        this.figure.className = 'viz2d viz-eigshow-figure';
        const panel = document.createElement('div');
        panel.className = 'viz-eigshow-panel';
        panel.setAttribute('data-prevent-swipe', '');
        const body = document.createElement('div');
        body.className = 'viz-eigshow-body';
        body.append(this.figure, panel);
        this.goal = document.createElement('div');
        this.goal.className = 'viz-eigshow-goal';
        el.append(body, this.goal);

        // the panel: choice of matrix, buttons, facts about the matrix
        this.select = document.createElement('select');
        this.select.setAttribute('aria-label', 'matrix');
        this.d.matrices.forEach((m, k) => {
            const o = document.createElement('option');
            o.value = k;
            o.textContent = m.label;
            this.select.append(o);
        });
        this.select.value = this.index;
        this.select.addEventListener('change', () => { this.index = +this.select.value; this.setMatrix(); });
        const button = (text, action) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = text;
            b.addEventListener('click', action);
            return b;
        };
        const buttons = document.createElement('div');
        buttons.className = 'viz-eigshow-buttons';
        buttons.append(button('Reset', () => this.setMatrix()));
        this.vecButton = button('', () => { this.showVecs = !this.showVecs; this.redraw(); });
        buttons.append(this.vecButton);
        if (this.d.svd) {
            this.modeButton = button('', () => {
                this.mode = this.mode === 'eigen' ? 'svd' : 'eigen';
                this.showVecs = false;
                this.setMatrix();
            });
            buttons.append(this.modeButton);
        }
        this.facts = document.createElement('div');
        this.facts.className = 'viz-eigshow-facts';
        panel.append(this.select, buttons, this.facts);
        this.setMatrix();
    }

    // everything that depends only on the matrix
    setMatrix() {
        const entry = this.d.matrices[this.index];
        const A = entry.random ? [[Math.random(), Math.random()], [Math.random(), Math.random()]]
                               : entry.A;
        const [[a, b], [c, e]] = A;
        this.A = A;
        const tr = a + e, det = a * e - b * c, disc = tr * tr - 4 * det;
        // unit length, and pointing right (or straight up), so that it reads naturally
        const unit = v => {
            const n = Math.hypot(v[0], v[1]) || 1;
            const s = (v[0] < -1e-12 || (Math.abs(v[0]) <= 1e-12 && v[1] < 0)) ? -1 : 1;
            return [s * v[0] / n + 0, s * v[1] / n + 0];
        };
        // eigenvalues and eigenvectors (when they are real)
        this.eig = [];
        if (disc >= -1e-12) {
            const r = Math.sqrt(Math.max(0, disc));
            for (const lam of [(tr + r) / 2, (tr - r) / 2]) {
                // a nonzero row of A - lam I is perpendicular to the eigenvector
                const r1 = [a - lam, b], r2 = [c, e - lam];
                const row = Math.hypot(...r1) >= Math.hypot(...r2) ? r1 : r2;
                if (Math.hypot(...row) < 1e-9) {                    // every vector is an eigenvector
                    this.eig.push({ value: lam, vector: this.eig.length ? [0, 1] : [1, 0] });
                } else this.eig.push({ value: lam, vector: unit([-row[1], row[0]]) });
            }
            if (r < 1e-9 && Math.abs(this.eig[0].vector[0] * this.eig[1].vector[1]
                                     - this.eig[0].vector[1] * this.eig[1].vector[0]) < 1e-9)
                this.eig.pop();                                    // only one independent eigenvector
        }
        // singular values, and right (v) and left (u) singular vectors, from A^T A
        const p = a * a + c * c, q = a * b + c * e, s = b * b + e * e;
        const rs = Math.sqrt((p - s) * (p - s) + 4 * q * q);
        const s1 = Math.sqrt(Math.max(0, (p + s + rs) / 2)), s2 = Math.sqrt(Math.max(0, (p + s - rs) / 2));
        let v1 = Math.abs(q) > 1e-12 ? unit([q, (p + s + rs) / 2 - p]) : (p >= s ? [1, 0] : [0, 1]);
        const v2 = [-v1[1], v1[0]];
        const mul = v => [a * v[0] + b * v[1], c * v[0] + e * v[1]];
        const u1 = s1 > 1e-12 ? unit(mul(v1)) : [1, 0];
        const u2 = s2 > 1e-12 ? unit(mul(v2)) : [-u1[1], u1[0]];
        this.svd = [{ value: s1, v: v1, u: u1 }, { value: s2, v: v2, u: u2 }];
        this.mul = mul;
        // room for the unit circle and for its image
        this.lim = Math.max(1.5, Math.ceil(2 * 1.12 * s1) / 2);
        this.x = this.startX();
        this.trail = new Map();
        this.buildFigure();
        this.redraw();
    }

    // Where x starts, and returns to on Reset.  x = (1, 0) would put Ax exactly
    // on the first column of A, hiding one under the other; so choose the
    // direction that keeps Ax furthest from both columns, without starting
    // at (or close to) a direction that already achieves the aim.
    startX() {
        const cols = [[this.A[0][0], this.A[1][0]], [this.A[0][1], this.A[1][1]]];
        const targets = this.mode === 'eigen' ? this.eig.map(e => e.vector) : this.svd.map(s => s.v);
        let best = [Math.cos(Math.PI / 3), Math.sin(Math.PI / 3)], score = -1;
        for (let deg = 15; deg <= 165; deg += 5) {
            const x = [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)];
            const near = targets.some(v => Math.abs(x[0] * v[0] + x[1] * v[1]) > Math.cos(12 * Math.PI / 180));
            if (near) continue;
            const Ax = this.mul(x);
            const apart = Math.min(...cols.map(c => Math.hypot(Ax[0] - c[0], Ax[1] - c[1])));
            if (apart > score + 1e-9) { score = apart; best = x; }
        }
        return best;
    }

    buildFigure() {
        const L = this.lim;
        this.figure.textContent = '';
        const fig = new Figure2D(this.figure, {
            FigureName: 'eigshow', xmin: -L, xmax: L, ymin: -L, ymax: L, width: 460, height: 460,
            xlabel: '', ylabel: '', centered: true, ticks: true, equal: true, legend: false, objects: [] });
        const c = this.ctx = fig.ctx;
        c.stage.classList.add('viz-eigshow-stage');
        c.stage.setAttribute('data-prevent-swipe', '');
        this.under = svgEl('g', { 'pointer-events': 'none' });
        this.over = svgEl('g', { 'pointer-events': 'none' });
        c.svg.append(this.under, this.over);
        this.labels = {};
        for (const name of ['x', 'Ax', 'y', 'Ay', 'a1', 'a2', 'v1', 'v2']) {
            const s = c.letter(0, 0, 'viz2d-c viz-eigshow-label');
            s.style.display = 'none';
            this.labels[name] = s;
        }
        const at = ev => {
            const r = c.svg.getBoundingClientRect();
            const px = (ev.clientX - r.left) / r.width * c.W, py = (ev.clientY - r.top) / r.height * c.H;
            const x = (px - c.X(0)) / (c.X(1) - c.X(0)), y = (py - c.Y(0)) / (c.Y(1) - c.Y(0));
            const n = Math.hypot(x, y);
            if (n < 1e-6) return;
            this.x = this.settle([x / n, y / n]);
            this.redraw();
        };
        let dragging = false;
        c.stage.addEventListener('pointerdown', ev => {
            if (ev.button !== 0) return;
            dragging = true;
            c.stage.setPointerCapture(ev.pointerId);
            this.el.classList.add('viz3d-used');
            at(ev);
            ev.preventDefault();
        });
        c.stage.addEventListener('pointermove', ev => { if (dragging) at(ev); });
        const end = () => { dragging = false; };
        c.stage.addEventListener('pointerup', end);
        c.stage.addEventListener('pointercancel', end);
    }

    // within two degrees of a direction that achieves the aim, land on it exactly
    settle(x) {
        const targets = [];
        if (this.mode === 'eigen') for (const e of this.eig) targets.push(e.vector);
        else for (const s of this.svd) targets.push(s.v);
        for (const t of targets) for (const sign of [1, -1]) {
            const v = [sign * t[0], sign * t[1]];
            if (x[0] * v[0] + x[1] * v[1] > Math.cos(2 * Math.PI / 180)) return v;
        }
        return x;
    }

    redraw() {
        const c = this.ctx, X = c.X, Y = c.Y, svd = this.mode === 'svd';
        const RED = shade('#ff0000'), BLUE = shade('#0000ff'), GREEN = shade('#008000');
        const PURPLE = shade('#bf00bf'), GOLD = shade('#bfbf00'), INK = '#333333';
        const x = this.x, Ax = this.mul(x), y = [-x[1], x[0]], Ay = this.mul(y);
        const num = v => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3).replace(/\.?0+$/, '');
        const vec = v => `(${num(v[0])}, ${num(v[1])})`;

        // remember where x and Ax (and y and Ay) have been
        const key = Math.round(Math.atan2(x[1], x[0]) * 180 / Math.PI / 3);
        if (!this.trail.has(key)) this.trail.set(key, { x, Ax, y, Ay });

        this.under.textContent = '';
        this.over.textContent = '';
        const line = (g, p, q, extra) => g.append(svgEl('line', { x1: X(p[0]), y1: Y(p[1]),
            x2: X(q[0]), y2: Y(q[1]), 'vector-effect': 'non-scaling-stroke', ...extra }));
        const dot = (g, p, color, r, opacity) => g.append(svgEl('circle', {
            cx: X(p[0]), cy: Y(p[1]), r, fill: color, 'fill-opacity': opacity }));
        const label = (name, p, tex, color) => {
            const s = this.labels[name];
            s.style.display = '';
            s.style.left = `${X(p[0]) / c.W * 100}%`;
            s.style.top = `${Y(p[1]) / c.H * 100}%`;
            s.style.color = color;
            typeset(s, tex);
        };
        for (const s of Object.values(this.labels)) s.style.display = 'none';
        // a label stands just beyond the tip of its vector
        const beyond = (v, by) => {
            const n = Math.hypot(v[0], v[1]);
            if (n < 1e-9) return [by * 0.7, by * 0.7];
            return [v[0] * (1 + by / n), v[1] * (1 + by / n)];
        };
        const pad = 0.085 * this.lim;

        // the unit circle, faintly
        this.under.append(svgEl('circle', { cx: X(0), cy: Y(0), r: X(1) - X(0), fill: 'none',
            stroke: '#999999', 'stroke-width': 1, 'stroke-dasharray': '2 4',
            'vector-effect': 'non-scaling-stroke' }));
        // the columns of A
        const cols = [[this.A[0][0], this.A[1][0]], [this.A[0][1], this.A[1][1]]];
        cols.forEach((col, k) => {
            line(this.under, [0, 0], col, { stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '6 5',
                                            'stroke-opacity': k ? 0.4 : 0.6 });
            label(`a${k + 1}`, beyond(col, pad), `$\\mathbf{a}_${k + 1}$`, '#666666');
        });
        // eigenvectors, or singular vectors, if asked for
        if (this.showVecs) {
            const list = svd ? this.svd.map(s => s.u) : this.eig.map(e => e.vector);
            list.forEach((v, k) => {
                const far = [v[0] * 3 * this.lim, v[1] * 3 * this.lim];
                line(this.under, [-far[0], -far[1]], far, { stroke: GOLD, 'stroke-width': 3,
                    'stroke-opacity': 0.55, 'clip-path': c.plot.getAttribute('clip-path') });
                label(`v${k + 1}`, [v[0] * 0.86 * this.lim, v[1] * 0.86 * this.lim],
                      `$\\mathbf{${svd ? 'u' : 'v'}}_${k + 1}$`, GOLD);
            });
        }
        // where the vectors have been
        for (const t of this.trail.values()) {
            dot(this.under, t.x, RED, 2.6, 0.75);
            dot(this.under, t.Ax, BLUE, 2.6, 0.75);
            if (svd) { dot(this.under, t.y, PURPLE, 2.6, 0.6); dot(this.under, t.Ay, GREEN, 2.6, 0.6); }
        }

        // has the aim been reached?
        const nAx = Math.hypot(Ax[0], Ax[1]), nAy = Math.hypot(Ay[0], Ay[1]);
        const tol = Math.sin(1.5 * Math.PI / 180);
        let reached, message;
        if (!svd) {
            reached = nAx < 1e-6 || Math.abs(x[0] * Ax[1] - x[1] * Ax[0]) / nAx < tol;
            const lam = x[0] * Ax[0] + x[1] * Ax[1];
            message = reached
                ? `$A\\mathbf{x} = \\lambda\\mathbf{x}$ with $\\lambda = ${num(lam)}$:  ` +
                  `$\\mathbf{x} = ${vec(x)}$ is an eigenvector of $A$`
                : `Make $A\\mathbf{x}$ parallel to $\\mathbf{x}$`;
            if (!this.eig.length) message += '   (this matrix has complex eigenvalues)';
        } else {
            reached = nAx < 1e-6 || nAy < 1e-6
                || Math.abs(Ax[0] * Ay[0] + Ax[1] * Ay[1]) / (nAx * nAy) < tol;
            message = reached
                ? `$A\\mathbf{x} \\perp A\\mathbf{y}$:  their lengths, $${num(nAx)}$ and $${num(nAy)}$, ` +
                  `are the singular values of $A$`
                : `Make $A\\mathbf{x}$ perpendicular to $A\\mathbf{y}$`;
        }
        typeset(this.goal, message);
        this.goal.classList.toggle('viz-eigshow-reached', reached);

        // the vectors themselves
        const arrow = (v, color) => {
            const p = [X(0), Y(0)], q = [X(v[0]), Y(v[1])];
            const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
            if (len < 2) { dot(this.over, v, color, 4, 1); return; }
            const ux = (q[0] - p[0]) / len, uy = (q[1] - p[1]) / len;
            const head = Math.min(12, 0.5 * len), wide = 0.42 * head;
            const bx = q[0] - ux * head, by = q[1] - uy * head;
            this.over.append(svgEl('line', { x1: p[0], y1: p[1], x2: bx, y2: by, stroke: color,
                'stroke-width': reached ? 3.6 : 2.4, 'vector-effect': 'non-scaling-stroke' }));
            this.over.append(svgEl('polygon', { fill: color, points:
                `${q[0]},${q[1]} ${bx - uy * wide},${by + ux * wide} ${bx + uy * wide},${by - ux * wide}` }));
        };
        if (svd) {
            arrow(Ay, GREEN); arrow(y, PURPLE);
            label('Ay', beyond(Ay, pad), '$A\\mathbf{y}$', GREEN);
            label('y', beyond(y, pad), '$\\mathbf{y}$', PURPLE);
        }
        arrow(Ax, BLUE); arrow(x, RED);
        label('Ax', beyond(Ax, pad), '$A\\mathbf{x}$', BLUE);
        // when Ax lies along x, keep their labels apart
        label('x', reached && !svd ? beyond([x[0] - 0.45 * x[1], x[1] + 0.45 * x[0]], 0) : beyond(x, pad),
              '$\\mathbf{x}$', RED);

        // the panel
        this.vecButton.textContent = `${this.showVecs ? 'Hide' : 'Show'} ${svd ? 'singular vectors' : 'eigenvectors'}`;
        if (this.modeButton) this.modeButton.textContent = svd ? 'Eigen mode' : 'SVD mode';
        const A = this.A;
        this.facts.textContent = '';
        const fact = tex => { const p = document.createElement('div'); typeset(p, tex); this.facts.append(p); };
        const mat = document.createElement('div');
        mat.className = 'viz-eigshow-matrix';
        const lead = document.createElement('span');
        typeset(lead, '$A =$');
        const grid = document.createElement('span');
        grid.className = 'viz-eigshow-grid';
        for (const row of A) for (const v of row) {
            const cell = document.createElement('span');
            typeset(cell, `$${num(v)}$`);
            grid.append(cell);
        }
        mat.append(lead, grid);
        this.facts.append(mat);
        fact(`$\\mathbf{x} = ${vec(x)}$`);
        fact(`$A\\mathbf{x} = ${vec(Ax)}$`);
        if (svd) { fact(`$\\mathbf{y} = ${vec(y)}$`); fact(`$A\\mathbf{y} = ${vec(Ay)}$`); }
        if (this.showVecs && !svd) {
            if (!this.eig.length) fact('complex eigenvalues: no real eigenvectors');
            this.eig.forEach((e, k) =>
                fact(`$\\lambda_${k + 1} = ${num(e.value)}$,  $\\mathbf{v}_${k + 1} = ${vec(e.vector)}$`));
            if (this.eig.length === 1) fact('only one independent eigenvector');
        }
        if (this.showVecs && svd) this.svd.forEach((s, k) =>
            fact(`$\\sigma_${k + 1} = ${num(s.value)}$,  $\\mathbf{u}_${k + 1} = ${vec(s.u)}$`));
    }
}

// ---------------------------------------------------------------------------
// A box turned a quarter turn about one axis and then about another, shown
// side by side for each order, driven by one slider.  (Rotations in 3D do
// not commute.)

class Turns {
    constructor(el) {
        this.el = el;
        this.d = JSON.parse(el.querySelector('script[type="application/json"]').textContent);
        const d = this.d, n = d.orders.length;
        this.t = 0;                                   // 0..2: first turn, then second
        const tex = k => `$${d.names[k]}$`;

        const heads = document.createElement('div');
        heads.className = 'viz3d-turns-heads';
        for (const [a, b] of d.orders) {
            const h = document.createElement('div');
            typeset(h, `First rotate about ${tex(a)},`);
            h.append(document.createElement('br'));
            const second = document.createElement('span');
            typeset(second, `then about ${tex(b)}`);
            h.append(second);
            heads.append(h);
        }
        el.append(heads);

        this.stage = document.createElement('div');
        this.stage.className = 'viz3d-turns-stage';
        this.stage.style.aspectRatio = `${n} / 0.92`;
        el.append(this.stage);

        // controls: play button, slider, and what the slider position means
        const bar = document.createElement('div');
        bar.className = 'viz3d-turns-bar';
        bar.setAttribute('data-prevent-swipe', '');
        this.button = document.createElement('button');
        this.button.type = 'button';
        this.button.textContent = '▶';
        this.button.setAttribute('aria-label', 'play the two rotations');
        this.slider = document.createElement('input');
        this.slider.type = 'range';
        this.slider.min = 0; this.slider.max = 2; this.slider.step = 0.005; this.slider.value = 0;
        this.slider.setAttribute('aria-label', 'progress through the two rotations');
        this.status = document.createElement('div');
        this.status.className = 'viz3d-turns-status';
        bar.append(this.button, this.slider);
        el.append(bar, this.status);
        this.slider.addEventListener('input', () => { this.playing = false; this.set(+this.slider.value); });
        this.button.addEventListener('click', () => this.play());

        // one scene per order
        const a = d.azim * Math.PI / 180, e = d.elev * Math.PI / 180;
        const zc = new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e));
        const xc = new THREE.Vector3(0, 0, 1).cross(zc).normalize();
        const yc = new THREE.Vector3().crossVectors(zc, xc);
        const view = new THREE.Quaternion().setFromRotationMatrix(
            new THREE.Matrix4().makeBasis(xc, yc, zc).transpose());
        const span = 2.75;                             // half-height of what the camera sees
        this.camera = new THREE.OrthographicCamera(-span / 0.92, span / 0.92, span, -span, 0.1, 50);
        this.camera.position.set(0, 0, 10);
        const c = d.colors;
        // BoxGeometry's faces come in the order +x, -x, +y, -y, +z, -z
        const faceColor = [c[1], c[0], c[3], c[2], c[5], c[4]];
        this.panels = d.orders.map(order => {
            const scene = new THREE.Scene();
            const world = new THREE.Group();
            world.quaternion.copy(view);
            scene.add(world);
            const geo = new THREE.BoxGeometry(2 * d.dims[0], 2 * d.dims[1], 2 * d.dims[2]);
            const book = new THREE.Mesh(geo, faceColor.map(col => new THREE.MeshBasicMaterial({
                color: col, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
            book.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo),
                                            new THREE.LineBasicMaterial({ color: 0x222222 })));
            world.add(book);
            const labels = [];
            for (let k = 0; k < 3; k++) {
                const p = new THREE.Vector3(), q = new THREE.Vector3();
                p.setComponent(k, -2); q.setComponent(k, 2);
                const g = new THREE.BufferGeometry().setFromPoints([p, q]);
                // the part in view is solid; the part behind or inside the box is dotted
                world.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x222222 })));
                const hidden = new THREE.Line(g, new THREE.LineDashedMaterial({
                    color: 0x222222, dashSize: 0.045, gapSize: 0.07, depthFunc: THREE.GreaterDepth,
                    depthWrite: false }));
                hidden.computeLineDistances();
                world.add(hidden);
                const span = document.createElement('span');
                span.className = 'viz3d-label';
                typeset(span, d.names[k], true);
                this.stage.append(span);
                labels.push({ span, at: q.clone().multiplyScalar(1.15).applyQuaternion(view) });
            }
            return { scene, book, order, labels };
        });

        this.renderer = null;
        new IntersectionObserver(entries => {
            if (entries[entries.length - 1].isIntersecting) this.start(); else this.stop();
        }, { rootMargin: '200px' }).observe(this.stage);
        new ResizeObserver(() => this.draw()).observe(this.stage);
        this.set(0);
    }

    // the matrix that rotates by angle about coordinate axis k
    static turn(k, angle) {
        const axis = new THREE.Vector3();
        axis.setComponent(k, 1);
        return new THREE.Quaternion().setFromAxisAngle(axis, angle);
    }

    set(t) {
        this.t = Math.min(2, Math.max(0, t));
        this.slider.value = this.t;
        const t1 = Math.min(1, this.t), t2 = Math.max(0, this.t - 1);
        for (const p of this.panels) {
            // second * first: the first rotation is applied first
            p.book.quaternion.copy(Turns.turn(p.order[1], t2 * Math.PI / 2))
                .multiply(Turns.turn(p.order[0], t1 * Math.PI / 2));
        }
        const deg = x => `${Math.round(x * 90)}°`;
        this.status.textContent = this.t === 0 ? 'starting position'
            : this.t < 1 ? `first rotation: ${deg(t1)}`
            : this.t === 1 ? 'first rotation done'
            : this.t < 2 ? `second rotation: ${deg(t2)}`
            : 'both rotations done';
        this.draw();
    }

    play() {
        if (this.playing) { this.playing = false; return; }
        this.playing = true;
        if (this.t >= 2) this.set(0);
        let last = performance.now();
        const step = now => {
            if (!this.playing) { this.button.textContent = '▶'; return; }
            const dt = Math.min(0.1, (now - last) / 1000);
            last = now;
            const before = this.t;
            let next = before + dt / 1.6;             // 1.6 seconds per quarter turn
            // stop briefly at the end of the first rotation
            if (before < 1 && next >= 1) { next = 1; this.pause = now + 700; }
            if (this.pause && now < this.pause) next = before;
            this.set(next);
            if (this.t >= 2) this.playing = false;
            requestAnimationFrame(step);
        };
        this.button.textContent = '⏸';
        this.pause = 0;
        requestAnimationFrame(step);
    }

    start() {
        if (this.renderer) return;
        try {
            this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        } catch (e) {
            this.status.textContent = 'This figure needs WebGL, which is not available.';
            return;
        }
        this.stage.prepend(this.renderer.domElement);
        this.draw();
    }

    stop() {
        if (!this.renderer) return;
        this.playing = false;
        this.renderer.dispose();
        this.renderer.forceContextLoss();
        this.renderer.domElement.remove();
        this.renderer = null;
    }

    draw() {
        const w = this.stage.clientWidth, h = this.stage.clientHeight, n = this.panels.length;
        if (!this.renderer || w === 0 || h === 0) return;
        const shown = this.stage.getBoundingClientRect().width / w || 1;
        this.renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * shown, 3));
        this.renderer.setSize(w, h, false);
        this.renderer.setScissorTest(true);
        const pw = w / n;
        this.panels.forEach((p, k) => {
            this.renderer.setViewport(k * pw, 0, pw, h);
            this.renderer.setScissor(k * pw, 0, pw, h);
            this.renderer.render(p.scene, this.camera);
            for (const { span, at } of p.labels) {
                const v = at.clone().project(this.camera);
                span.style.left = `${k * pw + (v.x + 1) / 2 * pw}px`;
                span.style.top = `${(1 - v.y) / 2 * h}px`;
            }
        });
    }
}

function init() {
    for (const el of document.querySelectorAll('div.viz-eigshow:not([data-viz3d-ready])')) {
        el.setAttribute('data-viz3d-ready', '');
        try { new Eigshow(el); } catch (e) { console.error('viz: could not build eigshow', e); }
    }
    for (const el of document.querySelectorAll('div.viz3d-turns:not([data-viz3d-ready])')) {
        el.setAttribute('data-viz3d-ready', '');
        try { new Turns(el); } catch (e) { console.error('viz3d: could not build figure', e); }
    }
    for (const el of document.querySelectorAll('div.viz3d:not([data-viz3d-ready])')) {
        el.setAttribute('data-viz3d-ready', '');
        try { new Figure(el); } catch (e) { console.error('viz3d: could not build figure', e); }
    }
    for (const el of document.querySelectorAll('div.viz2d:not([data-viz3d-ready]):not(.viz-eigshow-figure)')) {
        el.setAttribute('data-viz3d-ready', '');
        try { new Figure2D(el); } catch (e) { console.error('viz2d: could not build figure', e); }
    }
}

function begin() { init(); upgradeMathWhenReady(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin);
else begin();
