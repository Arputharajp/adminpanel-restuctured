import { Fragment, useId, useState } from 'react';

// ============================================================
// LINE CHART COMPONENT
// Displays data points as a line chart with a gradient fill.
// Shows a tooltip when the user moves the mouse over the chart.
// ============================================================

export function LineChart({
  data,
  labels,
  height = 140,
  color = '#10b981',
  fmt = String,
  showAxis = false,
}) {
  // Stores the index of the currently highlighted data point.
  const [highlightedIndex, setHighlightedIndex] = useState(null);

  // Creates a unique ID for the SVG gradient.
  const gradientId = `gradient-${useId().replace(/:/g, '')}`;

  // Find the minimum and maximum values in the dataset.
  const minValue = Math.min(...data);
  const maxValue = Math.max(...data);

  // Add some space above and below the chart values.
  const padding = (maxValue - minValue) * 0.15 || 1;

  const lowerBound = minValue - padding;
  const upperBound = maxValue + padding;
  const valueRange = upperBound - lowerBound;

  // Convert a data point's index into an X coordinate (0–100).
  const getX = (index) => {
    if (data.length <= 1) {
      return 50;
    }

    return (index / (data.length - 1)) * 100;
  };

  // Convert a data value into a Y coordinate (0–100).
  const getY = (value) => {
    return 100 - ((value - lowerBound) / valueRange) * 100;
  };

  // Build the SVG path connecting all data points.
  const linePath =
    'M' +
    data
      .map((value, index) => `${getX(index)},${getY(value)}`)
      .join('L');

  // Identify the closest data point to the mouse position.
  const handleMouseMove = (event) => {
    if (data.length === 0) {
      return;
    }

    const chartBounds = event.currentTarget.getBoundingClientRect();

    const mousePosition =
      (event.clientX - chartBounds.left) / chartBounds.width;

    const index = Math.round(mousePosition * (data.length - 1));

    // Keep the selected index within the valid data range.
    const safeIndex = Math.min(
      data.length - 1,
      Math.max(0, index)
    );

    setHighlightedIndex(safeIndex);
  };

  // Clear the tooltip when the mouse leaves the chart.
  const handleMouseLeave = () => {
    setHighlightedIndex(null);
  };

  const highlightedValue =
    highlightedIndex !== null ? data[highlightedIndex] : null;

  const highlightedLabel =
    highlightedIndex !== null ? labels[highlightedIndex] : '';

  return (
    <div>
      {/* Chart container */}
      <div
        className="relative"
        style={{ height }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* SVG chart drawing area */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full chart-draw-in"
          role="img"
          aria-label="Line chart"
        >
          {/* Gradient used to fill the area below the line */}
          <defs>
            <linearGradient
              id={gradientId}
              x1="0"
              x2="0"
              y1="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor={color}
                stopOpacity="0.25"
              />

              <stop
                offset="100%"
                stopColor={color}
                stopOpacity="0"
              />
            </linearGradient>
          </defs>

          {/* Filled area beneath the line */}
          <path
            d={`${linePath}L100,100L0,100Z`}
            fill={`url(#${gradientId})`}
          />

          {/* Main chart line */}
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Highlight and tooltip for the selected data point */}
        {highlightedIndex !== null && (
          <Fragment>
            {/* Vertical guide line */}
            <div
              className="pointer-events-none absolute top-0 h-full border-l border-dashed border-slate-300 dark:border-slate-600"
              style={{
                left: `${getX(highlightedIndex)}%`,
              }}
            />

            {/* Highlighted data point */}
            <div
              className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
              style={{
                left: `${getX(highlightedIndex)}%`,
                top: `${getY(highlightedValue)}%`,
                background: color,
              }}
            />

            {/* Tooltip showing the label and value */}
            <div
              className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs text-white shadow"
              style={{
                left: `${Math.min(
                  88,
                  Math.max(12, getX(highlightedIndex))
                )}%`,
                top: -8,
                transform: 'translate(-50%, -100%)',
              }}
            >
              {highlightedLabel}: <b>{fmt(highlightedValue)}</b>
            </div>
          </Fragment>
        )}
      </div>

      {/* Optional labels below the chart */}
      {showAxis && (
        <div className="mt-2 flex justify-between text-[11px] text-slate-400">
          {labels.map((label, index) => (
            <span key={`${label}-${index}`}>
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}


// ============================================================
// DONUT CHART COMPONENT
// Displays percentage values in a circular chart.
// Shows the selected category in the center on hover or focus.
// Also displays a legend with category names and values.
// ============================================================

export function Donut({ items, centerLabel }) {
  // Stores the index of the currently highlighted category.
  const [highlightedIndex, setHighlightedIndex] = useState(null);

  // Calculate the total of all category values.
  const total = items.reduce(
    (sum, item) => sum + item.value,
    0
  );

  // Get the currently highlighted category, if any.
  const activeItem =
    highlightedIndex !== null
      ? items[highlightedIndex]
      : null;

  // Tracks the percentage offset of each donut segment.
  let accumulatedPercentage = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">

      {/* Donut chart and center text */}
      <div className="relative h-44 w-44 shrink-0">
        <svg
          viewBox="0 0 42 42"
          className="h-full w-full -rotate-90"
          role="img"
          aria-label="Donut chart"
        >
          {items.map((item, index) => {
            // Calculate this segment's percentage of the total.
            const percentage =
              total !== 0
                ? (item.value / total) * 100
                : 0;

            // Calculate where this segment begins.
            const offset = -accumulatedPercentage;

            // Update the starting position for the next segment.
            accumulatedPercentage += percentage;

            return (
              <circle
                key={item.label}
                cx="21"
                cy="21"
                r="15.9155"
                fill="none"
                stroke={item.color}
                strokeWidth={
                  highlightedIndex === index ? 6 : 4.5
                }
                strokeDasharray={`${percentage} ${100 - percentage}`}
                strokeDashoffset={offset}
                tabIndex={0}
                aria-label={`${item.label} ${item.value}%`}
                className="cursor-pointer outline-none transition-all chart-donut-segment"
                onMouseEnter={() => setHighlightedIndex(index)}
                onMouseLeave={() => setHighlightedIndex(null)}
                onFocus={() => setHighlightedIndex(index)}
                onBlur={() => setHighlightedIndex(null)}
              />
            );
          })}
        </svg>

        {/* Text displayed in the center of the donut */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-semibold">
            {activeItem
              ? `${activeItem.value}%`
              : `${Math.round(total)}%`}
          </span>

          <span className="muted text-xs">
            {activeItem
              ? activeItem.label
              : centerLabel}
          </span>
        </div>
      </div>

      {/* Category legend */}
      <ul className="w-full flex-1 space-y-2">
        {items.map((item, index) => (
          <li
            key={item.label}
            onMouseEnter={() => setHighlightedIndex(index)}
            onMouseLeave={() => setHighlightedIndex(null)}
            className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-sm ${
              highlightedIndex === index
                ? 'bg-slate-100 dark:bg-slate-800'
                : ''
            }`}
          >
            {/* Category color and name */}
            <span className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: item.color }}
              />

              {item.label}
            </span>

            {/* Percentage and optional amount */}
            <span className="flex gap-3">
              <span className="font-medium">
                {item.value}%
              </span>

              {item.amount && (
                <span className="muted w-14 text-right">
                  {item.amount}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Animated, responsive SVG bars with hover/focus value details.
export function BarChart({ data, labels, height = 190, color = '#16a34a', fmt = String }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const maxValue = Math.max(1, ...data);
  const chartHeight = 150;
  const barWidth = data.length > 8 ? 7 : 11;
  const slot = 100 / Math.max(data.length, 1);
  return (
    <div className="w-full">
      <div className="relative w-full" style={{ height }}>
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((line) => <div key={line} className="border-t border-dashed border-slate-200 dark:border-slate-700" />)}
        </div>
        <svg viewBox="0 0 100 160" preserveAspectRatio="none" className="relative h-full w-full overflow-visible" role="img" aria-label="Bar chart">
          {data.map((value, index) => {
            const barHeight = (value / maxValue) * chartHeight;
            const x = index * slot + (slot - barWidth) / 2;
            const isActive = activeIndex === index;
            return <g key={`${labels[index]}-${index}`} tabIndex={0} role="img" aria-label={`${labels[index]}: ${fmt(value)}`}
              onMouseEnter={() => setActiveIndex(index)} onMouseLeave={() => setActiveIndex(null)}
              onFocus={() => setActiveIndex(index)} onBlur={() => setActiveIndex(null)}>
              <rect x={x} y={158 - barHeight} width={barWidth} height={barHeight} rx="1.5" fill={color}
                opacity={isActive ? 1 : 0.78} className="chart-bar" style={{ transformOrigin: `${x + barWidth / 2}px 158px`, animationDelay: `${index * 55}ms` }} />
            </g>;
          })}
        </svg>
        {activeIndex !== null && <div className="pointer-events-none absolute top-0 z-10 rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg"
          style={{ left: `${Math.min(82, Math.max(2, activeIndex * slot + slot / 2))}%`, transform: 'translateX(-50%)' }}>
          <div className="font-semibold">{labels[activeIndex]}</div><div className="mt-0.5 text-emerald-300">{fmt(data[activeIndex])}</div>
        </div>}
      </div>
      <div className="mt-2 flex justify-between gap-1 text-[10px] text-slate-400 sm:text-xs">
        {labels.map((label, index) => <span key={`${label}-${index}`} className="min-w-0 flex-1 truncate text-center">{label}</span>)}
      </div>
    </div>
  );
}
