import { normalizeGbTex } from './gbMathNormalize.ts';

/**
 * Strip custom textbook semantic color macros `\T{role}{expr}` (including nested braces)
 * so copied LaTeX compiles directly in standard LaTeX / Overleaf / Typst / Markdown.
 */
export function stripSemanticMacros(tex: string): string {
  let out = '';
  let i = 0;

  while (i < tex.length) {
    if (tex.startsWith('\\T{', i)) {
      // Parse first brace group: {role}
      let j = i + 3;
      let depth = 1;
      while (j < tex.length && depth > 0) {
        if (tex[j] === '\\' && j + 1 < tex.length) {
          j += 2;
          continue;
        }
        if (tex[j] === '{') depth += 1;
        else if (tex[j] === '}') depth -= 1;
        j += 1;
      }
      // Skip optional whitespace between {role} and {expr}
      while (j < tex.length && /\s/.test(tex[j])) j += 1;

      // Parse second brace group: {expr}
      if (j < tex.length && tex[j] === '{') {
        const exprStart = j + 1;
        j += 1;
        let exprDepth = 1;
        while (j < tex.length && exprDepth > 0) {
          if (tex[j] === '\\' && j + 1 < tex.length) {
            j += 2;
            continue;
          }
          if (tex[j] === '{') exprDepth += 1;
          else if (tex[j] === '}') exprDepth -= 1;
          j += 1;
        }
        const inner = tex.slice(exprStart, exprDepth === 0 ? j - 1 : j);
        out += stripSemanticMacros(inner);
        i = j;
        continue;
      }
    }

    out += tex[i];
    i += 1;
  }

  return out;
}

/**
 * Produce clean, standard GB-normalized LaTeX suitable for direct copy into papers/reports.
 */
export function toCleanLatex(rawTex: string): string {
  const normalized = normalizeGbTex(rawTex);
  return stripSemanticMacros(normalized).replace(/\s+/g, ' ').trim();
}

function escapeCsvCell(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Convert tabular data to RFC-4180 CSV with UTF-8 BOM so Excel opens Chinese text cleanly.
 */
export function rowsToCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
): string {
  const lines: string[] = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function toPrettyJson(payload: unknown): string {
  return `${JSON.stringify(payload, null, 2)}\n`;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8',
): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea copy
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
