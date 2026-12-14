export interface VttCue {
  start: number;
  end: number;
  text: string;
}

function parseTimestamp(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    if (Number.isFinite(h) && Number.isFinite(m) && Number.isFinite(s)) {
      return h * 3600 + m * 60 + s;
    }
  } else if (parts.length === 2) {
    const m = Number(parts[0]);
    const s = Number(parts[1]);
    if (Number.isFinite(m) && Number.isFinite(s)) {
      return m * 60 + s;
    }
  }
  return Number.NaN;
}

/**
 * Parse a WebVTT subtitle file into timed cues (supports HH:MM:SS.mmm and MM:SS.mmm).
 */
export function parseVtt(raw: string): VttCue[] {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const cues: VttCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0);
    if (lines.length === 0) continue;

    const first = lines[0].trim();
    if (first.startsWith('WEBVTT') || first.startsWith('NOTE') || first.startsWith('STYLE')) {
      continue;
    }

    const timingIdx = lines.findIndex((l) => l.includes('-->'));
    if (timingIdx === -1) continue;

    const timingLine = lines[timingIdx];
    const [rawStart, rawEndRest] = timingLine.split('-->');
    if (!rawStart || !rawEndRest) continue;

    const rawEnd = rawEndRest.trim().split(/\s+/)[0] ?? '';
    const start = parseTimestamp(rawStart);
    const end = parseTimestamp(rawEnd);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;

    const text = lines
      .slice(timingIdx + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (!text) continue;

    cues.push({ start, end, text });
  }

  return cues;
}

/**
 * Return the active cue for a given playback timestamp (in seconds), or null.
 */
export function findActiveCue(cues: readonly VttCue[], currentTime: number): VttCue | null {
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (currentTime >= cue.start && currentTime <= cue.end) {
      return cue;
    }
  }
  return null;
}
