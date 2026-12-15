import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PaginationControlsProps {
  pageNumber: number;
  totalPages: number;
  totalRecords: number;
  pageSize: number;
  disabled?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

type PageItem = number | 'ellipsis-left' | 'ellipsis-right';

function buildPageItems(current: number, total: number): PageItem[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const items: PageItem[] = [1];
  const windowStart = Math.max(2, current - 1);
  const windowEnd = Math.min(total - 1, current + 1);

  if (windowStart > 2) {
    items.push('ellipsis-left');
  }
  for (let p = windowStart; p <= windowEnd; p += 1) {
    items.push(p);
  }
  if (windowEnd < total - 1) {
    items.push('ellipsis-right');
  }
  items.push(total);
  return items;
}

export function PaginationControls({
  pageNumber,
  totalPages,
  totalRecords,
  pageSize,
  disabled = false,
  onPageChange,
  onPageSizeChange,
}: PaginationControlsProps) {
  const safeTotalPages = Math.max(0, totalPages);
  const isFirstPage = pageNumber <= 1;
  const isLastPage = safeTotalPages === 0 || pageNumber >= safeTotalPages;
  const pageItems = buildPageItems(pageNumber, safeTotalPages);

  const rangeStart = totalRecords === 0 ? 0 : (pageNumber - 1) * pageSize + 1;
  const rangeEnd = Math.min(totalRecords, pageNumber * pageSize);

  return (
    <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span>
          {totalRecords === 0
            ? '0 records'
            : `Showing ${rangeStart.toLocaleString()}–${rangeEnd.toLocaleString()} of ${totalRecords.toLocaleString()}`}
        </span>
        <label htmlFor="entries-page-size" className="inline-flex items-center gap-1.5">
          <span>Rows:</span>
          <select
            id="entries-page-size"
            name="pageSize"
            aria-label="Rows per page"
            value={pageSize}
            disabled={disabled}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#00897b] focus:outline-none"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
        </label>
      </div>

      {safeTotalPages > 0 && (
        <nav aria-label="Pagination" className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(pageNumber - 1)}
            disabled={disabled || isFirstPage}
            aria-label="Previous page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-200/70 disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {pageItems.map((item) =>
            typeof item === 'string' ? (
              <span
                key={item}
                aria-hidden="true"
                className="inline-flex h-7 min-w-[28px] items-center justify-center rounded border border-slate-200 bg-white px-1.5 text-xs text-slate-400"
              >
                ...
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                disabled={disabled}
                aria-label={`Page ${item}`}
                aria-current={item === pageNumber ? 'page' : undefined}
                className={cn(
                  'inline-flex h-8 min-w-[30px] items-center justify-center px-2 text-sm transition-colors cursor-pointer',
                  item === pageNumber
                    ? 'border-b-2 border-[#26a69a] font-semibold text-[#26a69a]'
                    : 'rounded-md text-slate-600 hover:bg-slate-200/60'
                )}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => onPageChange(pageNumber + 1)}
            disabled={disabled || isLastPage}
            aria-label="Next page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-200/70 disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      )}
    </div>
  );
}
