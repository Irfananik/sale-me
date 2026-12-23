import type { ReactNode } from 'react';

interface ScrollableCardListProps {
  children: ReactNode;
  itemsCount: number;
  maxVisible?: number;
  maxHeightClass?: string;
}

export default function ScrollableCardList({
  children,
  itemsCount,
  maxVisible = 3,
  maxHeightClass = 'max-h-[270px]',
}: ScrollableCardListProps) {
  const isScrollable = itemsCount > maxVisible;

  return (
    <div>
      <div
        className={
          isScrollable
            ? `${maxHeightClass} overflow-y-auto pr-1.5`
            : undefined
        }
      >
        {children}
      </div>
      {isScrollable && (
        <p className="mt-2 text-[10px] font-medium text-slate-400">
          Showing {maxVisible} of {itemsCount} · Scroll for more
        </p>
      )}
    </div>
  );
}
