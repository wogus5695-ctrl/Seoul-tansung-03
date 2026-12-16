'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

interface V2HeaderChromeProps {
  readonly children: React.ReactNode;
}

/**
 * Home-only Overlay Header wrapper.
 * - On '/': starts as a translucent frosted overlay over the Full-width Hero,
 *   then transitions smoothly to solid white/warm-stone after scrolling.
 * - On all other routes: preserves the exact existing sticky white V2Header.
 */
export function V2HeaderChrome({ children }: V2HeaderChromeProps) {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!isHome) {
      setScrolled(false);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHome]);

  if (!isHome) {
    return (
      <header className="w-full bg-white/95 backdrop-blur-sm border-b border-[#E2DBD0] sticky top-0 z-40">
        {children}
      </header>
    );
  }

  return (
    <header
      className={`w-full fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-[#E2DBD0] shadow-xs'
          : 'bg-white/80 backdrop-blur-md border-b border-white/40'
      }`}
    >
      {children}
    </header>
  );
}
