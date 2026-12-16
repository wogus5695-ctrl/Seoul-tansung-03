import React from 'react';
import Link from 'next/link';
import { BreadcrumbItem } from '../../../lib/routing/link-engine';

interface V2BreadcrumbsProps {
  readonly items: readonly BreadcrumbItem[];
}

export function V2Breadcrumbs({ items }: V2BreadcrumbsProps) {
  if (items.length < 2) return null;

  return (
    <nav aria-label="브레드크럼" className="w-full border-b border-[#E7D9C1]/60 bg-white/70">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3">
        <ol className="flex flex-wrap items-center gap-2 text-xs text-[#756E61]">
          {items.map((item, idx) => {
            const isLast = idx === items.length - 1;
            return (
              <React.Fragment key={item.href}>
                {idx > 0 && <li aria-hidden="true">/</li>}
                <li>
                  {isLast ? (
                    <span aria-current="page" className="font-semibold text-[#3E443B]">
                      {item.label}
                    </span>
                  ) : (
                    <Link href={item.href} className="hover:text-[#3E443B] hover:underline">
                      {item.label}
                    </Link>
                  )}
                </li>
              </React.Fragment>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
