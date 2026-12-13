/**
 * Ranked Full-Text & Synonym Textbook Search Engine (Audit #32)
 * Searches across BOOK_SEARCH_INDEX, all 116 BOOK_CHAPTERS sections,
 * and all 92 Inquiry questions/intuitions/formulas with synonym expansion
 * and multi-token relevance scoring.
 */

import type { ActiveChapter, BookChapterMeta, BookSearchItem } from '../data/bookCatalog.ts';
import { inquiries } from '../data/inquiries.ts';

const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['半波振子', '对称振子', '73', '73.1', '73欧', '73ω', 'dipole', 'lambda/2', 'λ/2', '偶极子', '振子阻抗'],
  ['栅瓣', 'grating', '空间混叠', '混叠', '间距', 'd/λ'],
  ['驻波', 'vswr', 's11', '回波损耗', '反射系数', '匹配', '失配', '阻抗'],
  ['史密斯', 'smith', '圆图', '阻抗匹配'],
  ['弗里斯', 'friis', '链路预算', '路径损耗', 'fspl', '自由空间'],
  ['暗室', '近场', '远场', '2d^2', '紧缩场', 'catr', '静区', '吸波', 'fft'],
  ['极化', '圆极化', '轴比', 'ar', 'plf', '琼斯', '法拉第'],
  ['雨衰', '对流层', '大气', 'itu', '氧气', '水汽', 'k波段', 'ka波段'],
  ['电离层', '天波', 'muf', '临界频率', 'fo', 'tec', '双频', 'gnss', '北斗'],
  ['瑞利', '莱斯', '多径', '多普勒', '衰落', '相干带宽', '相干时间', 'ofdm'],
  ['微带', '贴片', 'patch', 'ifa', '手机', 'sar', '小型化'],
  ['mimo', '容量', 'ecc', '互耦', '波束形成', '自适应', 'mvdr'],
  ['抛物面', '喇叭', '口径', 'ruze', '公差', '反射面', '惠更斯'],
  ['菲涅耳', '绕射', '刃形', '两径', '视距', '地面波', '地波'],
  ['方向图', '波束宽度', 'hpbw', '副瓣', 'sll', '方向性', '增益', '效率'],
];

const STOP_WORDS = new Set([
  '为什么', '为何', '怎么', '如何', '什么', '是什么', '哪些', '哪里', '一下', '请问', '关于', '的', '了', '吗', '呢', '是', '在', '和', '与', '到',
]);

export function tokenizeSearchQuery(raw: string): string[] {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[？?！!，,。；;：:（）()「」《》“”"']/g, ' ');
  if (!cleaned) return [];

  const tokens = new Set<string>();
  const parts = cleaned.split(/\s+/).filter(Boolean);

  for (const part of parts) {
    if (!STOP_WORDS.has(part)) tokens.add(part);
    // Extract numeric + unit tokens (e.g. 73, 2.4, s11) and alphanumeric words
    const alnumMatches = part.match(/[a-z0-9.]+/g);
    if (alnumMatches) {
      for (const m of alnumMatches) {
        if (m.length >= 2 || /^\d+$/.test(m)) tokens.add(m);
      }
    }
    // Extract Chinese phrase substrings matching known domain vocabulary or 2-3 char n-grams
    const cjkRuns = part.match(/[\u4e00-\u9fa5]+/g);
    if (cjkRuns) {
      for (const run of cjkRuns) {
        let stripped = run;
        for (const sw of STOP_WORDS) {
          stripped = stripped.split(sw).join(' ');
        }
        for (const seg of stripped.split(/\s+/).filter(Boolean)) {
          if (seg.length >= 2) tokens.add(seg);
          if (seg.length >= 4) {
            // Sliding 2-char & 3-char windows for compound Chinese questions
            for (let i = 0; i <= seg.length - 2; i++) {
              const bi = seg.slice(i, i + 2);
              if (!STOP_WORDS.has(bi)) tokens.add(bi);
            }
            for (let i = 0; i <= seg.length - 3; i++) {
              const tri = seg.slice(i, i + 3);
              if (!STOP_WORDS.has(tri)) tokens.add(tri);
            }
          }
        }
      }
    }
  }

  return Array.from(tokens);
}

export function expandSynonyms(tokens: string[]): string[] {
  const expanded = new Set<string>();
  for (const tok of tokens) {
    for (const group of SYNONYM_GROUPS) {
      if (group.some((term) => term === tok || (tok.length >= 2 && (term.includes(tok) || tok.includes(term))))) {
        for (const term of group) {
          if (term !== tok) expanded.add(term);
        }
      }
    }
  }
  return Array.from(expanded);
}

let cachedExtraItems: BookSearchItem[] | null = null;

function buildSupplementalItems(chapters: BookChapterMeta[]): BookSearchItem[] {
  if (cachedExtraItems) return cachedExtraItems;
  const items: BookSearchItem[] = [];

  for (const ch of chapters) {
    for (const sec of ch.sections) {
      const inq = inquiries.get(sec.num);
      const isLab = sec.title.includes('实验');
      items.push({
        id: `sec-${sec.num}`,
        chapter: ch.id,
        section: sec.num,
        title: inq ? `${sec.title} · ${inq.question}` : sec.title,
        category: isLab ? 'sandbox' : 'concept',
        formulaTex: inq?.tex,
        summary: inq
          ? `${inq.intuition}（${inq.input} → ${inq.output}）`
          : `第 ${ch.id} 章 ${ch.title} · ${ch.subtitle}`,
        keywords: [
          sec.num,
          sec.title,
          ch.title,
          ...ch.keywords,
          ...(inq ? [inq.question, inq.input, inq.output, inq.argument] : []),
        ],
      });
    }
  }

  cachedExtraItems = items;
  return items;
}

export function rankedFullTextSearch(
  query: string,
  category: 'all' | 'concept' | 'formula' | 'sandbox',
  baseIndex: BookSearchItem[],
  chapters: BookChapterMeta[],
): BookSearchItem[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return baseIndex.filter((item) => category === 'all' || item.category === category);
  }

  const chapterMap = new Map<ActiveChapter, BookChapterMeta>();
  for (const ch of chapters) chapterMap.set(ch.id, ch);

  const tokens = tokenizeSearchQuery(q);
  const synTokens = expandSynonyms(tokens);

  const candidates = [...baseIndex, ...buildSupplementalItems(chapters)];
  const scored: Array<{ item: BookSearchItem; score: number }> = [];

  for (const item of candidates) {
    if (category !== 'all' && item.category !== category) continue;

    const chMeta = chapterMap.get(item.chapter);
    const titleLow = item.title.toLowerCase();
    const summaryLow = item.summary.toLowerCase();
    const kwLow = item.keywords.join(' ').toLowerCase();
    const secLow = `${item.section} 第${item.chapter}章 ch${item.chapter} ${chMeta?.title ?? ''}`.toLowerCase();
    const full = `${titleLow} ${summaryLow} ${kwLow} ${secLow}`;

    let score = 0;

    // Exact phrase match bonus
    if (titleLow.includes(q)) score += 60;
    else if (full.includes(q)) score += 35;

    // Direct token matches
    let matchedDirect = 0;
    for (const tok of tokens) {
      if (titleLow.includes(tok)) {
        score += 18;
        matchedDirect += 1;
      } else if (kwLow.includes(tok) || secLow.includes(tok)) {
        score += 12;
        matchedDirect += 1;
      } else if (summaryLow.includes(tok)) {
        score += 7;
        matchedDirect += 1;
      }
    }

    // Synonym expansion matches
    for (const syn of synTokens) {
      if (titleLow.includes(syn)) score += 8;
      else if (kwLow.includes(syn) || summaryLow.includes(syn)) score += 4;
    }

    // Prefer curated index entries slightly when scores tie
    if (!item.id.startsWith('sec-') && score > 0) score += 4;
    // Coverage bonus when multiple query tokens match
    if (tokens.length > 1 && matchedDirect >= 2) score += matchedDirect * 6;

    if (score >= 10) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  // Deduplicate by (chapter + section + category) keeping highest-scored hit
  const seen = new Set<string>();
  const out: BookSearchItem[] = [];
  for (const { item } of scored) {
    const dedupeKey = `${item.chapter}:${item.section}:${item.id.startsWith('sec-') ? 'sec' : item.id}`;
    if (seen.has(dedupeKey)) continue;
    // Also skip supplemental sec- entry if a curated item for the exact same section already appeared
    const secOnlyKey = `${item.chapter}:${item.section}`;
    if (item.id.startsWith('sec-') && seen.has(secOnlyKey)) continue;
    seen.add(dedupeKey);
    seen.add(secOnlyKey);
    out.push(item);
    if (out.length >= 24) break;
  }

  return out;
}
