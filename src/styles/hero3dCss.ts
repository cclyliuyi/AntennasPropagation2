/**
 * Editorial "Pine-Teal × Copper-Orange × Warm Paper" styling for the 13 interactive Three.js Hero Stages.
 * Matches the Astra monograph visual system seamlessly in both Light Warm-Paper and Dark Deep-Pine themes.
 * Strictly zero backdrop-filter over WebGL canvases for full software-GL safety.
 */
export const HERO3D_CSS = `
.h3d-shell {
  --h3d-bg: #082024;
  --h3d-bar-bg: #0c272b;
  --h3d-border: rgba(168, 219, 208, 0.22);
  --h3d-rule: rgba(168, 219, 208, 0.14);
  --h3d-ink: #eaf3f0;
  --h3d-ink2: #b9d0cc;
  --h3d-ink3: #83a39e;
  --h3d-pine: #80ead9;
  --h3d-brass: #ffac72;
  --h3d-brass-soft: rgba(255, 172, 114, 0.14);
  --h3d-brass-border: rgba(255, 172, 114, 0.52);
  --h3d-formula: #80ead9;
  --h3d-formula-bg: rgba(128, 234, 217, 0.08);
  --h3d-btn-bg: #103237;
  --h3d-btn-hover: #174348;
  --h3d-btn-active: #1f555a;
  --h3d-card-bg: #0d2b30;
  --h3d-track: rgba(168, 219, 208, 0.24);
  --h3d-hud-bg: rgba(8, 32, 36, 0.86);
  --h3d-viewport-bg: radial-gradient(ellipse at 52% 53%, #344a56 0%, #1a303c 57%, #0c1923 100%);
  --h3d-reticle: rgba(255, 172, 114, 0.38);

  margin: 22px 0 26px;
  border: 1px solid var(--h3d-border);
  border-radius: 10px;
  background: var(--h3d-bg);
  color: var(--h3d-ink);
  overflow: hidden;
  box-shadow: 0 18px 42px -14px rgba(6, 25, 28, 0.28), 0 2px 8px rgba(6, 25, 28, 0.1);
  font-family: var(--f-ui, "Noto Sans SC", system-ui, sans-serif);
  transition: background-color 0.28s ease, border-color 0.28s ease, color 0.28s ease, box-shadow 0.28s ease;
}

.h3d-shell.is-light-canvas {
  --h3d-bg: #fdfaf4;
  --h3d-bar-bg: #fbf7ef;
  --h3d-border: rgba(19, 63, 64, 0.18);
  --h3d-rule: rgba(19, 63, 64, 0.12);
  --h3d-ink: #161a1b;
  --h3d-ink2: #3b4446;
  --h3d-ink3: #5b6869;
  --h3d-pine: #133f40;
  --h3d-brass: #b35223;
  --h3d-brass-soft: rgba(179, 82, 35, 0.09);
  --h3d-brass-border: rgba(179, 82, 35, 0.44);
  --h3d-formula: #133f40;
  --h3d-formula-bg: rgba(19, 63, 64, 0.06);
  --h3d-btn-bg: #fffcf7;
  --h3d-btn-hover: #f3ede1;
  --h3d-btn-active: #e6f0ed;
  --h3d-card-bg: #fffcf7;
  --h3d-track: rgba(19, 63, 64, 0.18);
  --h3d-hud-bg: rgba(253, 250, 244, 0.92);
  --h3d-viewport-bg: radial-gradient(ellipse 85% 88% at 46% 56%, #fffefa 0%, #edece5 54%, #d0d7d8 100%);
  --h3d-reticle: rgba(179, 82, 35, 0.34);

  box-shadow: 0 18px 44px -18px rgba(19, 63, 64, 0.12), 0 2px 8px rgba(19, 63, 64, 0.05);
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
  gap: 4px 18px;
  flex-wrap: wrap;
  margin-bottom: 5px;
}

.h3d-shell.h3d-compact .h3d-kicker-row {
  display: none;
}

.h3d-plate-code {
  font-family: var(--f-mono, "JetBrains Mono", monospace);
  font-size: 11px;
  letter-spacing: 0.09em;
  color: var(--h3d-brass);
  text-transform: uppercase;
  font-weight: 600;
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

.h3d-formula-tag .katex { font-size: 13.5px; }
.h3d-shell sub { font-size: .77em; vertical-align: -.2em; line-height: 0; }

.h3d-philosophy {
  margin: 0;
  font-family: var(--f-edition, "Noto Serif SC", "Songti SC", Georgia, serif);
  font-size: 15.5px;
  line-height: 1.56;
  color: var(--h3d-pine);
  font-weight: 500;
}

.h3d-shell.h3d-compact .h3d-philosophy {
  font-size: 14px;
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
  border-radius: 6px;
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
  border-radius: 4px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--h3d-ink2);
  font-size: 11.5px;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;
}

.h3d-shell .h3d-icon-btn:hover {
  color: var(--h3d-pine);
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
  border-radius: 12px;
  box-shadow: 0 28px 72px rgba(6, 25, 28, 0.48);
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

.h3d-map-credit {
  position: absolute;
  top: 9px;
  left: 50%;
  transform: translateX(-50%);
  color: #e4f0ff;
  background: rgba(6, 23, 41, .66);
  padding: 3px 7px;
  border-radius: 3px;
  font-size: 10px;
  line-height: 1.3;
  white-space: nowrap;
  z-index: 3;
  pointer-events: none;
}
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
  border: 1px solid var(--h3d-rule);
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
  border-radius: 4px;
  background: var(--h3d-hud-bg);
  border: 1px solid var(--h3d-rule);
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
  border-radius: 4px;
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
  border-radius: 4px;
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
  height: 4px;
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
  height: 4px;
  border-radius: 999px;
  background: var(--h3d-track);
}

.h3d-range::-moz-range-progress {
  height: 4px;
  border-radius: 999px;
  background: var(--h3d-brass);
}

.h3d-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: var(--h3d-brass);
  border: 2.5px solid var(--h3d-card-bg);
  margin-top: -5.5px;
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.28);
  transition: transform 90ms ease-out, box-shadow 110ms ease-out;
}

.h3d-range::-moz-range-thumb {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--h3d-brass);
  border: 2.5px solid var(--h3d-card-bg);
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.28);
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
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  white-space: nowrap;
}

.h3d-shell .h3d-preset-btn.is-mode-pill {
  border-radius: 4px;
}

.h3d-shell .h3d-preset-btn:hover {
  border-color: var(--h3d-brass-border);
  color: var(--h3d-pine);
  background: var(--h3d-btn-hover);
}

.h3d-shell .h3d-preset-btn.is-active {
  background: var(--h3d-pine);
  border-color: var(--h3d-pine);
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
  border-radius: 6px;
  padding: 9px 11px;
  min-width: 0;
  overflow: hidden;
}

.h3d-readout-cell::before {
  display: none;
}

/* Harmonized Astra palette: Pine-Teal, Copper-Orange, and Charcoal Ink only */
.h3d-readout-cell[data-accent="gold"] { --h3d-accent: var(--h3d-brass); }
.h3d-readout-cell[data-accent="cyan"] { --h3d-accent: var(--h3d-pine); }
.h3d-readout-cell[data-accent="emerald"] { --h3d-accent: var(--h3d-pine); }
.h3d-readout-cell[data-accent="violet"] { --h3d-accent: var(--h3d-ink); }
.h3d-readout-cell[data-accent="amber"] { --h3d-accent: var(--h3d-brass); }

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

.h3d-shell:not(.is-light-canvas) .h3d-readout-val[data-accent="gold"],
.h3d-shell:not(.is-light-canvas) .h3d-readout-val[data-accent="amber"] { color: #ffac72; }
.h3d-shell:not(.is-light-canvas) .h3d-readout-val[data-accent="cyan"],
.h3d-shell:not(.is-light-canvas) .h3d-readout-val[data-accent="emerald"] { color: #80ead9; }
.h3d-shell:not(.is-light-canvas) .h3d-readout-val[data-accent="violet"] { color: #eaf3f0; }

.h3d-shell.is-light-canvas .h3d-readout-val[data-accent="gold"],
.h3d-shell.is-light-canvas .h3d-readout-val[data-accent="amber"] { color: #b35223; }
.h3d-shell.is-light-canvas .h3d-readout-val[data-accent="cyan"],
.h3d-shell.is-light-canvas .h3d-readout-val[data-accent="emerald"] { color: #133f40; }
.h3d-shell.is-light-canvas .h3d-readout-val[data-accent="violet"] { color: #161a1b; }

.h3d-readout-unit {
  font-size: 10.5px;
  color: var(--h3d-ink3);
  font-weight: 400;
}

.h3d-shell[data-hero3d-stage] .h3d-viewport-wrap:has(.h3d-fallback) {
  height: clamp(226px, 42vw, 462px);
}
.h3d-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  background: var(--h3d-viewport-bg);
  color: var(--h3d-ink2);
}
.h3d-fallback img {
  width: 100%;
  min-height: 0;
  flex: 1 1 auto;
  object-fit: contain;
}
.h3d-fallback span {
  width: 100%;
  background: var(--h3d-bar-bg);
  font-size: 12px;
  line-height: 1.54;
  padding: 7px 12px;
}
.h3d-shell[data-hero3d-stage="ch11"] .h3d-fallback { background: #07172a; }
.h3d-shell[data-hero3d-stage="ch11"] .h3d-anno-line { stroke: #d5efff; }
.h3d-shell[data-hero3d-stage="ch11"] .h3d-anno-line[data-accent="copper"] { stroke: #ffad5a; }
.h3d-shell[data-hero3d-stage="ch11"] .h3d-anno-dot { background: #ffffff; border-color: #10475d; }
.h3d-shell[data-hero3d-stage="ch11"] .h3d-anno-dot[data-accent="copper"] { background: #ffaa55; }

.h3d-anno-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
  overflow: hidden;
}

.h3d-anno-leaders {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.h3d-anno-line {
  stroke: rgba(19, 63, 64, 0.56);
  fill: none;
  stroke-width: 1;
  stroke-linejoin: round;
  opacity: 0;
}

.h3d-anno-line[data-accent="copper"] {
  stroke: rgba(179, 82, 35, 0.66);
}

.h3d-anno-line[data-accent="ink"] {
  stroke: rgba(22, 26, 27, 0.45);
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-line {
  stroke: rgba(128, 234, 217, 0.56);
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-line[data-accent="copper"] {
  stroke: rgba(255, 172, 114, 0.68);
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-line[data-accent="ink"] {
  stroke: rgba(234, 243, 240, 0.45);
}

.h3d-anno-dot {
  position: absolute;
  top: 0;
  left: 0;
  width: 7px;
  height: 7px;
  margin-left: -3.5px;
  margin-top: -3.5px;
  border-radius: 999px;
  background: #133f40;
  border: 1.5px solid #fdfaf4;
  opacity: 0;
  will-change: transform;
}

.h3d-anno-dot[data-accent="copper"] {
  background: #b35223;
}

.h3d-anno-dot[data-accent="ink"] {
  background: #232a2b;
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-dot {
  background: #80ead9;
  border-color: #082024;
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-dot[data-accent="copper"] {
  background: #ffac72;
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-dot[data-accent="ink"] {
  background: #d8e5e2;
}

.h3d-anno-card {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 7px 10px;
  border-radius: 3px;
  background: rgba(255, 254, 249, .9);
  border: 1px solid rgba(19, 63, 64, .17);
  box-shadow: 0 4px 12px rgba(28, 42, 47, .055);
  max-width: 176px;
  opacity: 0;
  will-change: transform;
}

.h3d-anno-card[data-accent="copper"] {
  border-color: rgba(179, 82, 35, 0.34);
}

.h3d-anno-card[data-accent="ink"] {
  border-color: rgba(22, 26, 27, 0.2);
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-card {
  background: rgba(8, 32, 36, 0.9);
  border-color: rgba(128, 234, 217, 0.28);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.28);
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-card[data-accent="copper"] {
  border-color: rgba(255, 172, 114, 0.38);
}

.h3d-anno-title {
  font-size: 12.5px;
  line-height: 1.25;
  font-weight: 600;
  color: #133f40;
  white-space: nowrap;
}

.h3d-anno-card[data-accent="copper"] .h3d-anno-title {
  color: #b35223;
}

.h3d-anno-card[data-accent="ink"] .h3d-anno-title {
  color: #161a1b;
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-title {
  color: #80ead9;
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-card[data-accent="copper"] .h3d-anno-title {
  color: #ffac72;
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-card[data-accent="ink"] .h3d-anno-title {
  color: #eaf3f0;
}

.h3d-anno-sub {
  font-size: 11px;
  line-height: 1.2;
  color: #546363;
  white-space: nowrap;
}

.h3d-shell:not(.is-light-canvas) .h3d-anno-sub {
  color: #a8c2be;
}

@media (max-width: 760px) {
  .h3d-anno-sub { display: none; }
  .h3d-anno-card { padding: 4px 7px; }
  .h3d-anno-title { font-size: 11px; }
}
@media (max-width: 600px) {
  .h3d-header, .h3d-dock { padding: 12px; gap: 10px; }
  .h3d-kicker-row { gap: 4px 12px; }
  .h3d-kicker-row .katex { font-size: 12.5px; }
  .h3d-preset-divider { display: none; }
  .h3d-head-tools { width: 100%; flex-direction: column; align-items: stretch; }
  .h3d-head-tools .h3d-tool-cluster { width: 100%; display: flex; flex-wrap: nowrap; }
  .h3d-shell .h3d-icon-btn { min-height: 33px; min-width: 0; padding: 0 4px; flex: 1 1 auto; }
  .h3d-head-tools .h3d-tool-cluster:last-child .h3d-icon-btn { flex-basis: 0; }
  .h3d-head-tools .h3d-tool-cluster:last-child svg { width: 15px; height: 15px; }
  .h3d-map-credit { top: 2px; font-size: 9px; }
  .h3d-shell:not(.is-expanded) .h3d-viewport-wrap { height: clamp(240px, 72vw, 340px); }
  .h3d-readouts-grid { gap: 4px; }
  .h3d-readout-cell { padding: 7px 5px; }
  .h3d-readout-cell .h3d-readout-val, .h3d-readout-cell .h3d-readout-label {
    white-space: normal; overflow-wrap: anywhere; font-size: 11.5px;
  }
  .h3d-shell .h3d-slider-row { gap: 6px; }
  .h3d-slider-row input { min-width: 0; }
  .h3d-shell .h3d-range { flex-basis: 0; }
  .h3d-shell .h3d-slider-val { flex: none; min-width: 0; padding-inline: 6px; white-space: nowrap; }
  .h3d-shell .h3d-slider-label { font-size: 11.5px; }
  .h3d-shell .h3d-orbit-hint { display: none; }
  .h3d-shell .h3d-status-strip { bottom: 7px; font-size: 10.5px; }
  .h3d-anno-sub { display: none; }
  .h3d-anno-card { padding: 3px 6px; }
  .h3d-anno-title { font-size: 10px; }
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
    bottom: 8px;
  }
}
/* An expanded experiment can be shorter than a phone in Chapter 5's embedded page. */
@media (max-width: 860px), (max-height: 720px) {
  .h3d-shell.is-expanded {
    inset: max(5px,env(safe-area-inset-top)) max(5px,env(safe-area-inset-right))
           max(5px,env(safe-area-inset-bottom)) max(5px,env(safe-area-inset-left));
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .h3d-shell.is-expanded .h3d-header {
    position: sticky; top: 0; z-index: 8;
    padding: 7px 9px; flex: none;
  }
  .h3d-shell.is-expanded .h3d-head-copy { display: none; }
  .h3d-shell.is-expanded .h3d-head-tools { width: 100%; justify-content: space-between; }
  .h3d-shell.is-expanded .h3d-viewport-wrap { min-height: 224px; }
  .h3d-shell.is-expanded .h3d-dock { padding: 8px 10px; gap: 7px; flex: none; }
  .h3d-shell.is-expanded .h3d-controls-col { gap: 7px; }
  .h3d-shell.is-expanded .h3d-preset-btn { line-height: 1.3; min-height: 30px; padding: 4px 8px; }
  .h3d-shell.is-expanded .h3d-readout-cell { padding: 6px; line-height: 1.4; }
}

@media (min-width: 560px) and (max-height: 540px) {
  .h3d-shell.is-expanded {
    display: grid;
    grid-template: auto minmax(0,1fr) / minmax(0,1fr) clamp(212px,29vw,296px);
    overflow: hidden;
  }
  .h3d-shell.is-expanded .h3d-header { grid-column: 1 / -1; }
  .h3d-shell.is-expanded .h3d-head-tools { flex-direction: row; flex-wrap: nowrap; }
  .h3d-shell.is-expanded .h3d-tool-cluster { width: auto; }
  .h3d-shell.is-expanded .h3d-icon-btn { flex-basis: auto; min-width: 32px; min-height: 31px; }
  .h3d-shell.is-expanded .h3d-viewport-wrap { min-height: 0; }
  .h3d-shell.is-expanded .h3d-orbit-hint,
  .h3d-shell.is-expanded .h3d-preset-divider,
  .h3d-shell.is-expanded .h3d-anno-sub { display: none; }
  .h3d-shell.is-expanded .h3d-status-strip { max-width: calc(100% - 24px); left: 12px; bottom: 6px; font-size: 10px; }
  .h3d-shell.is-expanded .h3d-anno-card { padding: 3px 6px; }
  .h3d-shell.is-expanded .h3d-dock {
    overflow-y: auto; grid-template-columns: minmax(0,1fr); align-content: start;
    border-left: 1px solid var(--h3d-rule); border-top: 0;
  }
  .h3d-shell.is-expanded .h3d-slider-row { display: grid; grid-template-columns: 1fr auto; gap: 3px; }
  .h3d-shell.is-expanded .h3d-slider-label { white-space: normal; }
  .h3d-shell.is-expanded .h3d-range { grid-row: 2; grid-column: 1 / -1; width: 100%; }
  .h3d-shell.is-expanded .h3d-readouts-grid { grid-template-columns: 1fr; gap: 4px; }
  .h3d-shell.is-expanded .h3d-readout-cell {
    display: flex; align-items: center; justify-content: space-between; padding: 4px 6px;
  }
  .h3d-shell.is-expanded .h3d-readout-label { margin: 0; }
}

@media (min-width: 560px) and (max-height: 360px) {
  .h3d-shell.is-expanded .h3d-dock { gap: 5px; padding: 4px 8px; }
  .h3d-shell.is-expanded .h3d-controls-col,
  .h3d-shell.is-expanded .h3d-presets-row { gap: 4px; }
  .h3d-shell.is-expanded .h3d-slider-val { line-height: 1.45; }
  .h3d-shell.is-expanded .h3d-preset-btn { min-height: 28px; }
  .h3d-shell.is-expanded .h3d-readout-cell { line-height: 1.25; padding: 2px 6px; }
  .h3d-shell.is-expanded .h3d-readout-val { font-size: 12px; line-height: 1.5; }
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
