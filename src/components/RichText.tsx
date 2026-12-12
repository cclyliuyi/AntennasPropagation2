import React, { memo, useMemo } from 'react';
import { Formula } from './Formula.tsx';
import {
  mightContainInlineMath,
  splitInlineMath,
  type MathSegment,
} from '../utils/inlineMath.ts';

interface RichTextProps {
  text: string | null | undefined;
  className?: string;
  /** Optional pre-split segments (internal fast path from MathProse) */
  preSplit?: MathSegment[];
}

/**
 * Renders descriptive prose with inline formulas automatically typeset via KaTeX
 * (conforming to GB/T 3102.11 via Formula -> normalizeGbTex).
 */
export const RichText = memo(function RichText({ text, className, preSplit }: RichTextProps) {
  const segments = useMemo(
    () => preSplit ?? (text ? splitInlineMath(text) : []),
    [text, preSplit],
  );

  if (!text) return null;
  if (segments.length === 1 && segments[0].type === 'text') {
    return className ? <span className={className}>{text}</span> : <>{text}</>;
  }

  const content = segments.map((seg, idx) =>
    seg.type === 'math' ? (
      <Formula key={idx} tex={seg.value} className="inline-math" />
    ) : (
      <React.Fragment key={idx}>{seg.value}</React.Fragment>
    ),
  );

  return className ? <span className={className}>{content}</span> : <>{content}</>;
});

const SKIP_INTRINSIC_TAGS = new Set([
  'svg',
  'canvas',
  'code',
  'pre',
  'script',
  'style',
  'input',
  'select',
  'option',
  'textarea',
  'math',
  'img',
  'br',
  'hr',
  'output',
  'meter',
  'progress',
]);

// Fast-path: live numeric slider readouts (e.g. "60.5 GHz", "-12.34 dB", "99.95%", "120 km")
// never contain LaTeX or Unicode math expressions, so skip splitCache churn during 60Hz dragging.
const PLAIN_NUMERIC_READOUT_RE =
  /^[+\-−]?\d+(?:\.\d+)?(?:\s*(?:%|°|dB[im]?|dBi|dBm|dBW|GHz|MHz|kHz|Hz|km|mm|cm|nm|μm|m|ms|μs|ns|s|hPa|K|℃|°C|Ω|kΩ|MΩ|V|mV|A|mA|W|mW|kW|N|M|bps|kbps|Mbps|Gbps|TECU|mm\/h|g\/m³|N\/km|M\/km|dB\/km|km\/s|m\/s|rad|sr|个|元|条|格|跳|倍))?$/;

function splitIfMath(text: string): MathSegment[] | null {
  if (text.length <= 28 && PLAIN_NUMERIC_READOUT_RE.test(text.trim())) return null;
  if (!mightContainInlineMath(text)) return null;
  const segs = splitInlineMath(text);
  if (segs.length === 0 || (segs.length === 1 && segs[0].type === 'text')) {
    return null;
  }
  return segs;
}

function transformNode(node: React.ReactNode): React.ReactNode {
  if (typeof node === 'string') {
    if (!node.trim()) return node;
    const segs = splitIfMath(node);
    if (!segs) return node;
    return <RichText text={node} preSplit={segs} />;
  }
  if (node == null || typeof node === 'boolean' || typeof node === 'number') {
    return node;
  }
  if (Array.isArray(node)) {
    let changed = false;
    const out: React.ReactNode[] = [];
    let textBuf = '';
    let textPieces: Array<string | number> = [];

    const flushText = (keyIdx: number) => {
      if (textPieces.length === 0) return;
      const segs = textBuf.trim() ? splitIfMath(textBuf) : null;
      if (segs) {
        out.push(<RichText key={`rt-${keyIdx}`} text={textBuf} preSplit={segs} />);
        changed = true;
      } else {
        for (let k = 0; k < textPieces.length; k++) out.push(textPieces[k]);
      }
      textBuf = '';
      textPieces = [];
    };

    for (let i = 0; i < node.length; i++) {
      const child = node[i];
      if (typeof child === 'string' || typeof child === 'number') {
        textBuf += String(child);
        textPieces.push(child);
      } else {
        flushText(i);
        const transformed = transformNode(child);
        if (transformed !== child) changed = true;
        if (React.isValidElement(transformed) && transformed.key == null) {
          out.push(React.cloneElement(transformed, { key: `el-${i}` }));
        } else {
          out.push(transformed);
        }
      }
    }
    flushText(node.length);
    return changed ? out : node;
  }
  if (React.isValidElement(node)) {
    const el = node as React.ReactElement<Record<string, unknown>>;
    const type = el.type;

    if (type === React.Fragment) {
      const children = el.props.children as React.ReactNode;
      if (children == null) return el;
      const next = transformNode(children);
      return next === children ? el : React.cloneElement(el, undefined, next);
    }

    if (typeof type !== 'string') {
      return el;
    }

    if (SKIP_INTRINSIC_TAGS.has(type)) {
      return el;
    }

    const props = el.props;
    if (
      props['data-no-math'] === 'true' ||
      props['data-no-math'] === true ||
      props.dangerouslySetInnerHTML != null
    ) {
      return el;
    }

    const children = props.children as React.ReactNode;
    if (children == null) return el;

    const next = transformNode(children);
    return next === children ? el : React.cloneElement(el, undefined, next);
  }

  return node;
}

interface MathProseProps {
  children: React.ReactNode;
}

/**
 * Declaratively transforms direct JSX text nodes inside intrinsic HTML elements
 * (`<p>`, `<h2>`, `<td>`, `<li>`, `<aside>`, `<div>`, `<span>`, etc.) to render
 * embedded formulas via KaTeX without touching React subcomponents, `<code>`, `<svg>`,
 * `<canvas>`, or elements with `data-no-math="true"`.
 */
export function MathProse({ children }: MathProseProps) {
  return <>{transformNode(children)}</>;
}
