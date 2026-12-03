/* =========================================================
   THE QUIET BETWEEN STARS — comic engine
   Renders a chapter (defined as data in each HTML file) as
   paged, black-and-white comic pages with choices.

   Chapter data shape (see chapter files for examples):
   Comic.start({
     id, title, subtitle, year, nextHref, nextLabel,
     pages: [
       { year, when(state), panels: [ panel, ... ] },
       { choice: { id, prompt, options: [{ key, text, set:{...}, note }] } }
     ],
     end(state) -> { title, text, recap, href, label }
   })

   panel = {
     w: 2|3|4|6, h: 'short'|'tall'|'xtall', bg: 'MISSION_CONTROL', pos: '50% 50%',
     dark, black, when(state),
     figs:  [{ c:'Mara', p:'faces/training_worried', x:0, h:95, b:0, flip:false }],
     props: [{ o:'silver_wristwatch', x:60, y:40, w:20, flip:false, r:0 }],
     text:  [ ['cap', 'text'], ['say', 'l'|'r'|'m', 'text'], ['think', side, text],
              ['radio', 'WHO', 'text'], ['shout', side, text], ['big', 'text'] ],
     bottom: true            // lettering anchored to the bottom of the panel
     sfx:   [{ t:'CLICK', x:70, y:30, s:40 }],
     doodles: { kind:'leaf'|'star', n:5 }
   }
   Any text may be a function(state) returning a string or null (skip).
   ========================================================= */
(function () {
  "use strict";

  var ASSETS = "assets/";
  var STORE_KEY = "qbs_state_v1";

  /* ---------- state ---------- */
  function emptyState() { return { flags: {}, choices: {}, reached: 0 }; }

  function encode(s) {
    try { return btoa(unescape(encodeURIComponent(JSON.stringify(s)))); } catch (e) { return ""; }
  }
  function decode(str) {
    try { return JSON.parse(decodeURIComponent(escape(atob(str)))); } catch (e) { return null; }
  }

  // State travels in localStorage and in the ?s= link between chapter files.
  // Whichever copy is newer (higher rev) wins, so a reload never undoes a choice.
  function loadState() {
    var fromUrl = null, fromStore = null;
    try {
      var q = new URLSearchParams(location.search).get("s");
      if (q) fromUrl = decode(q);
    } catch (e) {}
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) fromStore = JSON.parse(raw);
    } catch (e) {}
    var ok = function (s) { return s && s.flags && s.choices; };
    if (ok(fromUrl) && ok(fromStore)) return (fromStore.rev || 0) >= (fromUrl.rev || 0) ? fromStore : fromUrl;
    if (ok(fromUrl)) return fromUrl;
    if (ok(fromStore)) return fromStore;
    return emptyState();
  }
  function saveState(s) {
    s.rev = (s.rev || 0) + 1;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) {}
  }
  function linkWithState(href, s) {
    var sep = href.indexOf("?") === -1 ? "?" : "&";
    return href + sep + "s=" + encodeURIComponent(encode(s));
  }

  /* ---------- helpers ---------- */
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function val(v, s) { return typeof v === "function" ? v(s) : v; }
  function esc(t) {
    return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  // light formatting: *word* -> bold, line breaks with |
  function fmt(t) { return esc(t).replace(/\*(.+?)\*/g, "<b>$1</b>").replace(/\s?\|\s?/g, "<br>"); }

  // deterministic pseudo random so doodles don't jump around on re-render
  function rng(seed) {
    var x = 0;
    for (var i = 0; i < seed.length; i++) x = (x * 31 + seed.charCodeAt(i)) >>> 0;
    return function () { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
  }

  function injectSvgFilters() {
    if (document.getElementById("comic-filters")) return;
    var svg = '<svg id="comic-filters" width="0" height="0" style="position:absolute" aria-hidden="true">' +
      '<filter id="wobble"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/>' +
      '<feDisplacementMap in="SourceGraphic" scale="3.2"/></filter></svg>';
    document.body.insertAdjacentHTML("afterbegin", svg);
  }

  /* ---------- panel rendering ---------- */
  function renderPanel(p, s, seed) {
    var cls = "panel w" + (p.w || 3) + (p.h ? " " + p.h : "") + (p.dark ? " dark" : "") + (p.black ? " black" : "");
    var node = el("div", cls);
    if (p.minH) node.style.minHeight = p.minH + "px";
    node.dataset.minH = node.style.minHeight || "";

    if (p.bg) {
      var bg = el("img", "bg");
      bg.src = ASSETS + "backgrounds/" + p.bg + ".png";
      bg.alt = "";
      bg.loading = "lazy";
      if (p.pos) bg.style.objectPosition = p.pos;
      if (p.blur) bg.classList.add("blur");
      if (p.zoom) { bg.style.transform = "scale(" + p.zoom + ")"; bg.style.transformOrigin = p.pos || "50% 50%"; }
      node.appendChild(bg);
      node.appendChild(el("div", "wash"));
    }

    // art: a full-panel illustration from anywhere in assets/ (e.g. "characters/Mara_Elena_kissing")
    if (p.art) {
      var art = el("img", "bg art");
      art.src = ASSETS + p.art + ".png";
      art.alt = p.artAlt || "";
      if (p.pos) art.style.objectPosition = p.pos;
      node.appendChild(art);
    }

    (p.figs || []).forEach(function (f) {
      if (f.when && !f.when(s)) return;
      var img = el("img", "fig" + (f.flip ? " flip" : "") + (f.p.indexOf("faces/") === 0 ? " face" : ""));
      // art that hasn't been generated yet just disappears; the lettering carries the panel
      img.onerror = function () { this.classList.add("missing"); };
      img.src = ASSETS + "characters/" + f.c + "/" + f.p + ".png";
      img.alt = f.c;
      img.setAttribute("data-pose", f.p);
      if (f.scale) img.dataset.scale = f.scale;
      img.style.left = (f.x || 0) + "%";
      if (f.h) img.style.height = f.h + "%";
      if (f.b != null) img.style.bottom = f.b + "%";
      if (f.r) img.style.transform = (f.flip ? "scaleX(-1) " : "") + "rotate(" + f.r + "deg)";
      node.appendChild(img);
    });

    (p.props || []).forEach(function (o) {
      if (o.when && !o.when(s)) return;
      var img = el("img", "prop" + (o.flip ? " flip" : ""));
      img.src = ASSETS + "objects/" + o.o + ".png";
      img.alt = o.o.replace(/_/g, " ");
      img.style.left = (o.x || 0) + "%";
      img.style.top = (o.y || 0) + "%";
      img.style.width = (o.w || 20) + "%";
      if (o.r) img.style.transform = (o.flip ? "scaleX(-1) " : "") + "rotate(" + o.r + "deg)";
      // drift: slowly float out of frame (e.g. gloves in zero gravity)
      if (o.drift) {
        var d = o.drift === true ? {} : o.drift;
        img.classList.add("drift");
        img.style.setProperty("--dx", (d.dx != null ? d.dx : 900) + "px");
        img.style.setProperty("--dy", (d.dy != null ? d.dy : -260) + "px");
        img.style.setProperty("--rot", (d.rot != null ? d.rot : 40) + "deg");
        img.style.setProperty("--r0", (o.r || 0) + "deg");
        img.style.animationDuration = (d.dur || 18) + "s";
        img.style.animationDelay = (d.delay != null ? d.delay : 1.2) + "s";
      }
      node.appendChild(img);
    });

    if (p.doodles) {
      var r = rng(seed);
      var d = p.doodles, n = d.n || 5;
      for (var i = 0; i < n; i++) {
        var kind = d.kind === "mix" ? (r() > .5 ? "leaf" : "star") : d.kind;
        var img2 = el("img", "doodle");
        img2.alt = "";
        img2.dataset.kind = kind;
        img2.src = ASSETS + "objects/" + (kind === "leaf" ? "leaves/leaf_" + (1 + Math.floor(r() * 12)) : "stars/star_" + (1 + Math.floor(r() * 6))) + ".png";
        // keep doodles near the edges so faces stay clear
        // doodles.side: 'l' or 'r' keeps them off a face on the other side
        var edge = d.side === "l" ? 0 : d.side === "r" ? 1 : r();
        var x = edge < .5 ? (r() * 22) : (76 + r() * 18);
        var y = 6 + r() * 80;
        img2.style.left = x + "%";
        img2.style.top = y + "%";
        img2.style.width = (22 + r() * 18) + "px";
        img2.style.setProperty("--r", Math.round(r() * 80 - 40) + "deg");
        img2.style.animationDelay = (-r() * 6).toFixed(2) + "s";
        node.appendChild(img2);
      }
    }

    var letters = el("div", "lettering" + (p.bottom ? " bottom" : ""));
    var hasLetters = false;
    (p.text || []).forEach(function (t) {
      var kind = t[0], node2 = null, txt;
      if (kind === "cap") {
        txt = val(t[1], s); if (txt == null) return;
        node2 = el("div", "caption" + (t[2] ? " " + t[2] : ""), fmt(txt));
      } else if (kind === "say" || kind === "think" || kind === "shout") {
        txt = val(t[2], s); if (txt == null) return;
        var side = { l: "left", r: "right", m: "mid" }[t[1]] || "left";
        node2 = el("div", "bubble " + side + (kind === "think" ? " think" : "") + (kind === "shout" ? " shout" : "") + (t[3] ? " " + t[3] : ""), fmt(txt));
      } else if (kind === "radio") {
        txt = val(t[2], s); if (txt == null) return;
        var side2 = { l: "left", r: "right", m: "mid" }[t[3]] || "mid";
        node2 = el("div", "bubble radio " + side2, '<span class="who">' + esc(t[1]) + "</span>" + fmt(txt));
      } else if (kind === "big") {
        txt = val(t[1], s); if (txt == null) return;
        node.appendChild(el("div", "big-text", fmt(txt)));
        return;
      }
      if (node2) { letters.appendChild(node2); hasLetters = true; }
    });
    if (hasLetters) node.appendChild(letters);

    (p.sfx || []).forEach(function (fx) {
      var n3 = el("div", "sfx", esc(fx.t));
      n3.style.left = fx.x + "%";
      n3.style.top = fx.y + "%";
      if (fx.s) n3.style.fontSize = fx.s + "px";
      if (fx.r != null) n3.style.transform = "rotate(" + fx.r + "deg)";
      node.appendChild(n3);
    });

    return node;
  }

  /* ---------- doodle motion ----------
     Leaves: blow across the panel on a tipsy-turvy path with loop-the-loops,
             tumbling as they go, then come round again from a new height.
     Stars:  spin while wandering on a random curve; each trip ends off-frame,
             then the star fades back in somewhere new on a fresh path.     */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function catmull(p0, p1, p2, p3, u) {
    var u2 = u * u, u3 = u2 * u;
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
  }

  function leafPath(W, H, s) {
    var dir = Math.random() < 0.5 ? 1 : -1;
    var x0 = dir > 0 ? -s * 1.6 : W + s * 0.6, x1 = dir > 0 ? W + s * 0.6 : -s * 1.6;
    var y0 = rand(0.02, 0.55) * H, fall = rand(0.12, 0.38) * H;
    var loops = Math.random() < 0.55 ? 1 : 2;
    var R = rand(0.09, 0.17) * Math.min(W, H) + 10;          // loop radius
    var sway = rand(0.04, 0.09) * H, swayF = rand(1, 2.2);
    var spin0 = rand(0, 360), spinDir = Math.random() < 0.5 ? 1 : -1, spinAmt = rand(160, 320);
    var frames = [], N = 90;
    for (var k = 0; k <= N; k++) {
      var t = k / N, ph = t * loops * 2 * Math.PI, env = Math.sin(Math.PI * t);
      var x = x0 + (x1 - x0) * t - dir * R * Math.sin(ph) * env;        // doubling back = a loop
      var y = y0 + fall * t + Math.sin(t * Math.PI * 2 * swayF) * sway - R * (1 - Math.cos(ph)) * env * 0.9;
      var rot = spin0 + spinDir * spinAmt * t + Math.sin(ph * 1.5) * 50; // tipsy tumble
      frames.push({ transform: "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + rot.toFixed(1) + "deg)", offset: t });
    }
    return { frames: frames, dur: rand(9, 14) * 1000 * clamp(W / 700 + 0.45, 0.7, 1.6) };
  }

  function starPath(W, H, s) {
    var pts = [[rand(0.05, 0.9) * W, rand(0.05, 0.85) * H]];
    var n = Math.floor(rand(4, 7));
    for (var k = 1; k < n; k++) {
      var p = pts[k - 1];
      // short, lazy hops between waypoints
      pts.push([clamp(p[0] + rand(-0.26, 0.26) * W, -0.08 * W, 1.02 * W), clamp(p[1] + rand(-0.26, 0.26) * H, -0.08 * H, 1.02 * H)]);
    }
    var last = pts[pts.length - 1], edge = Math.floor(rand(0, 4));
    pts.push(edge === 0 ? [-s * 2.2, last[1]] : edge === 1 ? [W + s * 1.2, last[1]] : edge === 2 ? [last[0], -s * 2.2] : [last[0], H + s * 1.2]);
    var dur = pts.length * rand(6, 9) * 1000;                                       // slow drift: 6–9 s per hop
    var spinTotal = (Math.random() < 0.5 ? -1 : 1) * 360 * rand(dur / 18000, dur / 11000); // one turn every 11–18 s
    var rot0 = rand(0, 360), frames = [], N = 100, m = pts.length - 1;
    for (var j = 0; j <= N; j++) {
      var t = j / N, f = t * m, i = Math.min(Math.floor(f), m - 1), u = f - i;
      var a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, m)];
      var x = catmull(a[0], b[0], c[0], d[0], u), y = catmull(a[1], b[1], c[1], d[1], u);
      frames.push({
        transform: "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + (rot0 + spinTotal * t).toFixed(1) + "deg)",
        opacity: t < 0.07 ? t / 0.07 : 1,
        offset: t
      });
    }
    return { frames: frames, dur: dur };
  }

  function flyDoodle(panel, d, first) {
    if (!d.isConnected) return;
    var W = panel.clientWidth, H = panel.clientHeight, s = d.offsetWidth || 30;
    if (!W || !H) { setTimeout(function () { flyDoodle(panel, d, first); }, 300); return; }
    var path = d.dataset.kind === "leaf" ? leafPath(W, H, s) : starPath(W, H, s);
    var pause = d.dataset.kind === "star" ? rand(1000, 5000) : rand(0, 2200);
    var anim = d.animate(path.frames, { duration: path.dur, easing: "linear", fill: "both", delay: first ? 0 : pause });
    if (first) anim.currentTime = rand(0, path.dur * 0.75);   // start mid-flight so panels aren't empty
    anim.onfinish = function () {
      flyDoodle(panel, d, false);   // the next trip holds its first frame (off-frame / faded out) during its delay
      anim.cancel();                // drop the finished trip so animations don't pile up
    };
  }

  function animateDoodles(root) {
    if (!Element.prototype.animate) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    Array.prototype.forEach.call(root.querySelectorAll(".panel"), function (panel) {
      Array.prototype.forEach.call(panel.querySelectorAll(".doodle"), function (d) {
        d.classList.add("anim");
        d.style.left = "0";
        d.style.top = "0";
        flyDoodle(panel, d, true);
      });
    });
  }

  /* ---------- figure sizing ----------
     1. Same scale: figures sharing a panel are grouped by framing (standing,
        torso, face close-up, cropped close-up). Everyone in a group is drawn
        at the same height.
     2. Faces clear of lettering: a figure whose head sits under a caption or
        bubble is shrunk (feet stay put) until it clears; its whole group
        shrinks with it so they stay matched. If that would make them too
        small (phones, lots of lettering), the panel grows taller instead. */
  function figGroup(img) {
    var b = parseFloat(img.dataset.b0 != null ? img.dataset.b0 : img.style.bottom) || 0;   // authored offset
    if (b < 0) return "crop";                       // oversized civilian close-up, legs out of frame
    var p = img.getAttribute("data-pose") || "";
    if (p.indexOf("faces/") === 0) return "face";
    if (/torso|seated/.test(p)) return "torso";
    return "standing";
  }

  /* Relative body size (1 = adult), applied to body poses on every panel so a
     character keeps a consistent size through the comic. Feet stay on the
     baseline. A figure can override it with { scale: 0.8 } in the chapter data. */
  var BODY_SCALE = [
    { c: "Pippa", pose: /child/, scale: 0.68 },   // six years old
    { c: "Pippa", pose: /teen/,  scale: 0.9 }     // thirteen: nearly grown
  ];
  function bodyScale(img) {
    if (img.dataset.scale) return +img.dataset.scale;
    var pose = img.getAttribute("data-pose") || "";
    if (pose.indexOf("faces/") === 0) return 1;     // close-ups are framed, not measured
    for (var i = 0; i < BODY_SCALE.length; i++) {
      if (BODY_SCALE[i].c === img.alt && BODY_SCALE[i].pose.test(pose)) return BODY_SCALE[i].scale;
    }
    return 1;
  }

  function fitPanel(panel) {
    var figs = Array.prototype.filter.call(panel.querySelectorAll(".fig"), function (f) {
      return !f.classList.contains("missing") && f.naturalWidth;
    });
    if (!figs.length) return;

    // authored size, matched within each group (the smallest authored height wins)
    var groups = {};
    figs.forEach(function (f) {
      if (!f.dataset.h0) f.dataset.h0 = parseFloat(f.style.height) || 92;
      if (!f.dataset.b0) f.dataset.b0 = parseFloat(f.style.bottom) || 0;
      f.style.bottom = f.dataset.b0 + "%";
      var g = figGroup(f);
      (groups[g] = groups[g] || []).push(f);
    });
    Object.keys(groups).forEach(function (g) {
      var base = Math.min.apply(null, groups[g].map(function (f) { return +f.dataset.h0; }));
      groups[g].forEach(function (f) { f.style.height = base + "%"; f._base = base; });
    });

    var letters = panel.querySelector(".lettering:not(.bottom)");
    var items = letters ? Array.prototype.slice.call(letters.children) : [];
    var pr = panel.getBoundingClientRect();
    if (!pr.height) return;
    if (!panel._grown) panel._baseH = pr.height;      // the height the panel was authored at

    // how far down must this figure's top sit so its head clears the lettering?
    function clearance(img) {
      var fr = img.getBoundingClientRect();
      var bandL = fr.left + fr.width * 0.18, bandR = fr.right - fr.width * 0.18;   // the head lives mid-width
      var need = 0;
      items.forEach(function (it) {
        var r = it.getBoundingClientRect();
        var overlapX = Math.min(r.right, bandR) - Math.max(r.left, bandL);
        if (overlapX > 12 && r.bottom > fr.top) need = Math.max(need, r.bottom + 8 - fr.top);
      });
      return { fr: fr, need: need };
    }

    // how tall can each figure be while its head stays clear of the lettering?
    var allowed = new Map(), grow = 0;
    figs.forEach(function (img) {
      if (figGroup(img) === "crop") return;          // close-ups are re-framed below, not shrunk
      var c = clearance(img), fr = c.fr, need = c.need;
      if (!fr.height) return;
      var floor = fr.height * 0.55;                  // never shrink below 55% of the authored size
      if (fr.height - need < floor) grow = Math.max(grow, floor - (fr.height - need));
      allowed.set(img, Math.max(fr.height - need, floor) / pr.height * 100);
    });

    // Close-ups (figures drawn bigger than the panel, body out of frame) keep their
    // framing: they move down below the lettering and zoom out just enough that the
    // same head-and-shoulders still shows. Too little room -> the panel grows.
    var crops = groups.crop || [], cropFrame = null;
    if (crops.length) {
      var baseH = panel._baseH || pr.height;
      var h0 = crops[0]._base, b0 = Math.max.apply(null, crops.map(function (f) { return +f.dataset.b0; }));
      var imgH0 = h0 / 100 * baseH;                               // authored size, px
      var top0 = baseH * (1 - (h0 + b0) / 100);                   // authored top of the image, px
      var frac = (baseH - top0) / imgH0;                          // share of the image that shows
      var T = top0;
      crops.forEach(function (f) {
        var c = clearance(f);
        if (c.need > 0) T = Math.max(T, c.fr.top - pr.top + c.need);
      });
      var imgH = Math.min(imgH0, (pr.height - T) / frac);
      if (imgH < imgH0 * 0.6) grow = Math.max(grow, imgH0 * 0.6 * frac + T - pr.height);
      cropFrame = { imgH: Math.max(imgH, imgH0 * 0.6), T: T };
    }

    if (grow > 0 && !panel._grown) {
      panel._grown = true;
      panel.style.minHeight = Math.ceil(pr.height + grow) + "px";
      return fitPanel(panel);                        // re-measure in the taller panel
    }

    // each group takes the smallest allowed height, so its members stay the same size;
    // children (etc.) are then drawn at their relative body size, feet on the same baseline
    Object.keys(groups).forEach(function (g) {
      if (g === "crop") {
        groups.crop.forEach(function (f) {
          f.style.height = (cropFrame.imgH / pr.height * 100) + "%";
          f.style.bottom = ((pr.height - cropFrame.T - cropFrame.imgH) / pr.height * 100) + "%";
        });
        return;
      }
      var h = Math.min.apply(null, groups[g].map(function (f) {
        var a = allowed.has(f) ? allowed.get(f) : f._base;
        return a / bodyScale(f);                    // a smaller figure doesn't hold the group back
      }));
      h = Math.min(h, Math.min.apply(null, groups[g].map(function (f) { return f._base; })));
      groups[g].forEach(function (f) { f.style.height = (h * bodyScale(f)) + "%"; });
    });
  }

  function fitFigures(root) {
    Array.prototype.forEach.call(root.querySelectorAll(".panel"), function (panel) {
      var imgs = Array.prototype.slice.call(panel.querySelectorAll(".fig"));
      if (!imgs.length) return;
      var run = function () { fitPanel(panel); };
      panel._fit = run;
      Promise.all(imgs.map(function (img) {
        return img.complete ? null : new Promise(function (res) {
          img.addEventListener("load", res, { once: true });
          img.addEventListener("error", res, { once: true });
        });
      })).then(run);
    });
  }
  var fitTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(function () {
      Array.prototype.forEach.call(document.querySelectorAll(".panel"), function (p) {
        if (p._grown) { p._grown = false; p.style.minHeight = p.dataset.minH || ""; }
        if (p._fit) p._fit();
      });
    }, 150);
  });

  /* ---------- the reader ---------- */
  function Reader(cfg) {
    this.cfg = cfg;
    this.state = loadState();
    this.index = 0;
    this.root = document.getElementById("comic");
    this.build();
  }

  // pages visible given the current state; stops at an unanswered choice
  Reader.prototype.visiblePages = function () {
    var out = [], s = this.state;
    for (var i = 0; i < this.cfg.pages.length; i++) {
      var pg = this.cfg.pages[i];
      if (pg.when && !pg.when(s)) continue;
      out.push(pg);
      if (pg.choice && !s.choices[pg.choice.id]) return { pages: out, open: true };
    }
    out.push({ endCard: true });
    return { pages: out, open: false };
  };

  Reader.prototype.build = function () {
    injectSvgFilters();
    var self = this;
    this.root.innerHTML = "";
    this.pageHost = el("div");
    this.root.appendChild(this.pageHost);

    var nav = el("div", "nav");
    this.prevBtn = el("button", "btn", "&larr; back");
    this.progress = el("span", "progress");
    this.nextBtn = el("button", "btn primary", "next &rarr;");
    nav.appendChild(this.prevBtn); nav.appendChild(this.progress); nav.appendChild(this.nextBtn);
    this.root.appendChild(nav);

    this.prevBtn.onclick = function () { self.go(self.index - 1); };
    this.nextBtn.onclick = function () { self.go(self.index + 1); };
    document.addEventListener("keydown", function (e) {
      if (e.target && /input|textarea/i.test(e.target.tagName)) return;
      if (e.key === "ArrowRight") self.nextBtn.click();
      if (e.key === "ArrowLeft") self.prevBtn.click();
      var cur = self.current;
      if (cur && cur.choice && /^[1-4a-dA-D]$/.test(e.key)) {
        var idx = isNaN(+e.key) ? e.key.toUpperCase().charCodeAt(0) - 65 : (+e.key - 1);
        var opt = self.root.querySelectorAll(".choice button")[idx];
        if (opt) opt.click();
      }
    });

    // resume inside a chapter if the reader reloads
    var saved = this.state.pos && this.state.pos[this.cfg.id];
    this.go(typeof saved === "number" ? saved : 0, true);
  };

  Reader.prototype.go = function (i, instant) {
    var vis = this.visiblePages();
    if (i < 0 || i >= vis.pages.length) return;
    this.index = i;
    this.current = vis.pages[i];
    this.state.pos = this.state.pos || {};
    this.state.pos[this.cfg.id] = i;
    saveState(this.state);
    this.render(vis);
    if (!instant) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  Reader.prototype.render = function (vis) {
    var self = this, s = this.state, pg = this.current, cfg = this.cfg;
    // era: 'present' (Dec 29, 1991) or 'past' (flashback). End card inherits the last page's era.
    var src = pg.endCard ? (vis.pages[this.index - 1] || {}) : pg;
    var era = src.era || cfg.era || "past";
    document.body.classList.toggle("era-present", era === "present");
    document.body.classList.toggle("era-past", era !== "present");
    var page = el("div", "page " + era);
    var clock = val(pg.clock, s);
    if (clock && era === "present") page.appendChild(el("div", "clock", esc(clock)));
    // banner: a full-width scene label at the top of the page ("AFTER LANDING", "FOUR MONTHS LATER")
    var banner = val(pg.banner, s);
    if (banner && !pg.endCard) page.appendChild(el("div", "banner", fmt(banner)));
    var grid = el("div", "grid");
    page.appendChild(grid);

    if (pg.endCard) {
      var end = cfg.end ? cfg.end(s) : {};
      var card = el("div", "end-card");
      card.appendChild(el("h2", "", esc(end.title || "End of " + cfg.title)));
      if (end.text) card.appendChild(el("p", "", fmt(end.text)));
      if (end.recap) card.appendChild(el("p", "recap", fmt(end.recap)));
      var a = el("a", "btn primary", esc(end.label || cfg.nextLabel || "continue") + " &rarr;");
      var href = end.href || cfg.nextHref || "index.html";
      s.reached = Math.max(s.reached || 0, cfg.unlocks || 0);
      if (s.pos) delete s.pos[cfg.id];
      saveState(s);
      a.href = linkWithState(href, s);
      card.appendChild(a);
      grid.appendChild(card);
    } else if (pg.choice) {
      // optional lead-in panels above the choice
      (pg.panels || []).forEach(function (p, k) {
        if (p.when && !p.when(s)) return;
        grid.appendChild(renderPanel(p, s, cfg.id + self.index + "-" + k));
      });
      var c = pg.choice;
      var box = el("div", "choice");
      box.appendChild(el("h3", "", fmt(val(c.prompt, s))));
      var opts = el("div", "options");
      c.options.forEach(function (o, k) {
        if (o.when && !o.when(s)) return;
        var b = el("button", s.choices[c.id] === o.key ? "picked" : "", fmt(val(o.text, s)));
        b.setAttribute("data-key", String.fromCharCode(65 + k));
        b.onclick = function () {
          s.choices[c.id] = o.key;
          Object.keys(o.set || {}).forEach(function (f) { s.flags[f] = o.set[f]; });
          saveState(s);
          self.go(self.index + 1);
        };
        opts.appendChild(b);
      });
      box.appendChild(opts);
      box.appendChild(el("div", "hint", s.choices[c.id] ? "you can choose again — later pages follow your newest choice" : "choose — this changes what happens later"));
      grid.appendChild(box);
    } else {
      (pg.panels || []).forEach(function (p, k) {
        if (p.when && !p.when(s)) return;
        grid.appendChild(renderPanel(p, s, cfg.id + self.index + "-" + k));
      });
    }

    var year = pg.year || cfg.year;
    if (year && !pg.endCard) page.appendChild(el("div", "year-stamp", esc(year)));
    page.appendChild(el("div", "page-no", String(this.index + 1)));

    this.pageHost.innerHTML = "";
    this.pageHost.appendChild(page);
    fitFigures(page);
    animateDoodles(page);
    // fonts change bubble sizes once they arrive; fit again then
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitFigures(page); });

    var total = vis.pages.length;
    this.prevBtn.disabled = this.index === 0;
    var blocked = pg.choice && !s.choices[pg.choice.id];
    this.nextBtn.disabled = blocked || this.index >= total - 1;
    this.nextBtn.style.visibility = pg.endCard ? "hidden" : "visible";
    this.progress.textContent = pg.endCard ? "" : (blocked ? "make a choice" : "page " + (this.index + 1) + (vis.open ? "" : " of " + (total - 1)));
  };

  /* ---------- public ---------- */
  // the stylesheet uses Courier Prime for present-day captions; load it once
  if (!document.getElementById("font-courier")) {
    var lk = document.createElement("link");
    lk.id = "font-courier";
    lk.rel = "stylesheet";
    lk.href = "https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&display=swap";
    document.head.appendChild(lk);
  }

  window.Comic = {
    start: function (cfg) {
      // links marked .keep-state carry the player's choices along (needed when opened from file://)
      document.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest("a.keep-state");
        if (a) a.href = linkWithState(a.getAttribute("data-href") || a.getAttribute("href").split("?")[0], loadState());
      }, true);
      var go = function () { window.__reader = new Reader(cfg); };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
    },
    state: loadState,
    save: saveState,
    reset: function () { try { localStorage.removeItem(STORE_KEY); } catch (e) {} },
    link: linkWithState,
    fresh: emptyState
  };
})();
