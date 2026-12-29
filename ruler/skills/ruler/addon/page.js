(() => {
  if (window.__rlKindHelper) return;
  window.__rlKindHelper = true;
  function kindCore(el) {
    const key = el && Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
    if (!key) return void 0;
    const nameOf = (t) => {
      if (!t || typeof t === "string") return null;
      return t.displayName || t.name || t.render && (t.render.displayName || t.render.name) || t.type && nameOf(t.type) || null;
    };
    const fileOf = (f) => {
      if (!f) return null;
      if (f._debugSource && f._debugSource.fileName) return String(f._debugSource.fileName).replace(/\\/g, "/");
      const stack = f._debugStack && f._debugStack.stack;
      if (!stack) return null;
      for (const l of String(stack).split("\n").slice(1)) {
        const m = /(https?:\/\/[^\s)]+?|\/[^\s)]+?):\d+:\d+/.exec(l);
        if (m && !/\/(react|react-dom|scheduler|jsx-(dev-)?runtime)[^/]*\.js|chunk-|react_jsx/.test(m[1])) return m[1].split("?")[0];
      }
      return null;
    };
    const own = (file) => !!file && !/\/node_modules\//.test(file);
    const short = (file) => file.split("/").pop();
    const host = el[key];
    const authorOf = (file) => {
      const first = host._debugOwner;
      const n = nameOf(first && first.type);
      if (n && !/\.|^Slot/.test(n)) return first;
      for (let o = first, hops = 0; o && hops < 40; o = o._debugOwner, hops += 1) if (fileOf(o) === file && o._debugOwner) return o._debugOwner;
      return first || null;
    };
    let seenPackage = false;
    for (let f = host, hops = 0; f && hops < 60; f = f._debugOwner, hops += 1) {
      const file = fileOf(f);
      if (file && own(file)) {
        if (f === host) {
          const by = authorOf(file);
          return { kind: "custom", file: short(file), by: nameOf(by && by.type), inst: by };
        }
        const at = f._debugSource || {};
        let part = null, partInst = null;
        const chain = [];
        for (let o = host._debugOwner, n = 0; o && o !== f && n < 40; o = o._debugOwner, n += 1) chain.push(o);
        for (let i = chain.length - 1; i >= 0; i -= 1) {
          const nm = nameOf(chain[i].type);
          if (!nm || nm.length < 3 || nm.includes("$") || nm.includes(".") || nm === nameOf(f.type)) continue;
          if (/^(Slot|SlotClone|Primitive|Presence|Portal|Popper|PopperAnchor|PopperContent|DismissableLayer|FocusScope|Collection|CollectionSlot|RovingFocusGroup|VisuallyHidden|Fragment|Suspense)$|^RovingFocus|CollectionSlot$|^Table(Cell|Row|Head|Header|Body|Footer|Caption)?$|Provider$|Context$|Anchor$|Impl$/.test(nm)) continue;
          part = nm;
          partInst = chain[i];
          break;
        }
        return { kind: "component", name: nameOf(f.type) || "a package part", part, file: short(file), src: { path: file, line: at.lineNumber || 0, col: at.columnNumber || 0 }, inst: partInst || f };
      }
      if (file || f !== host) seenPackage = true;
    }
    return seenPackage ? { kind: "component", name: nameOf(host._debugOwner && host._debugOwner.type) || "a package part", file: null, inst: host._debugOwner || null } : null;
  }
  function readKind(el) {
    const k = kindCore(el);
    if (!k) return k;
    const { inst, ...plain } = k;
    return plain;
  }
  function scanKinds() {
    const groups = /* @__PURE__ */ new Map(), instOf = /* @__PURE__ */ new Map();
    const all = document.body ? document.body.getElementsByTagName("*") : [];
    for (const el of all) {
      if (el.closest(".mdt-ruler")) continue;
      let k = null;
      try {
        k = kindCore(el);
      } catch {
        k = null;
      }
      if (!k || !k.inst) continue;
      instOf.set(el, k.inst);
      let g = groups.get(k.inst);
      if (!g) {
        g = { kind: k.kind, name: k.kind === "component" ? k.part || k.name : k.by || k.file, within: k.part ? k.name : null, file: k.file, src: k.src || null, tops: [] };
        groups.set(k.inst, g);
      }
      if (instOf.get(el.parentElement) !== k.inst) {
        g.tops.push(el);
        let d = 1;
        for (let a = el.parentElement; a; a = a.parentElement) {
          const around = groups.get(instOf.get(a));
          if (around && around !== g && around.kind === g.kind) {
            d = around.depth + 1;
            if (g.tops.length === 1) g.parent = around;
            break;
          }
        }
        g.depth = g.depth ? Math.min(g.depth, d) : d;
      }
    }
    const out = [], ids = /* @__PURE__ */ new Map();
    for (const g of groups.values()) {
      const rects = [];
      for (const el of g.tops) {
        const r = el.getBoundingClientRect();
        if (r.width >= 1 && r.height >= 1) rects.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
      }
      if (rects.length) {
        ids.set(g, out.length);
        out.push({ id: out.length, g, kind: g.kind, name: g.name, within: g.within, file: g.file, src: g.src, depth: g.depth || 1, rects });
      }
    }
    for (const e of out) {
      let p = e.g.parent;
      while (p && !ids.has(p)) p = p.parent;
      e.parent = p ? ids.get(p) : null;
      delete e.g;
    }
    return out;
  }
  document.addEventListener("rl-kind-ask", (e) => {
    let k = null;
    try {
      k = readKind(e.target) || null;
    } catch {
      k = null;
    }
    document.documentElement.setAttribute("data-rl-kind", JSON.stringify(k));
  }, true);
  document.addEventListener("rl-kinds-scan", () => {
    let list = [];
    try {
      list = scanKinds();
    } catch {
      list = [];
    }
    document.documentElement.setAttribute("data-rl-kinds", JSON.stringify(list));
  }, true);
})();
