import React, { useMemo } from "react";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend
} from "recharts";

const formatAmount = (value) => {
    return `₹${Number(value || 0).toLocaleString("en-IN")}`;
};

// Compact number for Y-axis (e.g. ₹50K, ₹1.5L, ₹1Cr)
const formatYAxis = (value) => {
    const val = Number(value || 0);
    if (val === 0) return "₹0";
    if (Math.abs(val) >= 10000000) {
        return `₹${(val / 10000000).toFixed(1).replace(/\.0$/, "")}Cr`;
    }
    if (Math.abs(val) >= 100000) {
        return `₹${(val / 100000).toFixed(1).replace(/\.0$/, "")}L`;
    }
    if (Math.abs(val) >= 1000) {
        return `₹${(val / 1000).toFixed(0)}K`;
    }
    return `₹${val}`;
};

// Pure Tailwind Custom Tooltip
const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length) return null;
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <p className="mb-2 text-xs font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-1.5">
                {label}
            </p>
            <div className="space-y-1.5">
                {payload.map((entry, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-4 text-xs">
                        <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
                            <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: entry.color }}
                            />
                            <span>{entry.name}:</span>
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white font-mono">
                            {formatAmount(entry.value)}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const IncomeExpenseChart = ({
    data = [],
    title = "Financial Year Credit vs Debit Analysis",
    subtitle = "Monthly comparison of Credit (IN) vs Debit (OUT)",
    creditKey = "credit",
    debitKey = "debit",
    creditName = "Credit (IN)",
    debitName = "Debit (OUT)",
    creditColor = "#16a34a", // Credit in Green
    debitColor = "#dc2626", // Debit in Red
    height = 360,
    xAxisKey = "month",
    showSummaryPills = true
}) => {

    // Normalize incoming data so keys like 'credit'/'income' and 'debit'/'expense' always resolve correctly
    const chartData = useMemo(() => {
        return (data || []).map((item) => {
            const creditVal = Number(
                item[creditKey] ?? item.credit ?? item.income ?? item.inTotal ?? 0
            );
            const debitVal = Number(
                item[debitKey] ?? item.debit ?? item.expense ?? item.outTotal ?? 0
            );
            return {
                ...item,
                [creditKey]: creditVal,
                [debitKey]: debitVal,
                month: item[xAxisKey] || item.month || item.monthLabel || item.name || ""
            };
        });
    }, [data, creditKey, debitKey, xAxisKey]);

    // Aggregate totals for the summary badges
    const totals = useMemo(() => {
        return chartData.reduce(
            (acc, curr) => {
                acc.totalCredit += Number(curr[creditKey] || 0);
                acc.totalDebit += Number(curr[debitKey] || 0);
                return acc;
            },
            { totalCredit: 0, totalDebit: 0 }
        );
    }, [chartData, creditKey, debitKey]);

    if (!chartData || chartData.length === 0) {
        return null;
    }

    return (
        <div className="w-full min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 transition-colors">
            {/* Header with Title and Badges */}
            <div className="mb-4 sm:mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                    <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                        {title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {subtitle}
                    </p>
                </div>

                {showSummaryPills && (
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <span className="h-2 w-2 rounded-full bg-emerald-600"></span>
                            <span>Total Credit: {formatAmount(totals.totalCredit)}</span>
                        </div>
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1 text-xs font-semibold text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                            <span className="h-2 w-2 rounded-full bg-rose-600"></span>
                            <span>Total Debit: {formatAmount(totals.totalDebit)}</span>
                        </div>
                    </div>
                )}
            </div>

            {/* Recharts Container */}
            <div className="w-full min-w-0">
                <ResponsiveContainer width="100%" height={height}>
                    <BarChart
                        data={chartData}
                        margin={{
                            top: 15,
                            right: 20,
                            left: 10,
                            bottom: 10
                        }}
                    >
                        <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="#e2e8f0"
                            className="stroke-slate-200 dark:stroke-slate-800"
                        />

                        <XAxis
                            dataKey="month"
                            tick={{ fill: "#64748b", fontSize: 11 }}
                            tickLine={false}
                            axisLine={{ stroke: "#e2e8f0", className: "stroke-slate-200 dark:stroke-slate-800" }}
                        />

                        <YAxis
                            tickFormatter={formatYAxis}
                            width={75}
                            tick={{ fill: "#64748b", fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                        />

                        <Tooltip content={<CustomTooltip />} />

                        <Legend
                            wrapperStyle={{ paddingTop: "14px" }}
                            formatter={(value) => (
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                    {value}
                                </span>
                            )}
                        />

                        <Bar
                            dataKey={creditKey}
                            name={creditName}
                            fill={creditColor}
                            radius={[6, 6, 0, 0]}
                        />

                        <Bar
                            dataKey={debitKey}
                            name={debitName}
                            fill={debitColor}
                            radius={[6, 6, 0, 0]}
                        />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default IncomeExpenseChart;
