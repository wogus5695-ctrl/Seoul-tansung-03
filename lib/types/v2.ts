/**
 * Allcare Elastic Coating V2.0 Core Data Contracts
 * Common technical types decoupled from brand-specific content.
 */

export type EditorialStatus = 'DRAFT' | 'REVIEW' | 'READY';
export type VisibilityStatus = 'PRIVATE' | 'PUBLIC' | 'RETIRED';
export type IndexPolicy = 'ALLOW' | 'NOINDEX';

export type PageType =
  | 'HOME'
  | 'SERVICE_INDEX'
  | 'SERVICE'
  | 'AREA_INDEX'
  | 'AREA'
  | 'SERVICE_AREA'
  | 'CASE_INDEX'
  | 'CASE'
  | 'GUIDE_INDEX'
  | 'GUIDE'
  | 'ABOUT'
  | 'CONTACT';

export type ImageRole =
  | 'BRAND'
  | 'HERO'
  | 'SERVICE_CARD'
  | 'CASE_COVER'
  | 'CASE_BEFORE'
  | 'CASE_DURING'
  | 'CASE_AFTER'
  | 'OG'
  | 'CONTENT'
  | 'DECORATIVE';

export interface SiteConfigV2 {
  readonly brandName: string;
  readonly brandNameEn: string;
  readonly businessName: string;
  readonly businessCategory: string;
  readonly siteOrigin: string;
  readonly siteHost: string;
  readonly phone: string | null;
  readonly phoneHref: string | null;
  readonly kakaoConsultUrl: string | null;
  readonly businessNumber: string | null;
  readonly representativeName: string | null;
  readonly address: string | null;
  readonly naverSiteVerification: string | null;
  readonly googleSiteVerification: string | null;
  readonly defaultOgImageId: string;
  readonly brandLogoImageId: string;
  readonly brandMarkImageId: string;
}

export type MediaUsageScope = 'GLOBAL' | 'SERVICES_ONLY' | 'REGIONAL_CASE' | 'CTA_DECORATIVE';
export type MediaRegionAttribution = 'GENERAL_REFERENCE' | 'CONFIRMED_SITE';

export interface MediaAsset {
  readonly imageId: string;
  readonly filePath: string; // Public URL path starting with '/'
  readonly width: number;
  readonly height: number;
  readonly defaultAlt: string;
  readonly role: ImageRole;
  readonly source: string;
  readonly caseId?: string | null;
  readonly approvedForPublic: boolean;
  readonly usageScope?: MediaUsageScope;
  readonly regionAttribution?: MediaRegionAttribution;
}

export interface ServiceDefinition {
  readonly serviceId: string;
  readonly slug: string;
  readonly name: string;
  readonly shortDescription: string;
  readonly coverImageId?: string | null;
  readonly cardOrder: number;
  readonly active: boolean;
}

export type RegionLevel = 'SIDO' | 'SIGUGUN' | 'DONG';
export type RegionVerificationStatus = 'CONFIRMED' | 'UNVERIFIED' | 'UNAVAILABLE';
export type RegionSubdivisionType =
  | 'SIDO'
  | 'SI'
  | 'GU'
  | 'GUN'
  | 'HAENGJEONG_DONG'
  | 'BEOPJEONG_DONG'
  | 'EUP_MYEON';

export interface RegionServiceCoverage {
  readonly status: RegionVerificationStatus;
  readonly scopeSummary?: string;
  readonly scheduleConditions?: string;
  readonly restrictions?: string;
  readonly verifiedSource?: string;
  readonly verifiedAt?: string;
}

export interface RegionDefinition {
  readonly regionId: string; // e.g. 'seoul-geumcheon'
  readonly name: string; // e.g. '금천구'
  readonly fullName: string; // e.g. '서울특별시 금천구'
  readonly level: RegionLevel;
  readonly subdivisionType?: RegionSubdivisionType;
  readonly officialCode?: string;
  readonly parentRegionId: string | null;
  readonly sido: string;
  readonly sigugun?: string;
  readonly dong?: string;
  readonly aliases?: readonly string[];
  readonly adjacentRegionIds?: readonly string[];
  readonly serviceCoverage?: RegionServiceCoverage;
}

export interface CasePublicationMeta {
  readonly editorialStatus: EditorialStatus;
  readonly visibility: VisibilityStatus;
  readonly indexPolicy: IndexPolicy;
  readonly isOperatorApproved: boolean;
  readonly contentUpdatedAt: string; // ISO date YYYY-MM-DD
}

export type CaseSourceType = 'BLOG_POST' | 'OPERATOR_SOURCE';

export interface CaseRecord {
  readonly caseId: string;
  readonly pageId?: string;
  readonly sourceType?: CaseSourceType;
  readonly title: string;
  readonly summary: string;
  readonly sourcePostId?: string | null;
  readonly sourceUrl?: string | null;
  readonly sourcePublishedAt?: string | null;
  readonly actualWorkDate?: string | null;
  readonly sourceRef?: string;
  readonly regionCandidateLabel?: string | null; // Unverified candidate only; never displayed as confirmed work
  readonly regionVerificationStatus?: 'VERIFIED' | 'UNVERIFIED';
  readonly confirmedRegionId: string | null; // Strictly null if region is unverified
  readonly confirmedRegionLabel: string | null;
  readonly serviceIds: readonly string[];
  readonly buildingType?: string;
  readonly spaceType: string;
  readonly occupancyStatus?: string;
  readonly preWorkCondition: string;
  readonly workAssessment: string;
  readonly workProcess: readonly string[];
  readonly verifiedOutcome: string;
  readonly scopeAndLimits?: string;
  readonly coverImageId?: string | null;
  readonly beforeImageIds: readonly string[];
  readonly duringImageIds: readonly string[];
  readonly afterImageIds: readonly string[];
  readonly contentVerificationStatus?: 'OBSERVED' | 'UNVERIFIED' | 'APPROVED';
  readonly imageApprovalStatus?: 'APPROVED' | 'PENDING_OPERATOR_APPROVAL' | 'NONE';
  readonly contentVerified: boolean;
  readonly imagesApproved: boolean;
  readonly publication: CasePublicationMeta;
}

// ============================================================================
// Modular Content Section Contracts (M03)
// ============================================================================

export interface HeroSectionData {
  readonly id: string;
  readonly type: 'hero';
  readonly variant?: 'split' | 'fullwidth' | 'service_portfolio' | 'regional_centered';
  readonly eyebrow?: string;
  readonly heading?: string; // Falls back to page.h1 if omitted
  readonly subtitle: string;
  readonly paragraphs?: readonly string[];
  readonly imageId?: string | null;
  readonly imageAlt?: string;
  readonly imageCaption?: string;
  readonly showCta?: boolean;
  readonly primaryCtaLabel?: string;
  readonly secondaryLinkLabel?: string;
  readonly secondaryLinkHref?: string;
}

export interface RichTextSectionData {
  readonly id: string;
  readonly type: 'rich_text';
  readonly variant?: 'standard' | 'criteria_grid';
  readonly eyebrow?: string;
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly bullets?: readonly string[];
}

export interface ImageTextSectionData {
  readonly id: string;
  readonly type: 'image_text';
  readonly heading: string;
  readonly body: readonly string[];
  readonly imageId?: string | null;
  readonly imageAlt?: string;
  readonly imagePosition?: 'left' | 'right';
}

export interface ServiceCardOverride {
  readonly eyebrow?: string;
  readonly title?: string;
  readonly description?: string;
  readonly ctaLabel?: string;
  readonly imageId?: string;
  readonly imageAlt?: string;
}

export interface ServiceCardsSectionData {
  readonly id: string;
  readonly type: 'service_cards';
  readonly variant?: 'standard' | 'portfolio' | 'banner';
  readonly columns?: 2 | 3;
  readonly heading: string;
  readonly subtitle?: string;
  readonly serviceIds?: readonly string[]; // If omitted, uses published service pages
  readonly cardOverrides?: Readonly<Record<string, ServiceCardOverride>>;
}

export interface ServiceIntroBenefitItem {
  readonly id: string;
  readonly icon: 'sparkle' | 'clean' | 'home_paint';
  readonly title: string;
  readonly description: string;
}

export interface ServiceIntroSectionData {
  readonly id: string;
  readonly type: 'service_intro';
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly imageId?: string | null;
  readonly imageAlt?: string;
  readonly benefits: readonly ServiceIntroBenefitItem[];
}

export interface CaseCardsSectionData {
  readonly id: string;
  readonly type: 'case_cards';
  readonly heading: string;
  readonly subtitle?: string;
  readonly caseIds?: readonly string[]; // Explicit case IDs; if omitted, resolves by page's regionId/serviceIds
  readonly allowAdjacentRegionFallback?: boolean;
  readonly hideWhenUnapproved?: boolean;
}

export interface CtaSectionData {
  readonly id: string;
  readonly type: 'cta';
  readonly variant?: 'standard' | 'portfolio';
  readonly heading: string;
  readonly description: string;
  readonly emphasizePhone?: boolean;
}

export interface FaqItemData {
  readonly question: string;
  readonly answer: string;
}

export interface FaqSectionData {
  readonly id: string;
  readonly type: 'faq';
  readonly variant?: 'standard' | 'split';
  readonly eyebrow?: string;
  readonly heading: string;
  readonly subtitle?: string;
  readonly items: readonly FaqItemData[];
}

export interface BeforeAfterPairData {
  readonly id: string;
  readonly label: string;
  readonly spaceTitle: string;
  readonly summary: string;
  readonly comparisonMode?: 'slider' | 'side_by_side';
  readonly beforeImageId: string;
  readonly beforeAlt?: string;
  readonly afterImageId: string;
  readonly afterAlt?: string;
}

export interface BeforeAfterSectionData {
  readonly id: string;
  readonly type: 'before_after';
  readonly sharedRefId?: string;
  readonly variant?: 'standard' | 'showcase';
  readonly eyebrow?: string;
  readonly heading: string;
  readonly subtitle?: string;
  readonly items: readonly BeforeAfterPairData[];
  readonly disclaimer?: string;
}

export interface ProcessStepData {
  readonly step: string;
  readonly title: string;
  readonly description: string;
  readonly imageId?: string;
  readonly imageAlt?: string;
  readonly imageNote?: string;
}

export interface ProcessSectionData {
  readonly id: string;
  readonly type: 'process';
  readonly sharedRefId?: string;
  readonly variant?: 'standard' | 'photo_timeline';
  readonly eyebrow?: string;
  readonly heading: string;
  readonly subtitle?: string;
  readonly steps: readonly ProcessStepData[];
  readonly note?: string;
}

export interface ComparisonItemData {
  readonly num?: string;
  readonly title: string;
  readonly description?: string;
  readonly symptom?: string;
  readonly checkPoint?: string;
  readonly imageId?: string;
  readonly imageAlt?: string;
  readonly icon?: 'new_wall' | 'damaged_wall';
  readonly checklist?: readonly string[];
  readonly ctaLabel?: string;
  readonly ctaHref?: string;
}

export interface ComparisonBottomGuide {
  readonly title: string;
  readonly description: string;
  readonly ctaLabel?: string;
  readonly ctaHref?: string;
}

export interface ComparisonSectionData {
  readonly id: string;
  readonly type: 'comparison';
  readonly sharedRefId?: string;
  readonly variant?: 'standard' | 'two_col_guide' | 'wall_condition_selector';
  readonly eyebrow?: string;
  readonly heading: string;
  readonly subtitle?: string;
  readonly items: readonly ComparisonItemData[];
  readonly cautionNote?: string;
  readonly bottomGuide?: ComparisonBottomGuide;
}

export interface RegionNavigatorMetroCard {
  readonly title: string;
  readonly description: string;
  readonly ctaLabel: string;
  readonly href: string;
}

export interface RegionLinksSectionData {
  readonly id: string;
  readonly type: 'region_links';
  readonly variant?: 'standard' | 'directory' | 'home_navigator' | 'compact_directory';
  readonly mode?: 'all' | 'contextual';
  readonly eyebrow?: string;
  readonly heading: string;
  readonly subtitle?: string;
  readonly coverageNote?: string;
  readonly metroCards?: readonly RegionNavigatorMetroCard[];
  readonly showDetailDistricts?: boolean;
  readonly detailHeading?: string;
  readonly allLinkLabel?: string;
  readonly allLinkHref?: string;
}

export interface CaseSummarySectionData {
  readonly id: string;
  readonly type: 'case_summary';
  readonly heading: string;
  readonly items: readonly { readonly label: string; readonly value: string }[];
  readonly sourceNotice?: string;
}

export interface GalleryPhotoItem {
  readonly id: string;
  readonly phase: 'BEFORE' | 'DURING' | 'AFTER' | 'OVERVIEW';
  readonly badgeLabel?: string;
  readonly title?: string;
  readonly imageId: string;
  readonly caption: string;
  readonly alt?: string;
}

export interface GallerySectionData {
  readonly id: string;
  readonly type: 'gallery';
  readonly sharedRefId?: string;
  readonly variant?: 'standard' | 'asymmetric' | 'process_strip' | 'work_gallery';
  readonly eyebrow?: string;
  readonly heading: string;
  readonly subtitle?: string;
  readonly items: readonly GalleryPhotoItem[];
  readonly pendingNotice?: string;
  readonly disclaimer?: string;
}

export interface WallPrepDiagramData {
  readonly imageId?: string;
  readonly imageAlt?: string;
  readonly leftTitle: string;
  readonly leftLayers: readonly string[];
  readonly leftCaption: string;
  readonly rightTitle: string;
  readonly rightLayers: readonly string[];
  readonly rightCaption: string;
  readonly note: string;
}

export interface BentoGridItemData {
  readonly id: string;
  readonly kind: 'photo' | 'dark' | 'stone' | 'olive';
  readonly span: 'wide' | 'medium' | 'narrow';
  readonly label?: string;
  readonly title: string;
  readonly description: string;
  readonly imageId?: string;
  readonly imageAlt?: string;
  readonly icon?: 'wall_check' | 'shield_protect';
  readonly diagram?: WallPrepDiagramData;
  readonly links?: readonly { readonly label: string; readonly href: string }[];
}

export interface BentoGridSectionData {
  readonly id: string;
  readonly type: 'bento_grid';
  readonly sharedRefId?: string;
  readonly heading: string;
  readonly subtitle?: string;
  readonly paragraphs?: readonly string[];
  readonly items: readonly BentoGridItemData[];
  readonly cautionNote?: string;
}

export interface RegionalIntroSectionData {
  readonly id: string;
  readonly type: 'regional_intro';
  readonly eyebrow?: string;
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly sourceNote?: string;
  readonly imageId?: string;
  readonly imageAlt?: string;
  readonly imageCaption?: string;
  readonly consultCardTitle?: string;
  readonly consultCardItems?: readonly string[];
}

export interface WallPrepDiagramSectionData {
  readonly id: string;
  readonly type: 'wall_prep_diagram';
  readonly heading: string;
  readonly description: string;
  readonly diagram: WallPrepDiagramData;
}

export type EstimateFactorIcon =
  | 'space'
  | 'area'
  | 'wall_state'
  | 'prep_tool'
  | 'wall_repair'
  | 'appliance'
  | 'residence';

export type EstimatePrepIcon = 'camera' | 'zoom' | 'calendar';

export interface EstimateFactorItem {
  readonly id: string;
  readonly icon: EstimateFactorIcon;
  readonly title: string;
  readonly description: string;
}

export interface EstimatePrepItem {
  readonly step: string;
  readonly icon: EstimatePrepIcon;
  readonly title: string;
  readonly description: string;
}

export interface EstimateGuideSectionData {
  readonly id: string;
  readonly type: 'estimate_guide';
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly items: readonly EstimateFactorItem[];
  readonly preparation?: {
    readonly heading: string;
    readonly description: string;
    readonly items: readonly EstimatePrepItem[];
  };
}

export interface ServiceCoverageMapRegionItem {
  readonly regionId: 'seoul' | 'gyeonggi' | 'incheon';
  readonly label: string;
  readonly swatchColor: string;
  readonly summary: string;
  readonly href?: string;
}

export interface ServiceCoverageMapSectionData {
  readonly id: string;
  readonly type: 'service_coverage_map';
  readonly eyebrow?: string;
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly imageId?: string | null;
  readonly imageAlt?: string;
  readonly caption?: string;
  readonly activeRegionId?: 'seoul' | 'gyeonggi' | 'incheon' | null;
  readonly regions: readonly ServiceCoverageMapRegionItem[];
}

export type ContentSection =
  | HeroSectionData
  | ServiceIntroSectionData
  | RegionalIntroSectionData
  | RichTextSectionData
  | ImageTextSectionData
  | ServiceCardsSectionData
  | CaseCardsSectionData
  | CtaSectionData
  | FaqSectionData
  | BeforeAfterSectionData
  | ProcessSectionData
  | ComparisonSectionData
  | RegionLinksSectionData
  | CaseSummarySectionData
  | GallerySectionData
  | BentoGridSectionData
  | WallPrepDiagramSectionData
  | EstimateGuideSectionData
  | ServiceCoverageMapSectionData;

// ============================================================================
// Page Content Data Contract (Section 10)
// ============================================================================

export interface PageSeoMeta {
  readonly title: string;
  readonly description: string;
  readonly ogImageId?: string | null;
  readonly ogTitle?: string;
  readonly ogDescription?: string;
}

export interface PageNavigationConfig {
  readonly showInHeader?: boolean;
  readonly showInFooter?: boolean;
  readonly showInMainCards?: boolean;
  readonly cardImageId?: string | null;
  readonly cardLabel?: string;
  readonly cardOrder?: number;
}

export interface PageGovernance {
  readonly editorialStatus: EditorialStatus;
  readonly visibility: VisibilityStatus;
  readonly indexPolicy: IndexPolicy;
  readonly contentUpdatedAt: string; // YYYY-MM-DD
  readonly reviewStatus: 'PENDING' | 'APPROVED' | 'NEEDS_REVISION';
  readonly isOperatorApproved: boolean;
}

export interface SearchIntentSpec {
  readonly intentKey: string; // Globally unique intent key, e.g. 'incheon-gyeyang::elastic-coating'
  readonly summary: string;
  readonly candidateQueries?: readonly string[]; // Internal editorial reference only (never rendered)
  readonly splitRationale?: string;
}

export type RegionalTemplateId =
  | 'REGIONAL_TEMPLATE_A'
  | 'REGIONAL_TEMPLATE_B'
  | 'REGIONAL_TEMPLATE_C'
  | 'METRO_HUB_A'
  | 'METRO_HUB_B'
  | 'METRO_HUB_C';

export interface PageDocument {
  readonly pageId: string;
  readonly pageType: PageType;
  readonly path: string; // Canonical relative path, e.g. '/', '/services/balcony'
  readonly regionalTemplate?: RegionalTemplateId;
  readonly primaryKeyword: string;
  readonly relatedKeywords?: readonly string[];
  readonly searchIntent?: SearchIntentSpec;
  readonly serviceIds?: readonly string[];
  readonly regionId?: string | null;
  readonly caseId?: string | null;
  readonly seo: PageSeoMeta;
  readonly h1: string;
  readonly sections: readonly ContentSection[];
  readonly relatedCaseIds?: readonly string[];
  readonly relatedServiceIds?: readonly string[];
  readonly relatedRegionIds?: readonly string[];
  readonly faq?: readonly FaqItemData[];
  readonly preparationItems?: readonly string[];
  readonly navigation?: PageNavigationConfig;
  readonly governance: PageGovernance;
  readonly _sourceFile?: string; // Populated automatically by Page Registry
}

// ============================================================================
// Validation & Measurement Contracts (M10 / M11)
// ============================================================================

export interface ValidationIssue {
  readonly code: string;
  readonly severity: 'ERROR' | 'WARNING';
  readonly scope: 'DRAFT' | 'PUBLICATION' | 'REGISTRY';
  readonly pageId?: string;
  readonly path?: string;
  readonly message: string;
}

export interface ValidationReport {
  readonly isValidForBuild: boolean;
  readonly isValidForPublication: boolean;
  readonly totalPages: number;
  readonly publicPages: number;
  readonly sitemapEligiblePages: number;
  readonly errors: readonly ValidationIssue[];
  readonly warnings: readonly ValidationIssue[];
}

export interface MeasurementContext {
  readonly pageId: string;
  readonly pageType: PageType;
  readonly path: string;
  readonly regionId?: string | null;
  readonly serviceIds?: readonly string[];
}

// ============================================================================
// Regional Master Candidate Data Contracts (STEP 08-04-07-E3)
// Kept strictly separate from active REGION_REGISTRY & Page Registry.
// ============================================================================

export type RegionalMasterSelectionStatus =
  | 'REGION_CANDIDATE'
  | 'PRIORITY_CANDIDATE'
  | 'CONTENT_CANDIDATE'
  | 'DRAFT_PAGE'
  | 'PUBLIC_PAGE';

export interface RegionalMasterRecord {
  readonly sido: string;
  readonly siGun: string;
  readonly gu: string;
  readonly displayName: string;
  readonly fullName: string;
  readonly regionLevel: RegionLevel;
  readonly subdivisionType: RegionSubdivisionType;
  readonly legalDongNames: readonly string[];
  readonly administrativeDongNames: readonly string[];
  readonly aliases: readonly string[];
  readonly officialCodes: readonly string[];
  readonly regionId: string;
  readonly parentRegionId: string | null;
  readonly normalizationStatus: string;
  readonly normalizationReason: string;
  readonly primaryKeyword: string;
  readonly candidateQueries: readonly string[];
  readonly candidateUrl: string;
  readonly population: number | null;
  readonly households: number | null;
  readonly priority: string;
  readonly selectionStatus: RegionalMasterSelectionStatus;
  readonly serviceCoverageStatus: RegionVerificationStatus;
  readonly existingPageId: string | null;
  readonly candidatePageType: PageType;
}
