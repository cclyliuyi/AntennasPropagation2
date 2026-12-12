/**
 * Museum-editorial "Blown Glass × Brushed Brass" styling for the 13 interactive Three.js Hero Stages.
 * Seamlessly adapts between Light Warm-Paper Monograph Gallery and Dark Obsidian Observatory.
 * Strictly zero backdrop-filter over WebGL canvases for full software-GL safety.
 */
export const HERO3D_CSS = `
.h3d-shell {
  --h3d-bg: #0a101d;
  --h3d-bar-bg: #0d1526;
  --h3d-border: rgba(148, 163, 184, 0.2);
  --h3d-rule: rgba(148, 163, 184, 0.14);
  --h3d-ink: #f1f5f9;
  --h3d-ink2: #cbd5e1;
  --h3d-ink3: #94a3b8;
  --h3d-brass: #e6c16e;
  --h3d-brass-soft: rgba(230, 193, 110, 0.16);
  --h3d-brass-border: rgba(230, 193, 110, 0.55);
  --h3d-formula: #7dd3fc;
  --h3d-formula-bg: rgba(56, 189, 248, 0.1);
  --h3d-btn-bg: #142038;
  --h3d-btn-hover: #1c2d4f;
  --h3d-btn-active: #223760;
  --h3d-card-bg: #101a2f;
  --h3d-track: rgba(148, 163, 184, 0.26);
  --h3d-hud-bg: rgba(10, 16, 29, 0.86);
  --h3d-viewport-bg: radial-gradient(ellipse 76% 68% at 50% 44%, #172746 0%, #0d1629 56%, #070c17 100%);
  --h3d-reticle: rgba(230, 193, 110, 0.34);

  margin: 22px 0 26px;
  border: 1px solid var(--h3d-border);
  border-radius: 12px;
  background: var(--h3d-bg);
  color: var(--h3d-ink);
  overflow: hidden;
  box-shadow: 0 18px 42px -12px rgba(9, 15, 29, 0.24), 0 2px 8px rgba(9, 15, 29, 0.08);
  font-family: var(--f-ui, "Inter", "Noto Sans SC", system-ui, sans-serif);
  transition: background-color 0.28s ease, border-color 0.28s ease, color 0.28s ease, box-shadow 0.28s ease;
}

.h3d-shell.is-light-canvas {
  --h3d-bg: #faf8f3;
  --h3d-bar-bg: #faf8f1;
  --h3d-border: rgba(176, 166, 146, 0.55);
  --h3d-rule: rgba(176, 166, 146, 0.32);
  --h3d-ink: #153f40;
  --h3d-ink2: #424a59;
  --h3d-ink3: #536564;
  --h3d-brass: #966914;
  --h3d-brass-soft: rgba(168, 123, 10, 0.11);
  --h3d-brass-border: rgba(168, 123, 10, 0.48);
  --h3d-formula: #1d4ed8;
  --h3d-formula-bg: rgba(37, 99, 235, 0.08);
  --h3d-btn-bg: #ffffff;
  --h3d-btn-hover: #efeae0;
  --h3d-btn-active: #e2efe9;
  --h3d-card-bg: #ffffff;
  --h3d-track: rgba(120, 113, 98, 0.24);
  --h3d-hud-bg: rgba(251, 249, 244, 0.92);
  --h3d-viewport-bg: radial-gradient(ellipse 78% 70% at 50% 42%, #ffffff 0%, #f7f4ec 58%, #ebe5d8 100%);
  --h3d-reticle: rgba(150, 105, 20, 0.36);

  box-shadow: 0 18px 44px -16px rgba(32, 27, 18, 0.12), 0 2px 8px rgba(32, 27, 18, 0.04);
}

.h3d-shell.h3d-compact {
  margin: 0;
  border: none;
  border-radius: 0;
  box-shadow: none;
}

.h3d-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 20px 13px;
  background: var(--h3d-bar-bg);
  border-bottom: 1px solid var(--h3d-rule);
  flex-wrap: wrap;
}

.h3d-shell.h3d-compact .h3d-header {
  padding: 11px 15px 10px;
}

.h3d-head-copy {
  min-width: 0;
  flex: 1 1 320px;
}

.h3d-kicker-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 5px;
}

.h3d-shell.h3d-compact .h3d-kicker-row {
  display: none;
}

.h3d-plate-code {
  font-family: var(--f-mono, "JetBrains Mono", monospace);
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--h3d-ink3);
  text-transform: uppercase;
  font-weight: 500;
}

.h3d-formula-tag {
  font-family: var(--f-mono, "JetBrains Mono", monospace);
  font-size: 11.5px;
  color: var(--h3d-ink2);
  background: transparent;
  padding: 0;
  border-radius: 0;
  border: none;
}

.h3d-formula-tag::before {
  content: "·";
  margin-right: 8px;
  color: var(--h3d-ink3);
}

.h3d-philosophy {
  margin: 0;
  font-family: var(--f-body, "Source Serif 4", "Noto Serif SC", Georgia, serif);
  font-size: 14.5px;
  line-height: 1.58;
  color: var(--h3d-ink);
  font-weight: 400;
}

.h3d-shell.h3d-compact .h3d-philosophy {
  font-size: 13.5px;
}

.h3d-head-tools {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  flex-wrap: wrap;
}




.h3d-tool-cluster {
  display: inline-flex;
  align-items: center;
  background: var(--h3d-btn-bg);
  border: 1px solid var(--h3d-border);
  border-radius: 7px;
  padding: 1.5px;
  gap: 1px;
}

.h3d-shell .h3d-icon-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 26px;
  min-width: 26px;
  padding: 0 7px;
  border-radius: 5px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--h3d-ink2);
  font-size: 11.5px;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.h3d-shell .h3d-icon-btn:hover {
  color: var(--h3d-ink);
  background: var(--h3d-btn-hover);
}

.h3d-shell .h3d-icon-btn.is-on {
  border-color: var(--h3d-brass-border);
  background: var(--h3d-brass-soft);
  color: var(--h3d-brass);
  font-weight: 600;
}

.h3d-shell .h3d-cam-btn {
  padding: 0 7px;
  font-family: var(--f-mono, "JetBrains Mono", monospace);
  font-size: 10.8px;
}

.h3d-shell.is-expanded {
  position: fixed;
  inset: 14px;
  z-index: 980;
  margin: 0;
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  box-shadow: 0 28px 72px rgba(0, 0, 0, 0.48);
}

.h3d-shell.is-expanded .h3d-viewport-wrap {
  flex: 1 1 auto;
  height: auto !important;
  min-height: 380px;
}

.h3d-viewport-wrap {
  position: relative;
  width: 100%;
  height: 430px;
  background: var(--h3d-viewport-bg);
  cursor: grab;
  user-select: none;
  overflow: hidden;
}

.h3d-shell.h3d-compact .h3d-viewport-wrap {
  height: 360px;
}

.h3d-viewport-wrap:active {
  cursor: grabbing;
}

/* Delicate optical viewfinder corner hairlines */
.h3d-reticle-corner {
  position: absolute;
  width: 12px;
  height: 12px;
  pointer-events: none;
  z-index: 2;
  border-color: var(--h3d-reticle);
  border-style: solid;
  border-width: 0;
}
.h3d-reticle-corner.is-tl { top: 10px; left: 12px; border-top-width: 1px; border-left-width: 1px; }
.h3d-reticle-corner.is-tr { top: 10px; right: 12px; border-top-width: 1px; border-right-width: 1px; }
.h3d-reticle-corner.is-bl { bottom: 10px; left: 12px; border-bottom-width: 1px; border-left-width: 1px; }
.h3d-reticle-corner.is-br { bottom: 10px; right: 12px; border-bottom-width: 1px; border-right-width: 1px; }

.h3d-canvas-host {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.h3d-orbit-hint {
  position: absolute;
  right: 14px;
  bottom: 10px;
  z-index: 2;
  pointer-events: none;
  padding: 3px 8px;
  border-radius: 4px;
  background: var(--h3d-hud-bg);
  font-size: 10.5px;
  color: var(--h3d-ink3);
  letter-spacing: 0.01em;
}

.h3d-status-strip {
  position: absolute;
  left: 14px;
  bottom: 10px;
  z-index: 2;
  pointer-events: none;
  max-width: calc(100% - 190px);
  padding: 4px 10px;
  border-radius: 5px;
  background: var(--h3d-hud-bg);
  font-size: 11.5px;
  color: var(--h3d-ink2);
  line-height: 1.45;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.h3d-status-dot {
  display: none;
}

.h3d-dock {
  display: grid;
  grid-template-columns: minmax(0, 1.32fr) minmax(0, 1fr);
  gap: 18px;
  align-items: center;
  padding: 14px 20px 16px;
  background: var(--h3d-bar-bg);
  border-top: 1px solid var(--h3d-rule);
}

.h3d-shell.h3d-compact .h3d-dock {
  grid-template-columns: 1fr;
  gap: 11px;
  padding: 11px 15px 13px;
}

.h3d-controls-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.h3d-slider-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.h3d-slider-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--h3d-ink2);
  white-space: nowrap;
}

.h3d-slider-val {
  font-family: var(--f-mono, "JetBrains Mono", monospace);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--h3d-brass);
  min-width: 82px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.h3d-slider-val-btn {
  appearance: none;
  border: 1px dashed var(--h3d-brass-border);
  background: var(--h3d-brass-soft);
  border-radius: 5px;
  padding: 2.5px 8px;
  cursor: text;
  transition: border-color 0.14s ease, background-color 0.14s ease;
}

.h3d-slider-val-btn:hover {
  border-style: solid;
}

.h3d-num-input {
  width: 86px;
  height: 25px;
  padding: 0 7px;
  border-radius: 5px;
  border: 1px solid var(--h3d-brass);
  background: var(--h3d-card-bg);
  color: var(--h3d-ink);
  font-family: var(--f-mono, "JetBrains Mono", monospace);
  font-size: 12px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.h3d-range {
  --range-pct: 50%;
  -webkit-appearance: none;
  appearance: none;
  flex: 1 1 auto;
  min-width: 80px;
  height: 24px;
  background: transparent;
  cursor: grab;
  touch-action: pan-y;
  margin: 0;
}

.h3d-range:active {
  cursor: grabbing;
}

.h3d-range::-webkit-slider-runnable-track {
  height: 5px;
  border-radius: 999px;
  background: linear-gradient(
    90deg,
    var(--h3d-brass) 0%,
    var(--h3d-brass) var(--range-pct),
    var(--h3d-track) var(--range-pct),
    var(--h3d-track) 100%
  );
}

.h3d-range::-moz-range-track {
  height: 5px;
  border-radius: 999px;
  background: var(--h3d-track);
}

.h3d-range::-moz-range-progress {
  height: 5px;
  border-radius: 999px;
  background: var(--h3d-brass);
}

.h3d-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--h3d-brass);
  border: 2.5px solid var(--h3d-card-bg);
  margin-top: -5.5px;
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.32);
  transition: transform 90ms ease-out, box-shadow 110ms ease-out;
}

.h3d-range::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--h3d-brass);
  border: 2.5px solid var(--h3d-card-bg);
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.32);
  transition: transform 90ms ease-out, box-shadow 110ms ease-out;
}

.h3d-range:hover::-webkit-slider-thumb {
  transform: scale(1.15);
  box-shadow: 0 0 0 4px var(--h3d-brass-soft);
}

.h3d-range:active::-webkit-slider-thumb {
  transform: scale(1.22);
  box-shadow: 0 0 0 6px var(--h3d-brass-soft);
}

.h3d-shell:not(.is-expanded) {
  contain: layout style;
}

.h3d-shell .h3d-icon-btn:active,
.h3d-shell .h3d-preset-btn:active {
  transform: translateY(0.5px) scale(0.97);
}

.h3d-presets-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.h3d-preset-divider {
  width: 1px;
  height: 14px;
  background: var(--h3d-border);
  margin: 0 2px;
}

.h3d-shell .h3d-preset-btn {
  appearance: none;
  border: 1px solid var(--h3d-rule);
  background: var(--h3d-btn-bg);
  color: var(--h3d-ink2);
  font-size: 11.5px;
  font-family: inherit;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  white-space: nowrap;
}

.h3d-shell .h3d-preset-btn.is-mode-pill {
  border-radius: 6px;
}

.h3d-shell .h3d-preset-btn:hover {
  border-color: var(--h3d-brass-border);
  color: var(--h3d-ink);
  background: var(--h3d-btn-hover);
}

.h3d-shell .h3d-preset-btn.is-active {
  background: var(--h3d-ink);
  border-color: var(--h3d-ink);
  color: var(--h3d-card-bg);
  font-weight: 500;
}

.h3d-readouts-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.h3d-readout-cell {
  position: relative;
  background: var(--h3d-card-bg);
  border: 1px solid var(--h3d-rule);
  border-radius: 7px;
  padding: 9px 11px;
  min-width: 0;
  overflow: hidden;
}

.h3d-readout-cell::before {
  display: none;
}

.h3d-readout-cell[data-accent="gold"] { --h3d-accent: #d49b27; }
.h3d-readout-cell[data-accent="cyan"] { --h3d-accent: #2563eb; }
.h3d-readout-cell[data-accent="emerald"] { --h3d-accent: #0d9488; }
.h3d-readout-cell[data-accent="violet"] { --h3d-accent: #7c3aed; }
.h3d-readout-cell[data-accent="amber"] { --h3d-accent: #ea580c; }

.h3d-shell:not(.is-light-canvas) .h3d-readout-cell[data-accent="gold"] { --h3d-accent: #f4d078; }
.h3d-shell:not(.is-light-canvas) .h3d-readout-cell[data-accent="cyan"] { --h3d-accent: #38bdf8; }
.h3d-shell:not(.is-light-canvas) .h3d-readout-cell[data-accent="emerald"] { --h3d-accent: #2dd4bf; }
.h3d-shell:not(.is-light-canvas) .h3d-readout-cell[data-accent="violet"] { --h3d-accent: #a78bfa; }
.h3d-shell:not(.is-light-canvas) .h3d-readout-cell[data-accent="amber"] { --h3d-accent: #fb923c; }

.h3d-readout-label {
  display: block;
  font-size: 10.5px;
  color: var(--h3d-ink3);
  margin-bottom: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.h3d-readout-val {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-family: var(--f-mono, "JetBrains Mono", monospace);
  font-size: 13.8px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--h3d-ink);
}

.h3d-shell:not(.is-light-canvas) .h3d-readout-val[data-accent="gold"] { color: #f4d078; }
.h3d-shell:not(.is-light-canvas) .h3d-readout-val[data-accent="cyan"] { color: #7dd3fc; }
.h3d-shell:not(.is-light-canvas) .h3d-readout-val[data-accent="emerald"] { color: #5eead4; }
.h3d-shell:not(.is-light-canvas) .h3d-readout-val[data-accent="violet"] { color: #c4b5fd; }
.h3d-shell:not(.is-light-canvas) .h3d-readout-val[data-accent="amber"] { color: #fdba74; }

.h3d-shell.is-light-canvas .h3d-readout-val[data-accent="gold"] { color: #8c5e0b; }
.h3d-shell.is-light-canvas .h3d-readout-val[data-accent="cyan"] { color: #1d4ed8; }
.h3d-shell.is-light-canvas .h3d-readout-val[data-accent="emerald"] { color: #0f766e; }
.h3d-shell.is-light-canvas .h3d-readout-val[data-accent="violet"] { color: #6d28d9; }
.h3d-shell.is-light-canvas .h3d-readout-val[data-accent="amber"] { color: #c2410c; }

.h3d-readout-unit {
  font-size: 10.5px;
  color: var(--h3d-ink3);
  font-weight: 400;
}


.h3d-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  text-align: center;
  background: var(--h3d-viewport-bg);
  color: var(--h3d-ink2);
}

@media (max-width: 600px) {
  .h3d-header, .h3d-dock { padding: 12px; gap: 10px; }
  .h3d-head-tools, .h3d-tool-cluster { flex-wrap: wrap; max-width: 100%; }
  .h3d-shell .h3d-icon-btn { min-height: 31px; min-width: 30px; }
  .h3d-shell:not(.is-expanded) .h3d-viewport-wrap { height: clamp(240px, 72vw, 340px); }
  .h3d-readouts-grid { gap: 4px; }
  .h3d-readout-cell { padding: 7px 5px; }
  .h3d-readout-cell .h3d-readout-val, .h3d-readout-cell .h3d-readout-label {
    white-space: normal; overflow-wrap: anywhere; font-size: 11.5px;
  }
  .h3d-shell .h3d-slider-row { gap: 6px; }
  .h3d-slider-row input { min-width: 0; }
  .h3d-shell .h3d-orbit-hint { display: none; }
  .h3d-shell .h3d-status-strip { bottom: 7px; font-size: 10.5px; }
}
@media (max-width: 860px) {
  .h3d-dock {
    grid-template-columns: 1fr;
  }
  .h3d-viewport-wrap {
    height: 350px;
  }
  .h3d-status-strip {
    max-width: calc(100% - 32px);
    bottom: 38px;
  }
}
`;

export function ensureHero3DStyles(doc: Document = document): void {
  const existing = doc.getElementById('em-hero3d-styles');
  if (existing) {
    if (existing.textContent !== HERO3D_CSS) {
      existing.textContent = HERO3D_CSS;
    }
    return;
  }
  const style = doc.createElement('style');
  style.id = 'em-hero3d-styles';
  style.textContent = HERO3D_CSS;
  doc.head.appendChild(style);
}
