import { PageDocument } from '../types/v2';
import { getPageByPath } from '../content/page-registry';

/**
 * Legacy V1 -> V2 URL Migration Rules (STEP 08-04-08-B2)
 *
 * STRICT SAFETY RULES:
 * - Strictly 64 exact-match rules (3 metro hubs + 61 exact region & work-type ?k= queries).
 * - NEVER activates unless the target V2 PageDocument is actually accessible
 *   (PUBLIC + isOperatorApproved in Production; never redirects to 404/PRIVATE).
 * - NEVER bulk-redirects unmapped ?k= queries (141 unexpanded + 13 hold) to '/'.
 */
export interface LegacyRedirectRule {
  readonly sourcePath: string;
  readonly sourceQueryK: string | null;
  readonly targetPath: string;
}

export const LEGACY_REDIRECT_301_RULES: readonly LegacyRedirectRule[] = [
  {
    "sourcePath": "/sitemap-seoul",
    "sourceQueryK": null,
    "targetPath": "/areas/seoul"
  },
  {
    "sourcePath": "/sitemap-gyeonggi",
    "sourceQueryK": null,
    "targetPath": "/areas/gyeonggi"
  },
  {
    "sourcePath": "/sitemap-incheon",
    "sourceQueryK": null,
    "targetPath": "/areas/incheon"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "강북구-탄성코트",
    "targetPath": "/areas/seoul-gangbukgu"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "강북구-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gangbukgu"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "은평구-탄성코트",
    "targetPath": "/areas/seoul-eunpyeonggu"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "은평구-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-eunpyeonggu"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "마포구-탄성코트",
    "targetPath": "/areas/seoul-mapogu"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "마포구-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-mapogu"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "양천구-탄성코트",
    "targetPath": "/areas/seoul-yangcheongu"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "양천구-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-yangcheongu"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "강서구-탄성코트",
    "targetPath": "/areas/seoul-gangseogu"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "강서구-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gangseogu"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "구로구-탄성코트",
    "targetPath": "/areas/seoul-guro"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "구로구-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-guro"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "금천구-탄성코트",
    "targetPath": "/areas/seoul-geumcheon"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "금천구-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-geumcheon"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "관악구-탄성코트",
    "targetPath": "/areas/seoul-gwanak"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "관악구-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gwanak"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "불광동-탄성코트",
    "targetPath": "/areas/seoul-eunpyeonggu-bulgwangdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "갈현동-탄성코트",
    "targetPath": "/areas/seoul-eunpyeonggu-galhyeondong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "목동-탄성코트",
    "targetPath": "/areas/seoul-yangcheongu-mokdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "목동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-yangcheongu-mokdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "신월동-탄성코트",
    "targetPath": "/areas/seoul-yangcheongu-sinwoldong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "신월동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-yangcheongu-sinwoldong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "염창동-탄성코트",
    "targetPath": "/areas/seoul-gangseogu-yeomchangdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "염창동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gangseogu-yeomchangdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "등촌동-탄성코트",
    "targetPath": "/areas/seoul-gangseogu-deungchondong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "등촌동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gangseogu-deungchondong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "화곡동-탄성코트",
    "targetPath": "/areas/seoul-gangseogu-hwagokdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "화곡동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gangseogu-hwagokdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "가양동-탄성코트",
    "targetPath": "/areas/seoul-gangseogu-gayangdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "가양동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gangseogu-gayangdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "신도림동-탄성코트",
    "targetPath": "/areas/seoul-guro-sindorimdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "신도림동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-guro-sindorimdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "구로동-탄성코트",
    "targetPath": "/areas/seoul-guro-gurodong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "구로동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-guro-gurodong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "고척동-탄성코트",
    "targetPath": "/areas/seoul-guro-gocheokdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "고척동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-guro-gocheokdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "개봉동-탄성코트",
    "targetPath": "/areas/seoul-guro-gaebongdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "개봉동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-guro-gaebongdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "오류동-탄성코트",
    "targetPath": "/areas/seoul-guro-oryudong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "오류동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-guro-oryudong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "항동-탄성코트",
    "targetPath": "/areas/seoul-guro-hangdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "항동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-guro-hangdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "가산동-탄성코트",
    "targetPath": "/areas/seoul-geumcheon-gasandong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "가산동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-geumcheon-gasandong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "독산동-탄성코트",
    "targetPath": "/areas/seoul-geumcheon-doksandong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "독산동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-geumcheon-doksandong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "시흥동-탄성코트",
    "targetPath": "/areas/seoul-geumcheon-siheungdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "시흥동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-geumcheon-siheungdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "남현동-탄성코트",
    "targetPath": "/areas/seoul-gwanak-namhyeondong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "남현동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gwanak-namhyeondong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "신림동-탄성코트",
    "targetPath": "/areas/seoul-gwanak-sinrimdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "신림동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gwanak-sinrimdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "마곡동-탄성코트",
    "targetPath": "/areas/seoul-gangseogu-magokdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "마곡동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gangseogu-magokdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "천왕동-탄성코트",
    "targetPath": "/areas/seoul-guro-cheonwangdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "천왕동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-guro-cheonwangdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "봉천동-탄성코트",
    "targetPath": "/areas/seoul-gwanak-bongcheondong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "봉천동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-gwanak-bongcheondong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "양천신정동-탄성코트",
    "targetPath": "/areas/seoul-yangcheongu-sinjeongdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "양천신정동-베란다탄성코트",
    "targetPath": "/services/balcony/seoul-yangcheongu-sinjeongdong"
  },
  {
    "sourcePath": "/",
    "sourceQueryK": "계양구-탄성코트",
    "targetPath": "/areas/incheon-gyeyang"
  }
];

export type LegacyMigrationResolution =
  | { readonly action: 'REDIRECT_301'; readonly targetPath: string; readonly statusCode: 301 }
  | { readonly action: 'DEFERRED_TARGET_UNPUBLISHED'; readonly targetPath: string }
  | { readonly action: 'LEGACY_QUERY_UNMAPPED'; readonly kParam: string }
  | { readonly action: 'NONE' };

export function resolveLegacyRedirect(params: {
  pathname: string;
  kParam?: string | null;
  allPages: readonly PageDocument[];
  includeUnpublished?: boolean;
}): LegacyMigrationResolution {
  const { pathname, kParam, allPages, includeUnpublished } = params;
  const normalizedK = typeof kParam === 'string' && kParam.trim().length > 0 ? kParam.trim() : null;

  const matched = LEGACY_REDIRECT_301_RULES.find(
    (r) => r.sourcePath === pathname && r.sourceQueryK === normalizedK
  );

  if (matched) {
    const targetPage = getPageByPath(matched.targetPath, {
      pages: allPages,
      includeUnpublished,
    });
    if (targetPage) {
      return {
        action: 'REDIRECT_301',
        targetPath: targetPage.path,
        statusCode: 301,
      };
    }
    return {
      action: 'DEFERRED_TARGET_UNPUBLISHED',
      targetPath: matched.targetPath,
    };
  }

  if (pathname === '/' && normalizedK) {
    return {
      action: 'LEGACY_QUERY_UNMAPPED',
      kParam: normalizedK,
    };
  }

  return { action: 'NONE' };
}
