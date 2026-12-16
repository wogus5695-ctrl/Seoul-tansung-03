import { MeasurementContext } from '../types/v2';

/**
 * M11. MEASUREMENT EXTENSION POINT
 * Clean interface for future GA4 / GTM / Naver Analytics / CTA conversion tracking.
 * Strictly no-op in STEP 08-04-01 (zero unapproved external tracking scripts).
 */

export type CtaChannel = 'phone' | 'kakao';

export interface MeasurementAdapter {
  readonly name: string;
  trackPageView(ctx: MeasurementContext): void;
  trackCtaClick(ctx: MeasurementContext, channel: CtaChannel, location: string): void;
}

const noopAdapter: MeasurementAdapter = {
  name: 'noop',
  trackPageView() {},
  trackCtaClick() {},
};

let activeAdapter: MeasurementAdapter = noopAdapter;

export function registerMeasurementAdapter(adapter: MeasurementAdapter): void {
  activeAdapter = adapter;
}

export function getMeasurementAdapter(): MeasurementAdapter {
  return activeAdapter;
}

export function buildCtaDataAttributes(
  ctx: MeasurementContext,
  channel: CtaChannel,
  location: string
): Record<string, string> {
  return {
    'data-track-cta': channel,
    'data-track-location': location,
    'data-track-page-id': ctx.pageId,
    'data-track-page-type': ctx.pageType,
  };
}
