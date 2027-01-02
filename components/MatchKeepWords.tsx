'use client';

import { useEffect } from 'react';

/** 配對頁顯示用：把元素名、寶珠名包成不從詞中斷開的片段。不改文字內容。 */
const TOKENS = [
  '星淵虛空珠', '蒼嵐御風珠', '地脈琥珀珠', '潮汐回音珠', '燼星業火珠',
  '星淵の虚空珠', '蒼嵐の御風珠', '地脈の琥珀珠',
  '성연허공주(星淵虛空珠)', '창람어풍주(蒼嵐御風珠)', '지맥호박주(地脈琥珀珠)',
  '성연허공주', '창람어풍주', '지맥호박주',
  'Star-Abyss Void Orb', 'Azure Gale Orb', 'Earth-Vein Amber Orb',
  '地元素', '風元素', '空元素', '水元素', '火元素',
  '地の元素', '風の元素', '空の元素', '水の元素', '火の元素', '土の元素', '木の元素', '金の元素',
  '목(木) 원소', '화(火) 원소', '토(土) 원소', '금(金) 원소', '수(水) 원소',
  '목(木)', '화(火)', '토(土)', '금(金)', '수(水)',
  '相生', '相剋', '相克',
].sort((a, b) => b.length - a.length);

/** 列印時五行字各自上色。只加標記，不改畫面顏色與文字。 */
const ELEMENT_TOKENS: Array<[string, '金' | '木' | '水' | '火' | '土']> = ([
  ['金の元素', '金'], ['木の元素', '木'], ['水の元素', '水'], ['火の元素', '火'], ['土の元素', '土'],
  ['空の元素', '金'], ['風の元素', '木'], ['地の元素', '土'],
  ['空元素', '金'], ['風元素', '木'], ['风元素', '木'], ['水元素', '水'], ['火元素', '火'], ['地元素', '土'],
  ['금(金) 원소', '金'], ['목(木) 원소', '木'], ['수(水) 원소', '水'], ['화(火) 원소', '火'], ['토(土) 원소', '土'],
  ['공(空) 원소', '金'], ['풍(風) 원소', '木'], ['지(地) 원소', '土'],
  ['금(金)', '金'], ['목(木)', '木'], ['수(水)', '水'], ['화(火)', '火'], ['토(土)', '土'],
  ['공(空)', '金'], ['풍(風)', '木'], ['지(地)', '土'],
  ['Metal element', '金'], ['Wood element', '木'], ['Water element', '水'], ['Fire element', '火'], ['Earth element', '土'],
  ['Metal', '金'], ['Wood', '木'], ['Water', '水'], ['Fire', '火'], ['Earth', '土'],
  ['金', '金'], ['木', '木'], ['水', '水'], ['火', '火'], ['土', '土'],
  ['空', '金'], ['風', '木'], ['风', '木'], ['地', '土'],
] as Array<[string, '金' | '木' | '水' | '火' | '土']>).sort((a, b) => b[0].length - a[0].length);

const LATIN_ELEMENT = /^(Metal|Wood|Water|Fire|Earth)( element)?$/;
const ALIAS_ELEMENT = /^[空風风地]$/;

function latinBoundary(text: string, index: number, length: number) {
  const before = index === 0 ? '' : text[index - 1];
  const after = text[index + length] ?? '';
  return !/[A-Za-z-]/.test(before) && !/[A-Za-z-]/.test(after);
}

function aliasBoundary(text: string, index: number, length: number) {
  const before = index === 0 ? '' : text[index - 1];
  const after = text.slice(index + length);
  if (after.startsWith('元素') || after.startsWith('の元素') || after.startsWith('원소')) return true;
  const isolatedBefore = before === '' || /[：:、，,（(\s「『【＝=]/.test(before);
  const isolatedAfter = after === '' || /^[、，,。．・）)\s」』】＝=]/.test(after);
  return isolatedBefore && isolatedAfter;
}

function elementKeyFor(text: string) {
  const trimmed = text.replace(/\s+/g, '');
  const exact = ELEMENT_TOKENS.find(([token]) => token.replace(/\s+/g, '') === trimmed);
  if (exact) return exact[1];
  if (/^[金木水火土]$/.test(trimmed)) return trimmed as '金' | '木' | '水' | '火' | '土';
  if (trimmed === '空') return '金';
  if (trimmed === '風' || trimmed === '风') return '木';
  if (trimmed === '地') return '土';
  return '';
}

function markKeepElements(root: ParentNode) {
  root.querySelectorAll('.match-keep').forEach((node) => {
    const key = elementKeyFor(node.textContent || '');
    if (!key || !(node instanceof HTMLElement)) return;
    node.classList.add('match-element');
    node.dataset.printElement = key;
    node.dataset.elementLabel = key;
  });
}

function lockedFragment(text: string) {
  const span = document.createElement('span');
  span.dataset.i18nSkip = '1';
  span.textContent = text;
  return span;
}

function wrapTextNode(node: Text) {
  const parent = node.parentElement;
  if (!parent || parent.closest('.match-element, .sr-only, script, style, textarea')) return;
  const keepParent = parent.closest('.match-keep');
  if (keepParent) {
    const key = elementKeyFor(keepParent.textContent || '') || elementKeyFor(node.nodeValue || '');
    if (key && keepParent instanceof HTMLElement) {
      keepParent.classList.add('match-element');
      keepParent.dataset.printElement = key;
      keepParent.dataset.elementLabel = key;
    }
    return;
  }
  const text = node.nodeValue || '';
  const hasKeep = TOKENS.some((token) => text.includes(token));
  const hasElement = ELEMENT_TOKENS.some(([token]) => text.includes(token));
  if (!hasKeep && !hasElement) return;
  const frag = document.createDocumentFragment();
  let rest = text;
  while (rest) {
    let hit = '';
    let at = -1;
    let element: '金' | '木' | '水' | '火' | '土' | '' = '';
    let keep = false;
    for (const token of TOKENS) {
      const index = rest.indexOf(token);
      if (index >= 0 && (at < 0 || index < at || (index === at && token.length > hit.length))) {
        at = index;
        hit = token;
        element = ELEMENT_TOKENS.find(([label]) => label === token)?.[1] ?? '';
        keep = true;
      }
    }
    for (const [token, key] of ELEMENT_TOKENS) {
      let from = 0;
      let index = rest.indexOf(token, from);
      while (
        index >= 0
        && (
          (LATIN_ELEMENT.test(token) && !latinBoundary(rest, index, token.length))
          || (ALIAS_ELEMENT.test(token) && !aliasBoundary(rest, index, token.length))
        )
      ) {
        from = index + 1;
        index = rest.indexOf(token, from);
      }
      if (index < 0) continue;
      if (at < 0 || index < at || (index === at && token.length > hit.length)) {
        at = index;
        hit = token;
        element = key;
        keep = TOKENS.includes(token);
      }
    }
    if (at < 0 || !hit) {
      frag.append(lockedFragment(rest));
      rest = '';
      break;
    }
    if (at > 0) frag.append(lockedFragment(rest.slice(0, at)));
    const span = document.createElement('span');
    if (keep) span.className = 'match-keep';
    if (element) {
      span.classList.add('match-element');
      span.dataset.printElement = element;
      span.dataset.elementLabel = element;
    }
    span.textContent = hit;
    frag.append(span);
    rest = rest.slice(at + hit.length);
  }
  if (frag.childNodes.length === 0) return;
  parent.replaceChild(frag, node);
}

function breakPearlNames(root: ParentNode) {
  root.querySelectorAll('.match-pearl-name').forEach((node) => {
    if (!(node instanceof HTMLElement) || node.querySelector('wbr')) return;
    const text = node.textContent || '';
    const at = text.search(/[（(]/);
    if (at <= 0) return;
    const head = document.createElement('span');
    head.className = 'match-keep';
    head.textContent = text.slice(0, at);
    const tail = document.createElement('span');
    tail.className = 'match-keep';
    tail.textContent = text.slice(at);
    node.replaceChildren(head, document.createElement('wbr'), tail);
  });
}

function wrapAll(root: ParentNode) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }
  for (const node of nodes) wrapTextNode(node);
  markKeepElements(root);
  breakPearlNames(root);
}

function targetLang() {
  try {
    const stored = window.localStorage.getItem('interface-reading-language-v1');
    if (stored) return stored;
  } catch { /* 無痕模式讀不到就看畫面語言 */ }
  return document.documentElement.getAttribute('data-reading-lang')
    || document.documentElement.getAttribute('lang')
    || 'zh-Hant';
}

function markClassicalLang(root: ParentNode) {
  root.querySelectorAll('[data-asura-explain] blockquote, [data-asura-explain] [class*="firstLine"], [data-asura-explain] [class*="sourceTitle"], [data-asura-explain] [class*="sourceLine"]').forEach((node) => {
    if (node instanceof HTMLElement) node.lang = 'zh-Hant';
  });
}

function codePoints(text: string) {
  return Array.from(text);
}

function holdTogether(text: string) {
  const span = document.createElement('span');
  span.className = 'match-quote-hold';
  span.textContent = text;
  return span;
}

/** #48 尚未合併，main 沒有 quote-display-segments。這裡只保護審查點名的詞，不另建斷句表。 */
const KEEP_WORDS = ['君子', '大川', '大人', '小人', '無咎', '无咎', '惔亡', '利貞', '利贞', '元亨', '有孚', '童蒙', '初筮', '再三'];

function wrapRange(node: HTMLElement, start: number, end: number, className: string) {
  const nodes = textNodesOf(node);
  let seen = 0;
  let startNode: Text | null = null;
  let startOffset = 0;
  let endNode: Text | null = null;
  let endOffset = 0;
  for (const textNode of nodes) {
    const value = textNode.nodeValue || '';
    for (let index = 0; index < value.length; ) {
      const cp = value.codePointAt(index) || 0;
      const size = cp > 0xffff ? 2 : 1;
      if (seen === start) {
        startNode = textNode;
        startOffset = index;
      }
      seen += 1;
      index += size;
      if (seen === end) {
        endNode = textNode;
        endOffset = index;
      }
    }
  }
  if (!startNode || !endNode || start >= end) return null;
  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);
  const span = document.createElement('span');
  span.className = className;
  span.append(range.extractContents());
  if (!span.textContent) return null;
  range.insertNode(span);
  return span;
}

function unwrapMarks(node: HTMLElement) {
  node.querySelectorAll('.match-quote-hold, .match-quote-word').forEach((span) => {
    span.replaceWith(...Array.from(span.childNodes));
  });
  node.normalize();
  delete node.dataset.quoteHold;
}

function wordRanges(chars: string[]) {
  const text = chars.join('');
  const ranges: Array<[number, number]> = [];
  for (const word of KEEP_WORDS) {
    let from = 0;
    while (from < text.length) {
      const at = text.indexOf(word, from);
      if (at < 0) break;
      const start = codePoints(text.slice(0, at)).length;
      ranges.push([start, start + codePoints(word).length]);
      from = at + word.length;
    }
  }
  return ranges.sort((a, b) => b[0] - a[0]);
}

function expandHoldStart(start: number, ranges: Array<[number, number]>) {
  let next = start;
  let changed = true;
  while (changed) {
    changed = false;
    for (const [wordStart, wordEnd] of ranges) {
      if (wordStart < next && next < wordEnd) {
        next = wordStart;
        changed = true;
      }
    }
  }
  return next;
}

function textNodesOf(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }
  return nodes;
}

/** 原文裡的常用詞不拆開。最後 4 字黏在一起，放不下就改 3 字，再改 2 字。 */
function holdEdgePairs(node: HTMLElement) {
  unwrapMarks(node);
  const chars = codePoints(node.textContent || '');
  if (chars.length < 2) return;
  const ranges = wordRanges(chars);
  for (const [start, end] of ranges) wrapRange(node, start, end, 'match-quote-word');
  const rarePairs: Array<[number, number]> = [];
  for (let index = 0; index < chars.length - 1; index += 1) {
    if ((chars[index].codePointAt(0) || 0) > 0xffff) rarePairs.push([index, index + 2]);
  }
  for (const [start, end] of rarePairs.sort((a, b) => b[0] - a[0])) {
    wrapRange(node, start, end, 'match-quote-hold');
  }
  const limit = node.clientWidth || node.getBoundingClientRect().width;
  let chosen = 2;
  for (const count of [4, 3, 2]) {
    if (chars.length < count) continue;
    const start = expandHoldStart(chars.length - count, ranges);
    if (rarePairs.some(([rareStart, rareEnd]) => rareStart < chars.length && rareEnd > start)) continue;
    const span = wrapRange(node, start, chars.length, 'match-quote-hold');
    if (!span) continue;
    const fits = limit <= 0 || span.getBoundingClientRect().width <= limit + 1;
    if (fits || count === 2) {
      chosen = count;
      break;
    }
    span.replaceWith(...Array.from(span.childNodes));
    node.normalize();
  }
  node.dataset.quoteHold = String(chosen);
}

/** 解說區的主句與原文：常用詞與句尾不拆開，避免最後一行只剩一個字。 */
function keepQuotePairs(root: ParentNode) {
  root.querySelectorAll('[data-asura-explain] [class*="firstLine"], [data-asura-explain] [class*="bodyLine"], [data-asura-explain] [class*="honesty"], [data-asura-explain] blockquote, [data-asura-explain] [class*="sourceTitle"], [data-asura-explain] [class*="sourceLine"]').forEach((node) => {
    if (node instanceof HTMLElement) holdEdgePairs(node);
  });
}

function i18nReady() {
  const lang = targetLang();
  const ready = document.documentElement.getAttribute('data-i18n-ready');
  if (lang === 'zh-Hant' || lang === 'zh-TW') return ready === 'zh-Hant' || ready === 'zh-TW' || !ready;
  return ready === lang;
}

export default function MatchKeepWords() {
  useEffect(() => {
    const root = document.body;
    let wrapping = false;
    let timer = 0;
    const started = Date.now();
    const run = () => {
      if (wrapping) return;
      wrapping = true;
      observer.disconnect();
      try { wrapAll(root); markClassicalLang(root); keepQuotePairs(root); } finally {
        observer.observe(root, { childList: true, subtree: true, characterData: true });
        wrapping = false;
      }
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!i18nReady() && Date.now() - started < 8000) {
          schedule();
          return;
        }
        run();
      }, 50);
    };
    const observer = new MutationObserver(() => schedule());
    const langObserver = new MutationObserver(() => schedule());
    langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-reading-lang', 'data-i18n-ready'] });
    schedule();
    const openForPrint = () => {
      document.querySelectorAll('details').forEach((detail) => { detail.open = true; });
      run();
    };
    const printMedia = window.matchMedia('print');
    const onPrintMedia = () => { if (printMedia.matches) openForPrint(); };
    window.addEventListener('beforeprint', openForPrint);
    printMedia.addEventListener('change', onPrintMedia);
    window.addEventListener('resize', schedule);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      langObserver.disconnect();
      window.removeEventListener('beforeprint', openForPrint);
      printMedia.removeEventListener('change', onPrintMedia);
      window.removeEventListener('resize', schedule);
    };
  }, []);
  return null;
}
