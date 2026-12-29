/* Ruler and Measure. BUILT FILE: change the source, not this.
 * Runs only on pages served from this computer (localhost), in the top page, once. */
(() => {
  "use strict";
  if (!/^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/.test(location.hostname)) return;
  if (window.top !== window) return;
  if (window.__rulerTool) return;
  window.__rulerTool = true;
  const VERSION = "2026.12.29.931";
  const STYLES = '/* Ruler and Measure. BUILT FILE: change the source, not this. */\n.mdt-ruler {\n  --rl-size: 20px;\n  --rl-red: #F24822;\n  --rl-red-chip: #C8320B;\n  --rl-blue: #0C8CE9;\n  --rl-blue-chip: #0B6BCB;\n  --rl-ground: rgb(219 234 254 / 0.96);\n  --rl-edge: #93C5FD;\n  --rl-ink: #1D4ED8;\n  --rl-ink-strong: #1E3A8A;\n  --rl-tick: #3B82F6;\n  --rl-faint: rgb(59 130 246 / 0.5);\n  --rl-mark: #DC2626;\n  position: fixed;\n  inset: 0;\n  z-index: 2147483000;\n  pointer-events: none;\n  font-family: var(--mdt-font-sans, ui-sans-serif, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif);\n  font-variant-numeric: tabular-nums;\n}\n.mdt-ruler[data-rl-dark] {\n  --rl-ground: rgb(30 58 138 / 0.96);\n  --rl-edge: #1D4ED8;\n  --rl-ink: #BFDBFE;\n  --rl-ink-strong: #EFF6FF;\n  --rl-tick: #93C5FD;\n  --rl-faint: rgb(147 197 253 / 0.5);\n  --rl-mark: #FB923C;\n}\n.mdt-ruler .rl-measure {\n  z-index: 1;\n}\n.mdt-ruler .rl-guides {\n  position: absolute;\n  inset: 0;\n  z-index: 2;\n}\n.mdt-ruler .rl-bar {\n  z-index: 3;\n}\n.mdt-ruler .rl-corner {\n  z-index: 4;\n}\n.mdt-ruler .rl-bar {\n  position: absolute;\n  overflow: hidden;\n  pointer-events: auto;\n  touch-action: none;\n  user-select: none;\n  background-color: var(--rl-ground);\n  background-repeat: no-repeat;\n}\n.mdt-ruler .rl-top {\n  left: 0;\n  right: 0;\n  top: 0;\n  height: var(--rl-size);\n  border-bottom: 1px solid var(--rl-edge);\n  cursor: row-resize;\n  background-image:\n    repeating-linear-gradient(\n      90deg,\n      var(--rl-tick) 0 1px,\n      transparent 1px 100px),\n    repeating-linear-gradient(\n      90deg,\n      var(--rl-tick) 0 1px,\n      transparent 1px 50px),\n    repeating-linear-gradient(\n      90deg,\n      var(--rl-faint) 0 1px,\n      transparent 1px 10px);\n  background-size:\n    100% 100%,\n    100% 8px,\n    100% 4px;\n  background-position: 0 100%;\n}\n.mdt-ruler .rl-left {\n  left: 0;\n  top: 0;\n  bottom: 0;\n  width: var(--rl-size);\n  border-right: 1px solid var(--rl-edge);\n  cursor: col-resize;\n  background-image:\n    repeating-linear-gradient(\n      180deg,\n      var(--rl-tick) 0 1px,\n      transparent 1px 100px),\n    repeating-linear-gradient(\n      180deg,\n      var(--rl-tick) 0 1px,\n      transparent 1px 50px),\n    repeating-linear-gradient(\n      180deg,\n      var(--rl-faint) 0 1px,\n      transparent 1px 10px);\n  background-size:\n    100% 100%,\n    8px 100%,\n    4px 100%;\n  background-position: 100% 0;\n}\n.mdt-ruler .rl-corner {\n  position: absolute;\n  left: 0;\n  top: 0;\n  width: var(--rl-size);\n  height: var(--rl-size);\n  pointer-events: auto;\n  cursor: default;\n  background: var(--rl-ground);\n  border-right: 1px solid var(--rl-edge);\n  border-bottom: 1px solid var(--rl-edge);\n}\n.mdt-ruler .rl-num {\n  position: absolute;\n  font-size: 9px;\n  line-height: 1;\n  letter-spacing: 0.01em;\n  color: var(--rl-ink);\n  pointer-events: none;\n}\n.mdt-ruler .rl-top .rl-num {\n  top: 2px;\n}\n.mdt-ruler .rl-left .rl-num {\n  left: 2px;\n  writing-mode: vertical-rl;\n  transform: rotate(180deg);\n}\n.mdt-ruler .rl-mark {\n  position: absolute;\n  background: var(--rl-mark);\n  pointer-events: none;\n}\n.mdt-ruler .rl-top .rl-mark {\n  top: 0;\n  bottom: 0;\n  width: 1px;\n}\n.mdt-ruler .rl-left .rl-mark {\n  left: 0;\n  right: 0;\n  height: 1px;\n}\n.mdt-ruler .rl-mark-val {\n  position: absolute;\n  font-size: 9px;\n  line-height: 1;\n  font-weight: 600;\n  color: var(--rl-ink-strong);\n  background: var(--rl-ground);\n  pointer-events: none;\n}\n.mdt-ruler .rl-top .rl-mark-val {\n  top: 1px;\n  padding: 1px 3px 1px 2px;\n}\n.mdt-ruler .rl-left .rl-mark-val {\n  left: 1px;\n  padding: 2px 1px 3px;\n  writing-mode: vertical-rl;\n  transform: rotate(180deg);\n}\n.mdt-ruler .rl-guide {\n  position: absolute;\n  pointer-events: auto;\n  touch-action: none;\n  user-select: none;\n}\n.mdt-ruler .rl-guide::before {\n  content: "";\n  position: absolute;\n  background: var(--rl-red);\n}\n.mdt-ruler .rl-guide-y {\n  left: 0;\n  right: 0;\n  height: 9px;\n  margin-top: -4px;\n  cursor: row-resize;\n}\n.mdt-ruler .rl-guide-y::before {\n  left: 0;\n  right: 0;\n  top: 4px;\n  height: 1px;\n}\n.mdt-ruler .rl-guide-x {\n  top: 0;\n  bottom: 0;\n  width: 9px;\n  margin-left: -4px;\n  cursor: col-resize;\n}\n.mdt-ruler .rl-guide-x::before {\n  top: 0;\n  bottom: 0;\n  left: 4px;\n  width: 1px;\n}\n.mdt-ruler .rl-guide b {\n  position: absolute;\n  font-size: 10px;\n  line-height: 1;\n  font-weight: 600;\n  padding: 2px 4px;\n  border-radius: 3px;\n  color: #fff;\n  background: var(--rl-red-chip);\n  white-space: nowrap;\n  pointer-events: none;\n}\n.mdt-ruler .rl-guide.rl-picked::before {\n  background: var(--rl-blue);\n}\n.mdt-ruler .rl-guide.rl-picked b {\n  background: var(--rl-blue-chip);\n}\n.mdt-ruler .rl-guide-y.rl-picked::before {\n  height: 2px;\n  top: 3.5px;\n}\n.mdt-ruler .rl-guide-x.rl-picked::before {\n  width: 2px;\n  left: 3.5px;\n}\n.mdt-ruler .rl-guide-y b {\n  left: calc(var(--rl-size) + 4px);\n  top: 7px;\n}\n.mdt-ruler .rl-guide-x b {\n  top: calc(var(--rl-size) + 4px);\n  left: 7px;\n}\n.mdt-ruler .rl-measure {\n  position: absolute;\n  inset: 0;\n  overflow: hidden;\n  pointer-events: none;\n}\n.mdt-ruler .rl-box {\n  position: absolute;\n  box-sizing: border-box;\n}\n.mdt-ruler .rl-box-pin {\n  border: 1px solid var(--rl-blue);\n  background: rgb(12 140 233 / 0.16);\n}\n.mdt-ruler .rl-box-hover {\n  border: 1px solid var(--rl-red);\n}\n.mdt-ruler .rl-box-outer {\n  border: 1px dashed var(--rl-red);\n}\n.mdt-ruler .rl-map {\n  position: absolute;\n  inset: 0;\n  overflow: hidden;\n  pointer-events: none;\n}\n.mdt-ruler .rl-map-box {\n  position: absolute;\n  box-sizing: border-box;\n  transition: opacity 0.12s;\n}\n.mdt-ruler .rl-map-component.rl-map-d1 {\n  --rl-map-c: 56 189 248;\n}\n.mdt-ruler .rl-map-component.rl-map-d2 {\n  --rl-map-c: 167 139 250;\n}\n.mdt-ruler .rl-map-component.rl-map-d3 {\n  --rl-map-c: 244 114 182;\n}\n.mdt-ruler .rl-map-custom.rl-map-d1 {\n  --rl-map-c: 251 191 36;\n}\n.mdt-ruler .rl-map-custom.rl-map-d2 {\n  --rl-map-c: 251 146 60;\n}\n.mdt-ruler .rl-map-custom.rl-map-d3 {\n  --rl-map-c: 232 121 249;\n}\n.mdt-ruler .rl-map-box {\n  border: 1px solid rgb(var(--rl-map-c) / 0.95);\n  background: rgb(var(--rl-map-c) / 0.07);\n}\n.mdt-ruler .rl-map-box.rl-map-big {\n  border-width: 2px;\n  background: none;\n}\n.mdt-ruler .rl-map-dim {\n  opacity: 0.08;\n}\n.mdt-ruler .rl-map-label {\n  position: absolute;\n  left: -1px;\n  bottom: 100%;\n  max-width: calc(100% + 2px);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  padding: 0 4px;\n  border-radius: 4px 4px 0 0;\n  font-size: 10px;\n  line-height: 14px;\n  font-weight: 600;\n  color: #0B1220;\n}\n.mdt-ruler .rl-map-label.rl-map-label-in {\n  bottom: auto;\n  top: -1px;\n  border-radius: 0 0 4px 0;\n}\n.mdt-ruler .rl-map-box .rl-map-label {\n  background: rgb(var(--rl-map-c));\n}\n.mdt-ruler .rl-map-key {\n  display: flex;\n  flex-wrap: wrap;\n  column-gap: 12px;\n  row-gap: 4px;\n  margin: 0 0 8px;\n  color: #CBD5E1;\n}\n.mdt-ruler .rl-map-key-item {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n}\n.mdt-ruler .rl-map-dot {\n  display: inline-block;\n  flex: none;\n  width: 8px;\n  height: 8px;\n  border-radius: 2px;\n  background: rgb(var(--rl-map-c));\n}\n.mdt-ruler .rl-map-name .rl-map-dot {\n  margin-right: 6px;\n  vertical-align: 1px;\n}\n.mdt-ruler .rl-map-panel {\n  position: absolute;\n  top: 16px;\n  right: 16px;\n  width: 300px;\n  max-height: 60vh;\n  display: flex;\n  flex-direction: column;\n  padding: 12px;\n  border-radius: 10px;\n  background: #0F172A;\n  color: #F1F5F9;\n  box-shadow: 0 8px 28px rgb(0 0 0 / 0.35);\n  pointer-events: auto;\n  font-size: 12px;\n  line-height: 16px;\n}\n.mdt-ruler .rl-map-panel-component {\n  border: 1px solid rgb(56 189 248 / 0.5);\n}\n.mdt-ruler .rl-map-panel-custom {\n  border: 1px solid rgb(251 191 36 / 0.5);\n}\n.mdt-ruler .rl-map-head {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  font-size: 13px;\n  font-weight: 600;\n}\n.mdt-ruler .rl-map-title {\n  flex: 1;\n  min-width: 0;\n}\n.mdt-ruler .rl-map-tool {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 26px;\n  height: 26px;\n  padding: 0;\n  border: 0;\n  border-radius: 6px;\n  background: none;\n  color: #CBD5E1;\n  cursor: pointer;\n}\n.mdt-ruler .rl-map-tool:hover {\n  background: rgb(255 255 255 / 0.1);\n  color: #F8FAFC;\n}\n.mdt-ruler .rl-map-tool:focus-visible {\n  outline: 2px solid #38BDF8;\n  outline-offset: 1px;\n}\n.mdt-ruler .rl-map-panel {\n  cursor: grab;\n  user-select: none;\n}\n.mdt-ruler .rl-map-panel.rl-map-dragging {\n  cursor: grabbing;\n}\n.mdt-ruler .rl-map-panel.rl-map-min > :not(.rl-map-head) {\n  display: none;\n}\n.mdt-ruler .rl-map-arrow {\n  display: inline-flex;\n  width: 14px;\n  margin-right: 2px;\n  color: #94A3B8;\n  transition: transform 0.12s;\n  vertical-align: -1px;\n}\n.mdt-ruler .rl-map-arrow-open {\n  transform: rotate(90deg);\n}\n.mdt-ruler .rl-map-row:has(.rl-map-arrow:not(.rl-map-arrow-none)) {\n  cursor: pointer;\n}\n.mdt-ruler .rl-map-sub {\n  margin: 2px 0 8px;\n  color: #94A3B8;\n}\n.mdt-ruler .rl-map-search {\n  box-sizing: border-box;\n  width: 100%;\n  height: 30px;\n  margin: 0 0 8px;\n  padding: 0 10px;\n  border: 1px solid #334155;\n  border-radius: 6px;\n  background: #020617;\n  color: #F1F5F9;\n  font: inherit;\n  outline: none;\n}\n.mdt-ruler .rl-map-search::placeholder {\n  color: #64748B;\n}\n.mdt-ruler .rl-map-search:focus {\n  border-color: #38BDF8;\n}\n.mdt-ruler .rl-map-panel-custom .rl-map-search:focus {\n  border-color: #FBBF24;\n}\n.mdt-ruler .rl-map-none {\n  padding: 8px 6px;\n  color: #94A3B8;\n}\n.mdt-ruler .rl-map-search {\n  user-select: text;\n  cursor: text;\n}\n.mdt-ruler .rl-map-rows {\n  overflow: auto;\n  margin: 0 -6px;\n}\n.mdt-ruler .rl-map-row {\n  display: grid;\n  grid-template-columns: 1fr auto;\n  column-gap: 8px;\n  padding: 4px 6px;\n  border-radius: 6px;\n  cursor: default;\n}\n.mdt-ruler .rl-map-row:hover {\n  background: rgb(255 255 255 / 0.08);\n}\n.mdt-ruler .rl-map-name {\n  font-weight: 600;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.mdt-ruler .rl-map-count {\n  color: #CBD5E1;\n  font-variant-numeric: tabular-nums;\n}\n.mdt-ruler .rl-map-file {\n  grid-column: 1 / -1;\n  color: #94A3B8;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.mdt-ruler .rl-box-kid {\n  border: 1px dashed var(--rl-blue);\n  background: rgb(12 140 233 / 0.06);\n}\n.mdt-ruler .rl-hint.rl-hint-kids {\n  margin: 0 0 8px;\n  text-align: left;\n  color: #7DD3FC;\n}\n.mdt-ruler .rl-pad {\n  position: absolute;\n  box-sizing: border-box;\n  background: rgb(34 197 94 / 0.28);\n}\n.mdt-ruler .rl-chip.rl-chip-pad {\n  background: #15803D;\n}\n.mdt-ruler .rl-kind {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  column-gap: 8px;\n  row-gap: 2px;\n  margin-bottom: 8px;\n}\n.mdt-ruler .rl-kind-word {\n  padding: 1px 8px;\n  border-radius: 999px;\n  font-weight: 600;\n}\n.mdt-ruler .rl-kind-component .rl-kind-word {\n  background: rgb(12 140 233 / 0.22);\n  color: #7DD3FC;\n}\n.mdt-ruler .rl-kind-custom .rl-kind-word {\n  background: rgb(245 158 11 / 0.2);\n  color: #FCD34D;\n}\n.mdt-ruler .rl-kind-name {\n  font-weight: 600;\n}\n.mdt-ruler .rl-kind-where {\n  flex-basis: 100%;\n  color: #94A3B8;\n}\n.mdt-ruler .rl-line {\n  position: absolute;\n  background: var(--rl-red);\n}\n.mdt-ruler .rl-dash-h {\n  position: absolute;\n  height: 0;\n  border-top: 1px dashed var(--rl-red);\n}\n.mdt-ruler .rl-dash-v {\n  position: absolute;\n  width: 0;\n  border-left: 1px dashed var(--rl-red);\n}\n.mdt-ruler .rl-chip {\n  position: absolute;\n  font-size: 11px;\n  line-height: 1;\n  font-weight: 600;\n  padding: 3px 5px;\n  border-radius: 4px;\n  color: #fff;\n  background: var(--rl-red-chip);\n  white-space: nowrap;\n}\n.mdt-ruler .rl-chip-size {\n  background: var(--rl-blue-chip);\n}\n.mdt-ruler .rl-held {\n  position: absolute;\n  z-index: 5;\n  top: 28px;\n  left: 50%;\n  transform: translateX(-50%);\n  padding: 6px 10px;\n  border-radius: 6px;\n  font-size: 11.5px;\n  line-height: 1.2;\n  font-weight: 600;\n  white-space: nowrap;\n  color: #fff;\n  background: var(--rl-blue-chip);\n  box-shadow: 0 4px 12px rgb(0 0 0 / 0.24);\n}\n.mdt-ruler .rl-held[hidden] {\n  display: none;\n}\n.mdt-ruler .rl-card {\n  position: absolute;\n  box-sizing: border-box;\n  display: grid;\n  gap: 6px;\n  padding: 9px 11px;\n  background: #0F172A;\n  color: #fff;\n  border: 1px solid rgb(255 255 255 / 0.18);\n  border-radius: 8px;\n  box-shadow: 0 6px 18px rgb(0 0 0 / 0.28);\n  font-size: 11.5px;\n  line-height: 1.2;\n  white-space: nowrap;\n}\n.mdt-ruler .rl-card-live {\n  pointer-events: auto;\n}\n.mdt-ruler .rl-card-full {\n  min-width: 320px;\n}\n.mdt-ruler .rl-stage {\n  position: relative;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  min-height: 84px;\n  max-height: 172px;\n  padding: 18px;\n  margin: -1px -3px 2px;\n  border: 1px solid rgb(255 255 255 / 0.14);\n  border-radius: 6px;\n  overflow: hidden;\n  white-space: normal;\n  line-height: normal;\n  font-size: initial;\n  color: initial;\n  background-color: #334155;\n  background-image:\n    conic-gradient(\n      #475569 25%,\n      transparent 0 50%,\n      #475569 0 75%,\n      transparent 0);\n  background-size: 12px 12px;\n}\n.mdt-ruler .rl-stage-frame {\n  flex: none;\n  box-shadow: 0 2px 10px rgb(0 0 0 / 0.4);\n}\n.mdt-ruler .rl-stage-note {\n  font-size: 11px;\n  color: #94A3B8;\n  background: #0F172A;\n  padding: 4px 8px;\n  border-radius: 4px;\n}\n.mdt-ruler .rl-stage-scale {\n  position: absolute;\n  right: 6px;\n  bottom: 5px;\n  font-size: 9.5px;\n  line-height: 1;\n  padding: 2px 4px;\n  border-radius: 3px;\n  color: #E2E8F0;\n  background: rgb(15 23 42 / 0.82);\n}\n.mdt-ruler .rl-tabs {\n  display: flex;\n  gap: 2px;\n  padding: 2px;\n  margin: 0 -3px 2px;\n  border-radius: 6px;\n  background: rgb(255 255 255 / 0.07);\n}\n.mdt-ruler .rl-tab {\n  flex: 1;\n  text-align: center;\n  padding: 5px 6px;\n  border-radius: 4px;\n  font-size: 11px;\n  font-weight: 600;\n  color: #CBD5E1;\n}\n.mdt-ruler .rl-tab-same {\n  color: #64748B;\n}\n.mdt-ruler .rl-tab-on {\n  background: #F8FAFC;\n  color: #0F172A;\n}\n.mdt-ruler .rl-card-live .rl-tab {\n  cursor: pointer;\n}\n.mdt-ruler .rl-card-live .rl-tab:not(.rl-tab-on):hover {\n  background: rgb(255 255 255 / 0.1);\n}\n.mdt-ruler .rl-hint {\n  font-size: 10.5px;\n  color: #94A3B8;\n  text-align: center;\n}\n.mdt-ruler .rl-k-changed {\n  color: #7DD3FC;\n}\n.mdt-ruler .rl-row {\n  display: grid;\n  grid-template-columns: 52px 12px minmax(0, auto) 1fr;\n  column-gap: 8px;\n  align-items: center;\n}\n.mdt-ruler .rl-card-live .rl-row[data-copy] {\n  cursor: copy;\n}\n.mdt-ruler .rl-card-live .rl-row[data-copy]:hover .rl-n {\n  text-decoration: underline;\n}\n.mdt-ruler .rl-k {\n  color: #94A3B8;\n}\n.mdt-ruler .rl-plain {\n  grid-column: 2 / -1;\n  font-weight: 600;\n}\n.mdt-ruler .rl-sw {\n  width: 12px;\n  height: 12px;\n  box-sizing: border-box;\n  border-radius: 3px;\n  border: 1px solid rgb(255 255 255 / 0.4);\n}\n.mdt-ruler .rl-n {\n  font-weight: 600;\n}\n.mdt-ruler .rl-off {\n  color: #FCD34D;\n}\n.mdt-ruler .rl-near {\n  display: inline;\n  margin-left: 6px;\n  font-weight: 500;\n  color: #CBD5E1;\n}\n.mdt-ruler .rl-hex {\n  justify-self: end;\n  padding-left: 10px;\n  font-family: var(--mdt-font-mono, ui-monospace, monospace);\n  color: #E2E8F0;\n}\n.mdt-ruler {\n  font-size: 12px;\n  font-weight: 400;\n  font-style: normal;\n  line-height: 1.2;\n  letter-spacing: normal;\n  word-spacing: normal;\n  text-transform: none;\n  text-align: left;\n  text-indent: 0;\n  text-shadow: none;\n  direction: ltr;\n  color: #0F172A;\n}\n.mdt-ruler,\n.mdt-ruler [class^=rl-],\n.mdt-ruler [class^=rl-]::before,\n.mdt-ruler [class^=rl-]::after {\n  box-sizing: border-box;\n}\n.mdt-ruler .rl-guide b,\n.mdt-ruler .rl-chip,\n.mdt-ruler .rl-n,\n.mdt-ruler .rl-plain,\n.mdt-ruler .rl-tab,\n.mdt-ruler .rl-held,\n.mdt-ruler .rl-mark-val {\n  font-style: normal;\n}\n';
  if (!(typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id)) {
    const tag = document.createElement("style");
    tag.setAttribute("data-ruler-tool", "");
    tag.textContent = STYLES;
    (document.head || document.documentElement).appendChild(tag);
  }
  const NAMES = { "#ffffff": "White", "#000000": "Black", "#111113": "Zinc 925", "#f8fafc": "Slate 50", "#f1f5f9": "Slate 100", "#e2e8f0": "Slate 200", "#cbd5e1": "Slate 300", "#94a3b8": "Slate 400", "#64748b": "Slate 500", "#475569": "Slate 600", "#334155": "Slate 700", "#1e293b": "Slate 800", "#0f172a": "Slate 900", "#020617": "Slate 950", "#fafafa": "Zinc 50", "#f4f4f5": "Zinc 100", "#e4e4e7": "Zinc 200", "#d4d4d8": "Zinc 300", "#a1a1aa": "Zinc 400", "#71717a": "Zinc 500", "#52525b": "Zinc 600", "#3f3f46": "Zinc 700", "#27272a": "Zinc 800", "#18181b": "Zinc 900", "#09090b": "Zinc 950", "#f9fafb": "Gray 50", "#f3f4f6": "Gray 100", "#e5e7eb": "Gray 200", "#d1d5db": "Gray 300", "#9ca3af": "Gray 400", "#6b7280": "Gray 500", "#4b5563": "Gray 600", "#374151": "Gray 700", "#1f2937": "Gray 800", "#111827": "Gray 900", "#030712": "Gray 950", "#f5f5f5": "Neutral 100", "#e5e5e5": "Neutral 200", "#d4d4d4": "Neutral 300", "#a3a3a3": "Neutral 400", "#737373": "Neutral 500", "#525252": "Neutral 600", "#404040": "Neutral 700", "#262626": "Neutral 800", "#171717": "Neutral 900", "#0a0a0a": "Neutral 950", "#fafaf9": "Stone 50", "#f5f5f4": "Stone 100", "#e7e5e4": "Stone 200", "#d6d3d1": "Stone 300", "#a8a29e": "Stone 400", "#78716c": "Stone 500", "#57534e": "Stone 600", "#44403c": "Stone 700", "#292524": "Stone 800", "#1c1917": "Stone 900", "#0c0a09": "Stone 950", "#fef2f2": "Red 50", "#fee2e2": "Red 100", "#fecaca": "Red 200", "#fca5a5": "Red 300", "#f87171": "Red 400", "#ef4444": "Red 500", "#dc2626": "Red 600", "#b91c1c": "Red 700", "#991b1b": "Red 800", "#7f1d1d": "Red 900", "#450a0a": "Red 950", "#fff7ed": "Orange 50", "#ffedd5": "Orange 100", "#fed7aa": "Orange 200", "#fdba74": "Orange 300", "#fb923c": "Orange 400", "#f97316": "Orange 500", "#ea580c": "Orange 600", "#c2410c": "Orange 700", "#9a3412": "Orange 800", "#7c2d12": "Orange 900", "#431407": "Orange 950", "#fffbeb": "Amber 50", "#fef3c7": "Amber 100", "#fde68a": "Amber 200", "#fcd34d": "Amber 300", "#fbbf24": "Amber 400", "#f59e0b": "Amber 500", "#d97706": "Amber 600", "#b45309": "Amber 700", "#92400e": "Amber 800", "#78350f": "Amber 900", "#451a03": "Amber 950", "#fefce8": "Yellow 50", "#fef9c3": "Yellow 100", "#fef08a": "Yellow 200", "#fde047": "Yellow 300", "#facc15": "Yellow 400", "#eab308": "Yellow 500", "#ca8a04": "Yellow 600", "#a16207": "Yellow 700", "#854d0e": "Yellow 800", "#713f12": "Yellow 900", "#422006": "Yellow 950", "#f7fee7": "Lime 50", "#ecfccb": "Lime 100", "#d9f99d": "Lime 200", "#bef264": "Lime 300", "#a3e635": "Lime 400", "#84cc16": "Lime 500", "#65a30d": "Lime 600", "#4d7c0f": "Lime 700", "#3f6212": "Lime 800", "#365314": "Lime 900", "#1a2e05": "Lime 950", "#f0fdf4": "Green 50", "#dcfce7": "Green 100", "#bbf7d0": "Green 200", "#86efac": "Green 300", "#4ade80": "Green 400", "#22c55e": "Green 500", "#16a34a": "Green 600", "#15803d": "Green 700", "#166534": "Green 800", "#14532d": "Green 900", "#052e16": "Green 950", "#ecfdf5": "Emerald 50", "#d1fae5": "Emerald 100", "#a7f3d0": "Emerald 200", "#6ee7b7": "Emerald 300", "#34d399": "Emerald 400", "#10b981": "Emerald 500", "#059669": "Emerald 600", "#047857": "Emerald 700", "#065f46": "Emerald 800", "#064e3b": "Emerald 900", "#022c22": "Emerald 950", "#f0fdfa": "Teal 50", "#ccfbf1": "Teal 100", "#99f6e4": "Teal 200", "#5eead4": "Teal 300", "#2dd4bf": "Teal 400", "#14b8a6": "Teal 500", "#0d9488": "Teal 600", "#0f766e": "Teal 700", "#115e59": "Teal 800", "#134e4a": "Teal 900", "#042f2e": "Teal 950", "#ecfeff": "Cyan 50", "#cffafe": "Cyan 100", "#a5f3fc": "Cyan 200", "#67e8f9": "Cyan 300", "#22d3ee": "Cyan 400", "#06b6d4": "Cyan 500", "#0891b2": "Cyan 600", "#0e7490": "Cyan 700", "#155e75": "Cyan 800", "#164e63": "Cyan 900", "#083344": "Cyan 950", "#f0f9ff": "Sky 50", "#e0f2fe": "Sky 100", "#bae6fd": "Sky 200", "#7dd3fc": "Sky 300", "#38bdf8": "Sky 400", "#0ea5e9": "Sky 500", "#0284c7": "Sky 600", "#0369a1": "Sky 700", "#075985": "Sky 800", "#0c4a6e": "Sky 900", "#082f49": "Sky 950", "#eff6ff": "Blue 50", "#dbeafe": "Blue 100", "#bfdbfe": "Blue 200", "#93c5fd": "Blue 300", "#60a5fa": "Blue 400", "#3b82f6": "Blue 500", "#2563eb": "Blue 600", "#1d4ed8": "Blue 700", "#1e40af": "Blue 800", "#1e3a8a": "Blue 900", "#172554": "Blue 950", "#eef2ff": "Indigo 50", "#e0e7ff": "Indigo 100", "#c7d2fe": "Indigo 200", "#a5b4fc": "Indigo 300", "#818cf8": "Indigo 400", "#6366f1": "Indigo 500", "#4f46e5": "Indigo 600", "#4338ca": "Indigo 700", "#3730a3": "Indigo 800", "#312e81": "Indigo 900", "#1e1b4b": "Indigo 950", "#f5f3ff": "Violet 50", "#ede9fe": "Violet 100", "#ddd6fe": "Violet 200", "#c4b5fd": "Violet 300", "#a78bfa": "Violet 400", "#8b5cf6": "Violet 500", "#7c3aed": "Violet 600", "#6d28d9": "Violet 700", "#5b21b6": "Violet 800", "#4c1d95": "Violet 900", "#2e1065": "Violet 950", "#faf5ff": "Purple 50", "#f3e8ff": "Purple 100", "#e9d5ff": "Purple 200", "#d8b4fe": "Purple 300", "#c084fc": "Purple 400", "#a855f7": "Purple 500", "#9333ea": "Purple 600", "#7e22ce": "Purple 700", "#6b21a8": "Purple 800", "#581c87": "Purple 900", "#3b0764": "Purple 950", "#fdf4ff": "Fuchsia 50", "#fae8ff": "Fuchsia 100", "#f5d0fe": "Fuchsia 200", "#f0abfc": "Fuchsia 300", "#e879f9": "Fuchsia 400", "#d946ef": "Fuchsia 500", "#c026d3": "Fuchsia 600", "#a21caf": "Fuchsia 700", "#86198f": "Fuchsia 800", "#701a75": "Fuchsia 900", "#4a044e": "Fuchsia 950", "#fdf2f8": "Pink 50", "#fce7f3": "Pink 100", "#fbcfe8": "Pink 200", "#f9a8d4": "Pink 300", "#f472b6": "Pink 400", "#ec4899": "Pink 500", "#db2777": "Pink 600", "#be185d": "Pink 700", "#9d174d": "Pink 800", "#831843": "Pink 900", "#500724": "Pink 950", "#fff1f2": "Rose 50", "#ffe4e6": "Rose 100", "#fecdd3": "Rose 200", "#fda4af": "Rose 300", "#fb7185": "Rose 400", "#f43f5e": "Rose 500", "#e11d48": "Rose 600", "#be123c": "Rose 700", "#9f1239": "Rose 800", "#881337": "Rose 900", "#4c0519": "Rose 950" };
  const KEY_RULER = "merged-ui.ruler";
  const KEY_MEASURE = "merged-ui.measure";
  const KEY_GUIDES = "merged-ui.ruler.guides";
  const SIZE = 20;
  const load = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const save = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
    }
  };
  let rulers = load(KEY_RULER) === "on";
  let measuring = load(KEY_MEASURE) !== "off";
  let guides = [];
  try {
    const stored = JSON.parse(load(KEY_GUIDES) || "[]");
    if (Array.isArray(stored)) guides = stored.filter((g) => g && (g.axis === "x" || g.axis === "y") && Number.isFinite(g.pos)).map((g) => ({ axis: g.axis, pos: g.pos }));
  } catch {
  }
  let started = false;
  const subs = /* @__PURE__ */ new Set();
  const tell = () => subs.forEach((fn) => fn());
  const rulerOn = () => rulers;
  const measureOn = () => measuring;
  const subscribeRuler = (fn) => {
    subs.add(fn);
    return () => subs.delete(fn);
  };
  function setRuler(next) {
    if (!!next === rulers) return;
    rulers = !!next;
    save(KEY_RULER, rulers ? "on" : "off");
    if (started) {
      if (rulers) mountRulers();
      else unmountRulers();
    }
    if (!rulers) {
      guides = [];
      save(KEY_GUIDES, "[]");
    }
    tell();
  }
  function setMeasure(next) {
    if (!!next === measuring) return;
    measuring = !!next;
    save(KEY_MEASURE, measuring ? "on" : "off");
    if (started) {
      if (measuring) mountMeasure();
      else unmountMeasure();
    }
    tell();
  }
  const typing = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  const div = (cls, parent) => {
    const d = document.createElement("div");
    d.className = cls;
    parent?.appendChild(d);
    return d;
  };
  const px = (n) => `${n}px`;
  const num = (n) => String(Math.round(n * 100) / 100);
  let inkwell = null;
  const readColour = (value) => {
    const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(value || "");
    if (m) return { rgb: [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3])], a: m[4] === void 0 ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4] };
    if (!value || value === "none") return null;
    inkwell ||= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    inkwell.clearRect(0, 0, 1, 1);
    inkwell.fillStyle = "#000";
    inkwell.fillStyle = value;
    inkwell.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = inkwell.getImageData(0, 0, 1, 1).data;
    return { rgb: [r, g, b], a: Math.round(a / 255 * 100) / 100 };
  };
  const hexOf = (rgb) => "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const labOf = ([r, g, b]) => {
    const R = lin(r), G = lin(g), B = lin(b);
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  let steps = null;
  const nameOf = (rgb) => {
    const exact = NAMES[hexOf(rgb)];
    if (exact) return { name: exact, exact: true };
    steps ||= Object.entries(NAMES).map(([hex, name]) => [name, labOf([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))]);
    const me = labOf(rgb);
    let best = null, gap = Infinity;
    for (const [name, lab] of steps) {
      const d = (lab[0] - me[0]) ** 2 + (lab[1] - me[1]) ** 2 + (lab[2] - me[2]) ** 2;
      if (d < gap) {
        gap = d;
        best = name;
      }
    }
    return { name: best, exact: false };
  };
  const REPOINT = [
    [/(?<!\\):hover\b/g, ".rl-as-hover"],
    [/(?<!\\):active\b/g, ".rl-as-pressed"],
    [/(?<!\\):focus-visible\b/g, ".rl-as-focus-visible"],
    [/(?<!\\):focus-within\b/g, ".rl-as-focus-within"],
    [/(?<!\\):focus\b(?!-)/g, ".rl-as-focus"]
  ];
  const MARKS = ["rl-as-hover", "rl-as-pressed", "rl-as-focus", "rl-as-focus-visible", "rl-as-focus-within"];
  const PICTURE_LIMIT = 48;
  function statesOf(el, snap, groundOf) {
    const rules = [];
    const walk = (list) => {
      for (const r of list) {
        if (typeof r.selectorText === "string" && /:(hover|active|focus)/.test(r.selectorText)) rules.push(r);
        if (r.cssRules?.length) walk(r.cssRules);
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        walk(sheet.cssRules);
      } catch {
      }
    }
    const own = rules.map((r) => r.selectorText);
    const chain = [];
    for (let p = el; p && p.nodeType === 1; p = p.parentElement) chain.push(p);
    const hovered = Array.from(document.querySelectorAll(":hover"));
    const focused = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    const ringed = !!focused && focused.matches(":focus-visible");
    const focusChain = [];
    for (let p = focused; p && p.nodeType === 1; p = p.parentElement) focusChain.push(p);
    const pieces = [el, ...el.querySelectorAll("*")];
    const pictured = pieces.length <= PICTURE_LIMIT;
    let shape = null;
    if (pictured) {
      shape = el.cloneNode(true);
      for (const n of [shape, ...shape.querySelectorAll("*")]) for (const a of ["id", "name", "for", "autofocus", "tabindex", "href"]) n.removeAttribute(a);
    }
    const look = () => {
      if (!pictured) return { styles: null, sig: "" };
      const styles = pieces.map((n) => {
        const cs = getComputedStyle(n);
        let t = "";
        for (let k = 0; k < cs.length; k += 1) t += `${cs[k]}:${cs.getPropertyValue(cs[k])} !important;`;
        return t;
      });
      return { styles, sig: styles.join("|") };
    };
    const still = document.createElement("style");
    still.textContent = "*, *::before, *::after { transition: none !important; }";
    const wear = (list, cls, on) => {
      for (const n of list) n.classList.toggle(cls, on);
    };
    const bare = () => {
      for (const n of /* @__PURE__ */ new Set([...chain, ...hovered, ...focusChain])) n.classList.remove(...MARKS);
    };
    const canSwitchOff = "disabled" in el && !el.disabled;
    const states = [];
    const take = (name) => states.push({ name, rows: snap(el), ground: groundOf(el), ...look() });
    try {
      document.head.appendChild(still);
      rules.forEach((r, i) => {
        try {
          r.selectorText = REPOINT.reduce((t, [from, to]) => t.replace(from, to), own[i]);
        } catch {
        }
      });
      take("Default");
      wear(chain, "rl-as-hover", true);
      take("Hover");
      wear(chain, "rl-as-pressed", true);
      take("Active");
      bare();
      wear([el], "rl-as-focus", true);
      wear([el], "rl-as-focus-visible", true);
      wear(chain, "rl-as-focus-within", true);
      take("Focused");
      bare();
      if (canSwitchOff) {
        el.disabled = true;
        take("Disabled");
        el.disabled = false;
      }
      wear(hovered, "rl-as-hover", true);
      if (focused) {
        wear([focused], "rl-as-focus", true);
        wear([focused], "rl-as-focus-visible", ringed);
        wear(focusChain, "rl-as-focus-within", true);
      }
      void getComputedStyle(el).color;
    } finally {
      rules.forEach((r, i) => {
        try {
          r.selectorText = own[i];
        } catch {
        }
      });
      bare();
      if (canSwitchOff && el.disabled) el.disabled = false;
      still.remove();
    }
    return { shape, states };
  }
  let root = null;
  const ours = (el) => !!el && !!root && root.contains(el);
  function holdRoot() {
    if (!root) {
      root = div("mdt-ruler");
      root.setAttribute("data-ruler", "");
      root.setAttribute("aria-hidden", "true");
      document.body.appendChild(root);
    }
    return root;
  }
  function dropRoot() {
    if (root && !offRulers && !offMeasure) {
      root.remove();
      root = null;
    }
  }
  let offRulers = null;
  function mountRulers() {
    if (offRulers) return;
    const host = holdRoot();
    const guideLayer = div("rl-guides", host);
    const top = div("rl-bar rl-top", host);
    const left = div("rl-bar rl-left", host);
    const corner = div("rl-corner", host);
    corner.title = "Double-click to clear every guide";
    const markX = div("rl-mark", top), valX = div("rl-mark-val", top);
    const markY = div("rl-mark", left), valY = div("rl-mark-val", left);
    for (const el of [markX, valX, markY, valY]) el.style.display = "none";
    const numbers = () => {
      top.querySelectorAll(".rl-num").forEach((n) => n.remove());
      left.querySelectorAll(".rl-num").forEach((n) => n.remove());
      for (let x = 100; x < window.innerWidth; x += 100) {
        const n = div("rl-num", top);
        n.textContent = x;
        n.style.left = px(x + 3);
      }
      for (let y = 100; y < window.innerHeight; y += 100) {
        const n = div("rl-num", left);
        n.textContent = y;
        n.style.top = px(y + 3);
      }
      top.append(markX, valX);
      left.append(markY, valY);
    };
    numbers();
    const lines = /* @__PURE__ */ new Map();
    let picked = null;
    const keep = () => save(KEY_GUIDES, JSON.stringify(guides));
    const pick = (g) => {
      picked = g;
      for (const [x, el] of lines) el.classList.toggle("rl-picked", x === g);
    };
    const place = (el, g) => {
      el.style[g.axis === "y" ? "top" : "left"] = px(g.pos);
      el.firstChild.textContent = g.pos;
    };
    const drop = (g) => {
      guides = guides.filter((x) => x !== g);
      lines.get(g)?.remove();
      lines.delete(g);
      if (picked === g) picked = null;
      keep();
    };
    const drawGuide = (g) => {
      const el = div(`rl-guide rl-guide-${g.axis}`, guideLayer);
      el.appendChild(document.createElement("b"));
      place(el, g);
      lines.set(g, el);
      el.addEventListener("pointerdown", (e) => drag(e, g, el));
      el.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        e.preventDefault();
        drop(g);
      });
      for (const type of ["mousedown", "click"]) el.addEventListener(type, (e) => {
        e.stopPropagation();
        e.preventDefault();
      });
      return el;
    };
    function drag(e, g, el, holder = el) {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      pick(g);
      holder.setPointerCapture?.(e.pointerId);
      const move = (ev) => {
        g.pos = Math.round(g.axis === "y" ? ev.clientY : ev.clientX);
        place(el, g);
      };
      const end = () => {
        holder.removeEventListener("pointermove", move);
        holder.removeEventListener("pointerup", end);
        holder.removeEventListener("pointercancel", end);
        const limit = g.axis === "y" ? window.innerHeight : window.innerWidth;
        if (g.pos < SIZE || g.pos >= limit) drop(g);
        else keep();
      };
      holder.addEventListener("pointermove", move);
      holder.addEventListener("pointerup", end);
      holder.addEventListener("pointercancel", end);
    }
    const pull = (axis) => (e) => {
      if (e.button !== 0) return;
      const g = { axis, pos: Math.round(axis === "y" ? e.clientY : e.clientX) };
      guides.push(g);
      drag(e, g, drawGuide(g), e.currentTarget);
    };
    top.addEventListener("pointerdown", pull("y"));
    left.addEventListener("pointerdown", pull("x"));
    for (const el of [top, left, corner]) for (const type of ["mousedown", "click"]) el.addEventListener(type, (e) => {
      e.stopPropagation();
      e.preventDefault();
    });
    corner.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      e.preventDefault();
    });
    corner.addEventListener("dblclick", () => {
      guides = [];
      lines.clear();
      picked = null;
      guideLayer.textContent = "";
      keep();
    });
    guides.forEach(drawGuide);
    const onMove = (e) => {
      markX.style.display = valX.style.display = markY.style.display = valY.style.display = "";
      markX.style.left = px(e.clientX);
      valX.style.left = px(e.clientX + 2);
      valX.textContent = Math.round(e.clientX);
      markY.style.top = px(e.clientY);
      valY.style.top = px(e.clientY + 2);
      valY.textContent = Math.round(e.clientY);
    };
    const onKey = (e) => {
      if (!picked || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        e.stopImmediatePropagation();
        drop(picked);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        pick(null);
      }
    };
    const onPress = (e) => {
      if (picked && !ours(e.target)) pick(null);
    };
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPress, true);
    window.addEventListener("resize", numbers);
    offRulers = () => {
      window.removeEventListener("mousemove", onMove, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("resize", numbers);
      for (const el of [guideLayer, top, left, corner]) el.remove();
    };
  }
  function unmountRulers() {
    offRulers?.();
    offRulers = null;
    dropRoot();
  }
  let offMeasure = null;
  function kindCore(el) {
    const key = el && Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
    if (!key) return void 0;
    const nameOf2 = (t) => {
      if (!t || typeof t === "string") return null;
      return t.displayName || t.name || t.render && (t.render.displayName || t.render.name) || t.type && nameOf2(t.type) || null;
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
      const n = nameOf2(first && first.type);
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
          return { kind: "custom", file: short(file), by: nameOf2(by && by.type), inst: by };
        }
        const at = f._debugSource || {};
        let part = null, partInst = null;
        const chain = [];
        for (let o = host._debugOwner, n = 0; o && o !== f && n < 40; o = o._debugOwner, n += 1) chain.push(o);
        for (let i = chain.length - 1; i >= 0; i -= 1) {
          const nm = nameOf2(chain[i].type);
          if (!nm || nm.length < 3 || nm.includes("$") || nm.includes(".") || nm === nameOf2(f.type)) continue;
          if (/^(Slot|SlotClone|Primitive|Presence|Portal|Popper|PopperAnchor|PopperContent|DismissableLayer|FocusScope|Collection|CollectionSlot|RovingFocusGroup|VisuallyHidden|Fragment|Suspense)$|^RovingFocus|CollectionSlot$|^Table(Cell|Row|Head|Header|Body|Footer|Caption)?$|Provider$|Context$|Anchor$|Impl$/.test(nm)) continue;
          part = nm;
          partInst = chain[i];
          break;
        }
        return { kind: "component", name: nameOf2(f.type) || "a package part", part, file: short(file), src: { path: file, line: at.lineNumber || 0, col: at.columnNumber || 0 }, inst: partInst || f };
      }
      if (file || f !== host) seenPackage = true;
    }
    return seenPackage ? { kind: "component", name: nameOf2(host._debugOwner && host._debugOwner.type) || "a package part", file: null, inst: host._debugOwner || null } : null;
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
  function mountMeasure() {
    if (offMeasure) return;
    const measure = div("rl-measure", holdRoot());
    const flag = div("rl-held", root);
    flag.textContent = "Measuring is held. Alt + H or Esc lets go.";
    flag.hidden = true;
    let alt = false;
    let held = false;
    let frozen = false;
    let base = null;
    let lift = 0;
    let pin = null;
    let levels = [];
    const level = () => levels[levels.length - 1] || null;
    let last = null;
    let queued = 0;
    const aimed = () => {
      let el = base;
      for (let i = 0; i < lift && el?.parentElement && el.parentElement !== document.documentElement; i += 1) el = el.parentElement;
      return el;
    };
    const same = (a, b) => Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.right - b.right) < 0.5 && Math.abs(a.bottom - b.bottom) < 0.5;
    const outerOf = (el) => {
      const r = el.getBoundingClientRect();
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (!same(p.getBoundingClientRect(), r)) return p;
      }
      return null;
    };
    const childrenOf = (el) => {
      for (let n = el, depth = 0; n && depth < 12; depth += 1) {
        if (n instanceof SVGElement) return [];
        const kids = [...n.children].filter((c) => !ours(c) && seen(c));
        if (kids.length === 1 && same(kids[0].getBoundingClientRect(), n.getBoundingClientRect())) {
          n = kids[0];
          continue;
        }
        return kids;
      }
      return [];
    };
    let taken = [];
    let cardBox = null;
    let anchor = null;
    let travel = 0;
    const clash = (r) => taken.some((t) => r.left < t.right + 2 && r.right > t.left - 2 && r.top < t.bottom + 2 && r.bottom > t.top - 2);
    const box = (r, kind) => {
      const b = div(`rl-box rl-box-${kind}`, measure);
      b.style.left = px(r.left);
      b.style.top = px(r.top);
      b.style.width = px(r.width);
      b.style.height = px(r.height);
    };
    const chip = (text, spots, size) => {
      const c = div(size ? "rl-chip rl-chip-size" : "rl-chip", measure);
      c.textContent = text;
      let r = null;
      for (const [x, y, shift] of spots) {
        c.style.left = px(x);
        c.style.top = px(y);
        c.style.transform = shift;
        r = c.getBoundingClientRect();
        if (r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight && !clash(r)) break;
      }
      taken.push(r);
      return c;
    };
    const line = (x, y, w, h) => {
      const l = div("rl-line", measure);
      l.style.left = px(x);
      l.style.top = px(y);
      l.style.width = px(w);
      l.style.height = px(h);
      taken.push({ left: x, top: y, right: x + w, bottom: y + h, thin: true });
    };
    const MID = "translate(-50%, -50%)";
    const across = (x1, x2, y, to, out = 0) => {
      const d = x2 - x1;
      if (d < 0.01) return;
      const text = num(d), half = text.length * 3.6 + 8, mid = (x1 + x2) / 2;
      const beyond = out < 0 ? [x1 - half, y, MID] : [x2 + half, y, MID];
      const over = [[mid, y - 13, MID], [mid, y + 13, MID], [mid, y - 33, MID], [mid, y + 33, MID]];
      line(x1, y, d, 1);
      chip(text, out && d < 30 ? [beyond, ...over] : [...over, beyond]);
      if (to) {
        const edge = y < to.top ? to.top : to.bottom;
        const lead = div("rl-dash-v", measure);
        lead.style.left = px(to.x);
        lead.style.top = px(Math.min(y, edge));
        lead.style.height = px(Math.abs(edge - y));
      }
    };
    const down = (y1, y2, x, to, out = 0) => {
      const d = y2 - y1;
      if (d < 0.01) return;
      const text = num(d), half = text.length * 3.6 + 8, mid = (y1 + y2) / 2;
      const beyond = out < 0 ? [x, y1 - 13, MID] : [x, y2 + 13, MID];
      const beside = [[x + half + 3, mid, MID], [x - half - 3, mid, MID], [x + half + 3, mid + 20, MID], [x + half + 3, mid - 20, MID]];
      line(x, y1, 1, d);
      chip(text, out && d < 22 ? [beyond, ...beside] : [...beside, beyond]);
      if (to) {
        const edge = x < to.left ? to.left : to.right;
        const lead = div("rl-dash-h", measure);
        lead.style.top = px(to.y);
        lead.style.left = px(Math.min(x, edge));
        lead.style.width = px(Math.abs(edge - x));
      }
    };
    const between = (A, B) => {
      const overY = Math.min(A.bottom, B.bottom) > Math.max(A.top, B.top);
      const overX = Math.min(A.right, B.right) > Math.max(A.left, B.left);
      const y = overY ? (Math.max(A.top, B.top) + Math.min(A.bottom, B.bottom)) / 2 : (A.top + A.bottom) / 2;
      const x = overX ? (Math.max(A.left, B.left) + Math.min(A.right, B.right)) / 2 : (A.left + A.right) / 2;
      if (B.left >= A.right) across(A.right, B.left, y, overY ? null : { x: B.left, top: B.top, bottom: B.bottom });
      else if (B.right <= A.left) across(B.right, A.left, y, overY ? null : { x: B.right, top: B.top, bottom: B.bottom });
      else if (overY) {
        across(Math.min(A.left, B.left), Math.max(A.left, B.left), y, null, -1);
        across(Math.min(A.right, B.right), Math.max(A.right, B.right), y, null, 1);
      }
      if (B.top >= A.bottom) down(A.bottom, B.top, x, overX ? null : { y: B.top, left: B.left, right: B.right });
      else if (B.bottom <= A.top) down(B.bottom, A.top, x, overX ? null : { y: B.bottom, left: B.left, right: B.right });
      else if (overX) {
        down(Math.min(A.top, B.top), Math.max(A.top, B.top), x, null, -1);
        down(Math.min(A.bottom, B.bottom), Math.max(A.bottom, B.bottom), x, null, 1);
      }
    };
    const sized = (r) => {
      const text = `${num(r.width)} × ${num(r.height)}`, half = text.length * 3.4 + 8, cx = (r.left + r.right) / 2;
      chip(text, [
        [cx, r.bottom + 14, MID],
        [cx, r.top - 14, MID],
        [r.left + half, r.bottom + 14, MID],
        [r.right - half, r.bottom + 14, MID],
        [r.left + half, r.top - 14, MID],
        [r.right - half, r.top - 14, MID],
        [r.left - half - 6, r.bottom + 14, MID],
        [r.right + half + 6, r.bottom + 14, MID],
        [cx, r.bottom + 36, MID],
        [cx, r.bottom + 58, MID],
        [cx, r.top - 36, MID]
      ], true);
    };
    const CORNERS = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];
    const cornersOf = (cs) => CORNERS.map((c) => cs[`border${c}Radius`] || "0px");
    const square = (four) => four.every((c) => !(parseFloat(c) > 0));
    const roundOf = (el, cs) => {
      let corners = cornersOf(cs), behind = false;
      const own = readColour(cs.backgroundColor);
      if (square(corners) && !(own && own.a > 0) && (!cs.backgroundImage || cs.backgroundImage === "none")) {
        const box2 = el.getBoundingClientRect();
        for (let p = el.parentElement; p; p = p.parentElement) {
          const ps = getComputedStyle(p), under = readColour(ps.backgroundColor);
          if (!(under && under.a > 0)) continue;
          const r = p.getBoundingClientRect(), theirs = cornersOf(ps);
          if (!square(theirs) && ["left", "top", "right", "bottom"].every((s) => Math.abs(r[s] - box2[s]) <= 2)) {
            corners = theirs;
            behind = true;
          }
          break;
        }
      }
      const word = (c) => {
        const h = c.split(" ")[0], n = parseFloat(h) || 0;
        if (h.endsWith("%")) return n >= 50 ? "Full" : `${num(n)}%`;
        return n >= 1e3 ? "Full" : num(n);
      };
      const words = corners.map(word);
      const text = words.every((w) => w === words[0]) ? words[0] : words.join("  ");
      return { corners, text: behind ? `${text} | from behind` : text };
    };
    const snap = (el) => {
      const cs = getComputedStyle(el), out = [];
      if (el instanceof SVGElement) {
        const stroke = readColour(cs.stroke), fill2 = readColour(cs.fill);
        if (stroke && stroke.a > 0) out.push(["Stroke", stroke]);
        if (fill2 && fill2.a > 0) out.push(["Fill", fill2]);
        return out;
      }
      const round = roundOf(el, cs);
      out.round = round.corners;
      out.push(["Radius", round.text]);
      const text = readColour(cs.color);
      if (text) out.push(["Text", text]);
      const fill = readColour(cs.backgroundColor);
      if (fill && fill.a > 0) out.push(["Fill", fill]);
      else if (cs.backgroundImage && cs.backgroundImage !== "none") out.push(["Fill", "Gradient or image"]);
      else {
        let seen2 = null;
        for (let p = el.parentElement; p && !seen2; p = p.parentElement) {
          const under = readColour(getComputedStyle(p).backgroundColor);
          if (under && under.a > 0) seen2 = { ...under, behind: true };
        }
        out.push(["Fill", seen2 || "See-through"]);
      }
      const side2 = ["Top", "Right", "Bottom", "Left"].find((s) => parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== "none");
      const edge = side2 && readColour(cs[`border${side2}Color`]);
      if (edge && edge.a > 0) out.push(["Edge", edge]);
      const outline = parseFloat(cs.outlineWidth) > 0 && cs.outlineStyle !== "none" && readColour(cs.outlineColor);
      if (outline && outline.a > 0) out.push(["Outline", outline]);
      const glow = cs.boxShadow && cs.boxShadow !== "none" && readColour((/rgba?\([^)]+\)|color\([^)]+\)/.exec(cs.boxShadow) || [])[0]);
      if (glow && glow.a > 0) out.push(["Shadow", glow]);
      if (+cs.opacity < 1) out.push(["Opacity", `${Math.round(+cs.opacity * 100)}%`]);
      return out;
    };
    const groundOf = (el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const c = readColour(getComputedStyle(p).backgroundColor);
        if (c && c.a > 0) return `rgb(${c.rgb.join(" ")})`;
      }
      return getComputedStyle(document.documentElement).backgroundColor;
    };
    const same2 = (a, b) => typeof a === "string" || typeof b === "string" ? a === b : !!a && !!b && a.a === b.a && !a.behind === !b.behind && a.rgb.join() === b.rgb.join();
    let known = /* @__PURE__ */ new WeakMap();
    let resting = 0, restingOn = null;
    let tab = 0, tabOn = null;
    let stage = null;
    const stageOf = (el, read, A) => {
      if (stage && stage.el === el && stage.tab === tab && stage.read === read) return stage.node;
      const st = read.states[tab];
      const node = document.createElement("div");
      node.className = "rl-stage";
      node.inert = true;
      if (!read.shape || !st.styles) div("rl-stage-note", node).textContent = "Too many pieces to preview. Pick a smaller part.";
      else {
        const copy = read.shape.cloneNode(true);
        [copy, ...copy.querySelectorAll("*")].forEach((n, i) => n.setAttribute("style", (st.styles[i] || "") + "transition:none !important;animation:none !important;"));
        copy.style.cssText += "position:relative !important;inset:auto !important;margin:0 !important;transform:none !important;flex:none !important;float:none !important;";
        const k = Math.max(A.width, A.height) < 40 ? 2 : Math.min(1, 288 / Math.max(1, A.width), 132 / Math.max(1, A.height));
        const frame = div("rl-stage-frame", node);
        frame.style.width = px(A.width * k);
        frame.style.height = px(A.height * k);
        frame.style.background = st.ground;
        if (st.rows.round) CORNERS.forEach((c, i) => {
          frame.style[`border${c}Radius`] = st.rows.round[i].replace(/([\d.]+)px/g, (m, n) => px(n * k));
        });
        copy.style.cssText += `transform:scale(${k}) !important;transform-origin:0 0 !important;`;
        frame.appendChild(copy);
        if (k !== 1) div("rl-stage-scale", node).textContent = k > 1 ? "shown at 2×" : `shown at ${Math.round(k * 100)}%`;
      }
      stage = { el, tab, read, node };
      return node;
    };
    const differs = (a, b) => a.styles && b.styles ? a.sig !== b.sig : JSON.stringify(a.rows) !== JSON.stringify(b.rows);
    const shownOf = (read) => read.states.map((s, i) => i).filter((i) => i === 0 || differs(read.states[0], read.states[i]));
    const readout = (el, A, B) => {
      if (tabOn !== el) {
        tab = 0;
        tabOn = el;
        anchor = last ? { ...last } : null;
      }
      let read = known.get(el);
      if (read === void 0 && el === pin) {
        try {
          read = statesOf(el, snap, groundOf);
        } catch {
          read = null;
        }
        known.set(el, read);
      } else if (read === void 0 && restingOn !== el) {
        clearTimeout(resting);
        restingOn = el;
        resting = setTimeout(() => {
          restingOn = null;
          if (!el.isConnected || !alt && !frozen || (pin || aimed()) !== el) return;
          try {
            known.set(el, statesOf(el, snap, groundOf));
          } catch {
            known.set(el, null);
          }
          redraw();
        }, 140);
      }
      const live = el === pin || !!read;
      const card = div(live ? "rl-card rl-card-live" : "rl-card", measure);
      const kind = kindOf(el);
      if (kind) {
        const tag = div(`rl-kind rl-kind-${kind.kind}`, card);
        div("rl-kind-word", tag).textContent = kind.kind === "component" ? "Component" : "Custom";
        div("rl-kind-name", tag).textContent = kind.kind === "component" ? kind.part || kind.name : `written in ${kind.file}`;
        if (kind.kind === "component" && kind.part) div("rl-kind-where", tag).textContent = `drawn inside ${kind.name}${kind.file ? `, placed in ${kind.file}` : ""}`;
        else if (kind.kind === "component" && kind.file) div("rl-kind-where", tag).textContent = `placed in ${kind.file}`;
        else if (kind.kind === "custom" && kind.by) div("rl-kind-where", tag).textContent = kind.by;
      }
      const old = document.documentElement.getAttribute("data-palette") === "old";
      if (read && !shownOf(read).includes(tab)) tab = 0;
      if (read) {
        card.classList.add("rl-card-full");
        card.appendChild(stageOf(el, read, A));
        const shown = shownOf(read);
        if (shown.length > 1) {
          const tabs = div("rl-tabs", card);
          for (const i of shown) {
            const t = div("rl-tab", tabs);
            t.textContent = read.states[i].name;
            t.dataset.tab = i;
            if (i === tab) t.classList.add("rl-tab-on");
          }
          if (el !== pin) div("rl-hint", card).textContent = "Move onto this card, or press ← →, to switch states";
        }
      }
      if (el === pin) {
        const lv = level();
        if (lv) div("rl-hint rl-hint-kids", card).textContent = `Part ${lv.at + 1} of ${lv.kids.length} inside · ← → moves · Enter goes in · Shift + Enter goes out`;
        else {
          const n = childrenOf(el).length, up = outerOf(el), out = up && up !== document.body && up !== document.documentElement;
          const say = [n ? `Enter selects the ${n} part${n === 1 ? "" : "s"} inside` : "", out ? "Shift + Enter selects the part around it" : ""].filter(Boolean).join(" · ");
          if (say) div("rl-hint rl-hint-kids", card).textContent = say;
        }
      }
      const rows = read ? read.states[tab].rows : snap(el);
      const first = read ? read.states[0].rows : rows;
      const line2 = (label, value, changed) => {
        const r = div("rl-row", card);
        const k = div("rl-k", r);
        k.textContent = label;
        if (changed) {
          k.classList.add("rl-k-changed");
          k.title = "Different from Default";
        }
        if (typeof value === "string") {
          const [main, note] = value.split(" | "), plain = div("rl-plain", r);
          plain.textContent = main;
          if (note) div("rl-near", plain).textContent = note;
        } else {
          div("rl-sw", r).style.background = `rgb(${value.rgb.join(" ")} / ${value.a})`;
          const { name, exact } = nameOf(value.rgb);
          const hex = hexOf(value.rgb).toUpperCase(), part = value.a < 1 ? ` · ${Math.round(value.a * 100)}%` : "";
          const n = div("rl-n", r);
          if (exact) n.textContent = name + part;
          else if (old) n.textContent = `≈ ${name}${part}`;
          else {
            n.classList.add("rl-off");
            n.textContent = "Off palette" + part;
            div("rl-near", n).textContent = `near ${name}`;
          }
          if (value.behind) div("rl-near", n).textContent = "from behind";
          div("rl-hex", r).textContent = hex;
          r.dataset.copy = `${exact ? name : `near ${name}`}${part} ${hex}`;
        }
      };
      line2("Size", `${num(A.width)} × ${num(A.height)}`);
      const pad = padText(el);
      if (pad) line2("Padding", pad);
      for (const [label, value] of rows) {
        const was = first.find(([k]) => k === label);
        line2(label, value, tab > 0 && !(was && same2(was[1], value)));
      }
      const w = card.offsetWidth, h = card.offsetHeight, W = window.innerWidth, H = window.innerHeight;
      const cx = (A.left + A.right) / 2, cy = (A.top + A.bottom) / 2;
      const over = (r, o, m = 0) => r.left < o.right + m && r.right > o.left - m && r.top < o.bottom + m && r.bottom > o.top - m;
      const gapTo = (r, o) => Math.hypot(Math.max(0, r.left - o.right, o.left - r.right), Math.max(0, r.top - o.bottom, o.top - r.bottom));
      const at0 = anchor || { x: cx, y: cy };
      const spots = [];
      const add = (x0, y0) => {
        const x = Math.min(Math.max(x0, 24), W - 6 - w), y = Math.min(Math.max(y0, 24), H - 6 - h);
        const r = { left: x, top: y, right: x + w, bottom: y + h };
        if (over(r, A, 6) || B && over(r, B, 4) || taken.some((t) => !t.thin && over(r, t, 3))) return;
        const lines = taken.some((t) => t.thin && over(r, t, 2));
        spots.push({ r, cost: gapTo(r, A) + (lines ? 10 : 0) + 0.12 * gapTo(r, { left: at0.x, right: at0.x, top: at0.y, bottom: at0.y }) });
      };
      for (const g of [8, 14, 22, 32, 44, 60, 80, 104, 132, 164, 200]) {
        for (const y of [A.top, cy - h / 2, A.bottom - h, at0.y - h / 2, at0.y - 28]) {
          add(A.right + g, y);
          add(A.left - w - g, y);
        }
        for (const x of [A.left, cx - w / 2, A.right - w, at0.x - w / 2, at0.x - 28]) {
          add(x, A.bottom + g);
          add(x, A.top - h - g);
        }
        add(A.right + g, A.bottom + g);
        add(A.right + g, A.top - h - g);
        add(A.left - w - g, A.bottom + g);
        add(A.left - w - g, A.top - h - g);
      }
      spots.sort((a, b) => a.cost - b.cost);
      const at = spots.length ? [spots[0].r.left, spots[0].r.top] : [W - w - 28, 28];
      card.style.left = px(at[0]);
      card.style.top = px(at[1]);
      taken.push({ left: at[0], top: at[1], right: at[0] + w, bottom: at[1] + h });
      cardBox = { left: at[0], top: at[1], right: at[0] + w, bottom: at[1] + h };
    };
    measure.addEventListener("click", (e) => {
      const t = e.target.closest?.("[data-tab]");
      if (t) {
        e.preventDefault();
        e.stopPropagation();
        if (!pin) {
          const el = aimed();
          if (!el) return;
          pin = el;
          tabOn = el;
        }
        tab = +t.dataset.tab;
        redraw();
        return;
      }
      if (!pin) return;
      const r = e.target.closest?.(".rl-row[data-copy]");
      if (!r) return;
      e.preventDefault();
      e.stopPropagation();
      navigator.clipboard?.writeText(r.dataset.copy).then(() => {
        const h = r.querySelector(".rl-hex");
        if (!h || h.dataset.was) return;
        h.dataset.was = h.textContent;
        h.textContent = "Copied";
        setTimeout(() => {
          h.textContent = h.dataset.was;
          delete h.dataset.was;
        }, 2e3);
      }, () => {
      });
    });
    const padsOf = (el) => {
      if (el instanceof SVGElement) return null;
      const cs = getComputedStyle(el);
      const p = ["Top", "Right", "Bottom", "Left"].map((s) => parseFloat(cs[`padding${s}`]) || 0);
      const b = ["Top", "Right", "Bottom", "Left"].map((s) => parseFloat(cs[`border${s}Width`]) || 0);
      return p.some((v) => v > 0) ? { p, b } : null;
    };
    const padding = (el, A) => {
      const pads = padsOf(el);
      if (!pads) return;
      const [pt, pr, pb, pl] = pads.p, [bt, br, bb, bl] = pads.b;
      const L = A.left + bl, T = A.top + bt, R = A.right - br, B = A.bottom - bb;
      const band = (x, y, w, h) => {
        if (w < 0.5 || h < 0.5) return;
        const d = div("rl-pad", measure);
        d.style.left = px(x);
        d.style.top = px(y);
        d.style.width = px(w);
        d.style.height = px(h);
      };
      band(L, T, R - L, pt);
      band(L, B - pb, R - L, pb);
      band(L, T + pt, pl, B - T - pt - pb);
      band(R - pr, T + pt, pr, B - T - pt - pb);
      const cx = (L + R) / 2, cy = (T + B) / 2, green = (c) => c.classList.add("rl-chip-pad");
      if (pt > 0) green(chip(num(pt), [[cx, T + pt / 2, MID], [cx - 28, T + pt / 2, MID], [cx, T - 12, MID]]));
      if (pb > 0) green(chip(num(pb), [[cx, B - pb / 2, MID], [cx + 28, B - pb / 2, MID], [cx, B + 12, MID]]));
      if (pl > 0) green(chip(num(pl), [[L + pl / 2, cy, MID], [L + pl / 2, cy - 14, MID], [L - 16, cy, MID]]));
      if (pr > 0) green(chip(num(pr), [[R - pr / 2, cy, MID], [R - pr / 2, cy + 14, MID], [R + 16, cy, MID]]));
    };
    const padText = (el) => {
      const pads = padsOf(el);
      if (!pads) return null;
      const [t, r, b, l] = pads.p.map(num);
      if (t === r && r === b && b === l) return t;
      if (t === b && l === r) return `${t} · ${r} | top and bottom · left and right`;
      return `${t} · ${r} · ${b} · ${l} | top · right · bottom · left`;
    };
    const inside = (el, A) => {
      const outer = outerOf(el);
      if (!outer) return;
      const B = outer.getBoundingClientRect();
      box(B, "outer");
      between(A, B);
    };
    const draw = () => {
      queued = 0;
      measure.textContent = "";
      taken = [];
      cardBox = null;
      if (!alt && !frozen) return;
      if (pin && !pin.isConnected) {
        pin = null;
        levels = [];
        if (!alt) {
          frozen = false;
          return;
        }
      }
      const hover = aimed();
      if (pin) {
        const A = pin.getBoundingClientRect();
        let B = null;
        if (hover && hover !== pin && hover.isConnected) {
          B = hover.getBoundingClientRect();
          box(B, "hover");
          between(A, B);
        } else {
          padding(pin, A);
          inside(pin, A);
        }
        const lv = level();
        if (lv) {
          for (const k of lv.kids) if (k !== pin && k.isConnected) box(k.getBoundingClientRect(), "kid");
        }
        box(A, "pin");
        sized(A);
        readout(pin, A, B);
      } else if (hover && hover.isConnected) {
        const A = hover.getBoundingClientRect();
        padding(hover, A);
        inside(hover, A);
        box(A, "pin");
        sized(A);
        readout(hover, A, null);
      }
    };
    const redraw = () => {
      if (!queued) queued = requestAnimationFrame(draw);
    };
    const seen = (n) => {
      const r = n.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      const cs = getComputedStyle(n);
      return cs.visibility === "hidden" || +cs.opacity === 0 || cs.display === "none" ? null : r;
    };
    const deepest = (el, x, y) => {
      for (let n = el, depth = 0; n && depth < 40; depth += 1) {
        if (n instanceof SVGElement) return n.ownerSVGElement && !(n.parentElement instanceof SVGElement) ? n : n.closest("svg") || n;
        let next = null;
        for (let i = n.children.length - 1; i >= 0 && !next; i -= 1) {
          const c = n.children[i], r = !ours(c) && seen(c);
          if (r && x >= r.left && x < r.right && y >= r.top && y < r.bottom) next = c;
        }
        if (!next) return n;
        n = next;
      }
      return el;
    };
    const passed = (hit, x, y) => {
      const hr = hit.getBoundingClientRect(), hitArea = hr.width * hr.height;
      let best = null, area = Infinity;
      for (let a = hit.parentElement, up = 0; a && up < 3 && !best; a = a.parentElement, up += 1) {
        const all = a.getElementsByTagName("*");
        if (all.length > 400) break;
        for (const c of all) {
          if (c === hit || c.contains(hit) || hit.contains(c) || ours(c)) continue;
          if (getComputedStyle(c).pointerEvents !== "none") continue;
          const r = seen(c);
          if (!r || x < r.left || x >= r.right || y < r.top || y >= r.bottom) continue;
          const k = r.width * r.height;
          if (k < area && k < hitArea) {
            best = c;
            area = k;
          }
        }
      }
      return best;
    };
    let map = null, mapQueued = 0, mapBoxes = [], lit = null, mapQuery = "", found = null;
    let tree = null, mapPos = null, mapMin = false, mapHide = false, justDragged = false;
    const openPaths = /* @__PURE__ */ new Set();
    const mapLayer = div("rl-map", measure.parentElement);
    const scanPage = () => {
      let list = [];
      try {
        list = scanKinds();
      } catch {
        list = [];
      }
      if (list.length) return list;
      try {
        const html = document.documentElement;
        html.removeAttribute("data-rl-kinds");
        document.dispatchEvent(new CustomEvent("rl-kinds-scan"));
        const said = html.getAttribute("data-rl-kinds");
        html.removeAttribute("data-rl-kinds");
        return said ? JSON.parse(said) : [];
      } catch {
        return [];
      }
    };
    const named = /* @__PURE__ */ new Map();
    const light = (name) => {
      lit = name;
      for (const b of mapBoxes) b.el.classList.toggle("rl-map-dim", name ? b.name !== name : !!found && !found.has(b.name));
    };
    const SVG = {
      open: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4l4 4-4 4"/></svg>',
      eye: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
      eyeOff: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.7 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/></svg>',
      fold: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></svg>',
      unfold: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>'
    };
    const renderRows = () => {
      const rows = mapLayer.querySelector(".rl-map-rows");
      if (!rows || !tree) return;
      const top = rows.scrollTop;
      rows.textContent = "";
      const q = mapQuery.trim().toLowerCase();
      found = q ? /* @__PURE__ */ new Set() : null;
      const hits = (n) => !q || n.find.includes(q);
      const under = (n) => [...n.kids.values()].some((k) => hits(k) || under(k));
      const sorted = (m) => [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
      let shown = 0;
      const put = (n, into, level2) => {
        const self = hits(n), inner = q ? under(n) : false;
        if (q && !self && !inner) return;
        shown += 1;
        if (self && found) found.add(n.name);
        const r = div(`rl-map-row rl-map-${map} rl-map-d${Math.min(3, level2)}`, into);
        r.style.paddingLeft = px(6 + (level2 - 1) * 16);
        r.dataset.name = n.name;
        const open = inner || openPaths.has(n.path);
        const nm = div("rl-map-name", r);
        const arrow = div(n.kids.size ? "rl-map-arrow" : "rl-map-arrow rl-map-arrow-none", nm);
        if (n.kids.size) {
          arrow.innerHTML = SVG.open;
          if (open) arrow.classList.add("rl-map-arrow-open");
        }
        div("rl-map-dot", nm);
        nm.append(n.name);
        div("rl-map-count", r).textContent = String(n.n);
        const files = [...n.files].slice(0, 3).join(", ") + (n.files.size > 3 ? ` +${n.files.size - 3}` : "");
        const bits = [];
        if (n.kids.size) bits.push(`${n.kids.size} inside`);
        if (n.files.size) bits.push((map === "component" ? "placed in " : "written in ") + files);
        if (bits.length) div("rl-map-file", r).textContent = bits.join(" · ");
        r.addEventListener("mouseenter", () => light(n.name));
        r.addEventListener("mouseleave", () => light(null));
        if (n.kids.size) r.addEventListener("click", () => {
          if (justDragged) return;
          if (openPaths.has(n.path)) openPaths.delete(n.path);
          else openPaths.add(n.path);
          renderRows();
        });
        if (open) {
          const box2 = div("rl-map-kids", into);
          for (const k of sorted(n.kids)) put(k, box2, level2 + 1);
        }
      };
      for (const n of sorted(tree.kids)) put(n, rows, 1);
      if (!shown) div("rl-map-none", rows).textContent = q ? "Nothing on this page matches" : "Nothing listed";
      rows.scrollTop = top;
      light(lit);
    };
    const filterRows = renderRows;
    const place = (panel) => {
      if (!mapPos) return;
      const w = panel.offsetWidth, h = panel.offsetHeight;
      mapPos.left = Math.max(8, Math.min(window.innerWidth - w - 8, mapPos.left));
      mapPos.top = Math.max(8, Math.min(window.innerHeight - Math.min(h, 60) - 8, mapPos.top));
      panel.style.left = px(mapPos.left);
      panel.style.top = px(mapPos.top);
      panel.style.right = "auto";
    };
    const dragFrom = (panel) => {
      panel.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || e.altKey || e.target.closest("input, button")) return;
        const box2 = panel.getBoundingClientRect();
        const sx = e.clientX, sy = e.clientY;
        let moved = false;
        const move = (ev) => {
          if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
          if (!moved) {
            moved = true;
            panel.classList.add("rl-map-dragging");
          }
          ev.preventDefault();
          mapPos = { left: box2.left + ev.clientX - sx, top: box2.top + ev.clientY - sy };
          place(panel);
        };
        const up = () => {
          window.removeEventListener("pointermove", move, true);
          window.removeEventListener("pointerup", up, true);
          panel.classList.remove("rl-map-dragging");
          if (moved) {
            justDragged = true;
            setTimeout(() => {
              justDragged = false;
            }, 0);
          }
        };
        window.addEventListener("pointermove", move, true);
        window.addEventListener("pointerup", up, true);
      });
    };
    const drawMap = () => {
      mapQueued = 0;
      const wasMap = mapLayer.dataset.map, wasTop = mapLayer.querySelector(".rl-map-rows")?.scrollTop || 0;
      const typing2 = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("rl-map-search") ? document.activeElement : null;
      const caret = typing2 ? [typing2.selectionStart, typing2.selectionEnd] : null;
      mapLayer.textContent = "";
      mapBoxes = [];
      tree = null;
      if (!map) return;
      const list = scanPage().filter((g) => g.kind === map);
      for (const g of list) {
        const at = g.src && g.src.line ? `${g.src.path}:${g.src.line}:${g.src.col}` : null;
        if (at && named.has(at)) {
          if (g.within) g.within = named.get(at) || g.within;
          else g.name = named.get(at) || g.name;
        } else if (at) {
          named.set(at, null);
          const k = { kind: "component", name: g.within || g.name, src: g.src };
          textOf(g.src.path).then((text) => {
            const row = text && text.split(/\r?\n/)[g.src.line - 1];
            const m = row && /<\s*([A-Za-z_$][\w$.]*)/.exec(row.slice(Math.max(0, g.src.col - 2)));
            if (m) {
              named.set(at, m[1]);
              if (m[1] !== k.name && map) queueMap();
            }
          }, () => {
          });
        }
      }
      const byId = new Map(list.map((g) => [g.id, g]));
      const chainOf = (g) => {
        const c = [], seen2 = /* @__PURE__ */ new Set();
        for (let p = g; p && !seen2.has(p); p = p.parent != null ? byId.get(p.parent) : null) {
          seen2.add(p);
          c.unshift(p.name);
        }
        return c;
      };
      tree = { kids: /* @__PURE__ */ new Map() };
      const nodeAt = (into, name, path) => {
        let n = into.kids.get(name);
        if (!n) {
          n = { name, path, n: 0, files: /* @__PURE__ */ new Set(), kids: /* @__PURE__ */ new Map(), find: "" };
          into.kids.set(name, n);
        }
        return n;
      };
      const levelOf = /* @__PURE__ */ new Map();
      for (const g of list) {
        const chain = chainOf(g);
        levelOf.set(g, Math.min(3, chain.length));
        let at = tree, path = "";
        for (const name of chain) {
          path += "/" + name;
          at = nodeAt(at, name, path);
        }
        at.n += 1;
        if (g.file) at.files.add(g.file);
        at.find = [at.name, ...at.files, g.within || ""].join(" ").toLowerCase();
      }
      const W = window.innerWidth, H = window.innerHeight;
      let drawn = 0;
      const lv = (g) => levelOf.get(g) || 1;
      if (!mapHide) for (const g of [...list].sort((a, b) => lv(a) - lv(b))) for (const r of g.rects) {
        if (drawn >= 600 || r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) continue;
        const big = (r.right - r.left) * (r.bottom - r.top) > 0.25 * W * H;
        const b = div(`rl-map-box rl-map-${map} rl-map-d${lv(g)}${big ? " rl-map-big" : ""}`, mapLayer);
        b.style.left = px(r.left);
        b.style.top = px(r.top);
        b.style.width = px(r.right - r.left);
        b.style.height = px(r.bottom - r.top);
        if (r.right - r.left >= 36) div(r.top < 16 ? "rl-map-label rl-map-label-in" : "rl-map-label", b).textContent = g.name;
        mapBoxes.push({ el: b, name: g.name });
        drawn += 1;
      }
      const kindsN = new Set(list.map((g) => g.name)).size;
      const panel = div(`rl-map-panel rl-map-panel-${map}${mapMin ? " rl-map-min" : ""}`, mapLayer);
      const head = div("rl-map-head", panel);
      div("rl-map-title", head).textContent = map === "component" ? "Components on this page" : "Custom parts on this page";
      const tool = (svg, label, on) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "rl-map-tool";
        b.innerHTML = svg;
        b.title = label;
        b.setAttribute("aria-label", label);
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          on();
        });
        head.appendChild(b);
      };
      tool(mapHide ? SVG.eyeOff : SVG.eye, mapHide ? "Show the outlines" : "Hide the outlines", () => {
        mapHide = !mapHide;
        drawMap();
      });
      tool(mapMin ? SVG.unfold : SVG.fold, mapMin ? "Show the list" : "Hide the list", () => {
        mapMin = !mapMin;
        drawMap();
      });
      div("rl-map-sub", panel).textContent = list.length ? `${kindsN} kind${kindsN === 1 ? "" : "s"}, ${list.length} placed · drag the card anywhere · ${map === "component" ? "Alt + C" : "Alt + X"} or Esc closes` : map === "component" ? "No components found. This page tells nothing about where its parts come from." : "No custom parts found. This page tells nothing about where its parts come from.";
      if (list.length) {
        const key = div(`rl-map-key rl-map-${map}`, panel);
        for (const [d, word] of [[1, "On the page"], [2, "Inside another"], [3, "Two levels in"]]) {
          const k = div(`rl-map-key-item rl-map-${map} rl-map-d${d}`, key);
          div("rl-map-dot", k);
          k.append(word);
        }
      }
      let search = null;
      if (list.length) {
        search = document.createElement("input");
        search.type = "search";
        search.className = "rl-map-search";
        search.placeholder = "Search names or files";
        search.setAttribute("aria-label", "Search the parts on this page");
        search.spellcheck = false;
        search.autocomplete = "off";
        search.value = mapQuery;
        search.addEventListener("input", () => {
          mapQuery = search.value;
          renderRows();
        });
        for (const t of ["keydown", "keyup", "keypress"]) search.addEventListener(t, (e) => {
          if (!e.altKey && e.key !== "Escape") e.stopPropagation();
        });
        panel.appendChild(search);
      }
      const rows = div("rl-map-rows", panel);
      mapLayer.dataset.map = map;
      renderRows();
      if (wasMap === map) {
        rows.scrollTop = wasTop;
        light(lit);
      }
      place(panel);
      dragFrom(panel);
      if (search && !mapMin && (typing2 || wasMap !== map)) {
        search.focus({ preventScroll: true });
        if (caret) search.setSelectionRange(caret[0], caret[1]);
      }
    };
    const queueMap = (e) => {
      if (e && e.target && e.target.nodeType === 1 && e.target.closest(".mdt-ruler")) return;
      if (map && !mapQueued) mapQueued = requestAnimationFrame(drawMap);
    };
    const kinds = /* @__PURE__ */ new WeakMap();
    const texts = /* @__PURE__ */ new Map();
    const textOf = (file) => {
      if (!texts.has(file)) {
        const tail = file.includes("/src/") ? "/src/" + file.split("/src/").slice(1).join("/src/") : null;
        const tries = [`/@fs/${file.replace(/^\/+/, "")}?raw`, tail && `${tail}?raw`].filter(Boolean);
        texts.set(file, (async () => {
          for (const u of tries) {
            try {
              const r = await fetch(encodeURI(u));
              if (!r.ok) continue;
              const body = await r.text();
              const m = /^export default ("(?:[^"\\]|\\.)*")/.exec(body);
              if (m) return JSON.parse(m[1]);
            } catch {
            }
          }
          return null;
        })());
      }
      return texts.get(file);
    };
    const nameFromSource = (k) => {
      if (!k || k.kind !== "component" || !k.src || !k.src.line || k.named) return;
      k.named = true;
      textOf(k.src.path).then((text) => {
        const row = text && text.split(/\r?\n/)[k.src.line - 1];
        const m = row && /<\s*([A-Za-z_$][\w$.]*)/.exec(row.slice(Math.max(0, k.src.col - 2)));
        if (m && m[1] !== k.name) {
          k.name = m[1];
          redraw();
        }
      }, () => {
      });
    };
    const kindOf = (el) => {
      if (kinds.has(el)) return kinds.get(el);
      let k = null;
      try {
        k = readKind(el);
        if (k === void 0) {
          const html = document.documentElement;
          html.removeAttribute("data-rl-kind");
          el.dispatchEvent(new CustomEvent("rl-kind-ask", { bubbles: true, composed: true }));
          const said = html.getAttribute("data-rl-kind");
          html.removeAttribute("data-rl-kind");
          k = said ? JSON.parse(said) : null;
        }
      } catch {
        k = null;
      }
      kinds.set(el, k || null);
      nameFromSource(k);
      return k || null;
    };
    const aim = () => {
      if (!last) return;
      const el = document.elementFromPoint(last.x, last.y);
      let next = null;
      if (el && !ours(el)) {
        next = deepest(el, last.x, last.y);
        const over = passed(next, last.x, last.y);
        if (over) next = deepest(over, last.x, last.y);
      }
      if (next !== base) {
        base = next;
        lift = 0;
      }
    };
    const clear = () => {
      alt = false;
      frozen = false;
      pin = null;
      levels = [];
      lift = 0;
      base = null;
      redraw();
    };
    const release = () => {
      if (pin) {
        alt = false;
        frozen = true;
        redraw();
      } else clear();
    };
    const hold = () => {
      alt = true;
      frozen = false;
      known = /* @__PURE__ */ new WeakMap();
      stage = null;
      aim();
      redraw();
    };
    const side = (p, a, b) => (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);
    const within = (p, a, b, c) => {
      const d1 = side(p, a, b), d2 = side(p, b, c), d3 = side(p, c, a);
      return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
    };
    const toward = (from, to, c) => {
      if (from.x === to.x && from.y === to.y) return false;
      const k = [{ x: c.left, y: c.top }, { x: c.right, y: c.top }, { x: c.right, y: c.bottom }, { x: c.left, y: c.bottom }];
      for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) if (within(to, from, k[i], k[j])) return true;
      return false;
    };
    const onMove = (e) => {
      const from = last;
      last = { x: e.clientX, y: e.clientY };
      const want = e.altKey || held;
      if (want !== alt) {
        if (want) hold();
        else {
          release();
          return;
        }
      }
      if (!alt) return;
      if (e.target instanceof Element && e.target.closest(".rl-card") && measure.contains(e.target)) {
        clearTimeout(travel);
        return;
      }
      if (!pin && cardBox && from && toward(from, last, cardBox)) {
        clearTimeout(travel);
        travel = setTimeout(() => {
          if (alt) {
            aim();
            redraw();
          }
        }, 260);
        return;
      }
      clearTimeout(travel);
      aim();
      redraw();
    };
    const onKeyDown = (e) => {
      if (e.key === "Alt") {
        e.preventDefault();
        if (!alt) hold();
        return;
      }
      if (e.altKey && e.code === "KeyH" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.repeat) return;
        held = !held;
        flag.hidden = !held;
        if (held && !alt) hold();
        return;
      }
      if (e.altKey && (e.code === "KeyC" || e.code === "KeyX") && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.repeat) return;
        const want = e.code === "KeyC" ? "component" : "custom";
        map = map === want ? null : want;
        mapQuery = "";
        lit = null;
        drawMap();
        return;
      }
      if (e.key === "Escape" && map && mapQuery && e.target && e.target.classList && e.target.classList.contains("rl-map-search")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        mapQuery = "";
        e.target.value = "";
        renderRows();
        return;
      }
      if (e.key === "Escape" && map && !(held || frozen || pin)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        map = null;
        mapQuery = "";
        lit = null;
        drawMap();
        return;
      }
      if (e.key === "Escape" && (held || frozen || pin)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        held = false;
        flag.hidden = true;
        clear();
        return;
      }
      if (pin && (alt || frozen) && e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.shiftKey) {
          const lv = levels.pop();
          if (lv) pin = lv.parent;
          else {
            const up = outerOf(pin);
            if (up && up !== document.body && up !== document.documentElement) pin = up;
          }
        } else {
          const kids = childrenOf(pin);
          if (kids.length) {
            levels.push({ kids, at: 0, parent: pin });
            pin = kids[0];
          }
        }
        redraw();
        return;
      }
      if (pin && level() && (alt || frozen) && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const lv = level(), n = lv.kids.length;
        lv.at = (lv.at + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : n - 1)) % n;
        pin = lv.kids[lv.at];
        redraw();
        return;
      }
      if (!alt || !(e.altKey || held)) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        e.stopImmediatePropagation();
        const read = known.get(pin || aimed());
        if (read) {
          const shown = shownOf(read), n = shown.length, at = Math.max(0, shown.indexOf(tab));
          tab = shown[(at + (e.key === "ArrowRight" ? 1 : n - 1)) % n];
          redraw();
        }
        return;
      }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "ArrowUp") {
          const el = aimed();
          if (el?.parentElement && el.parentElement !== document.documentElement) lift += 1;
        } else lift = Math.max(0, lift - 1);
        redraw();
      }
    };
    const onKeyUp = (e) => {
      if (e.key === "Alt") {
        e.preventDefault();
        if (!held) release();
      }
    };
    const onPointer = (e) => {
      if (ours(e.target)) return;
      if (!alt || !(e.altKey || held)) {
        if (frozen && e.type === "pointerdown") clear();
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === "pointerdown" && e.button === 0) {
        last = { x: e.clientX, y: e.clientY };
        aim();
        const el = aimed();
        pin = el && el !== pin ? el : null;
        levels = [];
        redraw();
      }
    };
    const onBlur = () => {
      if (alt && !held) release();
    };
    const POINTER = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu"];
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("scroll", redraw, true);
    window.addEventListener("resize", redraw);
    window.addEventListener("scroll", queueMap, true);
    window.addEventListener("resize", queueMap);
    window.addEventListener("blur", onBlur);
    for (const type of POINTER) window.addEventListener(type, onPointer, true);
    offMeasure = () => {
      window.removeEventListener("mousemove", onMove, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("scroll", redraw, true);
      window.removeEventListener("resize", redraw);
      window.removeEventListener("scroll", queueMap, true);
      window.removeEventListener("resize", queueMap);
      if (mapQueued) cancelAnimationFrame(mapQueued);
      mapLayer.remove();
      window.removeEventListener("blur", onBlur);
      for (const type of POINTER) window.removeEventListener(type, onPointer, true);
      if (queued) cancelAnimationFrame(queued);
      clearTimeout(resting);
      clearTimeout(travel);
      measure.remove();
      flag.remove();
    };
  }
  function unmountMeasure() {
    offMeasure?.();
    offMeasure = null;
    dropRoot();
  }
  function initRuler() {
    const onKey = (e) => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if ((e.key || "").toLowerCase() !== "r") return;
      if (typing(e.target)) return;
      e.preventDefault();
      setRuler(!rulers);
    };
    window.addEventListener("keydown", onKey, true);
    started = true;
    if (rulers) mountRulers();
    if (measuring) mountMeasure();
    return () => {
      window.removeEventListener("keydown", onKey, true);
      started = false;
      unmountRulers();
      unmountMeasure();
    };
  }
  const BUILT_IN = "data-ruler-built-in";
  const asAddon = typeof chrome !== "undefined" && !!(chrome.runtime && chrome.runtime.id);
  let undoStart = null;
  const builtIn = () => document.documentElement.hasAttribute(BUILT_IN);
  const lightnessOf = (el) => {
    const c = readColour(getComputedStyle(el).backgroundColor);
    return c && c.a > 0.5 ? 0.2126 * lin(c.rgb[0]) + 0.7152 * lin(c.rgb[1]) + 0.0722 * lin(c.rgb[2]) : null;
  };
  const pageIsDark = () => {
    for (const el2 of [document.body, document.documentElement]) {
      const l = el2 && lightnessOf(el2);
      if (l !== null && l !== void 0) return l < 0.18;
    }
    let el = document.elementFromPoint(Math.round(innerWidth / 2), Math.round(innerHeight / 2));
    if (ours(el)) el = null;
    for (; el && el.nodeType === 1; el = el.parentElement) {
      const l = lightnessOf(el);
      if (l !== null) return l < 0.18;
    }
    const scheme = getComputedStyle(document.documentElement).colorScheme || "";
    return scheme.includes("dark") && (!scheme.includes("light") || matchMedia("(prefers-color-scheme: dark)").matches);
  };
  const paint = () => {
    if (root) root.toggleAttribute("data-rl-dark", pageIsDark());
  };
  let settling = 0;
  const repaint = () => {
    paint();
    clearTimeout(settling);
    settling = setTimeout(paint, 450);
  };
  let can = { ruler: true, inspect: true };
  const enforce = () => {
    if (!can.ruler && rulerOn()) setRuler(false);
    if (!can.inspect && measureOn()) {
      setMeasure(false);
      try {
        localStorage.removeItem(KEY_MEASURE);
      } catch {
      }
    }
  };
  const startTool = () => {
    if (!undoStart && !builtIn()) {
      enforce();
      undoStart = initRuler();
    }
  };
  const stopTool = () => {
    if (undoStart) {
      undoStart();
      undoStart = null;
    }
  };
  const sync = () => {
    if (builtIn()) stopTool();
    else startTool();
    repaint();
  };
  const state = () => ({ ruler: rulerOn(), measure: measureOn(), builtIn: builtIn(), version: VERSION, can });
  const begin = () => {
    new MutationObserver(sync).observe(document.documentElement, { attributes: true });
    new MutationObserver(repaint).observe(document.body, { attributes: true, childList: true });
    subscribeRuler(enforce);
    subscribeRuler(repaint);
    sync();
  };
  const start = () => {
    if (document.body) begin();
    else document.addEventListener("DOMContentLoaded", begin, { once: true });
  };
  if (asAddon) {
    let asked = false;
    const go = (tools) => {
      if (asked) return;
      asked = true;
      if (tools) can = { ruler: tools.ruler !== false, inspect: tools.inspect !== false };
      start();
    };
    try {
      chrome.runtime.sendMessage({ to: "ruler-worker", ask: "tools" }, (answer) => {
        void chrome.runtime.lastError;
        go(answer || null);
      });
    } catch {
      go(null);
    }
    setTimeout(() => go(null), 1500);
    chrome.runtime.onMessage.addListener((msg, sender, reply) => {
      if (!msg || msg.to !== "ruler-tool") return;
      if (!builtIn()) {
        if (msg.set === "ruler" && can.ruler) setRuler(!!msg.on);
        if (msg.set === "measure" && can.inspect) setMeasure(!!msg.on);
      }
      reply(state());
    });
  } else {
    start();
    window.RulerTool = { setRuler, setMeasure, rulerOn, measureOn, subscribe: subscribeRuler, version: VERSION };
  }
})();
