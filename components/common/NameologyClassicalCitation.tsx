'use client';

import { useEffect, useState } from 'react';
import ClassicalPageCitation from '@/components/common/ClassicalPageCitation';
import { resolveNameologyCitationId } from '@/lib/classical-page-citations';

/** 姓名學兩種模式共用外層出處；只讀網址 mode，不改姓名學運算。 */
export default function NameologyClassicalCitation() {
  const [pageId, setPageId] = useState(() => resolveNameologyCitationId(null));

  useEffect(() => {
    const sync = () => {
      setPageId(resolveNameologyCitationId(new URLSearchParams(window.location.search).get('mode')));
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  return <ClassicalPageCitation pageId={pageId} />;
}
