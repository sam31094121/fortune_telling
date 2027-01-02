'use client';
import { useId } from 'react';
import { ElementTreasureOrb } from '@/components/bazi/customer/ElementTreasureOrb';
import { PrintDaySeal, PrintOrbGlyph, shareInk } from '@/components/bazi/customer/PrintOrbArt';
import styles from './dual-chart.module.css';

const elements = ['木', '火', '土', '金', '水'] as const;
const colors = ['#43836a', '#b7584d', '#ab8745', '#d4b36a', '#477c9b'];
const starPoints = [[200,48],[332,143],[282,295],[118,295],[68,143]] as const;
// 列印用橫向橢圓：球往左右拉開吃滿框寬，木的十神字放在球左側，避開五角星交叉中心。
const printStarPoints = [[280,58],[468,148],[392,292],[168,292],[92,148]] as const;
const printLabelAt: Record<typeof elements[number], readonly [number, number]> = {
  木: [166, 50],
  火: [398, 46],
  土: [494, 226],
  金: [268, 344],
  水: [66, 226],
};
const textures = ['斜線', '點紋', '方格', '橫線', '直線'];
function sectorPath(start: number, share: number) {
  const point = (radius: number, turn: number) => { const angle = turn * Math.PI * 2 - Math.PI / 2; return `${80 + radius * Math.cos(angle)} ${80 + radius * Math.sin(angle)}`; };
  const mid = start + share / 2;
  const end = start + share;
  return `M${point(74, start)} A74 74 0 0 1 ${point(74, mid)} A74 74 0 0 1 ${point(74, end)} L${point(50, end)} A50 50 0 0 0 ${point(50, mid)} A50 50 0 0 0 ${point(50, start)} Z`;
}

export default function ElementRing({ dayMaster, percentages, colorPrint = false, seasonal, monochrome = false, hideCircle = false, showStar = false }: { dayMaster?: { stem?: string; element?: string }; colorPrint?: boolean; percentages: Record<typeof elements[number], number>; seasonal?: { title: string; note: string; elements: { element: string; text: string; tenGodText: string; tenGodShares: { name: string; percentage: number }[] }[] }; monochrome?: boolean; hideCircle?: boolean; showStar?: boolean }) {
  const printMode = colorPrint || monochrome;
  // 黑白影印用固定灰階：金偏淺銀灰、土偏深岩灰，拿掉整圖 grayscale 濾鏡以免毛筆字與百分比發毛。
  const gemColors = monochrome
    ? ['#6a6a6a', '#454545', '#1c1c1c', '#ececec', '#525252']
    : colorPrint ? ['#187a42', '#c42c28', '#c05610', '#d4a400', '#1768a8'] : colors;
  const paperLights = monochrome
    ? ['#c4c4c4', '#868686', '#4a4a4a', '#fafafa', '#9a9a9a']
    : colorPrint ? ['#d4f0dc', '#ffd4c8', '#ffd7a4', '#fff1a8', '#d4ecfb'] : ['#d3e1c1', '#f8d6bb', '#ecd3b5', '#fff0be', '#d6e7e8'];
  const paperEdges = monochrome
    ? ['#262626', '#161616', '#050505', '#9a9a9a', '#1c1c1c']
    : colorPrint ? ['#0b4a28', '#7a1614', '#7a3406', '#7a5c00', '#0c3f6c'] : ['#355e47', '#9d4d3b', '#945d45', '#9c702a', '#416f83'];
  const glyphInk = monochrome ? '#f7f7f7' : colorPrint ? '#201d19' : '#fffdf4';
  const metalInk = monochrome ? '#111111' : glyphInk;
  const labelPaper = monochrome ? '#ffffff' : colorPrint ? '#fbf6ea' : 'none';
  const labelInk = printMode ? '#111111' : '#f2e8d5';
  const generateStroke = monochrome ? '#3a3a3a' : colorPrint ? '#3d8a62' : '#88cfb6';
  const controlStroke = monochrome ? '#8a8a8a' : colorPrint ? '#c98990' : '#d59aaa';
  const id = useId().replace(/:/g, '');
  // 五行直列表依業主確認採金木水火土；各列數值直接顯示後端值。
  if (hideCircle) {
    const points = [
      { element: '金' },
      { element: '木' },
      { element: '水' },
      { element: '火' },
      { element: '土' },
    ] as const;
    const orbElement = { 土: '地', 火: '火', 木: '風', 水: '水', 金: '空' } as const;
    return <section className={styles.elementSummary} aria-label={seasonal?.title}>
      {!showStar && <p className={styles.micro}><strong>{seasonal?.title}</strong></p>}

      {showStar ? <figure className={styles.seasonStar}>
        <svg viewBox={printMode ? '0 0 560 400' : '0 -16 400 414'} role="img" aria-label="五行相生相剋與季節旺衰" aria-describedby={id+'description'}>
          <desc id={id+'description'}>{seasonal?.elements.map(item =>
            [item.element, item.text, ...item.tenGodShares.map(god => god.name)].join(' ')
          ).join('；')}</desc>
          <defs>
            <linearGradient id={id+'bezel'} x2=".72" y2="1" gradientUnits="objectBoundingBox">
              {monochrome
                ? <><stop stopColor="#5a5a5a"/><stop offset=".22" stopColor="#f2f2f2"/><stop offset=".48" stopColor="#9a9a9a"/><stop offset=".69" stopColor="#2c2c2c"/><stop offset=".89" stopColor="#d8d8d8"/><stop offset="1" stopColor="#4a4a4a"/></>
                : <><stop stopColor="#807566"/><stop offset=".22" stopColor="#fff1ca"/><stop offset=".48" stopColor="#bca681"/><stop offset=".69" stopColor="#544c44"/><stop offset=".89" stopColor="#dfcba2"/><stop offset="1" stopColor="#756858"/></>}
            </linearGradient>
            {gemColors.map((color, i) => <radialGradient key={color} id={id+'gem'+i} cx="30%" cy="20%" r="85%">
              <stop stopColor={printMode ? paperLights[i] : '#d5d5bd'} />
              <stop offset={printMode ? '.55' : '.27'} stopColor={color} />
              {!printMode && <stop offset=".64" stopColor={color} />}
              <stop offset="1" stopColor={printMode ? paperEdges[i] : '#121522'} />
            </radialGradient>)}
            {[generateStroke, controlStroke].map((color,i) => <marker key={color} id={id+'arrow'+i} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L8 4L0 8Z" fill={color}/></marker>)}
          </defs>
          <circle cx={printMode ? 280 : 200} cy={printMode ? 188 : 177} r={printMode ? 168 : 145} fill="none" stroke={monochrome ? '#8a8a8a' : '#b69c68'} strokeOpacity={monochrome ? '.35' : '.22'}/>
          {(printMode ? printStarPoints : starPoints).flatMap(([x,y], i) => [1,2].map(step => {
            const points = printMode ? printStarPoints : starPoints;
            const [tx,ty] = points[(i+step)%5];
            const length = Math.hypot(tx-x,ty-y);
            const dx = (tx-x)/length, dy = (ty-y)/length;
            // 長對角線的外框會罩住土、金兩球；線端再往外收，箭頭仍停在球外。
            const longPrint = printMode && length > 240;
            const gap = printMode ? (longPrint ? 104 : 64) : (length > 180 ? 72 : 58);
            const gapEnd = printMode ? (longPrint ? 106 : 66) : (length > 180 ? 74 : 60);
            return <line key={i+'-'+step} x1={x+dx*gap} y1={y+dy*gap} x2={tx-dx*gapEnd} y2={ty-dy*gapEnd}
              stroke={step===1?generateStroke:controlStroke} strokeWidth="1.8" strokeDasharray={step===2?'4 5':undefined} markerEnd={'url(#'+id+'arrow'+(step-1)+')'} />;
          }))}
          {printMode && dayMaster?.stem && dayMaster.element && (
            <g transform="translate(280 188)" textAnchor="middle" fill={labelInk} data-bazi-center-seal="true">
              <PrintDaySeal monochrome={monochrome} />
              <text y="-6" fontSize="15" fontWeight="600">日主</text>
              <text y="16" className={styles.seasonBrush} fontSize="20" fontWeight="700">{dayMaster.stem}{dayMaster.element}</text>
            </g>
          )}
          {printMode && elements.map((el, i) => {
            const shares = seasonal?.elements.find(item => item.element === el)?.tenGodShares ?? [];
            const [lx, ly] = printLabelAt[el];
            return <g key={el + '-plates'} transform={'translate(' + lx + ' ' + ly + ')'}>
              {shares.map((god, row) => {
                const y = row * 26;
                return <rect key={god.name} data-ten-god-plate="" x="-54" y={y - 16} width="108" height="22" rx="3" fill={labelPaper} />;
              })}
            </g>;
          })}
          {elements.map((el, i) => {
            const ink = monochrome && el === '金' ? metalInk : (printMode ? (monochrome ? glyphInk : '#201d19') : glyphInk);
            const seasonInk = monochrome && el === '金' ? metalInk : (colorPrint ? glyphInk : monochrome ? '#f4f4f4' : '#fff0c7');
            return <g key={el} transform={'translate(' + (printMode ? printStarPoints[i] : starPoints[i]).join(' ') + ')'} textAnchor="middle">
            <g transform={printMode ? 'scale(1.30)' : 'scale(1.3)'}>
            <circle cy="1.5" r="39" fill={monochrome ? '#1a1a1a' : '#27202b'}/>
            <circle r="38.5" fill={'url(#'+id+'bezel)'}/>
            <circle r="35.5" fill={'url(#'+id+'gem'+i+')'} stroke={monochrome ? '#1f1f1f' : '#302e35'} strokeWidth="1.4"/>
            <path d={colorPrint && el === '金' ? 'M-23 -22 Q-13 -33 1 -32 Q-11 -30 -23 -22Z' : 'M-28 -12 Q-23 -31 -4 -32 Q6 -32 12 -28 Q-10 -29 -27 -10Z'} fill={monochrome ? '#ffffff' : '#fff8e8'} opacity={monochrome ? '.42' : '.65'}/>
            <path d="M-17 28 Q4 39 23 23" fill="none" stroke={gemColors[i]} strokeWidth="2" strokeLinecap="round"/>
            {printMode
              ? <g transform="translate(0 -13)" fill={ink} color={ink}><PrintOrbGlyph name={orbElement[el]} /></g>
              : <text className={styles.seasonBrush} x="0" y={printMode ? -2 : -6} fill={ink} fontSize={printMode ? 32 : 30}>{orbElement[el]}</text>}
            <text className={styles.seasonBrush} x={Number.isFinite(percentages[el]) ? -21 : 0} y="19" fill={seasonInk} fontSize="14">{seasonal?.elements.find(item=>item.element===el)?.text}</text>
            {Number.isFinite(percentages[el]) && (
              <text data-element-percent="" x="9.5" y="19" fill={seasonInk} fontSize="12.5" fontWeight="700"
                fontFamily="Arial, sans-serif" style={{ fontVariantNumeric: 'tabular-nums' }}>{percentages[el]}%</text>
            )}
            </g>
          </g>;
          })}
          {elements.map((el, i) => {
            const shares = seasonal?.elements.find(item => item.element === el)?.tenGodShares ?? [];
            const labelPoint = printMode ? printLabelAt[el] : starPoints[i];
            const shareColor = colorPrint && !monochrome ? shareInk[el] ?? labelInk : labelInk;
            return <g key={el + '-labels'} transform={'translate(' + labelPoint.join(' ') + ')'} textAnchor="middle" color={shareColor}>
              {shares.map((god, row) => {
                const y = printMode ? row * 26 : 69 + row * 20;
                return <g key={god.name}><text data-ten-god-label="" x={Number.isFinite(god.percentage) ? -30 : 0} y={y} fill={shareColor} fontSize={printMode ? 20 : 16}
                  fontFamily={printMode ? 'Ma Shan Zheng, DFKai-SB, BiauKai, Kaiti TC, KaiTi, serif' : undefined}
                  stroke={printMode ? 'none' : '#191723'} strokeWidth={printMode ? 0 : 4} paintOrder="stroke">{god.name}</text>
                  {Number.isFinite(god.percentage) && (
                    <text data-god-share={god.name} x="50" y={y} textAnchor="end" fill={shareColor}
                      fontSize="17" fontFamily="Arial, sans-serif" fontWeight="600" style={{ fontVariantNumeric: 'tabular-nums' }}>{god.percentage}%</text>
                  )}
                </g>;
              })}
            </g>;
          })}
        </svg>
        {printMode && <strong className={styles.orbitPrintTitle}>
          {Array.from('五元素相生相剋的圖', char => <span key={char}>{char}</span>)}
        </strong>}
      </figure> :
      <table aria-label="五行季節旺衰與現有加權統計對照" className={styles.elementComparisonTable}>
        <thead><tr><th>五行</th><th>季節旺衰</th></tr></thead>
        <tbody>{points.map(p => <tr key={p.element} data-element={p.element}>
          <th scope="row"><span className={styles.elementRowOrb}>{!monochrome && <ElementTreasureOrb element={orbElement[p.element]} released animated={false} preview visualScale={.7} />}<span className={styles.elementRowName}>{p.element}</span></span><small style={{ display: 'block', fontWeight: 400, fontSize: 12 }}>{seasonal?.elements.find(item => item.element === p.element)?.tenGodShares.map(god => <span key={god.name} className={styles.elementGodShare}><span>{god.name}</span></span>)}</small></th>
          <td>{seasonal?.elements.find(item => item.element === p.element)?.text}</td>
        </tr>)}</tbody>
      </table>}
    </section>;
  }
  const total = elements.reduce((sum, el) => sum + percentages[el], 0);
  let accumulated = 0;
  const sectors = elements.map((element, index) => {
    const share = total > 0 ? percentages[element] / total : 0;
    const start = accumulated;
    accumulated += share;
    return { element, index, share, start, pattern: `url(#${id}-texture-${index})` };
  });
  return <section className={styles.elementSummary} aria-label="五行加權比例">
    <svg className={hideCircle ? undefined : styles.elementRingSvg} style={hideCircle ? { position: 'absolute', width: 0, height: 0, overflow: 'hidden' } : undefined} aria-hidden={hideCircle || undefined} viewBox="0 0 160 160" role={hideCircle ? undefined : 'img'} aria-label={hideCircle ? undefined : elements.map(el => el).join('、')}>
      <defs>{elements.map((el, index) => <pattern key={el} id={`${id}-texture-${index}`} patternUnits="userSpaceOnUse" width="6" height="6"><rect width="6" height="6" fill="white" />
        {index === 0 && <path d="M-1 1L1-1M0 6L6 0M5 7L7 5" stroke="#222" strokeWidth="1" />}
        {index === 1 && <circle cx="3" cy="3" r="1.15" fill="#222" />}
        {index === 2 && <path d="M0 0H6M0 0V6" stroke="#333" strokeWidth="1" />}
        {index === 3 && <path d="M0 3H6" stroke="#222" strokeWidth="1" />}
        {index === 4 && <path d="M3 0V6" stroke="#222" strokeWidth="1" />}
      </pattern>)}</defs>
      {sectors.filter(s => s.share > 0).map(s => <path key={s.element} data-element={s.element} data-percentage={percentages[s.element]} className={styles.ringSector} d={sectorPath(s.start, s.share)} fill={monochrome ? s.pattern : colors[s.index]} />)}
      {sectors.filter(s => s.share > 0).map(s => { const angle = s.start * Math.PI * 2 - Math.PI / 2; return <line key={s.element} x1={80 + 50 * Math.cos(angle)} y1={80 + 50 * Math.sin(angle)} x2={80 + 74 * Math.cos(angle)} y2={80 + 74 * Math.sin(angle)} stroke="#333" strokeWidth=".8" />; })}
      <circle cx="80" cy="80" r="74" fill="none" stroke="#444" strokeWidth=".8" /><circle cx="80" cy="80" r="50" fill="none" stroke="#444" strokeWidth=".8" />
      <text x="80" y="79" textAnchor="middle" fontSize="24" fontWeight="700" fill="currentColor">五行</text><text x="80" y="99" textAnchor="middle" fontSize="11" fill="currentColor">分布</text>
    </svg>
    <div className={styles.elementLegend}>{sectors.map(s => <span key={s.element}><svg viewBox="0 0 14 14" aria-hidden="true"><rect x=".5" y=".5" width="13" height="13" stroke="#555" strokeWidth="1" fill={monochrome ? s.pattern : colors[s.index]} className={styles.ringSwatch} /></svg>{s.element}<small> {textures[s.index]}</small></span>)}</div>
    <p className={styles.micro}>含天干、地支、藏干與月令</p>
  </section>;
}
