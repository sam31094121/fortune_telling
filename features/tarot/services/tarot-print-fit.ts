import type { TarotPrintPage2 } from '@/features/tarot/services/tarot-print-profile';

const PAGE2_ORDER: TarotPrintPage2[] = [
  'compact',
  'long',
  'mid',
  'roomy',
  'open',
  'wide',
  'pair',
  'pairstrong',
  'faces',
];

function mm(px: number) {
  return (px * 25.4) / 96;
}

function page2HeightMm() {
  const cards = [...document.querySelectorAll('.reveal__meaning-card')];
  const footer = document.querySelector('.tarot-license-footer');
  if (cards.length < 3 || !footer) return null;
  const top = cards[1].getBoundingClientRect().top;
  const bottom = footer.getBoundingClientRect().bottom;
  return mm(bottom - top);
}

function limits(_profile: TarotPrintPage2) {
  return { min: 265, max: 276 };
}

/** 依列印版面實測第 2 頁高度，只調整牌義字級與牌圖，不改牌義文字。 */
export function fitTarotPrintLayout() {
  if (typeof document === 'undefined') return;
  const shell = document.querySelector('.tarot-original-shell');
  if (!(shell instanceof HTMLElement) || document.querySelectorAll('.reveal__meaning-card').length < 3) return;

  const root = document.documentElement;
  const body = document.body;
  const previousVisibility = body.style.visibility;
  const previousWidth = body.style.width;
  const previousMaxWidth = body.style.maxWidth;
  body.style.visibility = 'hidden';
  body.style.width = '190mm';
  body.style.maxWidth = '190mm';
  root.classList.add('tarot-print-measure');

  let best: TarotPrintPage2 = 'compact';
  shell.style.setProperty('--tarot-print-page2-gap', '0mm');
  for (const profile of PAGE2_ORDER) {
    shell.setAttribute('data-tarot-print-page2', profile);
    const height = page2HeightMm();
    if (height == null) break;
    if (height > limits(profile).max) break;
    best = profile;
  }

  shell.setAttribute('data-tarot-print-page2', best);
  let gap = 0;
  for (let step = 0; step < 24; step += 1) {
    const height = page2HeightMm();
    if (height == null || height >= limits(best).min || height + 1 > limits(best).max) break;
    gap += 1;
    shell.style.setProperty('--tarot-print-page2-gap', `${gap}mm`);
  }
  root.classList.remove('tarot-print-measure');
  body.style.visibility = previousVisibility;
  body.style.width = previousWidth;
  body.style.maxWidth = previousMaxWidth;
}
