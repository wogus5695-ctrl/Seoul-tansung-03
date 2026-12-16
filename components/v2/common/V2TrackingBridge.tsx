'use client';

import { useEffect } from 'react';
import { CtaChannel, getMeasurementAdapter } from '../../../lib/measurement/tracking-hooks';
import { PageType } from '../../../lib/types/v2';

export interface LocalCtaTrackEvent {
  readonly eventName: 'phone_click' | 'kakao_click';
  readonly channel: CtaChannel;
  readonly location: string;
  readonly pageId: string;
  readonly pageType: PageType;
  readonly path: string;
  readonly timestamp: string;
}

declare global {
  interface Window {
    __allcareTrackEvents?: LocalCtaTrackEvent[];
  }
}

/**
 * M11 Local CTA Tracking Bridge
 * Listens for clicks on [data-track-cta] anchors and forwards them to the active
 * MeasurementAdapter + local CustomEvent ('allcare:cta_click').
 * Zero external pixels or third-party scripts are loaded until operator approves an adapter.
 */
export function V2TrackingBridge() {
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.<HTMLElement>('[data-track-cta]');
      if (!anchor) return;

      const channel = anchor.getAttribute('data-track-cta') as CtaChannel | null;
      if (channel !== 'phone' && channel !== 'kakao') return;

      const location = anchor.getAttribute('data-track-location') || 'unknown';
      const pageId = anchor.getAttribute('data-track-page-id') || 'unknown';
      const pageType = (anchor.getAttribute('data-track-page-type') || 'HOME') as PageType;
      const path = window.location.pathname;

      const adapter = getMeasurementAdapter();
      adapter.trackCtaClick({ pageId, pageType, path }, channel, location);

      const detail: LocalCtaTrackEvent = {
        eventName: channel === 'phone' ? 'phone_click' : 'kakao_click',
        channel,
        location,
        pageId,
        pageType,
        path,
        timestamp: new Date().toISOString(),
      };

      if (!window.__allcareTrackEvents) {
        window.__allcareTrackEvents = [];
      }
      window.__allcareTrackEvents.push(detail);
      window.dispatchEvent(new CustomEvent('allcare:cta_click', { detail }));
    };

    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, []);

  return null;
}
