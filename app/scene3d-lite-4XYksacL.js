var B = Object.defineProperty;
var X = (m, t, e) => t in m ? B(m, t, { enumerable: !0, configurable: !0, writable: !0, value: e }) : m[t] = e;
var u = (m, t, e) => X(m, typeof t != "symbol" ? t + "" : t, e);
import { t as I, b as R, c as J, f as F, i as _ } from "./index-D_w9atdL.js";
const L = { x: 0.8, y: 2.4, z: 0.3 }, W = L.z, O = [0, 2.05, W], H = [0.72, 3.35, 0], K = [[2.1, 0, 1.3], [0.2, 0, 2.1], [2.9, 0, -0.5]];
function N(m, t, e, i, s, o, a, n) {
  const l = (c, h, f) => [c, h, f];
  return [
    { pts: [l(m, e, o), l(t, e, o), l(t, i, o), l(m, i, o)], fill: a, stroke: n, shade: !0 },
    { pts: [l(t, e, s), l(m, e, s), l(m, i, s), l(t, i, s)], fill: a, stroke: n, shade: !0 },
    { pts: [l(t, e, o), l(t, e, s), l(t, i, s), l(t, i, o)], fill: a, stroke: n, shade: !0 },
    { pts: [l(m, e, s), l(m, e, o), l(m, i, o), l(m, i, s)], fill: a, stroke: n, shade: !0 },
    { pts: [l(m, i, o), l(t, i, o), l(t, i, s), l(m, i, s)], fill: a, stroke: n, shade: !0 },
    { pts: [l(m, e, s), l(t, e, s), l(t, e, o), l(m, e, o)], fill: a, stroke: n, shade: !0 }
  ];
}
function Q(m, t) {
  const e = /^#?([0-9a-f]{6})$/i.exec(m.trim());
  if (!e) return m;
  const i = parseInt(e[1], 16), s = (o) => Math.max(0, Math.min(255, Math.round(o * t)));
  return `rgb(${s(i >> 16)}, ${s(i >> 8 & 255)}, ${s(i & 255)})`;
}
class z {
  constructor(t, e, i, s, o = "") {
    u(this, "el");
    u(this, "canvas");
    u(this, "ctx");
    u(this, "overlay");
    u(this, "ro");
    u(this, "w", 0);
    u(this, "h", 0);
    u(this, "yaw", -0.5);
    u(this, "pitch", 0.26);
    u(this, "dist", 10);
    u(this, "lastUser", -1e9);
    u(this, "drag", null);
    u(this, "ports", {});
    u(this, "emitters", /* @__PURE__ */ new Map());
    u(this, "rings", []);
    u(this, "battTxt");
    u(this, "last", performance.now());
    u(this, "clock", 0);
    u(this, "slow", !1);
    u(this, "ledFlashUntil", 0);
    u(this, "museum");
    u(this, "luxKey");
    u(this, "lux", 0);
    var l, c;
    if (this.pack = t, this.onRemoveCause = e, this.pal = i, this.reduced = s, !document.createElement("canvas").getContext("2d")) throw new Error("Canvas 2D indisponible");
    this.museum = t.meta.setting === "museum", this.luxKey = Object.keys(t.sensors).find((h) => t.sensors[h].unit === "lx") ?? null, this.el = document.createElement("div"), this.el.className = "v3d v3d-lite", this.el.setAttribute("role", "img"), this.el.setAttribute("aria-label", I("v.aria3d", { n: t.meta.objectName })), o && (this.el.dataset.reason = o), this.canvas = document.createElement("canvas"), this.ctx = this.canvas.getContext("2d"), this.overlay = document.createElement("div"), this.overlay.className = "v3d-overlay", this.el.append(this.canvas, this.overlay);
    for (const [h, f] of Object.entries(t.sensors)) {
      const g = ((l = f.pos) == null ? void 0 : l.side) === "left" ? "left" : "right", w = ((c = f.pos) == null ? void 0 : c.y) ?? 50, v = document.createElement("div");
      v.className = "tag3d", v.innerHTML = `<span class="lab">${R(f.label)}</span><span class="note"></span><span class="v"><b>—</b><span class="unit">${R(f.unit)}</span></span>`, this.overlay.appendChild(v);
      const T = [g === "left" ? -0.3 : 0.3, w < 50 ? 1.45 : 0.85, W];
      this.ports[h] = { tag: v, val: v.querySelector("b"), note: v.querySelector(".note"), at: T, side: g, y: w, shown: null, decimals: f.decimals };
    }
    this.battTxt = document.createElement("span"), this.battTxt.className = "batt3d", this.overlay.appendChild(this.battTxt), this.canvas.addEventListener("pointerdown", (h) => {
      this.drag = { x: h.clientX, y: h.clientY, yaw: this.yaw, pitch: this.pitch }, this.canvas.setPointerCapture(h.pointerId);
    }), this.canvas.addEventListener("pointermove", (h) => {
      this.drag && (this.yaw = this.drag.yaw + (h.clientX - this.drag.x) * 8e-3, this.pitch = Math.max(-0.05, Math.min(0.75, this.drag.pitch + (h.clientY - this.drag.y) * 5e-3)), this.lastUser = performance.now());
    });
    const n = () => this.drag = null;
    this.canvas.addEventListener("pointerup", n), this.canvas.addEventListener("pointercancel", n), this.canvas.addEventListener("wheel", (h) => {
      h.preventDefault(), this.dist = Math.max(6.5, Math.min(15, this.dist + Math.sign(h.deltaY) * 0.6)), this.lastUser = performance.now();
    }, { passive: !1 }), this.ro = new ResizeObserver(() => this.resize()), this.ro.observe(this.el);
  }
  resize() {
    const t = this.el.getBoundingClientRect(), e = Math.min(window.devicePixelRatio || 1, 2);
    this.w = t.width, this.h = t.height, this.canvas.width = Math.max(1, Math.round(t.width * e)), this.canvas.height = Math.max(1, Math.round(t.height * e)), this.ctx.setTransform(e, 0, 0, e, 0, 0);
  }
  // ------------------------------------------------------------ Projection
  view(t) {
    const e = this.museum ? -0.75 : 0, i = t[0] - e, s = t[1] - 1.3, o = t[2], a = Math.cos(this.yaw), n = Math.sin(this.yaw), l = a * i + n * o, c = -n * i + a * o, h = Math.cos(this.pitch), f = Math.sin(this.pitch);
    return [l, h * s - f * c, f * s + h * c];
  }
  proj(t) {
    const e = this.view(t), s = Math.min(this.w, this.h * 1.45) * 1.05 / Math.max(0.5, this.dist - e[2]);
    return [this.w / 2 + e[0] * s, this.h * 0.56 - e[1] * s, e[2]];
  }
  // ------------------------------------------------------------ TwinView
  update(t, e) {
    var n;
    this.w || this.resize();
    const i = performance.now(), s = Math.min((i - this.last) / 1e3, 0.1);
    this.last = i, this.clock += s * (this.slow ? 0.15 : 1), !this.reduced && !this.drag && i - this.lastUser > 3e3 && (this.yaw += Math.sin(this.clock * 0.25) * s * 0.06);
    const o = this.luxKey ? (n = t.lastMsg) == null ? void 0 : n.readings[this.luxKey] : void 0;
    typeof o == "number" && (this.lux += (Math.min(1, o / 300) - this.lux) * Math.min(1, s * 3)), this.syncEmitters(t.causes), this.draw(t, e, i), this.updateTags(t, e, s);
    const a = J(t, this.pack);
    this.battTxt.textContent = `${F(a * 100, a < 0.995 ? 1 : 0)} %`;
  }
  levelColor(t) {
    const e = this.pal;
    return t === "critical" ? e.crit : t === "incident" ? e.warn : e.ok;
  }
  draw(t, e, i) {
    var y, x;
    const s = this.ctx, o = this.pal;
    s.clearRect(0, 0, this.w, this.h);
    const a = this.levelColor(t.level), n = this.proj([0, 0, 0]), l = s.createRadialGradient(n[0], n[1], 4, n[0], n[1], Math.min(this.w, this.h) * 0.45);
    l.addColorStop(0, `${a}44`), l.addColorStop(1, `${a}00`), s.fillStyle = l, s.fillRect(0, 0, this.w, this.h), s.strokeStyle = o.line, s.lineWidth = 1;
    for (const r of [1.6, 2.6, 3.6]) {
      s.beginPath();
      for (let d = 0; d <= 48; d++) {
        const p = d / 48 * Math.PI * 2, b = this.proj([Math.cos(p) * r, 0, Math.sin(p) * r]);
        d ? s.lineTo(b[0], b[1]) : s.moveTo(b[0], b[1]);
      }
      s.stroke();
    }
    const c = this.proj([0, 0, 0]);
    s.fillStyle = "rgba(0,0,0,.18)", s.beginPath(), s.ellipse(c[0], c[1], Math.abs(this.proj([1.1, 0, 0])[0] - c[0]) + 10, 10, 0, 0, Math.PI * 2), s.fill();
    const h = [], f = this.museum ? "#d8d0bf" : "#9aa7b6", g = this.museum ? "#c9a96a" : o.accent;
    this.museum && (h.push(...N(-3.2, -2.1, 0, 1.15, -1.3, -0.2, "#3b3a3a")), h.push({ pts: [[-3.2, 1.15, -0.2], [-2.1, 1.15, -0.2], [-2.1, 1.19, -0.2], [-3.2, 1.19, -0.2]], fill: g, shade: !0 }), h.push({ pts: [[-2.95, 1.2, -0.55], [-2.35, 1.2, -0.55], [-2.35, 1.6, -0.85], [-2.95, 1.6, -0.85]], fill: "#efe8d8", shade: !0, after: (r) => {
      s.fillStyle = "#c9b48e";
      const [d, p, b, S] = r;
      s.beginPath(), s.moveTo(d[0] + (S[0] - d[0]) * 0.15 + (p[0] - d[0]) * 0.12, d[1] + (S[1] - d[1]) * 0.15), s.lineTo(p[0] + (b[0] - p[0]) * 0.15 - (p[0] - d[0]) * 0.12, p[1] + (b[1] - p[1]) * 0.15), s.lineTo(b[0] - (b[0] - S[0]) * 0.12, b[1] + (p[1] - b[1]) * 0.15), s.lineTo(S[0] + (b[0] - S[0]) * 0.12, S[1] + (d[1] - S[1]) * 0.15), s.closePath(), s.fill();
    } })), h.push(...N(-0.92, 0.92, -0.08, 0.02, -0.42, 0.42, g));
    const w = N(-0.8, L.x, 0.02, L.y, -0.3, L.z, f);
    w[0].after = (r) => this.drawFront(r, t, e, i, g), h.push(...w);
    const v = h.map((r) => {
      const d = r.pts.map((j) => this.view(j)), p = r.pts.map((j) => this.proj(j)), b = p.reduce((j, A, q) => {
        const D = p[(q + 1) % p.length];
        return j + (A[0] * D[1] - D[0] * A[1]);
      }, 0), S = d.reduce((j, A) => j + A[2], 0) / d.length, [M, C, U] = d, E = [C[0] - M[0], C[1] - M[1], C[2] - M[2]], $ = [U[0] - M[0], U[1] - M[1], U[2] - M[2]], k = [E[1] * $[2] - E[2] * $[1], E[2] * $[0] - E[0] * $[2], E[0] * $[1] - E[1] * $[0]], Y = Math.hypot(k[0], k[1], k[2]) || 1, G = (-0.35 * k[0] + 0.75 * k[1] + 0.55 * k[2]) / Y;
      return { poly: r, pp: p, area: b, depth: S, light: G };
    }).filter((r) => r.area < 0).sort((r, d) => r.depth - d.depth);
    for (const r of v)
      s.beginPath(), r.pp.forEach((d, p) => p ? s.lineTo(d[0], d[1]) : s.moveTo(d[0], d[1])), s.closePath(), s.globalAlpha = r.poly.alpha ?? 1, s.fillStyle = r.poly.shade ? Q(r.poly.fill, 0.62 + 0.45 * Math.max(0, r.light)) : r.poly.fill, s.fill(), s.strokeStyle = r.poly.stroke ?? "rgba(0,0,0,.12)", s.stroke(), s.globalAlpha = 1, (x = (y = r.poly).after) == null || x.call(y, r.pp.map((d) => [d[0], d[1]]));
    this.museum && this.drawMuseumLight(s);
    const T = this.proj([0.5, L.y, 0]), P = this.proj(H);
    s.strokeStyle = o.muted, s.lineWidth = 4, s.lineCap = "round", s.beginPath(), s.moveTo(T[0], T[1]), s.lineTo(P[0], P[1]), s.stroke(), s.fillStyle = o.accent, s.beginPath(), s.arc(P[0], P[1], 5, 0, Math.PI * 2), s.fill(), s.lineWidth = 1, this.drawEmitters(s, i), this.drawRings(s, i);
  }
  /** Face avant : plaque cerclée, ports des capteurs, LED d'état, nom, batterie. */
  drawFront(t, e, i, s, o) {
    const a = this.ctx;
    ((y, x, r, d, p, b) => {
      const S = [[y, r], [x, r], [x, d], [y, d]].map(([M, C]) => this.proj([M, C, W + 1e-3]));
      a.beginPath(), S.forEach((M, C) => C ? a.lineTo(M[0], M[1]) : a.moveTo(M[0], M[1])), a.closePath(), a.fillStyle = p, a.fill(), b && (a.strokeStyle = b, a.lineWidth = 3, a.stroke(), a.lineWidth = 1);
    })(-0.56, 0.56, 0.5, 1.8, "#1b2330", o);
    const l = (y) => {
      const x = this.proj(y), r = this.proj([y[0] + 0.1, y[1], y[2]]);
      return { x: x[0], y: x[1], r: Math.hypot(r[0] - x[0], r[1] - x[1]) };
    };
    for (const [y, x] of Object.entries(this.ports)) {
      const r = e.sensors[y], d = r != null && r.suspect ? this.pal.warn : this.levelColor(i[y]), p = l(x.at);
      a.fillStyle = `${d}33`, a.beginPath(), a.arc(p.x, p.y, p.r * 1.9, 0, Math.PI * 2), a.fill(), a.strokeStyle = d, a.lineWidth = 2.5, a.beginPath(), a.arc(p.x, p.y, p.r * 0.95, 0, Math.PI * 2), a.stroke(), a.lineWidth = 1;
    }
    const c = l(O), h = e.level, f = this.reduced || h === "normal" || Math.sin(s / (h === "critical" ? 90 : 250)) > -0.2 ? 1 : 0.3, g = s < this.ledFlashUntil ? 1.6 : 1, w = this.levelColor(h), v = this.ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, c.r * 5 * g);
    v.addColorStop(0, `${w}aa`), v.addColorStop(1, `${w}00`), a.globalAlpha = f, a.fillStyle = v, a.beginPath(), a.arc(c.x, c.y, c.r * 5 * g, 0, Math.PI * 2), a.fill(), a.fillStyle = w, a.beginPath(), a.arc(c.x, c.y, c.r * 1.1, 0, Math.PI * 2), a.fill(), a.globalAlpha = 1;
    const T = this.proj([0, 0.3, W]);
    a.fillStyle = this.museum ? "#3a332a" : this.pal.ink, a.font = `600 ${Math.max(9, c.r * 0.9)}px ui-monospace, Consolas, monospace`, a.textAlign = "center", a.fillText(this.pack.device.id.toUpperCase(), T[0], T[1]);
    const P = this.proj([0, 0.12, W]);
    this.place(this.battTxt, P[0] - 18, P[1] - 2);
  }
  drawMuseumLight(t) {
    const e = this.lux, i = this.proj([-2.65, 4.6, -0.75]), s = this.proj([-3.15, 1.2, -0.75]), o = this.proj([-2.15, 1.2, -0.75]), a = e > 0.6 ? "255, 197, 77" : "255, 230, 191", n = t.createLinearGradient(i[0], i[1], i[0], s[1]);
    n.addColorStop(0, `rgba(${a}, ${0.05 + 0.45 * e})`), n.addColorStop(1, `rgba(${a}, ${0.02 + 0.22 * e})`), t.fillStyle = n, t.beginPath(), t.moveTo(i[0] - 4, i[1]), t.lineTo(i[0] + 4, i[1]), t.lineTo(o[0], o[1]), t.lineTo(s[0], s[1]), t.closePath(), t.fill(), t.strokeStyle = "rgba(201,169,106,.75)", t.fillStyle = "rgba(200,225,255,.08)";
    for (const l of N(-3.15, -2.15, 1.19, 1.95, -1.25, -0.25, "#ffffff")) {
      const c = l.pts.map((h) => this.proj(h));
      t.beginPath(), c.forEach((h, f) => f ? t.lineTo(h[0], h[1]) : t.moveTo(h[0], h[1])), t.closePath(), t.fill(), t.stroke();
    }
  }
  drawEmitters(t, e) {
    for (const [, i] of this.emitters) {
      const s = this.proj(K[i.slot % K.length]), o = this.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(e / 300 + i.slot);
      t.fillStyle = `${this.pal.accent}${Math.round(30 + 40 * o).toString(16).padStart(2, "0")}`, t.beginPath(), t.ellipse(s[0], s[1], 34, 12, 0, 0, Math.PI * 2), t.fill(), t.save(), t.translate(s[0] - 14, s[1] - 46 - 4 * o), t.scale(28 / 24, 28 / 24), t.strokeStyle = this.pal.accent, t.lineWidth = 2, t.lineCap = "round", t.lineJoin = "round", t.stroke(new Path2D(_(i.icon))), t.restore(), this.place(i.btn, s[0] - i.btn.offsetWidth / 2, s[1] + 14);
    }
  }
  drawRings(t, e) {
    this.rings = this.rings.filter((i) => e - i.born < i.dur);
    for (const i of this.rings) {
      const s = (e - i.born) / i.dur;
      if (s < 0) continue;
      const o = this.proj(i.from);
      t.strokeStyle = i.color, t.globalAlpha = 0.9 * (1 - s), t.lineWidth = 2.5, t.setLineDash(i.lost ? [5, 5] : []), t.beginPath(), t.arc(o[0], o[1], 8 + s * 70, 0, Math.PI * 2), t.stroke();
    }
    t.setLineDash([]), t.globalAlpha = 1, t.lineWidth = 1;
  }
  place(t, e, i) {
    t.style.transform = `translate(${Math.round(e)}px, ${Math.round(i)}px)`;
  }
  /** Étiquettes HTML des capteurs, reliées à leur port par un trait. */
  updateTags(t, e, i) {
    var o;
    const s = this.ctx;
    for (const [a, n] of Object.entries(this.ports)) {
      const l = t.sensors[a], c = (o = t.lastMsg) == null ? void 0 : o.readings[a];
      c === void 0 ? (n.shown = null, n.val.textContent = "—") : (n.shown = n.shown === null || this.reduced ? c : n.shown + (c - n.shown) * (1 - Math.exp(-i * 7)), Math.abs(n.shown - c) < 0.5 * 10 ** -n.decimals && (n.shown = c), n.val.textContent = F(n.shown, n.decimals));
      const h = e[a], f = l != null && l.suspect ? "suspect" : h === "critical" ? "crit" : h === "incident" ? "warn" : "";
      n.tag.dataset.state !== f && (n.tag.dataset.state = f, n.tag.className = `tag3d ${f}`, n.note.textContent = l != null && l.suspect ? I("v.suspect") : "");
      const g = n.tag.offsetWidth || 150, w = n.tag.offsetHeight || 56, v = n.side === "left" ? 12 : this.w - g - 12, T = Math.min(this.h - w - 8, Math.max(8, n.y / 100 * this.h - w / 2));
      this.place(n.tag, v, T);
      const P = this.proj(n.at);
      s.strokeStyle = this.pal.muted, s.globalAlpha = 0.55, s.lineWidth = 1.25, s.beginPath(), s.moveTo(n.side === "left" ? v + g : v, T + w / 2), s.lineTo(P[0], P[1]), s.stroke(), s.globalAlpha = 1;
    }
  }
  syncEmitters(t) {
    for (const [e, i] of this.emitters)
      t.includes(e) || (i.btn.remove(), this.emitters.delete(e));
    t.forEach((e) => {
      if (this.emitters.has(e)) return;
      const i = this.pack.causes[e];
      if (!i) return;
      const s = new Set([...this.emitters.values()].map((n) => n.slot));
      let o = 0;
      for (; s.has(o); ) o++;
      const a = document.createElement("button");
      a.className = "elab3d", a.setAttribute("aria-label", I("v.remove", { l: i.label })), a.innerHTML = `${R(i.label)}<small>${R(I("v.removeShort"))}</small>`, a.addEventListener("click", () => this.onRemoveCause(e)), this.overlay.appendChild(a), this.emitters.set(e, { btn: a, slot: o, icon: i.icon });
    });
  }
  pulse(t, e) {
    if (e) return;
    const i = performance.now();
    this.rings.push({ born: i, color: t ? this.pal.crit : this.pal.accent, from: H, lost: t, dur: 1300 });
  }
  beep(t, e) {
    if (this.ledFlashUntil = performance.now() + 400, e) return;
    const i = performance.now(), s = t === "critical" ? this.pal.crit : this.pal.warn;
    for (const o of [0, 150, 300]) this.rings.push({ born: i + o, color: s, from: O, dur: 900 });
  }
  highlight(t) {
    var i, s;
    let e = null;
    t === "led" ? this.ledFlashUntil = performance.now() + 900 : t.startsWith("sensor:") ? e = ((i = this.ports[t.slice(7)]) == null ? void 0 : i.tag) ?? null : t.startsWith("cause:") && (e = ((s = this.emitters.get(t.slice(6))) == null ? void 0 : s.btn) ?? null), e && (e.classList.remove("flash"), e.offsetWidth, e.classList.add("flash"), setTimeout(() => e.classList.remove("flash"), 900));
  }
  setSlow(t) {
    this.slow = t;
  }
  reset() {
    this.syncEmitters([]), this.rings = [];
  }
  dispose() {
    this.ro.disconnect(), this.el.remove();
  }
}
export {
  z as Scene3DLite
};
