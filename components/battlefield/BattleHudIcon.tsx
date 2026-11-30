/** 寶石捷連線戰鬥列圖示：純 SVG，不含文字節點。aria-hidden，名稱由外層 aria-label 負責。 */
export type HudIconName =
  | 'home' | 'cards' | 'help' | 'forfeit' | 'repick' | 'ok' | 'cancel'
  | 'retry' | 'next' | 'reconnect' | 'leave' | 'enhance' | 'mute' | 'unmute';

const PATHS: Record<HudIconName, string> = {
  home: 'M3 10 L12 3 L21 10 V20 H15 V14 H9 V20 H3 Z',
  cards: 'M5 6 H15 V18 H5 Z M9 4 H19 V16',
  help: 'M12 4 A5 5 0 0 1 12 14 V16 M12 19 V21',
  forfeit: 'M5 21 V4 H6 L16 8 6 12 H5',
  repick: 'M5 8 A7 7 0 1 1 5 16 M5 8 V3 M5 8 H9',
  ok: 'M4 12 L9 17 L20 6',
  cancel: 'M6 6 L18 18 M18 6 L6 18',
  retry: 'M7 7 A7 7 0 1 1 7 17 M7 7 H3 M7 7 V3',
  next: 'M6 5 L16 12 L6 19 Z M17 5 V19',
  reconnect: 'M6 9 A6 6 0 1 1 6 15 M6 9 H2 M6 9 V5',
  leave: 'M4 5 H13 V19 H4 Z M14 12 H21 M18 8 L21 12 L18 16',
  enhance: 'M12 3 L14 10 L21 12 L14 14 L12 21 L10 14 L3 12 L10 10 Z',
  mute: 'M5 10 H8 L13 6 V18 L8 14 H5 Z M16 9 L20 15 M20 9 L16 15',
  unmute: 'M5 10 H8 L13 6 V18 L8 14 H5 Z M16 9 A5 5 0 0 1 16 15',
};

export default function BattleHudIcon({ name }: { name: HudIconName }) {
  return (
    <svg className="hudIcon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
