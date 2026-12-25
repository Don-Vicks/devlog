import React from 'react';

const FOCUS_RING = 'focus-visible:ring-2 focus-visible:ring-bottle focus-visible:ring-offset-2 focus-visible:outline-none';

function pageList(current: number, total: number): Array<number | '…'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = Array.from(set)
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const out: Array<number | '…'> = [];
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) out.push('…');
    out.push(p);
    prev = p;
  }
  return out;
}

export default function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}): JSX.Element | null {
  if (total <= pageSize) return null;

  const totalPages = Math.ceil(total / pageSize);
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-bottle/10 bg-white px-4 py-2.5 shadow-sm">
      <span className="text-xs text-bottle/50 tabular-nums">
        Showing {start}–{end} of {total}
      </span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          className={`cursor-pointer rounded-md border border-bottle/15 px-2.5 py-1.5 text-xs font-medium text-bottle/70 transition-colors hover:bg-bottle/10 disabled:cursor-default disabled:opacity-40 ${FOCUS_RING}`}
        >
          ‹ Prev
        </button>
        {pageList(page, totalPages).map((p, i) =>
          p === '…' ? (
            <span key={`e${i}`} className="px-1 text-xs text-bottle/40" aria-hidden>
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onChange(p)}
              aria-current={p === page ? 'page' : undefined}
              className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${FOCUS_RING} ${
                p === page
                  ? 'bg-bottle text-cream shadow-sm'
                  : 'border border-bottle/15 text-bottle/70 hover:bg-bottle/10'
              }`}
            >
              {p}
            </button>
          )
        )}
        <button
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
          className={`cursor-pointer rounded-md border border-bottle/15 px-2.5 py-1.5 text-xs font-medium text-bottle/70 transition-colors hover:bg-bottle/10 disabled:cursor-default disabled:opacity-40 ${FOCUS_RING}`}
        >
          Next ›
        </button>
      </div>
    </div>
  );
}
