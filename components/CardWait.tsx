import styles from './CardWait.module.css';

// The capture listener also works before React hydrates the home links.
// No routing, request interception or changes to card input/results.
const routes = ["/tarot","/red-luan-heartbeat","/numerology","/ghost-asura","/insight","/match","/music","/zodiac","/bazi","/nameology","/dual-chart","/star-beasts","/3D","/nine-grid","/twenty-five-grid"];
const boot = `(() => {
  const routes = new Set(${JSON.stringify(routes)});
  const root = document.documentElement;
  let watchdog;
  function clear() {
    clearTimeout(watchdog);
    delete root.dataset.cardOpening;
  }
  function open(path) {
    clear();
    root.dataset.cardOpening = path;
    watchdog = setTimeout(() => {
      if (root.dataset.cardOpening && location.pathname === '/') clear();
    }, 60000);
  }
  if (routes.has(location.pathname)) open(location.pathname);
  document.addEventListener('click', e => {
    if (e.button || e.metaKey || e.altKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return;
    const link = e.target.closest?.('.home-feature-stack a[href]');
    if (!link || link.origin !== location.origin || link.target || link.hasAttribute('download')) return;
    if (routes.has(link.pathname)) open(link.pathname);
  }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') clear(); });
  addEventListener('popstate', clear);
  addEventListener('pagehide', clear);
  addEventListener('pageshow', e => { if (e.persisted) clear(); });
})();`;

export default function CardWait() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: boot }} />
      <div className={styles.wait} data-card-wait="" role="status" aria-live="polite" aria-atomic="true">
        <div className={styles.panel}>
          <div className={styles.seal} aria-hidden="true">
            {/* Same fish geometry as TaijiCoreVisual. No duplicate SVG IDs or hidden stages. */}
            <svg viewBox="-190 -190 380 380" focusable="false">
              <g fill="none" stroke="#edd098">
                <circle r="147" strokeWidth="8" pathLength="120" strokeDasharray="0.28 1.72" />
                <circle r="134" opacity=".7" strokeWidth="2" />
              </g>
              <circle r="120" fill="#fff6dc" />
              <path d="M0 -120 A120 120 0 0 1 0 120 A60 60 0 0 1 0 0 A60 60 0 0 0 0 -120Z" fill="#070d1a" />
              <circle cy="60" r="16" fill="#fff6dc" />
              <circle cy="-60" r="16" fill="#070d1a" />
              <circle r="120" fill="none" stroke="#e3bc77" strokeWidth="2" />
              <g fill="#ffdf98">
                <path d="M0 -178 6 -166 0 -154 -6 -166Z" />
                <path d="M0 178 6 166 0 154 -6 166Z" />
              </g>
            </svg>
          </div>
          <span className={styles.opening}>正在開啟</span>
          <span className={styles.working}>正在處理</span>
        </div>
      </div>
    </>
  );
}
