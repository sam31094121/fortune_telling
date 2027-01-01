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

function wrapTextNode(node: Text) {
  const parent = node.parentElement;
  if (!parent || parent.closest('.match-keep, script, style, textarea')) return;
  const text = node.nodeValue || '';
  if (!TOKENS.some((token) => text.includes(token))) return;
  const frag = document.createDocumentFragment();
  let rest = text;
  while (rest) {
    let hit = '';
    let at = -1;
    for (const token of TOKENS) {
      const index = rest.indexOf(token);
      if (index >= 0 && (at < 0 || index < at || (index === at && token.length > hit.length))) {
        at = index;
        hit = token;
      }
    }
    if (at < 0) {
      frag.append(rest);
      break;
    }
    if (at > 0) frag.append(rest.slice(0, at));
    const span = document.createElement('span');
    span.className = 'match-keep';
    span.textContent = hit;
    frag.append(span);
    rest = rest.slice(at + hit.length);
  }
  parent.replaceChild(frag, node);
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
}

export default function MatchKeepWords() {
  useEffect(() => {
    const root = document.body;
    wrapAll(root);
    const observer = new MutationObserver(() => wrapAll(root));
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    const openForPrint = () => {
      document.querySelectorAll('details').forEach((detail) => { detail.open = true; });
    };
    const printMedia = window.matchMedia('print');
    const onPrintMedia = () => { if (printMedia.matches) openForPrint(); };
    window.addEventListener('beforeprint', openForPrint);
    printMedia.addEventListener('change', onPrintMedia);
    return () => {
      observer.disconnect();
      window.removeEventListener('beforeprint', openForPrint);
      printMedia.removeEventListener('change', onPrintMedia);
    };
  }, []);
  return null;
}
