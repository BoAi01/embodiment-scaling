/* Every number on the page lives in FACTS (strict JSON, so tools/make_preview.py can read it).
   Elements with data-fact="path" are filled from it; charts and lists are drawn from it.
   The source of each value (file and line in the paper) is recorded in CONTENT_SOURCES.md.

   Three components are drawn from data files that other tools write (see BRIEF_V3.md, "Assets"):
     media/v7/arms360/arms360.json   the gallery of real arms
     media/v7/dist.json              the "The distribution" panel
     media/v7/viewer/viewer.json     the "What is sampled" viewer
     media/v7/links.json             author links and photos, baseline links (applied only when "confirmed": true)
   A component whose file is missing stays hidden and the page shows its fallback. Opening the page with ?standin
   (or #standin) reads the same files from media/standin/ instead: synthetic test data, never deployed. */
const FACTS = {
  "method": "CORES",
  "title": "Scaling Embodiments for Robot Manipulation",
  "generated": "86,000",
  "demosShort": "1.4M",
  "tileSpeed": "3",
  "real": {
    "series": ["CORES", "RAX", "LAP", "OmniAct", "π0.5"],
    "platforms": [
      {"name": "TidyBot++ Kinova", "task": "Pick-place", "values": [68, 20, 12, 0, 0]},
      {"name": "TidyBot++ xArm7", "task": "Whole-arm drawer closing", "values": [74, 0, 0, 0, 0]},
      {"name": "YAM", "task": "Pick-place", "values": [72, 64, 16, 10, 0]}
    ]
  },
  "scaling": {
    "drawer": {"label": "Open drawer", "x": [49, 99, 198, 395, 790, 1581],
               "seen": [55, 63, 70, 70, 77, 82], "unseen": [10, 19, 32, 38, 50, 61]},
    "pnp": {"label": "Pick-and-place", "x": [1, 2, 4, 8],
            "seen": [13, 51, 78, 86], "unseen": [5, 34, 77, 79]}
  },
  "variables": {
    "discrete": [
      ["Joint layout", "53 layouts of the 50 reference arms, equal weight per arm"],
      ["Offset layout", "Each offset slot resampled with probability 0.2"],
      ["Axis signs and zero angles", "Each resampled with probability 0.3"],
      ["Actuator technology", "Empirical frequency within the kinematic structure"],
      ["Gravity compensation", "On with probability 0.66"],
      ["Gripper", "13 grippers, weighted by real arm–gripper setups"],
      ["Control rate", "5, 10, 15, 20, 30 or 50 Hz, weighted by published rates"],
      ["Base", "Fixed or mobile"]
    ],
    "continuous": [
      ["Reach, shoulder height, link radius, structural density", "Kernel densities in log space, coupled by a Gaussian copula"],
      ["Link-length shares", "Kernel density in centered log-ratio space"],
      ["Joint-range widths", "Kernel density of widths relative to the design"],
      ["Torque margins", "Kernel density for shoulder and elbow"],
      ["Wrist and base-yaw torque ratios", "A law in the reach with a kernel-density residual, and a two-valued draw"],
      ["Continuous-to-peak torque ratio", "Kernel density per actuator technology"],
      ["Torque density of actuators", "Kernel density"],
      ["Gear ratio and speed limit", "Kernel density per technology and joint group"],
      ["Armature, friction and damping share", "Kernel density with point masses at zero"],
      ["Servo bandwidth and damping ratio", "Kernel densities, coupled by a copula per joint group"],
      ["Gripper length, mass and force", "Size laws with log-normal residuals"]
    ]
  }
};

(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var SVGNS = "http://www.w3.org/2000/svg";
  function $(id) { return doc.getElementById(id); }

  /* ---------- screenshot mode: index.html#shot or #shot,y=1800 (everything visible, posters only) ---------- */
  var shot = root.classList.contains("shot");
  if (shot) {
    var ym = /[,&]y=(\d+)/.exec(location.href);
    if (ym && +ym[1] > 0) { root.classList.add("shot-off"); root.style.marginTop = -ym[1] + "px"; }
  }
  var still = shot || reduce.matches;            /* no motion: posters stay, nothing plays by itself */
  var DATA = /[?#&,]standin/.test(location.href) ? "media/standin/" : "media/v7/";

  /* a data file, or nothing: a missing or broken file leaves its component hidden */
  function getJSON(url, ok, fail) {
    var x = new XMLHttpRequest(), done = false;
    var no = function () { if (!done) { done = true; if (fail) fail(); } };
    x.onload = function () {
      var d = null;
      if (x.status === 200 || (x.status === 0 && x.responseText)) { try { d = JSON.parse(x.responseText); } catch (e) { d = null; } }
      if (d == null) return no();
      done = true; ok(d);
    };
    x.onerror = no;
    try { x.open("GET", url); x.send(); } catch (e) { no(); }
  }

  /* ---------- derived values: computed from FACTS, never typed twice ---------- */
  var P = FACTS.real.platforms, S = FACTS.scaling.drawer;
  var D = {
    drawerXFirst: S.x[0], drawerXLast: S.x[S.x.length - 1],
    drawerUnseenFirst: S.unseen[0], drawerUnseenLast: S.unseen[S.unseen.length - 1],
    drawerGapFirst: S.seen[0] - S.unseen[0],
    drawerGapLast: S.seen[S.seen.length - 1] - S.unseen[S.unseen.length - 1]
  };

  function fmt(v) { return typeof v === "number" ? v.toLocaleString("en-US") : String(v); }
  function resolve(path) {
    if (path.indexOf("d.") === 0) return D[path.slice(2)];
    var v = FACTS;
    path.split(".").forEach(function (k) { v = v == null ? undefined : v[k]; });
    return v;
  }
  function setLabel(el, s) {
    /* π0.5 is set with a subscript, as in the paper */
    if (s.charAt(0) === "π") el.innerHTML = "π<sub>" + s.slice(1) + "</sub>";
    else el.textContent = s;
  }

  doc.querySelectorAll("[data-fact]").forEach(function (el) {
    var v = resolve(el.getAttribute("data-fact"));
    if (v !== undefined && typeof v !== "object") setLabel(el, fmt(v));
  });

  /* ---------- sampled-variable lists (the fallback under "What is sampled") ---------- */
  doc.querySelectorAll("[data-vars]").forEach(function (dl) {
    FACTS.variables[dl.getAttribute("data-vars")].forEach(function (row) {
      var div = doc.createElement("div"), dt = doc.createElement("dt"), dd = doc.createElement("dd");
      dt.textContent = row[0]; dd.textContent = row[1];
      div.appendChild(dt); div.appendChild(dd); dl.appendChild(div);
    });
  });

  /* ---------- drawing helpers ---------- */
  function h(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function el(tag, attrs, parent) {
    var n = doc.createElementNS(SVGNS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function text(parent, x, y, s, cls, anchor) {
    var t = el("text", {x: x, y: y, "text-anchor": anchor || "middle"}, parent);
    if (cls) t.setAttribute("class", cls);
    s = String(s);
    if (s.charAt(0) === "π") { t.textContent = "π"; var ts = el("tspan", {dy: 3, "font-size": "9"}, t); ts.textContent = s.slice(1); }
    else t.textContent = s;
    return t;
  }
  function path(xs, ys) {
    return xs.map(function (x, i) { return (i ? "L" : "M") + x.toFixed(1) + " " + ys[i].toFixed(1); }).join("");
  }
  function isNum(v) { return typeof v === "number" && isFinite(v); }
  /* a short number: three significant digits, no trailing zeros */
  function nf(v) {
    if (!isNum(v)) return String(v);
    var a = Math.abs(v);
    if (a >= 1000) return Math.round(v).toLocaleString("en-US");
    return String(Number(v.toPrecision(3)));
  }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  /* keep two end labels apart: returns adjusted y positions */
  function spread(a, b, gap) {
    if (Math.abs(a - b) >= gap) return [a, b];
    var mid = (a + b) / 2, s = a <= b ? -1 : 1;
    return [mid + s * gap / 2, mid - s * gap / 2];
  }

  /* ---------- charts ---------- */
  var BASELINE = {};                      /* method name -> project page, from links.json */
  function slugName(s) { return String(s).toLowerCase().replace(/π/g, "pi").replace(/[^a-z0-9]/g, ""); }

  /* real robots: one panel per platform, one labelled bar per method; ours in orange, the baselines in one grey */
  function buildReal(box) {
    P.forEach(function (p, i) {
      var fig = h("figure", "bp"), cap = h("figcaption");
      cap.appendChild(h("b", "", p.name)); cap.appendChild(h("span", "", p.task));
      var cx = h("div", "cx"); cx.setAttribute("role", "img"); cx.setAttribute("data-p", i);
      cx.setAttribute("aria-label", p.name + ", " + p.task + ", success rate: " +
        FACTS.real.series.map(function (n, k) { return n + " " + p.values[k] + "%"; }).join(", "));
      fig.appendChild(cap); fig.appendChild(cx); box.appendChild(fig);
    });
  }
  function drawReal(cx) {
    var p = P[+cx.getAttribute("data-p")], W = cx.clientWidth, H = cx.clientHeight;
    if (!W || !H) return;
    cx.textContent = "";
    var svg = el("svg", {viewBox: "0 0 " + W + " " + H, width: W, height: H}, cx);
    var n = FACTS.real.series.length, rh = H / n, x0 = 68, x1 = W - 40, bh = 12;
    FACTS.real.series.forEach(function (name, k) {
      var v = p.values[k], y = rh * k + rh / 2, us = k === 0, w = (x1 - x0) * v / 100;
      var g = el("g", {}, svg), url = BASELINE[slugName(name)];
      el("title", {}, g).textContent = name + ": " + v + "%";
      var holder = url ? el("a", {href: url, target: "_blank", rel: "noopener"}, g) : g;
      text(holder, 0, y + 4.5, name, "nm" + (us ? " us" : ""), "start");
      el("rect", {x: x0, y: y - bh / 2, width: x1 - x0, height: bh, rx: 4, "class": "tr"}, g);
      if (v > 0) {
        var r = Math.min(4, w / 2), a = y - bh / 2, c = y + bh / 2;
        el("path", {d: "M" + x0 + " " + a + "H" + (x0 + w - r) + "a" + r + " " + r + " 0 0 1 " + r + " " + r + "V" + (c - r) +
          "a" + r + " " + r + " 0 0 1 " + (-r) + " " + r + "H" + x0 + "Z", "class": "b" + (us ? " us" : "")}, g);
      }
      text(g, x1 + 9, y + 4.5, v, us ? "lv" : "nm", "start");
    });
  }

  /* scaling: success on unseen (orange) and seen (grey) embodiments against the number of training embodiments */
  function drawScaling(box) {
    var key = box.getAttribute("data-key"), c = FACTS.scaling[key];
    var W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    box.textContent = "";
    var small = W < 420;
    var m = {l: 36, r: small ? 62 : 74, t: 10, b: 46};
    var svg = el("svg", {viewBox: "0 0 " + W + " " + H, width: W, height: H, "aria-hidden": "true"}, box);
    var iw = W - m.l - m.r, ih = H - m.t - m.b, n = c.x.length - 1;
    var X = function (i) { return m.l + 16 + i * (iw - 16) / n; };
    var Y = function (v) { return m.t + ih * (1 - v / 100); };
    [0, 25, 50, 75, 100].forEach(function (v) {
      el("line", {x1: m.l, x2: W - m.r + 6, y1: Y(v), y2: Y(v), "class": v === 0 ? "ax" : "gl"}, svg);
      text(svg, m.l - 9, Y(v) + 4, v + (v === 100 ? "%" : ""), "", "end");
    });
    c.x.forEach(function (x, i) { text(svg, X(i), H - m.b + 19, fmt(x)); });
    text(svg, m.l + 16 + (iw - 16) / 2, H - 6, "Training embodiments");
    var xs = c.x.map(function (_, i) { return X(i); });
    var hv = el("line", {x1: 0, x2: 0, y1: m.t, y2: Y(0), "class": "hv"}, svg);
    [["s", c.seen], ["u", c.unseen]].forEach(function (s) {
      el("path", {d: path(xs, s[1].map(Y)), "class": "ln " + s[0]}, svg);
      s[1].forEach(function (v, i) { el("circle", {cx: xs[i], cy: Y(v), r: 4.5, "class": "pt " + s[0]}, svg); });
    });
    var ex = xs[n] + 12;
    var ys = spread(Y(c.seen[n]), Y(c.unseen[n]), 36);
    [["Seen", c.seen[n], ys[0], "nm"], ["Unseen", c.unseen[n], ys[1], "nm us"]].forEach(function (l) {
      text(svg, ex, l[2] - 3, l[0], l[3], "start");
      text(svg, ex, l[2] + 13, l[1] + "%", "lv", "start");
    });
    /* the first unseen value: above its point, or beside it when the seen line passes close above */
    if (Y(c.unseen[0]) - Y(c.seen[0]) > 34) text(svg, xs[0], Y(c.unseen[0]) - 11, c.unseen[0] + "%", "lv", "middle");
    else text(svg, xs[0] + 12, Y(c.unseen[0]) + 5, c.unseen[0] + "%", "lv", "start");
    box.setAttribute("aria-label", c.label + ", success of " + FACTS.method + " against training embodiments (" +
      c.x.map(fmt).join(", ") + "): unseen " + c.unseen.join(", ") + " percent; seen " + c.seen.join(", ") + " percent.");

    /* hover: the two values at the nearest point */
    var tip = h("div", "tip"); box.appendChild(tip);
    var show = function (e) {
      var r = box.getBoundingClientRect(), px = e.clientX - r.left, i = 0;
      xs.forEach(function (x, k) { if (Math.abs(x - px) < Math.abs(xs[i] - px)) i = k; });
      hv.setAttribute("x1", xs[i]); hv.setAttribute("x2", xs[i]);
      tip.innerHTML = "<b>" + fmt(c.x[i]) + "</b> training embodiment" + (c.x[i] === 1 ? "" : "s") +
        '<br><i style="background:var(--orange)"></i>Unseen <b>' + c.unseen[i] + '%</b><br><i style="background:var(--bar)"></i>Seen <b>' + c.seen[i] + "%</b>";
      var tw = tip.offsetWidth, left = xs[i] + 14;
      if (left + tw > W) left = xs[i] - 14 - tw;
      tip.style.transform = "translate(" + Math.max(0, left) + "px," + (m.t + 4) + "px)";
      box.classList.add("on");
    };
    box.onpointermove = show; box.onpointerdown = show;
    box.onpointerleave = function () { box.classList.remove("on"); };
  }

  doc.querySelectorAll('[data-chart="real"]').forEach(buildReal);
  function drawCharts() {
    doc.querySelectorAll(".bp .cx").forEach(drawReal);
    doc.querySelectorAll('[data-chart="scaling"]').forEach(drawScaling);
  }
  drawCharts();
  var resizers = [drawCharts], rt;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { resizers.forEach(function (f) { f(); }); }, 120);
  });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(drawCharts);

  /* ---------- reveal: one gentle rise, once ---------- */
  var rv = doc.querySelectorAll(".rv");
  if ("IntersectionObserver" in window && !still) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, {rootMargin: "0px 0px -8% 0px"});
    rv.forEach(function (n) { io.observe(n); });
  } else {
    rv.forEach(function (n) { n.classList.add("in"); });
  }

  /* ---------- clips: play only while in view; "once" clips play through, hold, and replay on return ---------- */
  var clips = Array.prototype.slice.call(doc.querySelectorAll("video.clip"));
  function play(v) {
    if (v.hasAttribute("data-bg") && !v._src) return;                 /* its source comes after first paint */
    if (v.getAttribute("preload") === "none") v.setAttribute("preload", "auto");
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }
  clips.forEach(function (v) {
    v.muted = true;
    var btn = v.parentNode.querySelector(".vbtn");
    if (btn && !still) {
      btn.hidden = false;
      btn.addEventListener("click", function () {
        if (v.paused) { v._user = false; play(v); } else { v._user = true; v.pause(); }
      });
      var sync = function () {
        if (v.paused) btn.setAttribute("data-paused", ""); else btn.removeAttribute("data-paused");
        btn.setAttribute("aria-label", v.paused ? "Play the video" : "Pause the video");
      };
      v.addEventListener("play", sync); v.addEventListener("pause", sync); sync();
    }
    if (v.hasAttribute("data-seam")) seam(v);
  });
  /* a loop whose last frame differs from its first dips to the page colour over its last 0.3 s */
  function seam(v) {
    var tick = function (t) {
      var d = v.duration;
      if (d && isFinite(d)) {
        if (d - t < 0.32) v.classList.add("seam");
        else if (t < 0.5) v.classList.remove("seam");
      }
    };
    if ("requestVideoFrameCallback" in v) {
      var cb = function (_, meta) { tick(meta.mediaTime); v.requestVideoFrameCallback(cb); };
      v.requestVideoFrameCallback(cb);
    } else {
      v.addEventListener("timeupdate", function () { tick(v.currentTime); });
    }
    v.addEventListener("seeked", function () { if (v.currentTime < 0.5) v.classList.remove("seam"); });
  }
  if ("IntersectionObserver" in window && !still) {
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        v._inview = e.isIntersecting;
        if (e.isIntersecting) {
          if (v.hasAttribute("data-bg") && painted) attach(v);
          if (v._user) return;
          if (v.getAttribute("data-play") === "once" && v._seen) { try { v.currentTime = 0; } catch (err) { /* not loaded yet */ } }
          v._seen = true;
          play(v);
        } else v.pause();
      });
    }, {threshold: 0.2});
    clips.forEach(function (v) { vio.observe(v); });
  }
  /* background clips (hero, ending): the poster is in the page; the video gets its source only after first paint,
     1280 wide for small windows and data savers, 1920 otherwise, and fades in over the poster when it plays.
     Until those two files exist the earlier clip stands in. */
  var BG = [(window.innerWidth <= 1280 || (navigator.connection && navigator.connection.saveData)) ? "media/v7/hero_1280.mp4?v=14" : "media/v7/hero_1920.mp4?v=14", "media/v7/hero.mp4?v=14"];
  var painted = false, bgTry = 0;
  function attach(v) {
    if (v._src || still) return;
    v._src = true;
    var k = bgTry;
    v.addEventListener("error", function () {
      if (++k >= BG.length) return;
      bgTry = Math.max(bgTry, k);
      v.src = BG[k]; v.load();
      if (v._inview && !v._user) play(v);
    });
    v.addEventListener("playing", function () { v.classList.add("on"); });
    v.src = BG[k]; v.load();
    if (v._inview && !v._user) play(v);
  }
  (function () {
    var go = function () {
      requestAnimationFrame(function () { setTimeout(function () {
        painted = true;
        clips.forEach(function (v) { if (v.hasAttribute("data-bg") && v._inview) attach(v); });
      }, 0); });
    };
    if (doc.readyState === "complete") go(); else window.addEventListener("load", go);
  })();
  reduce.addEventListener && reduce.addEventListener("change", function () {
    if (reduce.matches) clips.forEach(function (v) { v.pause(); });
  });

  /* ---------- the one-minute video: a quiet play button over the poster; the browser's controls come with playback ---------- */
  doc.querySelectorAll(".player video").forEach(function (v) {
    v.controls = false;
    var b = h("button", "pbtn");
    b.type = "button"; b.setAttribute("aria-label", "Play the video");
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5v17L21 12z"/></svg>';
    v.parentNode.appendChild(b);
    b.addEventListener("click", function () {
      v.controls = true; b.hidden = true;
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    });
  });

  /* ---------- BibTeX copy ---------- */
  var cb = $("bibCopy"), bib = $("bibText");
  if (cb && bib) {
    cb.hidden = false;
    cb.addEventListener("click", function () {
      var done = function () { cb.textContent = "Copied"; setTimeout(function () { cb.textContent = "Copy"; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(bib.textContent).then(done, function () { fallback(); });
      } else fallback();
      function fallback() {
        var r = doc.createRange(); r.selectNodeContents(bib);
        var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
        try { doc.execCommand("copy"); done(); } catch (err) { /* text stays selected for manual copy */ }
      }
    });
  }

  /* ======================================================================================================
     The gallery of real arms. arms360.json is a list of {name, slug, frames, w, h, reach_m, dof};
     <slug>.jpg next to it is one horizontal strip of `frames` views of equal width over 360 degrees, and
     <slug>_poster.jpg (or the arm's "poster") is its first view. Optional per arm: "file" (strip file name).
     Arms on screen turn slowly by themselves, each at its own pace; the one under the mouse (or with keyboard
     focus) stops; a drag or the arrow keys turn it by hand. Only tiles near the viewport load anything: the
     poster first, then the strip, a few at a time. With reduced motion nothing turns and strips load on touch.
     ====================================================================================================== */
  function buildArms(list, base) {
    var box = $("arms"), grid = $("armsGrid"), clip = $("armsClip"), more = $("armsMore");
    if (!box || !Array.isArray(list)) return;
    var items = [];
    list.forEach(function (a) {
      if (!a || !a.slug || !(a.frames >= 1)) return;
      var fig = h("figure", "arm"), v = h("div", "arm-v"), s = h("div", "arm-s"), cap = h("figcaption");
      var name = a.name || a.slug, k = items.length;
      v.tabIndex = 0;
      v.setAttribute("role", "slider"); v.setAttribute("aria-label", "Rotate " + name);
      v.setAttribute("aria-valuemin", 0); v.setAttribute("aria-valuemax", 360);
      v.style.aspectRatio = (a.w > 0 && a.h > 0) ? a.w + " / " + a.h : "1 / 1";
      var l0 = h("i"), l1 = h("i");
      s.appendChild(l0); s.appendChild(l1); v.appendChild(s);
      cap.appendChild(h("b", "", name));
      var meta = [];
      if (isNum(a.dof)) meta.push(a.dof + " DoF");
      if (isNum(a.reach_m)) meta.push(a.reach_m.toFixed(2) + " m");
      if (meta.length) cap.appendChild(h("span", "", meta.join(" · ")));
      fig.appendChild(v); fig.appendChild(cap); grid.appendChild(fig);
      /* state: 0 nothing, 1 poster, 2 strip. Each arm takes 18 to 26 s per turn, so the angles drift apart. */
      var it = {a: a, fig: fig, v: v, s: s, l: [l0, l1], pos: 0, shown: -1, state: 0, vis: false, t: null, wait: 0,
                step: (18000 + 8000 * ((k * .618) % 1)) / a.frames, ph: (k * .382) % 1};
      items.push(it);
      show(it);

      v.addEventListener("pointerdown", function (e) {
        if (e.button) return;
        strip(it, true);
        it.drag = {x: e.clientX, pos: it.pos};
        v.classList.add("drag");
        try { v.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events have no capture */ }
      });
      v.addEventListener("pointermove", function (e) {
        if (!it.drag) return;
        /* one full turn per 1.4 tile widths */
        it.pos = it.drag.pos - (e.clientX - it.drag.x) / (v.clientWidth * 1.4) * a.frames;
        show(it);
      });
      var end = function (e) {
        if (!it.drag) return;
        it.drag = null; v.classList.remove("drag");
        if (e.pointerType !== "mouse") it.wait = performance.now() + 1500;      /* a touch has no hover: rest, then go on */
      };
      v.addEventListener("pointerup", end); v.addEventListener("pointercancel", end);
      v.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { it.hover = true; strip(it, true); } });
      v.addEventListener("pointerleave", function () { it.hover = false; });
      v.addEventListener("focus", function () {
        strip(it, true);
        try { it.focus = v.matches(":focus-visible"); } catch (err) { it.focus = true; }
      });
      v.addEventListener("blur", function () { it.focus = false; });
      v.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        if (!d) return;
        /* from the view on show: a turning arm steps to the next whole view, a resting one by one view */
        e.preventDefault(); it.focus = true; it.pos = (d > 0 ? Math.floor(it.pos + .004) : Math.ceil(it.pos - .004)) + d; show(it);
      });
    });
    if (!items.length) return;

    /* show the view at it.pos. The position is continuous: the lower layer holds the view before it, the upper
       layer the view after it, as opaque as the position is far along, so the arm turns without steps. */
    function show(it) {
      var n = it.a.frames, fl = Math.floor(it.pos), f = it.pos - fl, i = ((fl % n) + n) % n;
      if (f < .004) f = 0; else if (f > .996) { f = 0; i = (i + 1) % n; }
      if (it.state === 2) {
        if (i !== it.shown) {
          it.l[0].style.backgroundPosition = (n > 1 ? i * 100 / (n - 1) : 0) + "% 0";
          it.l[1].style.backgroundPosition = (n > 1 ? ((i + 1) % n) * 100 / (n - 1) : 0) + "% 0";
          it.shown = i;
        }
        if (f !== it.mix) { it.l[1].style.opacity = f; it.mix = f; }
      } else if (it.mix !== 0) { it.l[1].style.opacity = 0; it.mix = 0; }
      it.v.setAttribute("aria-valuenow", Math.round(i * 360 / n));
      it.v.setAttribute("aria-valuetext", Math.round(i * 360 / n) + " degrees");
    }
    function put(it, url, size, state, after) {
      var img = new Image();
      img.onerror = function () { if (after) after(false); };
      img.onload = function () {
        if (it.state < state) {
          it.state = state;
          it.l.forEach(function (l) { l.style.backgroundImage = 'url("' + url + '")'; l.style.backgroundSize = size; l.style.backgroundPosition = "0 0"; });
          it.shown = -1; it.mix = -1;
          it.s.classList.add("on");
          show(it);
        }
        if (after) after(true);
      };
      img.src = url;
    }
    /* strips load four at a time, the one in hand first */
    var queue = [], busy = 0;
    function strip(it, first) {
      if (it.want) return;
      it.want = true;
      if (first) queue.unshift(it); else queue.push(it);
      pump();
    }
    function pump() {
      while (busy < 4 && queue.length) {
        busy++;
        (function (it) { put(it, base + (it.a.file || it.a.slug + ".jpg"), (it.a.frames * 100) + "% 100%", 2, function () { busy--; pump(); run(); }); })(queue.shift());
      }
    }
    var posters = false;
    function near(it) {
      if (it.near) return;
      it.near = true;
      if (posters) put(it, base + (it.a.poster || it.a.slug + "_poster.jpg"), "100% 100%", 1, function (ok) { if (!ok || !still) strip(it); });
      else strip(it);
    }
    function watch() {
      if (shot) { items.forEach(function (it) { it.vis = true; near(it); }); return; }      /* a screenshot shows them all */
      if ("IntersectionObserver" in window) {
        var aio = new IntersectionObserver(function (es) {
          es.forEach(function (e) {
            items.some(function (it) {
              if (it.v !== e.target) return false;
              it.vis = e.isIntersecting;
              if (it.vis) { near(it); run(); }
              return true;
            });
          });
        }, {rootMargin: "120px 0px"});
        items.forEach(function (it) { aio.observe(it.v); });
      } else items.forEach(function (it) { it.vis = true; near(it); });
    }
    /* one request tells whether this folder has posters */
    var probe = new Image();
    probe.onload = function () { posters = true; watch(); };
    probe.onerror = watch;
    probe.src = base + (items[0].a.poster || items[0].a.slug + "_poster.jpg");

    /* the turning: one loop, alive while an arm is on screen */
    var raf = 0;
    function tick(t) {
      raf = 0;
      var any = false;
      items.forEach(function (it) {
        if (!it.vis || it.fig.hidden) return;
        any = true;
        if (it.state !== 2) return;
        if (it.t == null) { it.t = t; it.pos += it.ph * it.a.frames; show(it); return; }
        var dt = Math.min(t - it.t, 100); it.t = t;
        if (it.drag) return;
        if (it.hover || it.focus || t < it.wait) {
          /* held: the arm settles on the nearest whole view, so it rests sharp */
          var to = Math.round(it.pos), d = to - it.pos;
          if (d) { it.pos = Math.abs(d) < .01 ? to : it.pos + d * Math.min(1, dt / 90); show(it); }
          return;
        }
        it.pos += dt / it.step;
        show(it);
      });
      if (any) raf = requestAnimationFrame(tick);
    }
    function run() { if (!raf && !still) raf = requestAnimationFrame(tick); }

    /* three rows until "Show all arms" */
    var open = false;
    function layout() {
      var cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length || 1, n = cols * 3;
      items.forEach(function (it, i) { it.fig.hidden = !open && i >= n; });
      more.hidden = items.length <= n;
      more.textContent = open ? "Show fewer" : "Show all arms";
      more.setAttribute("aria-expanded", open);
    }
    more.addEventListener("click", function () { open = !open; layout(); });
    box.hidden = false;
    box.classList.add("in");
    if (clip) { clip.hidden = true; var cv = clip.querySelector("video"); if (cv) { cv._user = true; cv.pause(); } }
    layout();
    resizers.push(layout);
  }

  /* ======================================================================================================
     Step 2: "The distribution". dist.json is {vars: [...], pair: {...}}.
       continuous variable: {key, label, unit, kind: "cont", bins or x: [x...], density: [d...], real: [values], log?}
                            (bins may be centres, or edges with one more entry than density)
       discrete variable:   {key, label, unit, kind: "disc", levels: [names], freq: [f...], and either
                            real_freq: [one frequency per level] or real: [one level per arm]}
       pair:                {x, y (keys of two variables, or xlabel/ylabel/xunit/yunit), real: [[x, y, name?]...],
                            sampled or samples: [[x, y]...]}; an axis is logarithmic when its variable is
     Real arms are navy ticks and points; the fitted distribution is the orange area, bars and points.
     ====================================================================================================== */
  function buildDist(d) {
    var box = $("dist"), grid = $("distGrid");
    if (!box || !d || !Array.isArray(d.vars)) return;
    var byKey = {}, count = 0;
    d.vars.forEach(function (v) {
      if (!v) return;
      byKey[v.key] = v;
      var svg = v.kind === "disc" ? discPanel(v) : contPanel(v);
      if (!svg) return;
      grid.appendChild(panel(v.label || v.key, v.unit, svg, ""));
      count++;
    });
    var pp = d.pair && pairPanel(d.pair, byKey);
    if (pp) { grid.appendChild(pp); count++; }
    if (count) box.hidden = false;
  }
  function panel(label, unit, svg, cls) {
    var fig = h("figure", "dp" + (cls ? " " + cls : "")), cap = h("figcaption", "", label);
    if (unit) { cap.appendChild(doc.createTextNode(" ")); cap.appendChild(h("span", "", unit)); }
    fig.appendChild(cap); fig.appendChild(svg);
    return fig;
  }
  function contPanel(v) {
    var xs = v.bins || v.x, ds = v.density;
    if (!Array.isArray(xs) || !Array.isArray(ds) || ds.length < 2) return null;
    if (xs.length === ds.length + 1) xs = ds.map(function (_, i) { return (xs[i] + xs[i + 1]) / 2; });
    if (xs.length !== ds.length) return null;
    var real = (v.real || []).filter(isNum);
    var T = v.log ? function (x) { return Math.log(x) / Math.LN10; } : function (x) { return x; };
    var lo = Math.min.apply(null, xs.concat(real)), hi = Math.max.apply(null, xs.concat(real));
    var a = T(lo), b = T(hi), top = Math.max.apply(null, ds) || 1;
    var W = 200, base = 68, X = function (x) { return 4 + (T(x) - a) / ((b - a) || 1) * (W - 8); };
    var svg = el("svg", {viewBox: "0 0 " + W + " 92", role: "img"});
    var px = xs.map(X), py = ds.map(function (q) { return base - q / top * 58; });
    el("path", {d: path(px, py) + "L" + px[px.length - 1].toFixed(1) + " " + base + "L" + px[0].toFixed(1) + " " + base + "Z", "class": "ar"}, svg);
    el("path", {d: path(px, py), "class": "ln"}, svg);
    el("line", {x1: 0, x2: W, y1: base + .5, y2: base + .5, "class": "ax"}, svg);
    real.forEach(function (r) { el("line", {x1: X(r), x2: X(r), y1: base + 2, y2: base + 10, "class": "rg"}, svg); });
    text(svg, 0, 90, nf(lo), "", "start"); text(svg, W, 90, nf(hi), "", "end");
    svg.setAttribute("aria-label", (v.label || v.key) + ": fitted density from " + nf(lo) + " to " + nf(hi) + (v.unit ? " " + v.unit : "") + ", with " + real.length + " real arms marked.");
    return svg;
  }
  function discPanel(v) {
    var lv = v.levels, f = v.freq;
    if (!Array.isArray(lv) || !Array.isArray(f) || lv.length !== f.length || !lv.length) return null;
    var n = lv.length, sum = f.reduce(function (s, q) { return s + q; }, 0) || 1;
    f = f.map(function (q) { return q / sum; });
    /* real arms: one frequency per level, given directly or counted from one level per arm */
    var real = v.real || [], rf = null;
    if (Array.isArray(v.real_freq) && v.real_freq.length === n) rf = v.real_freq.slice();
    else if (real.length === n && real.every(isNum) && !lv.every(isNum)) rf = real.slice();
    else if (real.length) { rf = lv.map(function (l) { return real.filter(function (r) { return String(r) === String(l); }).length; }); }
    if (rf) { var rs = rf.reduce(function (s, q) { return s + q; }, 0); rf = rs ? rf.map(function (q) { return q / rs; }) : null; }
    var top = Math.max.apply(null, f.concat(rf || [])) || 1;
    var W = 200, base = 68, slot = (W - 8) / n, bw = Math.min(slot * .68, 30);
    var svg = el("svg", {viewBox: "0 0 " + W + " 92", role: "img"});
    var chars = lv.join("").length, all = n <= 7 && chars * 5.4 + n * 6 < W;
    lv.forEach(function (l, i) {
      var cx = 4 + slot * (i + .5), bh = f[i] / top * 58, g = el("g", {}, svg);
      el("title", {}, g).textContent = l + ": " + Math.round(f[i] * 100) + "%" + (rf ? " (real arms " + Math.round(rf[i] * 100) + "%)" : "");
      el("rect", {x: cx - bw / 2, y: base - bh, width: bw, height: bh, "class": "ar"}, g);
      el("line", {x1: cx - bw / 2, x2: cx + bw / 2, y1: base - bh, y2: base - bh, "class": "ln"}, g);
      if (rf) el("line", {x1: cx - bw / 2 - 2, x2: cx + bw / 2 + 2, y1: base - rf[i] / top * 58, y2: base - rf[i] / top * 58, "class": "rg"}, g);
      if (all) text(svg, cx, 82, l);
    });
    el("line", {x1: 0, x2: W, y1: base + .5, y2: base + .5, "class": "ax"}, svg);
    if (!all) { text(svg, 0, 82, lv[0], "", "start"); text(svg, W, 82, lv[n - 1], "", "end"); }
    svg.setAttribute("aria-label", (v.label || v.key) + ": " + lv.map(function (l, i) { return l + " " + Math.round(f[i] * 100) + "%"; }).join(", "));
    return svg;
  }
  function points(p) {
    if (!p) return [];
    if (Array.isArray(p)) return p.filter(function (q) { return q && isNum(q[0]) && isNum(q[1]); });
    if (Array.isArray(p.x) && Array.isArray(p.y)) return p.x.map(function (x, i) { return [x, p.y[i]]; }).filter(function (q) { return isNum(q[0]) && isNum(q[1]); });
    return [];
  }
  function pairPanel(p, byKey) {
    var real = points(p.real), smp = points(p.samples || p.sampled);
    if (!real.length && !smp.length) return null;
    var vx = byKey[p.x] || {}, vy = byKey[p.y] || {};
    var xl = p.xlabel || vx.label || p.x || "", yl = p.ylabel || vy.label || p.y || "";
    var xu = p.xunit || vx.unit || "", yu = p.yunit || vy.unit || "";
    var all = real.concat(smp), W = 420, H = 232, m = {l: 34, r: 8, t: 8, b: 30};
    var ext = function (k) {
      var lo = Math.min.apply(null, all.map(function (q) { return q[k]; })), hi = Math.max.apply(null, all.map(function (q) { return q[k]; }));
      if (lo > 0 && (k ? vy : vx).log) return [lo / 1.06, hi * 1.06];
      var pad = (hi - lo) * .04 || 1; return [lo >= 0 ? Math.max(lo - pad, 0) : lo - pad, hi + pad];
    };
    var lg = function (v, k) { return v.log && all.every(function (q) { return q[k] > 0; }) ? function (x) { return Math.log(x); } : function (x) { return x; }; };
    var TX = lg(vx, 0), TY = lg(vy, 1);
    var ex = ext(0), ey = ext(1);
    var X = function (x) { return m.l + (TX(x) - TX(ex[0])) / (TX(ex[1]) - TX(ex[0])) * (W - m.l - m.r); };
    var Y = function (y) { return H - m.b - (TY(y) - TY(ey[0])) / (TY(ey[1]) - TY(ey[0])) * (H - m.t - m.b); };
    var svg = el("svg", {viewBox: "0 0 " + W + " " + H, role: "img"});
    el("line", {x1: m.l, x2: W - m.r, y1: H - m.b + .5, y2: H - m.b + .5, "class": "ax"}, svg);
    el("line", {x1: m.l - .5, x2: m.l - .5, y1: m.t, y2: H - m.b, "class": "ax"}, svg);
    smp.slice(0, 1500).forEach(function (q) { el("circle", {cx: X(q[0]).toFixed(1), cy: Y(q[1]).toFixed(1), r: 1.8, "class": "sp"}, svg); });
    real.forEach(function (q) { el("circle", {cx: X(q[0]).toFixed(1), cy: Y(q[1]).toFixed(1), r: 3.2, "class": "rp"}, svg); });
    text(svg, m.l, H - m.b + 13, nf(ex[0]), "", "start"); text(svg, W - m.r, H - m.b + 13, nf(ex[1]), "", "end");
    text(svg, (m.l + W - m.r) / 2, H - 4, xl + (xu ? " (" + xu + ")" : ""));
    text(svg, m.l - 5, H - m.b, nf(ey[0]), "", "end"); text(svg, m.l - 5, m.t + 8, nf(ey[1]), "", "end");
    var ty = text(svg, 10, (m.t + H - m.b) / 2, yl + (yu ? " (" + yu + ")" : ""));
    ty.setAttribute("transform", "rotate(-90 10 " + (m.t + H - m.b) / 2 + ")");
    svg.setAttribute("aria-label", yl + " against " + xl + ": " + real.length + " real arms and " + smp.length + " sampled embodiments.");
    return panel(yl + " against " + xl.charAt(0).toLowerCase() + xl.slice(1), "", svg, "pair");
  }

  /* ======================================================================================================
     "What is sampled": one robot on a stage, and a panel of sliders that redesign it. viewer.json is
       {base_info?, groups: [{name, params: [{key, label, unit, kind, values, default, note, ...}]}]}
     Every parameter is a single-parameter sweep of one base design, so one slider is away from the base at a
     time: moving another sends the previous one back to its base value. Nothing is combined.
     kind "images": files[i] is the robot rendered at values[i] (paths relative to the json).
     kind "plot":   no picture; a small plot over the corner of the stage shows what the value does. "plot" is
                    "bars" (values are the bins of the sampled marginal, probs their shares), "step_response"
                    (second-order step response; the key says whether the slider is the bandwidth or the damping
                    ratio, "fixed" gives the other; a unit containing "rad" means rad/s, else Hz) or "staircase"
                    (targets sent at the control rate against the measured curve). Optional "t_max" (seconds).
     data: per swept design, what the generator derived: arm_mass_kg, torque_peak_nm (per joint), joints, and for
           plot parameters sweep_values (the values of the sweep; the slider then moves through these, and the
           bars mark the bin each falls in).
     "default" is the base design: the value itself, or for bars the bin it falls in.
     ====================================================================================================== */
  function buildViewer(cfg, base) {
    var box = $("viewer");
    if (!box || !cfg || !Array.isArray(cfg.groups)) return;
    var groups = cfg.groups.filter(function (g) { return g && Array.isArray(g.params) && g.params.length; });
    if (!groups.length) return;

    /* the base design's derived values: for each field, the row most sweeps share */
    var B = {}, seen = {};
    groups.forEach(function (g) {
      g.params.forEach(function (p) {
        var d = p.data || {};
        Object.keys(d).forEach(function (f) {
          if (f === "sweep_values" || !Array.isArray(d[f])) return;
          var c = seen[f] = seen[f] || {};
          d[f].forEach(function (row) { var k = JSON.stringify(row); c[k] = (c[k] || 0) + 1; if (B[f] === undefined || c[k] > c[B[f]]) B[f] = k; });
        });
      });
    });
    function same(a, b) { return a.length === b.length && a.every(function (v, i) { return isNum(v) && isNum(b[i]) && Math.abs(v - b[i]) <= 1e-9 * Math.max(1, Math.abs(v)); }); }
    function far(v, d) { return !isNum(v) || !isNum(d) ? 0 : (v > 0 && d > 0 ? Math.abs(Math.log(v / d)) : Math.abs(v - d)); }
    function nearest(list, v) { var k = 0; list.forEach(function (q, i) { if (far(q, v) < far(list[k], v)) k = i; }); return k; }
    function plotKind(p) {
      if (p.plot) return p.plot;
      var k = String(p.key || "").toLowerCase();
      if (/damp|zeta|bandwidth|servo|natural/.test(k)) return "step_response";
      if (/rate|hz|freq/.test(k)) return "staircase";
      return "bars";
    }
    function model(p) {
      var d = p.data || {}, sv = d.sweep_values, vals = p.values.slice();
      var m = {p: p, d: d, label: p.label || p.key, unit: p.unit || "", images: p.kind === "images" && Array.isArray(p.files) && p.files.length > 1};
      if (m.images) vals = vals.slice(0, p.files.length);
      else {
        m.kind = plotKind(p);
        m.bins = vals;
        /* a sweep with its own values: the slider moves through the sweep, the bars stay the marginal's bins */
        if (Array.isArray(sv) && sv.every(isNum) && vals.every(isNum) && !same(sv, vals)) vals = sv.slice();
      }
      m.vals = vals; m.n = vals.length;
      var k = -1;
      if (p.default !== undefined) vals.forEach(function (v, i) { if (k < 0 && String(v) === String(p.default)) k = i; });
      if (k < 0 && vals !== m.bins && vals.every(isNum)) {
        /* the swept design that equals the base design in the most derived fields; ties go to the base's bin */
        var best = -1;
        vals.forEach(function (v, i) {
          var s = 0;
          Object.keys(B).forEach(function (f) { if (Array.isArray(d[f]) && JSON.stringify(d[f][i]) === B[f]) s++; });
          if (s > best || (s === best && far(v, p.default) < far(vals[k], p.default))) { best = s; k = i; }
        });
      }
      m.base = k < 0 ? 0 : k;
      m.i = m.base;
      return m;
    }
    var all = [], uid = 0;
    groups.forEach(function (g) {
      g.list = g.params.filter(function (p) { return p && Array.isArray(p.values) && p.values.length > 1; }).map(model);
      all = all.concat(g.list);
    });
    if (!all.length) return;
    var pics = all.filter(function (m) { return m.images; });
    var homeM = pics.filter(function (m) { return m.p.key === "reach"; })[0] || pics[0];
    var home = homeM ? base + homeM.p.files[homeM.base] : "";
    function field(m, f, i) {
      if (m && Array.isArray(m.d[f]) && m.d[f][i] !== undefined) return m.d[f][i];
      try { return B[f] === undefined ? undefined : JSON.parse(B[f]); } catch (e) { return undefined; }
    }
    function peak(t) { return Array.isArray(t) ? Math.max.apply(null, t.filter(isNum)) : t; }

    /* ---- the stage ---- */
    var main = h("div", "vw-main"), stage = h("div", "vw-stage"), view = h("div", "vw-view"), foot = h("div", "vw-foot");
    var imgs = [doc.createElement("img"), doc.createElement("img")], top = 0, want = "";
    view.setAttribute("role", "img");
    imgs.forEach(function (im) { im.alt = ""; im.decoding = "async"; view.appendChild(im); });
    var inset = h("div", "vw-inset"), insetCap = h("p"), insetBox = h("div");
    inset.appendChild(insetCap); inset.appendChild(insetBox); view.appendChild(inset);
    var capBox = h("div"), name = h("p", "vw-name"), val = h("p", "vw-val"), note = h("p", "vw-note"), specs = h("dl", "vw-specs");
    capBox.appendChild(name); capBox.appendChild(val);
    var SPEC = [["Joints", "joints", ""], ["Arm mass", "arm_mass_kg", "kg"], ["Peak torque", "torque_peak_nm", "N·m"]].map(function (s) {
      var div = h("div"), dd = h("dd");
      div.appendChild(h("dt", "", s[0])); div.appendChild(dd); specs.appendChild(div);
      return {f: s[1], unit: s[2], dd: dd};
    });
    foot.appendChild(capBox); foot.appendChild(note); foot.appendChild(specs);
    stage.appendChild(view); stage.appendChild(foot);
    function picture(url) {
      if (!url || url === want) return;
      want = url;
      var im = imgs[1 - top];
      var done = function () {
        im.onload = null;
        if (want !== url) return;
        imgs[top].classList.remove("on"); im.classList.add("on"); top = 1 - top;
      };
      im.onload = done;
      im.src = url;
      if (im.complete && im.naturalWidth) done();
    }
    function warm(m) {
      if (!m.images || m.warm) return;
      m.warm = m.p.files.slice(0, m.n).map(function (f) { var im = new Image(); im.src = base + f; return im; });
    }

    /* ---- the panel ---- */
    var panel = h("div", "vw-panel"), head = h("div", "vw-head"), scroll = h("div", "vw-scroll"), reset = h("button", "vw-reset", "Reset");
    reset.type = "button"; reset.disabled = true;
    var headT = h("span", "", "Design variables "); headT.appendChild(h("small", "", "a subset"));
    head.appendChild(headT); head.appendChild(reset);
    panel.appendChild(head); panel.appendChild(scroll);
    var active = null;

    function shown(m, i) {
      var v = m.vals[i];
      return isNum(v) ? nf(v) : String(v);
    }
    function row(m) {
      var r = h("div", "vw-row"), rh = h("div", "vw-row-h"), lab = doc.createElement("label"), out = doc.createElement("output");
      var sl = h("div", "vw-sl"), tick = h("i", "vw-tick"), input = doc.createElement("input");
      input.type = "range"; input.id = "vw-" + (uid++); input.min = 0; input.max = m.n - 1; input.step = 1; input.value = m.base;
      lab.htmlFor = input.id; lab.textContent = m.label; lab.title = m.label;
      out.htmlFor = input.id;
      tick.style.left = "calc(8px + " + (m.base / (m.n - 1)) + " * (100% - 16px))";
      rh.appendChild(lab); rh.appendChild(out); sl.appendChild(tick); sl.appendChild(input); r.appendChild(rh); r.appendChild(sl);
      m.row = r; m.input = input; m.out = out;
      input.addEventListener("input", function () { engage(m, Math.round(+input.value)); });
      r.addEventListener("pointerenter", function () { warm(m); });
      input.addEventListener("focus", function () { warm(m); });
      r.addEventListener("touchstart", function () { warm(m); }, {passive: true});
      paint(m, m.base);
      return r;
    }
    function paint(m, i) {
      var s = shown(m, i) + (m.unit && m.unit.length <= 6 && isNum(m.vals[i]) ? " " + m.unit : "");
      m.out.textContent = s; m.out.title = s;
      m.input.setAttribute("aria-valuetext", shown(m, i) + (m.unit ? " " + m.unit : ""));
    }
    function engage(m, i) {
      cancelAnimationFrame(m.raf); m.input.step = 1;
      if (active && active !== m) release(active);
      warm(m);
      active = m; m.i = clamp(i, 0, m.n - 1);
      m.row.classList.add("on");
      paint(m, m.i);
      render();
    }
    /* back to the base value: the thumb glides home */
    function release(m) {
      var from = +m.input.value, to = m.base, t0 = 0;
      m.row.classList.remove("on");
      m.i = to;
      cancelAnimationFrame(m.raf);
      if (from === to || still) { m.input.step = 1; m.input.value = to; paint(m, to); return; }
      m.input.step = "any";
      m.raf = requestAnimationFrame(function go(t) {
        if (!t0) t0 = t;
        var k = Math.min((t - t0) / 450, 1), x = from + (to - from) * (1 - Math.pow(1 - k, 3));
        m.input.value = x; paint(m, Math.round(x));
        if (k < 1) m.raf = requestAnimationFrame(go);
        else { m.input.step = 1; m.input.value = to; paint(m, to); }
      });
    }
    reset.addEventListener("click", function () {
      if (!active) return;
      release(active); active = null; render();
    });

    var bi = cfg.base_info || {};
    function render() {
      var m = active, i = m ? m.i : 0;
      reset.disabled = !m;
      if (!m) {
        name.textContent = "One sampled embodiment";
        val.textContent = [isNum(bi.joints) ? bi.joints + " joints" : "", isNum(bi.reach_m) ? bi.reach_m.toFixed(2) + " m reach" : ""].filter(String).join(" · ") || "Base design";
        note.textContent = "";
        view.setAttribute("aria-label", "A sampled robot arm, the base design of this viewer.");
      } else {
        name.textContent = m.label;
        val.textContent = shown(m, i);
        if (m.unit) val.appendChild(h("small", "", m.unit));
        note.textContent = m.p.note || "";
        view.setAttribute("aria-label", "The robot with " + m.label + " set to " + shown(m, i) + (m.unit ? " " + m.unit : "") + ".");
      }
      picture(m && m.images ? base + m.p.files[i] : home);
      SPEC.forEach(function (s) {
        var v = field(m, s.f, i), b = field(null, s.f, 0);
        if (s.f === "torque_peak_nm") { v = peak(v); b = peak(b); }
        s.dd.parentNode.hidden = v === undefined;
        s.dd.textContent = v === undefined ? "" : nf(v);
        if (s.unit && v !== undefined) s.dd.appendChild(h("small", "", s.unit));
        s.dd.classList.toggle("ch", v !== undefined && b !== undefined && v !== b);
      });
      if (m && !m.images) {
        insetBox.textContent = "";
        var svg = el("svg", {viewBox: "0 0 280 150", role: "img"}, insetBox), v = m.vals[i];
        if (m.kind === "step_response") { insetCap.textContent = "Step response"; stepResponse(svg, m.p, v, m.vals[0]); }
        else if (m.kind === "staircase") { insetCap.textContent = "Targets at the control rate"; staircase(svg, m.p, v); }
        else { insetCap.textContent = "Sampled distribution"; bars(svg, m, m.vals === m.bins ? i : nearest(m.bins, v)); }
        inset.classList.add("on");
      } else inset.classList.remove("on");
    }

    /* groups: one open at a time */
    var heads = [], bodies = [];
    function openGroup(k) {
      heads.forEach(function (b, j) { b.setAttribute("aria-expanded", j === k); bodies[j].hidden = j !== k; });
    }
    groups.forEach(function (g, gi) {
      if (!g.list.length) return;
      var sec = h("div", "vw-g"), gh = h("button", "vw-gh"), gb = h("div", "vw-gb"), k = heads.length;
      gh.type = "button"; gb.id = "vw-g" + gi; gh.setAttribute("aria-controls", gb.id);
      gb.setAttribute("role", "group"); gb.setAttribute("aria-label", (g.name || "Group") + " variables");
      var t = h("span", "", g.name || "Group " + (gi + 1)); t.appendChild(h("small", "", g.list.length));
      gh.appendChild(t);
      gh.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 3.5L5 7l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      gh.addEventListener("click", function () { openGroup(gh.getAttribute("aria-expanded") === "true" ? -1 : k); });
      g.list.forEach(function (m) { gb.appendChild(row(m)); });
      sec.appendChild(gh); sec.appendChild(gb); scroll.appendChild(sec);
      heads.push(gh); bodies.push(gb);
    });
    var first = 0;
    groups.filter(function (g) { return g.list.length; }).forEach(function (g, k) { if (/kinematic/i.test(g.name || "")) first = k; });
    openGroup(first);

    /* ---- the small plots ---- */
    /* shared frame of the two time plots: commanded in grey, measured in orange */
    function frame(svg, T, ymax) {
      var m = {l: 16, r: 8, t: 24, b: 18}, W = 280, H = 150;
      var X = function (t) { return m.l + t / T * (W - m.l - m.r); };
      var Y = function (y) { return H - m.b - y / ymax * (H - m.t - m.b); };
      el("line", {x1: m.l, x2: W - m.r, y1: Y(0) + .5, y2: Y(0) + .5, "class": "ax"}, svg);
      el("line", {x1: m.l, x2: W - m.r, y1: Y(1), y2: Y(1), "class": "ax", "stroke-dasharray": "2 4"}, svg);
      text(svg, m.l - 5, Y(0) + 3.5, "0", "", "end"); text(svg, m.l - 5, Y(1) + 3.5, "1", "", "end");
      text(svg, m.l, H - 4, "0 s", "", "start"); text(svg, W - m.r, H - 4, nf(T) + " s", "", "end");
      el("line", {x1: m.l, x2: m.l + 14, y1: 8, y2: 8, "class": "cmd"}, svg); text(svg, m.l + 19, 11.5, "Commanded", "", "start");
      el("line", {x1: m.l + 92, x2: m.l + 106, y1: 8, y2: 8, "class": "msr"}, svg); text(svg, m.l + 111, 11.5, "Measured", "", "start");
      return {X: X, Y: Y};
    }
    /* a unit-mass second-order servo (natural frequency wn, damping ratio z) tracking a commanded position */
    function track(cmd, wn, z, T, dt) {
      var y = 0, yd = 0, out = [], steps = Math.round(T / dt), sub = 8, hh = dt / sub;
      for (var i = 0; i <= steps; i++) {
        out.push(y);
        var r = cmd(i * dt);
        for (var k = 0; k < sub; k++) { yd += hh * (wn * wn * (r - y) - 2 * z * wn * yd); y += hh * yd; }
      }
      return out;
    }
    function isDamping(p) { return /damp|zeta/.test(String(p.key || "").toLowerCase()); }
    /* the servo's natural frequency in rad/s: from "fixed", or from the slider (Hz unless the unit says rad/s) */
    function omega(p, v) {
      var fx = p.fixed || {};
      if (v == null) return isNum(fx.bandwidth_rad_s) ? fx.bandwidth_rad_s : 2 * Math.PI * (isNum(fx.bandwidth_hz) ? fx.bandwidth_hz : 2.5);
      return /rad/.test(p.unit || "") ? v : 2 * Math.PI * v;
    }
    function stepResponse(svg, p, v, vmin) {
      var fx = p.fixed || {}, damp = isDamping(p);
      var wn = damp ? omega(p) : omega(p, v);
      var z = damp ? v : (isNum(fx.damping_ratio) ? fx.damping_ratio : .7);
      var T = isNum(p.t_max) ? p.t_max : Number(((damp ? 15 / wn : 10 / Math.max(omega(p, vmin), .5))).toPrecision(2));
      var fr = frame(svg, T, 1.7), t0 = T * .08, dt = T / 400;
      var cmd = function (t) { return t >= t0 ? 1 : 0; };
      var ys = track(cmd, wn, z, T, dt), xs = ys.map(function (_, i) { return fr.X(i * dt); });
      el("path", {d: "M" + fr.X(0) + " " + fr.Y(0) + "H" + fr.X(t0) + "V" + fr.Y(1) + "H" + fr.X(T), "class": "cmd dash"}, svg);
      el("path", {d: path(xs, ys.map(function (y) { return fr.Y(clamp(y, 0, 1.7)); })), "class": "msr"}, svg);
      svg.setAttribute("aria-label", "Step response of a servo with a bandwidth of " + nf(wn) + " rad/s and a damping ratio of " + nf(z) + ".");
    }
    function staircase(svg, p, v) {
      var fx = p.fixed || {}, T = isNum(p.t_max) ? p.t_max : 1.2, rate = Math.max(v, .5);
      var wn = isNum(fx.bandwidth_rad_s) || isNum(fx.bandwidth_hz) ? omega(p) : 2 * Math.PI * 4, z = isNum(fx.damping_ratio) ? fx.damping_ratio : 1;
      var fr = frame(svg, T, 1.25), dt = T / 600;
      /* the planned motion: a smooth move from 0 to 1; the controller receives one target per control period */
      var ref = function (t) { var s = clamp((t - .08 * T) / (.72 * T), 0, 1); return s * s * s * (10 - 15 * s + 6 * s * s); };
      var cmd = function (t) { return ref(Math.floor(t * rate + 1e-9) / rate); };
      var ys = track(cmd, wn, z, T, dt), xs = ys.map(function (_, i) { return fr.X(i * dt); });
      var d = "M" + fr.X(0) + " " + fr.Y(cmd(0)), k = 1;
      for (; k / rate < T; k++) d += "H" + fr.X(k / rate).toFixed(1) + "V" + fr.Y(cmd(k / rate)).toFixed(1);
      d += "H" + fr.X(T);
      el("path", {d: d, "class": "cmd"}, svg);
      el("path", {d: path(xs, ys.map(fr.Y)), "class": "msr"}, svg);
      svg.setAttribute("aria-label", "Targets commanded at " + nf(v) + " Hz as a staircase, and the smoother measured joint position that follows them.");
    }
    /* the sampled marginal in bins; the bin of the current value is marked */
    function bars(svg, m, sel) {
      var vals = m.bins, n = vals.length, w = m.p.probs || m.p.weights || m.p.freq, known = Array.isArray(w) && w.length >= n;
      if (!known) w = vals.map(function () { return 1; });
      var sum = w.slice(0, n).reduce(function (s, q) { return s + q; }, 0) || 1, top = Math.max.apply(null, w.slice(0, n)) || 1;
      var mg = {l: 6, r: 6, t: 20, b: 20}, W = 280, H = 150, slot = (W - mg.l - mg.r) / n, bw = Math.min(slot * .66, 44);
      var each = n <= 3;
      vals.forEach(function (v, i) {
        var cx = mg.l + slot * (i + .5), bh = Math.max(w[i] / top * (H - mg.t - mg.b), 2), on = i === sel;
        el("rect", {x: cx - bw / 2, y: H - mg.b - bh, width: bw, height: bh, rx: Math.min(4, bw / 2), "class": "bb" + (on ? " on" : "")}, svg);
        if (each) text(svg, cx, H - 5, isNum(v) ? nf(v) : v, on ? "on" : "");
        if (on && known) text(svg, cx, H - mg.b - bh - 6, Math.round(w[i] / sum * 100) + "%", "on");
      });
      el("line", {x1: mg.l, x2: W - mg.r, y1: H - mg.b + .5, y2: H - mg.b + .5, "class": "ax"}, svg);
      if (!each) { text(svg, mg.l, H - 5, nf(vals[0]), "", "start"); text(svg, W - mg.r, H - 5, nf(vals[n - 1]), "", "end"); }
      svg.setAttribute("aria-label", m.label + ": the sampled distribution in " + n + " bins, with the bin of the current value marked.");
    }

    main.appendChild(stage); main.appendChild(panel);
    box.appendChild(main);
    box.appendChild(h("p", "vw-sub", "A subset of the sampled variables, varied one at a time from one sampled design."));
    render();
    box.hidden = false;
    var list = $("varsList"); if (list) list.hidden = true;
  }

  /* ======================================================================================================
     People and references. links.json is {confirmed: true, authors: [{name, url, kind, photo, source}],
     baselines: [{name, url}]}. Nothing is applied until "confirmed" is true.
     ====================================================================================================== */
  function applyLinks(L) {
    if (!L || L.confirmed !== true) return;
    var by = {};
    (L.authors || []).forEach(function (a) { if (a && a.name) by[a.name] = a; });
    doc.querySelectorAll("[data-author]").forEach(function (n) {
      var a = by[n.getAttribute("data-author")];
      if (!a) return;
      var ava = n.querySelector(".ava");
      if (ava && a.photo) {
        var img = new Image();
        img.alt = ""; img.onload = function () { ava.appendChild(img); };
        img.src = a.photo;
      }
      if (!a.url) return;
      var link = doc.createElement("a");
      link.href = a.url; link.target = "_blank"; link.rel = "noopener";
      while (n.firstChild) link.appendChild(n.firstChild);
      n.appendChild(link);
    });
    (L.baselines || []).forEach(function (b) { if (b && b.name && b.url) BASELINE[slugName(b.name)] = b.url; });
    drawCharts();
  }

  getJSON(DATA + "arms360/arms360.json", function (d) { buildArms(d, DATA + "arms360/"); }, function () {
    getJSON(DATA + "arms360.json", function (d) { buildArms(d, DATA + "arms360/"); });
  });
  getJSON(DATA + "dist.json", buildDist);
  getJSON(DATA + "viewer/viewer.json", function (d) { buildViewer(d, DATA + "viewer/"); });
  getJSON(DATA + "links.json", applyLinks);
})();
