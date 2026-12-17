'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface ShowcaseSlideItem {
  readonly id: string;
  readonly label: string;
  readonly spaceTitle: string;
  readonly summary: string;
  readonly comparisonMode: 'slider' | 'side_by_side';
  readonly beforeSrc: string;
  readonly beforeAlt: string;
  readonly beforeWidth: number;
  readonly beforeHeight: number;
  readonly afterSrc: string;
  readonly afterAlt: string;
  readonly afterWidth: number;
  readonly afterHeight: number;
}

interface HomeBeforeAfterShowcaseProps {
  readonly sectionId: string;
  readonly heading: string;
  readonly subtitle?: string;
  readonly disclaimer?: string;
  readonly items: readonly ShowcaseSlideItem[];
}

export function HomeBeforeAfterShowcase({
  sectionId,
  heading,
  subtitle,
  disclaimer,
  items,
}: HomeBeforeAfterShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [sliderPos, setSliderPos] = useState(50);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isInteracting, setIsInteracting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const draggingSlider = useRef(false);

  const count = items.length;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) setIsPlaying(false);
    };
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const goTo = useCallback(
    (idx: number) => {
      if (count === 0) return;
      const next = ((idx % count) + count) % count;
      setActiveIndex(next);
      setSliderPos(50);
    },
    [count]
  );

  const goNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);
  const goPrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);

  // 6-second auto-advance, paused while interacting / dragging / reducedMotion
  useEffect(() => {
    if (!isPlaying || isInteracting || reducedMotion || count <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
      setSliderPos(50);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isPlaying, isInteracting, reducedMotion, count]);

  if (count === 0) return null;

  const active = items[activeIndex];
  const prevIdx = (activeIndex - 1 + count) % count;
  const nextIdx = (activeIndex + 1) % count;
  const prevItem = items[prevIdx];
  const nextItem = items[nextIdx];

  const updateSliderFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.max(5, Math.min(95, Math.round(pct))));
  };

  return (
    <section
      id={sectionId}
      aria-labelledby={`${sectionId}-heading`}
      className="w-full py-16 sm:py-24 lg:py-28 bg-[#F6F4EF] border-b border-[#E2DBD0] overflow-x-clip"
      onMouseEnter={() => setIsInteracting(true)}
      onMouseLeave={() => {
        draggingSlider.current = false;
        setIsInteracting(false);
      }}
    >
      <div className="v2-container max-w-[1240px] space-y-10 sm:space-y-12">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-3 max-w-2xl">
            <h2
              id={`${sectionId}-heading`}
              className="text-[28px] sm:text-[38px] lg:text-[42px] font-bold tracking-tight leading-[1.2] text-[#1F241E]"
            >
              {heading}
            </h2>
            {subtitle && (
              <p className="text-[15px] sm:text-[17px] text-[#57524A] leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={goPrev}
              aria-label="이전 현장 보기"
              className="w-10 h-10 rounded-full border border-[#D4CCB8] bg-white text-[#1F241E] hover:border-[#3F4A38] hover:bg-[#3F4A38] hover:text-white transition-colors flex items-center justify-center text-sm font-semibold"
            >
              ←
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="다음 현장 보기"
              className="w-10 h-10 rounded-full border border-[#D4CCB8] bg-white text-[#1F241E] hover:border-[#3F4A38] hover:bg-[#3F4A38] hover:text-white transition-colors flex items-center justify-center text-sm font-semibold"
            >
              →
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? '자동 전환 일시정지' : '자동 전환 재생'}
              className="px-3.5 h-10 rounded-full border border-[#D4CCB8] bg-white text-xs font-semibold text-[#57524A] hover:border-[#3F4A38] hover:text-[#1F241E] transition-colors"
            >
              {isPlaying ? '일시정지' : '자동재생'}
            </button>
          </div>
        </div>

        {/* Coverflow Stage */}
        <div className="relative flex items-center justify-center gap-5 lg:gap-7">
          {/* Left Preview Card (PC only — shown only when 3+ slides exist to avoid duplicate preview on 2 slides) */}
          {count >= 3 && (
            <button
              type="button"
              onClick={goPrev}
              aria-label={`이전 현장: ${prevItem.spaceTitle}`}
              className="hidden lg:block w-[220px] xl:w-[250px] shrink-0 text-left group opacity-55 hover:opacity-85 transition-all duration-300 scale-95 hover:scale-100"
            >
              <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E2DBD0] bg-[#EAE5DC]">
                <img
                  src={prevItem.afterSrc}
                  alt={prevItem.afterAlt}
                  width={prevItem.afterWidth}
                  height={prevItem.afterHeight}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="mt-2.5 text-xs font-semibold text-[#57524A] truncate">
                {prevItem.spaceTitle}
              </p>
            </button>
          )}

          {/* Center Focused Showcase Card */}
          <div
            className="w-full max-w-[760px] rounded-2xl border border-[#E2DBD0] bg-white overflow-hidden shadow-sm"
            onTouchStart={(e) => {
              if (draggingSlider.current) return;
              touchStartX.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (draggingSlider.current || touchStartX.current === null) return;
              const dx = e.changedTouches[0].clientX - touchStartX.current;
              touchStartX.current = null;
              if (Math.abs(dx) > 56) {
                if (dx < 0) goNext();
                else goPrev();
              }
            }}
          >
            {active.comparisonMode === 'slider' ? (
              <div
                ref={stageRef}
                className="relative aspect-[4/3] w-full overflow-hidden bg-[#EAE5DC] select-none touch-pan-y cursor-ew-resize"
                onPointerDown={(e) => {
                  draggingSlider.current = true;
                  setIsInteracting(true);
                  updateSliderFromClientX(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (!draggingSlider.current) return;
                  updateSliderFromClientX(e.clientX);
                }}
                onPointerUp={() => {
                  draggingSlider.current = false;
                }}
                onPointerCancel={() => {
                  draggingSlider.current = false;
                }}
              >
                {/* AFTER base image */}
                <img
                  src={active.afterSrc}
                  alt={active.afterAlt}
                  width={active.afterWidth}
                  height={active.afterHeight}
                  loading="eager"
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />

                {/* BEFORE clipped overlay */}
                <div
                  className="absolute inset-0 overflow-hidden pointer-events-none"
                  style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                >
                  <img
                    src={active.beforeSrc}
                    alt={active.beforeAlt}
                    width={active.beforeWidth}
                    height={active.beforeHeight}
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Vertical divider & handle */}
                <div
                  className="absolute top-0 bottom-0 w-[2px] bg-white/95 shadow-sm pointer-events-none"
                  style={{ left: `${sliderPos}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-white text-[#1F241E] shadow-md border border-[#E2DBD0] flex items-center justify-center text-xs font-bold">
                    ↔
                  </div>
                </div>

                {/* Badges */}
                <span className="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full bg-[#1F241E]/75 text-white text-[11px] font-semibold tracking-wider">
                  BEFORE
                </span>
                <span className="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-full bg-[#3F4A38]/90 text-white text-[11px] font-semibold tracking-wider">
                  AFTER
                </span>

                {/* Accessible keyboard slider control */}
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={sliderPos}
                  aria-label={`${active.spaceTitle} 시공 전후 비교 슬라이더`}
                  onFocus={() => setIsInteracting(true)}
                  onBlur={() => setIsInteracting(false)}
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  className="sr-only"
                />
              </div>
            ) : (
              /* Side-by-side comparison for different camera angles */
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-0.5 bg-[#E2DBD0]">
                <div className="relative aspect-[4/3] bg-[#EAE5DC] overflow-hidden">
                  <img
                    src={active.beforeSrc}
                    alt={active.beforeAlt}
                    width={active.beforeWidth}
                    height={active.beforeHeight}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#1F241E]/75 text-white text-[11px] font-semibold">
                    BEFORE
                  </span>
                </div>
                <div className="relative aspect-[4/3] bg-[#EAE5DC] overflow-hidden">
                  <img
                    src={active.afterSrc}
                    alt={active.afterAlt}
                    width={active.afterWidth}
                    height={active.afterHeight}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#3F4A38]/90 text-white text-[11px] font-semibold">
                    AFTER
                  </span>
                </div>
              </div>
            )}

            {/* Caption Bar */}
            <div className="px-5 py-4 sm:px-7 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-[#3F4A38]">
                    {active.label}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-[#1F241E]">
                    {active.spaceTitle}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-[#57524A]">{active.summary}</p>
              </div>
              <span className="text-[11px] font-medium text-[#787268] shrink-0">
                {active.comparisonMode === 'slider'
                  ? '좌우로 드래그해 전후 비교'
                  : '촬영 각도 차이로 좌우 비교 제공'}
              </span>
            </div>
          </div>

          {/* Right Preview Card (PC only — shown for 2+ slides; for 2 slides this is the single other slide) */}
          {count >= 2 && (
            <button
              type="button"
              onClick={goNext}
              aria-label={`다음 현장: ${nextItem.spaceTitle}`}
              className={`hidden lg:block shrink-0 text-left group opacity-60 hover:opacity-90 transition-all duration-300 scale-95 hover:scale-100 ${
                count === 2 ? 'w-[280px] xl:w-[320px]' : 'w-[220px] xl:w-[250px]'
              }`}
            >
              <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E2DBD0] bg-[#EAE5DC]">
                <img
                  src={nextItem.afterSrc}
                  alt={nextItem.afterAlt}
                  width={nextItem.afterWidth}
                  height={nextItem.afterHeight}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="mt-2.5 text-xs font-semibold text-[#57524A] truncate">
                {nextItem.spaceTitle}
              </p>
            </button>
          )}
        </div>

        {/* Indicators */}
        <div className="flex items-center justify-center gap-2.5" role="tablist" aria-label="시공 현장 선택">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              aria-label={`${item.spaceTitle} 보기`}
              onClick={() => goTo(idx)}
              className={`h-2.5 rounded-full transition-all ${
                idx === activeIndex
                  ? 'w-8 bg-[#3F4A38]'
                  : 'w-2.5 bg-[#D0C8B8] hover:bg-[#9C9688]'
              }`}
            />
          ))}
        </div>

        {disclaimer && (
          <p className="text-xs text-[#787268] text-center leading-relaxed break-keep">
            ※ {disclaimer}
          </p>
        )}
      </div>
    </section>
  );
}
