import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex-1 flex items-center justify-center py-20 px-4 bg-[#FAF8F5]">
      <div className="max-w-md text-center space-y-4">
        <p className="text-xs font-bold tracking-widest uppercase text-[#6B755D]">404 NOT FOUND</p>
        <h1 className="text-2xl font-bold text-[#3E443B]">요청하신 페이지를 찾을 수 없습니다</h1>
        <p className="text-sm text-[#5C5549] leading-relaxed">
          등록되지 않았거나 아직 공개되지 않은 페이지입니다. 홈으로 이동해 시공 안내를 확인하실 수 있습니다.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-[#3E443B] text-[#FAF8F5] text-sm font-semibold hover:bg-[#2D322A] transition-colors"
          >
            홈으로 이동
          </Link>
        </div>
      </div>
    </main>
  );
}
