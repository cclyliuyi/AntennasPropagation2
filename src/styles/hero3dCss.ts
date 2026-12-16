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
  --h3d-viewport-bg: radial-gradient(ellipse 76% 68% at 50% 44%, #16383d 0%, #0c252c 58%, #06161d 100%);

  margin: 18px auto 26px;
  max-width: 1120px;
  text-align: left;
  min-width: 0;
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
  --h3d-viewport-bg: radial-gradient(ellipse 78% 70% at 50% 42%, #ffffff 0%, #f5f6f2 58%, #e3e9e6 100%);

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
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 5px;
}

.h3d-shell.h3d-compact .h3d-kicker-row {
  display: none;
}

.h3d-plate-code {
  font-family: var(--f-mono, "JetBrains Mono", monospace);
  font-size: 13px;
  letter-spacing: 0.04em;
  color: var(--h3d-brass);
  text-transform: uppercase;
  font-weight: 600;
}

.h3d-formula-tag {
  font-family: var(--f-mono, "JetBrains Mono", monospace);
  font-size: 13px;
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
  font-family: var(--f-edition, "Noto Serif SC", "Songti SC", Georgia, serif);
  font-size: 15.5px;
  text-wrap: pretty;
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
  height: 29px;
  min-width: 28px;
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
  font-size: 12px;
}

.h3d-shell.is-expanded {
  position: fixed;
  max-width: none;
  overflow: auto;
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
  min-height: min(350px, 52svh);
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
  font-size: 11.5px;
  color: var(--h3d-ink2);
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.h3d-readout-val {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-family: var(--f-mono, "JetBrains Mono", monospace);
  font-size: 15px;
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
  stroke-width: .85;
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
  gap: 1px;
  padding: 4px 8px;
  border-radius: 4px;
  background: rgba(253, 250, 244, 0.92);
  border: 1px solid rgba(19, 63, 64, 0.24);
  box-shadow: 0 2px 8px rgba(19, 32, 34, 0.08);
  max-width: 180px;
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
  font-size: 12px;
  line-height: 1.42;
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

body .h3d-shell .katex { font-size: 1.06em; letter-spacing: normal; color: inherit; }
/* KaTeX's mathrm falls back to italic Math for lower-case Greek. */
body .h3d-shell .katex .h3d-constant .mathnormal {
  font-family: "Times New Roman", serif;
  font-style: normal;
}
body .h3d-shell .h3d-readout-val .katex { font-size: 1.1em; }
body .h3d-shell .h3d-head-copy p { margin: 0; text-indent: 0; color: var(--h3d-pine); }
body .h3d-shell .h3d-anno-card { text-indent: 0; letter-spacing: normal; }
body .h3d-shell .h3d-preset-btn { min-height: 30px; line-height: 1.4; }
.h3d-shell button:focus-visible { outline: 2px solid var(--h3d-brass); outline-offset: 2px; }
.h3d-shell { container: lab / inline-size; }
@container lab (max-width: 970px) {
  .h3d-dock { grid-template-columns: minmax(0,1fr); gap: 12px; }
  .h3d-readout-cell { padding: 6px 8px; }
}
@container lab (max-width: 590px) {
  .h3d-head-tools { width: 100%; gap: 5px; }
  .h3d-header { gap: 10px; padding: 12px; }
  .h3d-head-copy { flex: 1 0 100%; }
  .h3d-shell .h3d-icon-btn { padding-inline: 5px; }
  .h3d-head-tools .h3d-tool-cluster { flex-wrap: wrap; }
  .h3d-slider-row { gap: 6px; flex-wrap: nowrap; }
  .h3d-slider-row .h3d-slider-label { font-size: 12px; }
  .h3d-slider-row .h3d-range { min-width: 44px; flex-basis: 0; }
  .h3d-presets-row { gap: 5px; }
  .h3d-shell .h3d-preset-btn { padding: 4px 7px; }
  .h3d-anno-sub { display: none; }
  .h3d-readouts-grid { grid-template-columns: repeat(3,minmax(0,1fr)); gap: 4px; }
  .h3d-readout-cell { padding: 7px 4px; }
  .h3d-readout-val { flex-wrap: wrap; }
  .h3d-anno-title { font-size: 10px; }
  .h3d-orbit-hint { display: none; }
}
@container lab (max-width: 350px) {
  .h3d-dock { padding-inline: 9px; }
  .h3d-tag-text, .h3d-formula-tag::before { display: none; }
  .h3d-head-tools .h3d-tool-cluster { gap: 0; }
  .h3d-head-tools .h3d-tool-cluster .h3d-icon-btn { min-width: 28px; }
  .h3d-kicker-row { gap: 4px 8px; }
  .h3d-readout-cell { padding: 6px 3px; }
  .h3d-readout-cell .h3d-readout-label { line-height: 1.48; }
  .h3d-head-copy .h3d-philosophy { font-size: 14px; }
  .h3d-shell .h3d-preset-btn { padding-inline: 5px; }
  .h3d-slider-row .h3d-slider-val-btn { min-width: 0; }
  .h3d-preset-divider { display: none; }
  .h3d-anno-layer .h3d-anno-card { padding-inline: 4px; }
  .h3d-readout-cell .h3d-readout-val { font-size: 11px; }
}
@media (max-width: 600px) {
  .h3d-header, .h3d-dock { padding: 12px; gap: 10px; }
  .h3d-head-tools, .h3d-tool-cluster { flex-wrap: wrap; max-width: 100%; }
  .h3d-shell .h3d-icon-btn { min-height: 31px; min-width: 30px; }
  .h3d-shell:not(.is-expanded) .h3d-viewport-wrap { height: clamp(264px, 76vw, 340px); }
  .h3d-readouts-grid { gap: 4px; }
  .h3d-readout-cell { padding: 7px 5px; }
  .h3d-readout-cell .h3d-readout-val, .h3d-readout-cell .h3d-readout-label {
    white-space: normal; overflow-wrap: anywhere; font-size: 11.5px;
  }
  .h3d-shell .h3d-slider-row { gap: 6px; }
  .h3d-slider-row input { min-width: 0; }
  .h3d-shell .h3d-orbit-hint { display: none; }
  .h3d-shell .h3d-status-strip { bottom: 7px; font-size: 10.5px; }
  .h3d-anno-sub { display: none; }
  .h3d-anno-card { padding: 3px 6px; }
  .h3d-anno-title { font-size: 10px; }
}
@media (max-width: 860px) {
  .h3d-dock {
    grid-template-columns: minmax(0, 1fr);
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
