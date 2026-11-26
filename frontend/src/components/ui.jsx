import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

// ============================================================
// DELTA COMPONENT
// Displays a percentage change with an upward or downward icon.
// Positive values use green styling; negative values use red.
// ============================================================

export function Delta({ v }) {
  // Determine whether the value represents an increase.
  const isPositive = v >= 0;

  // Select the appropriate arrow icon.
  const ArrowIcon = isPositive
    ? ArrowUpRight
    : ArrowDownRight;

  // Get the absolute percentage value.
  const percentage = Math.abs(v);

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium ${
        isPositive
          ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400'
          : 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400'
      }`}
    >
      <ArrowIcon
        size={14}
        aria-hidden="true"
      />

      {percentage}%
    </span>
  );
}


// ============================================================
// CARD HEAD COMPONENT
// Displays a card title, optional subtitle, and optional
// right-side content such as buttons or filters.
// ============================================================

export function CardHead({
  title,
  sub,
  right,
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">

      {/* Title and optional subtitle */}
      <div>
        <h2 className="text-base font-semibold">
          {title}
        </h2>

        {sub && (
          <p className="muted text-xs">
            {sub}
          </p>
        )}
      </div>

      {/* Optional content aligned to the right */}
      {right}
    </div>
  );
}


// ============================================================
// BAR COMPONENT
// Displays a horizontal progress bar.
// The percentage controls the filled width.
// ============================================================

export function Bar({
  pct,
  color = '#10b981',
}) {
  // Keep the displayed percentage within 0–100.
  const safePercentage = Math.min(
    100,
    Math.max(0, pct)
  );

  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
      role="progressbar"
      aria-valuenow={safePercentage}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Progress"
    >
      {/* Filled portion of the progress bar */}
      <div
        className="h-full rounded-full"
        style={{
          width: `${safePercentage}%`,
          background: color,
        }}
      />
    </div>
  );
}
