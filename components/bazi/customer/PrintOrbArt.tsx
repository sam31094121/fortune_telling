import { orbBrushPaths, printBrushPaths, windStrokes } from '@/app/dual-chart/orb-brush-paths';

export const shareInk: Readonly<Partial<Record<string, string>>> = {
  木: '#12583e', 火: '#932822', 土: '#743b1c', 金: '#795600', 水: '#164f80',
};

/** Print outlines stay intact during client-side PDF rasterization. */
export function PrintOrbGlyph({ name }: { name: string }) {
  if (name === '火' || name === '水') {
    return <path transform="scale(1.05) translate(10 7)" d={orbBrushPaths[name]} aria-label={name} />;
  }
  if (name === '風') return <g aria-label={name}>{windStrokes.map(d => <path key={d} d={d} />)}</g>;
  if (name !== '地' && name !== '空') return null;
  return <path d={printBrushPaths[name]} aria-label={name} stroke="currentColor" strokeWidth=".35" strokeLinejoin="round" />;
}

/** A 72-unit medallion inside the existing central gap. */
export function PrintDaySeal({ monochrome = false }: { monochrome?: boolean }) {
  const bronze = monochrome ? '#505050' : '#906a34';
  const wash = monochrome ? '#ededed' : '#f4ede0';
  return <g role="presentation" fill="none" stroke={bronze}>
    <circle r="35" strokeWidth="1.2" />
    <circle r="32.2" strokeWidth=".6" />
    <g stroke="none" transform="rotate(-28)">
      <path fill={wash} d="M0 -30A30 30 0 0 1 0 30A15 15 0 0 1 0 0A15 15 0 0 0 0 -30Z" />
      <circle cy="-15" r="3.4" fill={wash} />
      <circle cy="15" r="3.4" fill="white" />
    </g>
  </g>;
}
