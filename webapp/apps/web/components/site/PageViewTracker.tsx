'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { analytics } from '../../lib/api';

/**
 * Records one visit per storefront page the customer opens (path only). The API
 * ignores robots and anyone logged into the admin.
 */
export function PageViewTracker() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname === last.current) return;
    last.current = pathname;
    analytics.track({ eventType: 'page_view', page: pathname });
  }, [pathname]);

  return null;
}
