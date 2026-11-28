
import { useEffect, useMemo, useState } from 'react';
import Pagination from '../components/Pagination';
import ExcelExport from '../components/ExcelExport';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Search,
  Star,
  Settings2,
  Plus,
  X,
  Trash2,
  BarChart3,
} from 'lucide-react';

import { LineChart, Donut, BarChart } from '../components/Charts';
import {
  ResponsiveContainer, LineChart as ReLineChart, Line,
  BarChart as ReBarChart, Bar as ReBar,
  AreaChart, Area, PieChart, Pie, Cell,
  CartesianGrid, XAxis, YAxis, Tooltip, Legend,
} from 'recharts';
import { Bar, CardHead, Delta } from '../components/ui';
import authService from '../services/authService';
import documentService from '../services/documentService';
import voucherService from '../services/voucherService';
import itemService from '../services/itemService';
import categoryService from '../services/categoryService';
import websiteService from '../services/websiteService';
import companyService from '../services/companyService';
import paymentService from '../services/paymentService';
import notificationService from '../services/notificationService';

const formatInrCompact = (num) => {
  const n = Number(num) || 0;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  if (n >= 1000) return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  return `₹${n.toFixed(2)}`;
};

const getLast12Months = () => {
  const list = [];
  const now = new Date();
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'short' });
    list.push({ key, label });
  }
  return list;
};

const DEFAULT_MONTHS = getLast12Months().map((m) => m.label);
const EMPTY_SERIES_12 = Array(12).fill(0);
const channelCols = ['Domain', 'Status', 'Configs', 'API Key'];

// ============================================================
// CONSTANTS
// ============================================================

const PRODUCTS_PER_PAGE = 5;

// Styling for the different stock statuses.
const STOCK_STATUS_STYLES = {
  'In Stock':
    'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400',

  'Low Stock':
    'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',

  'Out of Stock':
    'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400',
};

// ============================================================
// KPI CARD COMPONENT
// ============================================================

function Kpi({ title, value, delta, rows }) {
  return (
    <div className="card min-w-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="muted text-sm font-medium">{title}</h2>
        <Delta v={delta} />
      </div>

      <p className="mt-2 break-words text-2xl font-semibold">
        {value}
      </p>

      <ul className="mt-3 space-y-2 text-sm">
        {rows.map(([label, detail]) => (
          <li
            key={label}
            className="flex items-start justify-between gap-3"
          >
            <span className="muted min-w-0">{label}</span>
            <span className="text-right font-medium">{detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}


const CUSTOM_CHART_COLORS = ['#16a34a', '#0ea5e9', '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6'];

const CUSTOM_CHART_METRICS = {
  revenue: { label: 'Sales revenue (₹ lakh)', format: (v) => `₹${Number(v).toFixed(2)}L`, data: (months, revenue) => months.map((label, i) => ({ label, value: revenue[i] || 0 })) },
  orders: { label: 'Documents & Vouchers', format: (v) => Number(v).toLocaleString('en-US'), data: (months, _revenue, orders) => months.map((label, i) => ({ label, value: orders[i] || 0 })) },
  refunds: { label: 'Outflow / Expenses (₹K)', format: (v) => `₹${Number(v).toFixed(1)}K`, data: (months, _rev, _ord, extra) => (extra?.refundMonths || months).map((label, i) => ({ label, value: extra?.refundSeries?.[i] || 0 })) },
  productSales: { label: 'Product units sold', format: (v) => Number(v).toLocaleString('en-US'), data: (_m, _r, _o, extra) => (extra?.products || []).slice(0, 8).map((p) => ({ label: p.name, value: p.sales })) },
  productGrowth: { label: 'Product stock units', format: (v) => `${Number(v).toLocaleString('en-US')}`, data: (_m, _r, _o, extra) => (extra?.products || []).slice(0, 8).map((p) => ({ label: p.name, value: p.stockCount || 0 })) },
  stock: { label: 'Inventory status', format: (v) => `${Number(v).toFixed(0)}%`, data: (_m, _r, _o, extra) => (extra?.stock || []).map((s) => ({ label: s.label, value: s.value })) },
};

function CustomDashboardChart({ chart, onRemove, liveData }) {
  const metric = CUSTOM_CHART_METRICS[chart.metric] || CUSTOM_CHART_METRICS.revenue;
  const chartData = metric.data(liveData.months, liveData.revenueSeries, liveData.orderSeries, liveData);
  const common = {
    data: chartData,
    margin: { top: 12, right: 12, left: 0, bottom: 4 },
  };
  const axis = (
    <>
      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" opacity={chart.grid ? 0.22 : 0} />
      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
      <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={48} />
      <Tooltip formatter={(value) => [metric.format(value), metric.label]} contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
      {chart.legend && <Legend />}
    </>
  );
  return (
    <section className="card min-w-0">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{chart.title || metric.label}</h3>
          <p className="muted mt-1 text-xs">{metric.label} · {chart.type.charAt(0).toUpperCase() + chart.type.slice(1)} chart</p>
        </div>
        <button type="button" className="icon-btn shrink-0" onClick={() => onRemove(chart.id)} aria-label={`Remove ${chart.title}`}>
          <Trash2 size={16} />
        </button>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {chart.type === 'bar' ? (
            <ReBarChart {...common}>{axis}<ReBar dataKey="value" name={metric.label} fill={chart.color} radius={[5, 5, 0, 0]} isAnimationActive animationDuration={850} /></ReBarChart>
          ) : chart.type === 'area' ? (
            <AreaChart {...common}>{axis}<Area type="monotone" dataKey="value" name={metric.label} stroke={chart.color} fill={chart.color} fillOpacity={0.18} strokeWidth={2.5} isAnimationActive animationDuration={1000} /></AreaChart>
          ) : chart.type === 'pie' ? (
            <PieChart><Tooltip formatter={(value) => [metric.format(value), metric.label]} /><Pie data={chartData} dataKey="value" nameKey="label" cx="50%" cy="48%" outerRadius="78%" paddingAngle={2} label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`} isAnimationActive animationDuration={850}>{chartData.map((entry, index) => <Cell key={entry.label} fill={CUSTOM_CHART_COLORS[index % CUSTOM_CHART_COLORS.length]} />)}</Pie>{chart.legend && <Legend />}</PieChart>
          ) : (
            <ReLineChart {...common}>{axis}<Line type="monotone" dataKey="value" name={metric.label} stroke={chart.color} strokeWidth={2.8} dot={{ r: 3, fill: chart.color }} activeDot={{ r: 6 }} isAnimationActive animationDuration={1000} /></ReLineChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}

// ============================================================
// DASHBOARD COMPONENT
// ============================================================

export default function Dashboard() {
  const [currentUser, setCurrentUser] = useState(() => {
    return authService.getCurrentUser()?.name || 'Admin';
  });

  useEffect(() => {
    const handleUpdate = () => {
      const u = authService.getCurrentUser();
      if (u?.name) setCurrentUser(u.name);
    };
    window.addEventListener('user-profile-updated', handleUpdate);
    return () => window.removeEventListener('user-profile-updated', handleUpdate);
  }, []);
  // ----------------------------------------------------------
  // STATE
  // ----------------------------------------------------------

  const [liveLoading, setLiveLoading] = useState(true);
  const [liveState, setLiveState] = useState({
    documents: [],
    vouchers: [],
    items: [],
    categoriesList: [],
    websites: [],
    websiteMetrics: { totalWebsites: 0, activeSites: 0, inactiveSites: 0, customDomains: 0 },
    companies: [],
    paymentsList: [],
    unreadNotifications: 0,
  });

  const fetchDashboardData = async () => {
    setLiveLoading(true);
    try {
      const [docsRes, vouchersRes, itemsRes, catsRes, webRes, compRes, payRes, notifRes] =
        await Promise.allSettled([
          documentService.getDocuments({ all: true, includeItems: true }),
          voucherService.getVouchers({ pageSize: 5000 }),
          itemService.list({ all: true }),
          categoryService.list({ all: true }),
          websiteService.getWebsites(),
          companyService.getCompanies({ all: true }),
          paymentService.getPayments(20),
          notificationService.getUnreadCount(),
        ]);

      const extractList = (settled) => {
        if (settled.status !== 'fulfilled' || !settled.value) return [];
        const v = settled.value;
        if (Array.isArray(v)) return v;
        if (Array.isArray(v.data)) return v.data;
        if (Array.isArray(v.items)) return v.items;
        if (Array.isArray(v.categories)) return v.categories;
        if (Array.isArray(v.documents)) return v.documents;
        if (Array.isArray(v.vouchers)) return v.vouchers;
        if (Array.isArray(v.companies)) return v.companies;
        if (Array.isArray(v.payments)) return v.payments;
        return [];
      };

      const webVal = webRes.status === 'fulfilled' ? webRes.value : {};
      const notifVal = notifRes.status === 'fulfilled' ? notifRes.value : {};

      setLiveState({
        documents: extractList(docsRes),
        vouchers: extractList(vouchersRes),
        items: extractList(itemsRes),
        categoriesList: extractList(catsRes),
        websites: extractList(webRes),
        websiteMetrics: webVal?.metrics || {
          totalWebsites: extractList(webRes).length,
          activeSites: extractList(webRes).filter((w) => w.status === 'active').length,
          inactiveSites: extractList(webRes).filter((w) => w.status !== 'active').length,
          customDomains: extractList(webRes).filter((w) => w.domain).length,
        },
        companies: extractList(compRes),
        paymentsList: extractList(payRes),
        unreadNotifications: Number(notifVal?.unreadCount || 0),
      });
      const ts = Date.now();
      setLastRefreshed(ts);
      setCurrentTime(ts);
    } catch (err) {
      console.error('Dashboard live data fetch error:', err);
    } finally {
      setLiveLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const liveMetrics = useMemo(() => {
    const monthBuckets = getLast12Months();
    const months = monthBuckets.map((m) => m.label);
    const revByMonth = Object.fromEntries(monthBuckets.map((m) => [m.key, 0]));
    const countByMonth = Object.fromEntries(monthBuckets.map((m) => [m.key, 0]));
    const outByMonth = Object.fromEntries(monthBuckets.map((m) => [m.key, 0]));

    const docs = liveState.documents || [];
    const vouchers = liveState.vouchers || [];
    const rawItems = liveState.items || [];
    const rawCats = liveState.categoriesList || [];
    const websites = liveState.websites || [];

    let totalSaleRevenue = 0;
    let totalPurchaseAmount = 0;
    let saleDocsCount = 0;
    let purchaseDocsCount = 0;
    let dcDocsCount = 0;

    const itemSalesMap = new Map();
    for (const d of docs) {
      const t = String(d.document_type || d.type || '').toLowerCase();
      const grand = Number(d.grand_total) || 0;
      const dateStr = String(d.document_date || d.date || d.created_date_time || '').slice(0, 7);
      if (countByMonth[dateStr] !== undefined) countByMonth[dateStr] += 1;
      if (t === 'sale') {
        saleDocsCount += 1;
        totalSaleRevenue += grand;
        if (revByMonth[dateStr] !== undefined) revByMonth[dateStr] += grand;
      } else if (t === 'purchase') {
        purchaseDocsCount += 1;
        totalPurchaseAmount += grand;
        if (outByMonth[dateStr] !== undefined) outByMonth[dateStr] += grand;
      } else {
        dcDocsCount += 1;
      }

      if (Array.isArray(d.items)) {
        for (const it of d.items) {
          const prev = itemSalesMap.get(String(it.item_id)) || { qty: 0, revenue: 0 };
          prev.qty += Number(it.quantity) || 0;
          prev.revenue += Number(it.total) || 0;
          itemSalesMap.set(String(it.item_id), prev);
        }
      }
    }

    let voucherInTotal = 0;
    let voucherOutTotal = 0;
    let voucherPendingBalance = 0;
    for (const v of vouchers) {
      const amt = Number(v.baseCurrencyTotal ?? v.total ?? 0) || 0;
      const dateStr = String(v.date || v.createdAt || '').slice(0, 7);
      if (countByMonth[dateStr] !== undefined) countByMonth[dateStr] += 1;
      if (String(v.type).toUpperCase() === 'IN') {
        voucherInTotal += amt;
        if (revByMonth[dateStr] !== undefined && totalSaleRevenue === 0) revByMonth[dateStr] += amt;
      } else {
        voucherOutTotal += amt;
        if (outByMonth[dateStr] !== undefined) outByMonth[dateStr] += amt;
      }
      voucherPendingBalance += Number(v.balance) || 0;
    }

    const effectiveRevenue = totalSaleRevenue > 0 ? totalSaleRevenue : voucherInTotal;
    const revenueSeries = monthBuckets.map((m) => Number(((revByMonth[m.key] || 0) / 100000).toFixed(2)));
    const orderSeries = monthBuckets.map((m) => countByMonth[m.key] || 0);
    const refundMonths = months.slice(-8);
    const refundSeries = monthBuckets.slice(-8).map((m) => Number(((outByMonth[m.key] || 0) / 1000).toFixed(1)));

    const catNameById = new Map(rawCats.map((c) => [String(c.id), c.name]));
    const products = rawItems.map((it) => {
      const stockNum = Number(it.stockCount ?? it.stock ?? 0) || 0;
      const stockLabel = stockNum <= 0 ? 'Out of Stock' : stockNum <= 10 ? 'Low Stock' : 'In Stock';
      const agg = itemSalesMap.get(String(it.id)) || { qty: 0, revenue: 0 };
      const catName = it.category_name || it.categoryName || catNameById.get(String(it.category_id)) || 'Uncategorized';
      return {
        id: it.id,
        name: it.name || `Item #${it.id}`,
        category: catName,
        sales: agg.qty,
        revenue: formatInrCompact(agg.revenue || Number(it.price) || 0),
        revenueNum: agg.revenue || 0,
        profit: formatInrCompact(Number(it.price) || 0),
        growth: 0,
        stockCount: stockNum,
        stock: stockLabel,
        rating: it.status === 'active' ? 'Active' : 'Inactive',
        reviews: `${stockNum} units`,
      };
    });

    const catCounts = new Map();
    for (const p of products) {
      catCounts.set(p.category, (catCounts.get(p.category) || 0) + 1);
    }
    const palette = ['#16a34a', '#0ea5e9', '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6'];
    const totalProd = Math.max(1, products.length);
    const categories = Array.from(catCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, count], idx) => ({
        label,
        value: Math.round((count / totalProd) * 100),
        color: palette[idx % palette.length],
      }));

    const inStockCount = products.filter((p) => p.stock === 'In Stock').length;
    const lowStockCount = products.filter((p) => p.stock === 'Low Stock').length;
    const outOfStockCount = products.filter((p) => p.stock === 'Out of Stock').length;
    const stock = products.length
      ? [
        { label: 'In Stock', value: Math.round((inStockCount / products.length) * 100), color: '#16a34a' },
        { label: 'Low Stock (<=10)', value: Math.round((lowStockCount / products.length) * 100), color: '#f59e0b' },
        { label: 'Out of Stock', value: Math.round((outOfStockCount / products.length) * 100), color: '#ef4444' },
      ]
      : [];

    const warehouses = rawCats.slice(0, 4).map((c) => {
      const catItems = products.filter((p) => p.category === c.name);
      const healthy = catItems.filter((p) => p.stock === 'In Stock').length;
      const pct = catItems.length ? Math.round((healthy / catItems.length) * 100) : 100;
      return [c.name, pct];
    });

    const totalDocs = Math.max(1, docs.length);
    const orderStatus = [
      { label: 'Sale Invoices', count: saleDocsCount, pct: Math.round((saleDocsCount / totalDocs) * 100), color: '#16a34a' },
      { label: 'Purchase Orders', count: purchaseDocsCount, pct: Math.round((purchaseDocsCount / totalDocs) * 100), color: '#0ea5e9' },
      { label: 'Delivery Challans', count: dcDocsCount, pct: Math.round((dcDocsCount / totalDocs) * 100), color: '#8b5cf6' },
      { label: 'Total Vouchers', count: vouchers.length, pct: vouchers.length ? 100 : 0, color: '#f59e0b' },
    ];

    const channels = websites.map((w) => ({
      id: w.id,
      name: w.website_name || `Website #${w.id}`,
      scores: [
        w.domain || '-',
        String(w.status || 'active').toUpperCase(),
        Number(w.config_count || 0),
        w.api_key ? `${String(w.api_key).slice(0, 10)}...` : '-',
      ],
    }));

    const ads = [
      {
        name: 'Connected Websites',
        roi: `${liveState.websiteMetrics.activeSites}/${liveState.websiteMetrics.totalWebsites}`,
        revenue: `${liveState.websiteMetrics.activeSites} Active`,
        budget: `${liveState.websiteMetrics.inactiveSites} Inactive`,
        conv: `${liveState.websiteMetrics.customDomains} Domains`,
        cac: `${websites.reduce((s, w) => s + (Number(w.config_count) || 0), 0)} Configs`,
      },
      {
        name: 'Documents Ledger',
        roi: `${docs.length} Docs`,
        revenue: formatInrCompact(totalSaleRevenue),
        budget: formatInrCompact(totalPurchaseAmount),
        conv: `${saleDocsCount} Sales`,
        cac: `${purchaseDocsCount} Purchases`,
      },
      {
        name: 'Vouchers Ledger',
        roi: `${vouchers.length} Entries`,
        revenue: formatInrCompact(voucherInTotal),
        budget: formatInrCompact(voucherOutTotal),
        conv: formatInrCompact(voucherInTotal - voucherOutTotal),
        cac: `${formatInrCompact(voucherPendingBalance)} Bal`,
      },
      {
        name: 'Catalog & Companies',
        roi: `${products.length} Items`,
        revenue: `${inStockCount} Healthy`,
        budget: `${lowStockCount} Low`,
        conv: `${outOfStockCount} Out`,
        cac: `${liveState.companies.length} Companies`,
      },
    ];

    const payments = (liveState.paymentsList || []).slice(0, 5).map((p, i) => [
      p.customerName || p.description || p.id || `Payment #${i + 1}`,
      `${(p.currency || 'MYR').toUpperCase()} ${Number(p.amount || 0).toFixed(2)}`,
      String(p.status || 'succeeded').toUpperCase() === 'SUCCEEDED' ? 'Live' : String(p.status || 'Pending'),
    ]);

    const returns = [
      { label: 'Voucher IN Share', pct: (voucherInTotal + voucherOutTotal) > 0 ? Math.round((voucherInTotal / (voucherInTotal + voucherOutTotal)) * 100) : 0 },
      { label: 'Voucher OUT Share', pct: (voucherInTotal + voucherOutTotal) > 0 ? Math.round((voucherOutTotal / (voucherInTotal + voucherOutTotal)) * 100) : 0 },
      { label: 'Healthy Stock Rate', pct: products.length ? Math.round((inStockCount / products.length) * 100) : 0 },
    ];

    const recommendations = [
      {
        tag: lowStockCount + outOfStockCount > 0 ? 'Inventory Alert' : 'Inventory Healthy',
        tone: lowStockCount + outOfStockCount > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700',
        title: `${lowStockCount} low-stock & ${outOfStockCount} out-of-stock products`,
        body: `Out of ${products.length} catalog items across ${rawCats.length} categories, ${inStockCount} items have healthy stock (>10 units).`,
        to: '/products',
        cta: 'Manage Products',
      },
      {
        tag: 'Websites',
        tone: 'bg-sky-100 text-sky-700',
        title: `${liveState.websiteMetrics.activeSites} active connected websites`,
        body: `${liveState.websiteMetrics.totalWebsites} total websites registered with ${liveState.websiteMetrics.customDomains} configured domains.`,
        to: '/websites',
        cta: 'Manage Websites',
      },
      {
        tag: 'Finance & Docs',
        tone: 'bg-purple-100 text-purple-700',
        title: `${docs.length} documents & ${vouchers.length} vouchers recorded`,
        body: `Total sales documents: ${formatInrCompact(totalSaleRevenue)}. Unread notifications: ${liveState.unreadNotifications}.`,
        to: '/documents',
        cta: 'View Documents',
      },
    ];

    return {
      months,
      revenueSeries,
      orderSeries,
      refundMonths,
      refundSeries,
      products,
      categories,
      stock,
      warehouses,
      orderStatus,
      channels,
      ads,
      payments,
      returns,
      recommendations,
      effectiveRevenue,
      totalSaleRevenue,
      totalPurchaseAmount,
      voucherInTotal,
      voucherOutTotal,
      voucherPendingBalance,
      saleDocsCount,
      purchaseDocsCount,
      dcDocsCount,
      inStockCount,
      lowStockCount,
      outOfStockCount,
      stockHealthPct: products.length ? Math.round((inStockCount / products.length) * 100) : 100,
      avgDocValue: saleDocsCount > 0 ? totalSaleRevenue / saleDocsCount : 0,
      totalRecords: docs.length + vouchers.length,
    };
  }, [liveState]);

  const {
    months,
    revenueSeries,
    orderSeries,
    refundMonths,
    refundSeries,
    products,
    categories,
    stock,
    warehouses,
    orderStatus,
    channels,
    ads,
    payments,
    returns,
    recommendations,
  } = liveMetrics;

  const [lastRefreshed, setLastRefreshed] = useState(
    () => Date.now()
  );

  const [currentTime, setCurrentTime] = useState(() => Date.now());

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [highlightedStockIndex, setHighlightedStockIndex] =
    useState(null);
  const [chartPeriod, setChartPeriod] = useState('12');
  const [isChartBuilderOpen, setIsChartBuilderOpen] = useState(false);
  const [chartDraft, setChartDraft] = useState({ title: 'My analytics', type: 'line', metric: 'revenue', color: '#16a34a', grid: true, legend: false });
  const [customCharts, setCustomCharts] = useState(() => {
    try { return JSON.parse(localStorage.getItem('herbs-green-custom-charts') || '[]'); }
    catch { return []; }
  });

  const DEFAULT_DASHBOARD_SECTIONS = ['welcome', 'sales', 'kpis', 'performance', 'products', 'categories', 'marketing', 'channels', 'payments', 'insights'];
  const DASHBOARD_SECTION_LABELS = [
    ['welcome', 'Welcome summary'], ['sales', 'Sales, orders & customer health'],
    ['kpis', 'Key performance indicators'], ['performance', 'Sales charts & custom charts'],
    ['products', 'Top-selling organic products'], ['categories', 'Categories & stock overview'],
    ['marketing', 'Marketing performance'], ['channels', 'Channels & order status'],
    ['payments', 'Payments, refunds & returns'], ['insights', 'Business insights & recommendations'],
  ];
  const [dashboardSettingsOpen, setDashboardSettingsOpen] = useState(false);
  const [dashboardSections, setDashboardSections] = useState(() => {
    try { const saved = JSON.parse(localStorage.getItem('herbs-green-dashboard-sections') || 'null'); return Array.isArray(saved) ? saved : DEFAULT_DASHBOARD_SECTIONS; }
    catch { return DEFAULT_DASHBOARD_SECTIONS; }
  });
  const [dashboardDensity, setDashboardDensity] = useState(() => localStorage.getItem('herbs-green-dashboard-density') || 'comfortable');
  const [dashboardColumns, setDashboardColumns] = useState(() => localStorage.getItem('herbs-green-dashboard-columns') || 'default');
  const [dashboardAccent, setDashboardAccent] = useState(() => localStorage.getItem('herbs-green-dashboard-accent') || 'green');
  const [showDashboardTips, setShowDashboardTips] = useState(() => localStorage.getItem('herbs-green-dashboard-tips') !== 'false');

  useEffect(() => localStorage.setItem('herbs-green-dashboard-sections', JSON.stringify(dashboardSections)), [dashboardSections]);
  useEffect(() => localStorage.setItem('herbs-green-dashboard-density', dashboardDensity), [dashboardDensity]);
  useEffect(() => localStorage.setItem('herbs-green-dashboard-columns', dashboardColumns), [dashboardColumns]);
  useEffect(() => localStorage.setItem('herbs-green-dashboard-accent', dashboardAccent), [dashboardAccent]);
  useEffect(() => localStorage.setItem('herbs-green-dashboard-tips', String(showDashboardTips)), [showDashboardTips]);

  const toggleDashboardSection = (id) => setDashboardSections((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const resetDashboardSettings = () => {
    setDashboardSections(DEFAULT_DASHBOARD_SECTIONS);
    setDashboardDensity('comfortable');
    setDashboardColumns('default');
    setDashboardAccent('green');
    setShowDashboardTips(true);
    setCustomCharts([]);
  };

  useEffect(() => {
    localStorage.setItem('herbs-green-custom-charts', JSON.stringify(customCharts));
  }, [customCharts]);

  const addCustomChart = () => {
    setCustomCharts((current) => [...current, { ...chartDraft, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` }]);
    setIsChartBuilderOpen(false);
  };

  const chartMonths = chartPeriod === '6' ? months.slice(-6) : months;
  const chartRevenue = chartPeriod === '6' ? revenueSeries.slice(-6) : revenueSeries;

  // ----------------------------------------------------------
  // UPDATE THE CURRENT TIME
  // ----------------------------------------------------------

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 30_000);

    return () => clearInterval(timer);
  }, []);

  // ----------------------------------------------------------
  // DATE AND REFRESH INFORMATION
  // ----------------------------------------------------------

  const minutesSinceRefresh = Math.max(
    0,
    Math.floor((currentTime - lastRefreshed) / 60_000)
  );

  const formattedDate = new Date(currentTime).toLocaleDateString(
    'en-GB',
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }
  );

  // ----------------------------------------------------------
  // CATEGORY FILTER OPTIONS
  // ----------------------------------------------------------

  const categoryOptions = [
    'All',
    ...Array.from(
      new Set(products.map((product) => product.category))
    ),
  ];

  // ----------------------------------------------------------
  // SEARCH AND FILTER PRODUCTS
  // ----------------------------------------------------------

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === 'All' ||
        product.category === selectedCategory;

      const matchesSearch = product.name
        .toLowerCase()
        .includes(normalizedQuery);

      return matchesCategory && matchesSearch;
    });
  }, [products, searchQuery, selectedCategory]);

  // ----------------------------------------------------------
  // PRODUCT TABLE PAGINATION
  // ----------------------------------------------------------

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE)
  );

  const safePage = Math.min(currentPage, totalPages);

  const visibleProducts = filteredProducts.slice(
    (safePage - 1) * PRODUCTS_PER_PAGE,
    safePage * PRODUCTS_PER_PAGE
  );

  // ----------------------------------------------------------
  // REFRESH DASHBOARD
  // Visitor count is simulated; no API request is made.
  // ----------------------------------------------------------

  const handleRefresh = () => {
    fetchDashboardData();
  };

  // ----------------------------------------------------------
  // EXPORT FILTERED PRODUCTS AS CSV
  // ----------------------------------------------------------

  const handleExportCsv = () => {
    const headers = [
      'Product',
      'Category',
      'Sales',
      'Revenue',
      'Profit',
      'Growth %',
      'Stock',
    ];

    const productRows = filteredProducts.map((product) => [
      product.name,
      product.category,
      product.sales,
      product.revenue,
      product.profit,
      product.growth,
      product.stock,
    ]);

    const csvContent = [headers, ...productRows]
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value).replace(/"/g, '""')}"`
          )
          .join(',')
      )
      .join('\n');

    const csvBlob = new Blob(
      ['\uFEFF', csvContent],
      { type: 'text/csv;charset=utf-8;' }
    );

    const downloadUrl = URL.createObjectURL(csvBlob);
    const downloadLink = document.createElement('a');

    downloadLink.href = downloadUrl;
    downloadLink.download = 'herbs-green-report.csv';

    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();

    // Release the temporary URL after initiating the download.
    window.setTimeout(() => {
      URL.revokeObjectURL(downloadUrl);
    }, 1000);
  };

  // ----------------------------------------------------------
  // FIND THE BEST-PERFORMING MARKETING CHANNEL
  // ----------------------------------------------------------

  const getBestChannel = (metricIndex) => {
    if (channels.length === 0) {
      return 'N/A';
    }

    const bestChannel = channels.reduce((best, channel) =>
      channel.scores[metricIndex] > best.scores[metricIndex]
        ? channel
        : best
    );

    return bestChannel.name.split(' ')[0];
  };

  // ==========================================================
  // RENDER DASHBOARD
  // ==========================================================

  return (
    <main className={`w-full min-w-0 ${dashboardDensity === 'compact' ? 'space-y-3 p-2 sm:space-y-4 sm:p-3 lg:p-4' : 'space-y-4 p-3 sm:space-y-6 sm:p-4 lg:p-6'}`} style={{ '--dashboard-accent': dashboardAccent === 'forest' ? '#166534' : dashboardAccent === 'olive' ? '#657a24' : '#16a34a', borderTop: `3px solid ${dashboardAccent === 'forest' ? '#166534' : dashboardAccent === 'olive' ? '#657a24' : '#16a34a'}` }}>

      {/* ======================================================
          PAGE TITLE AND BREADCRUMB
      ====================================================== */}

      <header className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">Overview</h1>

          <p className="muted mt-0.5 text-xs">Real-time performance metrics and store insights</p>
        </div>

        <span className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
          <span>
            AI insights refreshed{' '}
            {minutesSinceRefresh === 0
              ? 'just now'
              : `${minutesSinceRefresh}m ago`}
          </span>

          <span className="flex items-center gap-1 font-medium text-brand-600">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" />
            Live
          </span>
        </span>
        <button type="button" className="btn-primary inline-flex items-center gap-2" onClick={() => setDashboardSettingsOpen(true)}>
          <Settings2 size={16} /> Dashboard controls
        </button>
      </header>

      {/* ======================================================
          WELCOME BANNER
      ====================================================== */}
      {dashboardSections.includes('welcome') && (


        <section className="min-w-0 overflow-hidden rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 p-4 text-white shadow-sm sm:p-5 lg:p-6 dark:from-brand-700 dark:to-brand-900">
          <div className="flex min-w-0 flex-col justify-between gap-4 xl:flex-row xl:items-start">
            <div className="min-w-0 max-w-xl">
              <h2 className="break-words text-xl font-semibold sm:text-2xl">
                Welcome back, {currentUser}
              </h2>

              <p className="mt-2 break-words text-sm leading-relaxed text-brand-50/90">
                Here's how your store is performing today.
                Organic product sales are trending upward. Review low-stock batches and upcoming expiry dates before replenishing inventory.
              </p>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap items-center">
              <ExcelExport
                type="Store-Report"
                data={filteredProducts}
                columns={[
                  { header: "Product", key: "name" },
                  { header: "Category", key: "category" },
                  { header: "Sales", key: "sales" },
                  { header: "Revenue (₹)", key: "revenue" },
                  { header: "Profit (₹)", key: "profit" },
                  { header: "Growth %", key: "growth" },
                  { header: "Stock Units", key: "stock" },
                ]}
              />

              <button
                type="button"
                onClick={handleRefresh}
                className="btn inline-flex w-full items-center justify-center gap-2 sm:w-auto bg-white !text-slate-800 hover:!bg-slate-100 hover:!text-slate-900 shadow-sm border-0 font-medium active:scale-95 transition-all"
              >
                <RefreshCw size={16} aria-hidden="true" className="!text-slate-700" />
                <span>Refresh Data</span>
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {[
              ['Sales Revenue', formatInrCompact(liveMetrics.effectiveRevenue)],
              ['Total Documents', `${liveState.documents.length} Docs / ${liveState.vouchers.length} Vouchers`],
              ['Connected Websites', `${liveState.websiteMetrics.activeSites} Active / ${liveState.websiteMetrics.totalWebsites} Total`],
              ['Date', formattedDate],
            ].map(([label, value]) => (
              <div
                key={label}
                className="min-w-0 rounded-lg bg-white/10 p-3"
              >
                <p className="text-xs text-brand-50/80">{label}</p>

                <p
                  className={`mt-1 break-words font-semibold ${label === 'Date'
                      ? 'text-xs sm:text-sm'
                      : 'text-lg sm:text-xl'
                    }`}
                >
                  {value}
                </p>
              </div>
            ))}
          </div>
        </section>

      )}

      {/* ======================================================
          REVENUE, ORDERS, CUSTOMER HEALTH
      ====================================================== */}
      {dashboardSections.includes('sales') && (


        <section className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">

          {/* Revenue */}
          <div className="card min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Revenue</h2>
              <Delta v={liveMetrics.effectiveRevenue > 0 ? 100 : 0} />
            </div>

            <p className="my-1 break-words text-3xl font-semibold">
              {formatInrCompact(liveMetrics.effectiveRevenue)}
            </p>

            <div className="w-full min-w-0 overflow-hidden">
              <LineChart
                data={revenueSeries}
                labels={months}
                fmt={(value) => `₹${value.toFixed(2)}L`}
              />
            </div>

            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <span className="muted">Voucher IN vs OUT</span>
                <span className="text-right font-medium">
                  {formatInrCompact(liveMetrics.voucherInTotal)} / {formatInrCompact(liveMetrics.voucherOutTotal)}
                </span>
              </div>

              <Bar pct={liveMetrics.voucherInTotal + liveMetrics.voucherOutTotal > 0 ? Math.round((liveMetrics.voucherInTotal / (liveMetrics.voucherInTotal + liveMetrics.voucherOutTotal)) * 100) : 0} />

              <div className="flex justify-between gap-3">
                <span className="muted">Pending Voucher Balance</span>
                <span className="font-medium">{formatInrCompact(liveMetrics.voucherPendingBalance)}</span>
              </div>
            </div>
          </div>

          {/* Documents & Vouchers */}
          <div className="card min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Documents & Vouchers</h2>
              <Delta v={liveMetrics.totalRecords > 0 ? 100 : 0} />
            </div>

            <p className="my-1 break-words text-3xl font-semibold">
              {liveMetrics.totalRecords.toLocaleString('en-US')}
            </p>

            <div className="w-full min-w-0 overflow-hidden">
              <LineChart
                data={orderSeries}
                labels={months}
                color="#0ea5e9"
                fmt={(value) => value.toLocaleString('en-US')}
              />
            </div>

            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <span className="muted">Sale / Purchase / DC</span>
                <span className="text-right font-medium">
                  {liveMetrics.saleDocsCount} / {liveMetrics.purchaseDocsCount} / {liveMetrics.dcDocsCount}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="muted">Total Vouchers</span>
                <span className="font-medium">{liveState.vouchers.length}</span>
              </div>
            </div>
          </div>

          {/* Website & Inventory Health */}
          <div className="card min-w-0 lg:col-span-2 2xl:col-span-1">
            <CardHead title="Website & Inventory Health" />

            <p className="muted text-sm leading-relaxed">
              Managing{' '}
              <b className="text-slate-900 dark:text-white">{liveState.websiteMetrics.totalWebsites}</b>{' '}
              websites ({liveState.websiteMetrics.activeSites} active) and{' '}
              <b className="text-slate-900 dark:text-white">{products.length}</b>{' '}
              catalog products across{' '}
              <b className="text-slate-900 dark:text-white">{liveState.companies.length}</b>{' '}
              companies in real time.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                ['Active Websites', `${liveState.websiteMetrics.activeSites} / ${liveState.websiteMetrics.totalWebsites}`],
                ['Companies', liveState.companies.length.toLocaleString('en-US')],
                ['Stock Health', `${liveMetrics.stockHealthPct}%`],
                ['Low / Out Stock', `${liveMetrics.lowStockCount} / ${liveMetrics.outOfStockCount}`],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-lg bg-slate-50 p-3 dark:bg-slate-800"
                >
                  <p className="muted text-xs">{label}</p>
                  <p className="break-words text-lg font-semibold">
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

      )}

      {/* ======================================================
          KEY PERFORMANCE INDICATORS
      ====================================================== */}
      {dashboardSections.includes('kpis') && (


        <section className={`grid min-w-0 grid-cols-1 gap-4 ${dashboardColumns === "single" ? "lg:grid-cols-2" : dashboardColumns === "wide" ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-2 2xl:grid-cols-4"}`}>
          <Kpi
            title="Average Sale Value"
            value={formatInrCompact(liveMetrics.avgDocValue)}
            delta={liveMetrics.saleDocsCount > 0 ? 100 : 0}
            rows={[
              ['Total Sales Docs', String(liveMetrics.saleDocsCount)],
              ['Purchase Amount', formatInrCompact(liveMetrics.totalPurchaseAmount)],
            ]}
          />

          <Kpi
            title="Vouchers IN Total"
            value={formatInrCompact(liveMetrics.voucherInTotal)}
            delta={liveMetrics.voucherInTotal >= liveMetrics.voucherOutTotal ? 100 : -10}
            rows={[
              ['Vouchers OUT', formatInrCompact(liveMetrics.voucherOutTotal)],
              ['Net Balance', formatInrCompact(liveMetrics.voucherInTotal - liveMetrics.voucherOutTotal)],
            ]}
          />

          <Kpi
            title="Catalog & Categories"
            value={`${products.length} Items`}
            delta={liveMetrics.stockHealthPct}
            rows={[
              ['Categories', String(liveState.categoriesList.length)],
              ['In Stock Items', String(liveMetrics.inStockCount)],
            ]}
          />

          <Kpi
            title="Connected Websites"
            value={`${liveState.websiteMetrics.activeSites} Active`}
            delta={liveState.websiteMetrics.totalWebsites > 0 ? 100 : 0}
            rows={[
              ['Total Websites', String(liveState.websiteMetrics.totalWebsites)],
              ['Custom Domains', String(liveState.websiteMetrics.customDomains)],
            ]}
          />
        </section>

      )}

      {/* ======================================================
          SALES PERFORMANCE ANALYTICS
      ====================================================== */}
      {dashboardSections.includes('performance') && (


        <section className="card min-w-0">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-base font-semibold">Organic sales performance</h2>
              <p className="muted mt-1 text-sm">Track monthly organic product sales and order volume</p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <span className="muted">Period</span>
              <select className="input w-auto py-1.5" value={chartPeriod} onChange={(event) => setChartPeriod(event.target.value)} aria-label="Sales chart period">
                <option value="6">Last 6 months</option>
                <option value="12">Last 12 months</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="min-w-0">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div><p className="muted text-xs">Sales revenue trend</p><p className="mt-1 text-xl font-semibold">{formatInrCompact(liveMetrics.effectiveRevenue)}</p></div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">Monthly</span>
              </div>
              <LineChart data={chartRevenue} labels={chartMonths} height={180} color="#16a34a" fmt={(value) => `₹${value.toFixed(2)}L`} showAxis />
            </div>
            <div className="min-w-0 border-t border-slate-100 pt-5 dark:border-slate-800 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div><p className="muted text-xs">Documents & Vouchers Volume</p><p className="mt-1 text-xl font-semibold">{liveMetrics.totalRecords.toLocaleString('en-US')}</p></div>
                <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700 dark:bg-sky-500/10 dark:text-sky-400">Records</span>
              </div>
              <BarChart data={chartPeriod === '6' ? orderSeries.slice(-6) : orderSeries} labels={chartMonths} height={180} color="#0ea5e9" fmt={(value) => value.toLocaleString('en-US')} />
            </div>
          </div>
          {showDashboardTips && <p className="muted mt-4 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">Tip: Hover or keyboard-focus a chart point/bar to inspect its exact value. Select a period to compare recent performance.</p>}
        </section>
      )}

      {/* CUSTOM CHARTS CREATED BY THE ADMIN */}
      {customCharts.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-base font-semibold">My dashboard charts</h2><p className="muted text-xs">Your custom visualizations are saved in this browser.</p></div>
            <button type="button" className="btn" onClick={() => setIsChartBuilderOpen(true)}><Plus size={15} /> Add chart</button>
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
            {customCharts.map((chart) => <CustomDashboardChart key={chart.id} chart={chart} liveData={liveMetrics} onRemove={(id) => setCustomCharts((current) => current.filter((item) => item.id !== id))} />)}
          </div>
        </section>
      )}

      {/* ======================================================
          TOP PERFORMING PRODUCTS
      ====================================================== */}
      {dashboardSections.includes('products') && (


        <section className="card min-w-0 overflow-hidden p-0">
          <div className="flex flex-col gap-3 p-4 sm:p-5 xl:flex-row xl:items-center xl:justify-between">
            <h2 className="text-base font-semibold">
              Top-Selling Organic Products
            </h2>

            <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center xl:w-auto">

              {/* Product search */}
              <label className="relative block w-full min-w-0 sm:w-48">
                <span className="sr-only">Search products</span>

                <Search
                  size={16}
                  className="muted absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />

                <input
                  className="input w-full pl-9"
                  placeholder="Search products"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setCurrentPage(1);
                  }}
                />
              </label>

              {/* Category filter */}
              <label className="block w-full min-w-0 sm:w-auto">
                <span className="sr-only">Filter by category</span>

                <select
                  className="input w-full sm:w-auto"
                  value={selectedCategory}
                  onChange={(event) => {
                    setSelectedCategory(event.target.value);
                    setCurrentPage(1);
                  }}
                >
                  {categoryOptions.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <a
                href="#/reports/sales-and-ecommerce/product-performance"
                className="py-2 text-sm font-medium text-brand-600 hover:underline"
              >
                View all
              </a>
            </div>
          </div>

          {/* Horizontal scrolling keeps table columns readable on phones. */}
          <div className="w-full min-w-0 overflow-x-auto">
            <table className="w-full min-w-[760px] border-t border-slate-200 dark:border-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/50">
                <tr>
                  {[
                    'S.No',
                    'Product',
                    'Category',
                    'Sales',
                    'Revenue',
                    'Profit',
                    'Growth',
                    'Stock',
                  ].map((heading) => (
                    <th key={heading} scope="col" className={`th ${heading === 'S.No' ? 'w-14' : ''}`}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {visibleProducts.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="muted p-8 text-center text-sm"
                    >
                      {!products.length
                        ? "No products recorded yet"
                        : "No products match your filters"}
                    </td>
                  </tr>
                )}

                {visibleProducts.map((product, index) => (
                  <tr
                    key={product.name}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <td className="td font-medium text-slate-500 dark:text-slate-400">
                      {index + 1}
                    </td>
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-semibold text-white"
                          style={{ background: product.color }}
                        >
                          {product.name[0]}
                        </span>

                        <div className="min-w-0">
                          <p className="font-medium">{product.name}</p>

                          <p className="muted flex items-center gap-1 text-xs">
                            <Star
                              size={12}
                              className="fill-amber-400 text-amber-400"
                              aria-hidden="true"
                            />

                            {product.rating} ({product.reviews})
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="td">{product.category}</td>

                    <td className="td">
                      {product.sales.toLocaleString('en-US')}
                    </td>

                    <td className="td font-medium">
                      {product.revenue}
                    </td>

                    <td className="td">{product.profit}</td>

                    <td className="td">
                      <Delta v={product.growth} />
                    </td>

                    <td className="td">
                      <span
                        className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${STOCK_STATUS_STYLES[product.stock]
                          }`}
                      >
                        {product.stock}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="border-t border-slate-200 dark:border-slate-800">
            <Pagination
              currentPage={safePage}
              totalItems={filteredProducts.length}
              pageSize={PRODUCTS_PER_PAGE}
              onPageChange={setCurrentPage}
              itemLabel="products"
            />
          </div>
        </section>

      )}

      {/* ======================================================
          CATEGORY REVENUE AND STOCK OVERVIEW
      ====================================================== */}
      {dashboardSections.includes('categories') && (


        <section className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="card min-w-0 overflow-hidden xl:col-span-2">
            <CardHead
              title="Organic Category Sales"
              sub="Share of sales by product category"
            />

            <div className="mt-2 w-full min-w-0">
              <Donut
                items={categories}
                centerLabel="Total share"
              />
            </div>
          </div>

          <div className="card min-w-0">
            <CardHead
              title="Organic Inventory Health"
              sub="Stock, reorder levels and expiry risk"
            />

            {/* Stock distribution bar */}
            {stock.length > 0 ? (
              <>
                <div className="mt-4 flex h-4 overflow-hidden rounded-full">
                  {stock.map((stockItem, index) => (
                    <div
                      key={stockItem.label}
                      title={`${stockItem.label}: ${stockItem.value}%`}
                      style={{
                        width: `${stockItem.value}%`,
                        background: stockItem.color,
                        opacity:
                          highlightedStockIndex === null ||
                            highlightedStockIndex === index
                            ? 1
                            : 0.4,
                      }}
                      onMouseEnter={() => setHighlightedStockIndex(index)}
                      onMouseLeave={() => setHighlightedStockIndex(null)}
                    />
                  ))}
                </div>

                {/* Stock legend */}
                <ul className="mt-4 space-y-3 text-sm">
                  {stock.map((stockItem, index) => (
                    <li
                      key={stockItem.label}
                      className="flex justify-between gap-3"
                      onMouseEnter={() => setHighlightedStockIndex(index)}
                      onMouseLeave={() => setHighlightedStockIndex(null)}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: stockItem.color }}
                        />
                        <span>{stockItem.label}</span>
                      </span>

                      <b>{stockItem.value}%</b>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-4 py-4 text-center text-sm text-slate-500">
                No inventory stock recorded yet
              </p>
            )}

            {/* Warehouse inventory health */}
            {warehouses.length > 0 ? (
              <ul className="mt-4 space-y-4 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
                {warehouses.map(([warehouseName, healthPercentage]) => (
                  <li key={warehouseName}>
                    <div className="mb-1 flex items-start justify-between gap-3">
                      <span className="min-w-0">{warehouseName}</span>

                      <span className="muted shrink-0">
                        {healthPercentage}% healthy
                      </span>
                    </div>

                    <Bar pct={healthPercentage} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 border-t border-slate-200 pt-4 text-center text-sm text-slate-500 dark:border-slate-800">
                No warehouse locations recorded yet
              </p>
            )}
          </div>
        </section>

      )}

      {/* ======================================================
          ADVERTISING PERFORMANCE
      ====================================================== */}
      {dashboardSections.includes('marketing') && (


        <section className={`grid min-w-0 grid-cols-1 gap-4 ${dashboardColumns === "single" ? "lg:grid-cols-2" : dashboardColumns === "wide" ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-2 2xl:grid-cols-4"}`}>
          {ads.map((campaign) => (
            <div key={campaign.name} className="card min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h2 className="min-w-0 break-words text-sm font-semibold">
                  {campaign.name}
                </h2>

                <span className="shrink-0 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-400">
                  {campaign.roi} ROI
                </span>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                {[
                  ['Revenue', campaign.revenue],
                  ['Budget', campaign.budget],
                  ['Conversion', campaign.conv],
                  ['CAC', campaign.cac],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="muted text-xs">{label}</dt>
                    <dd className="break-words font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </section>

      )}

      {/* ======================================================
          MARKETING CHANNELS AND ORDER STATUS
      ====================================================== */}
      {dashboardSections.includes('channels') && (


        <section className="grid min-w-0 grid-cols-1 gap-4 2xl:grid-cols-3">
          <div className="card min-w-0 overflow-hidden 2xl:col-span-2">
            <CardHead
              title="Connected Websites"
              sub="Live storefront domains, status & configuration counts"
            />

            <div className="mt-3 w-full min-w-0 overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead>
                  <tr>
                    <th scope="col" className="th w-14">S.No</th>
                    <th scope="col" className="th">Website</th>

                    {channelCols.map((column) => (
                      <th key={column} scope="col" className="th">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {channels.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="muted p-6 text-center text-sm">
                        No websites connected yet
                      </td>
                    </tr>
                  ) : channels.map((channel, index) => (
                    <tr key={channel.id || channel.name}>
                      <td className="td font-medium text-slate-500 dark:text-slate-400">
                        {index + 1}
                      </td>
                      <th
                        scope="row"
                        className="td text-left font-medium"
                      >
                        {channel.name}
                      </th>

                      {channel.scores.map((score, metricIndex) => (
                        <td
                          key={metricIndex}
                          className={`td ${metricIndex === 1 && score === 'ACTIVE'
                              ? 'font-semibold text-brand-600'
                              : ''
                            }`}
                        >
                          {score}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Total Websites', liveState.websiteMetrics.totalWebsites],
                ['Active Sites', liveState.websiteMetrics.activeSites],
                ['Site Undermaintance', liveState.websiteMetrics.inactiveSites],
                ['Custom Domains', liveState.websiteMetrics.customDomains],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-lg bg-slate-50 p-3 dark:bg-slate-800"
                >
                  <p className="muted text-xs">{label}</p>
                  <p className="break-words font-semibold">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Order status */}
          <div className="card min-w-0">
            <CardHead title="Order Status" />

            <ul className="mt-3 space-y-4 text-sm">
              {orderStatus.map((order) => (
                <li key={order.label}>
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      {order.label} · {order.pct}%
                    </span>

                    <b className="shrink-0">
                      {order.count.toLocaleString('en-US')}
                    </b>
                  </div>

                  <Bar pct={order.pct} color={order.color} />
                </li>
              ))}
            </ul>
          </div>
        </section>

      )}

      {/* ======================================================
          PAYMENT, REFUNDS AND RETURNS
      ====================================================== */}
      {dashboardSections.includes('payments') && (


        <section className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">

          {/* Payment analytics */}
          <div className="card min-w-0">
            <CardHead
              title="Recent Payment Transactions"
              sub={`${payments.length} recent Stripe transactions`}
            />

            {payments.length === 0 ? (
              <p className="muted mt-6 text-center text-sm">No payment transactions recorded yet</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
                {payments.map(([paymentType, description, status], idx) => (
                  <li
                    key={`${paymentType}-${idx}`}
                    className="flex items-start justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="break-words font-medium">
                        {paymentType}
                      </p>
                      <p className="muted mt-1 text-xs">
                        {description}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 text-xs ${status === 'Live'
                          ? 'font-semibold text-brand-600'
                          : 'muted'
                        }`}
                    >
                      {status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Outflow trend */}
          <div className="card min-w-0">
            <CardHead
              title="Outflow & Purchase Trend"
              sub="Monthly purchases & voucher OUT over the last 8 months"
              right={
                <span className="text-sm font-semibold">{formatInrCompact(liveMetrics.voucherOutTotal + liveMetrics.totalPurchaseAmount)}</span>
              }
            />

            <div className="mt-3 w-full min-w-0 overflow-hidden">
              <LineChart
                data={refundSeries}
                labels={refundMonths}
                color="#ef4444"
                height={200}
                showAxis
                fmt={(value) => `₹${value.toFixed(1)}K`}
              />
            </div>
          </div>

          {/* Ledger & Stock Breakdown */}
          <div className="card min-w-0">
            <CardHead
              title="Ledger & Stock Breakdown"
              sub="Live voucher & inventory ratios"
              right={
                <span className="text-sm font-semibold">{liveState.vouchers.length} vouchers</span>
              }
            />

            <ol className="mt-3 space-y-4 text-sm">
              {returns.map((reason, index) => (
                <li key={reason.label}>
                  <div className="mb-1 flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      {index + 1}. {reason.label}
                    </span>

                    <b className="shrink-0">{reason.pct}%</b>
                  </div>

                  <Bar pct={reason.pct} color="#f59e0b" />
                </li>
              ))}
            </ol>

            <p className="muted mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed dark:bg-slate-800">
              Track damaged or leaking packages by product batch. Use sealed, moisture-resistant packaging for powders and leak-proof seals for oils.
            </p>
          </div>
        </section>

      )}

      {/* ======================================================
          HERBS GREEN BUSINESS INSIGHTS
      ====================================================== */}
      {dashboardSections.includes('insights') && (


        <section className="min-w-0">
          <h2 className="text-base font-semibold">
            AI Business Recommendations
          </h2>

          <p className="muted mb-3 mt-1 text-xs">
            Generated from this period's sales, inventory & customer signals
          </p>

          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {recommendations.map((recommendation) => (
              <div
                key={recommendation.tag + recommendation.to}
                className="card flex min-w-0 flex-col items-start gap-3"
              >
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${recommendation.tone}`}
                >
                  {recommendation.tag}
                </span>

                <p className="min-w-0 flex-1 break-words text-sm">
                  {recommendation.text}
                </p>

                <a
                  href={`#${recommendation.to}`}
                  className="btn inline-flex max-w-full items-center justify-center"
                >
                  {recommendation.cta}
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* DASHBOARD CONTROL CENTER */}
      {dashboardSettingsOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDashboardSettingsOpen(false); }}>
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900" role="dialog" aria-modal="true" aria-labelledby="dashboard-controls-title">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400"><Settings2 size={20} /></div>
                <h2 id="dashboard-controls-title" className="text-lg font-semibold">Dashboard control center</h2>
                <p className="muted mt-1 text-sm">Choose what appears on your dashboard and how it is displayed. Your preferences are saved in this browser.</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setDashboardSettingsOpen(false)} aria-label="Close dashboard controls"><X size={18} /></button>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div><h3 className="text-sm font-semibold">Visible dashboard sections</h3><p className="muted mt-1 text-xs">{dashboardSections.length} of {DASHBOARD_SECTION_LABELS.length} sections visible</p></div>
                  <button type="button" className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400" onClick={() => setDashboardSections(DASHBOARD_SECTION_LABELS.map(([id]) => id))}>Show all</button>
                </div>
                <div className="space-y-2">
                  {DASHBOARD_SECTION_LABELS.map(([id, label]) => (
                    <label key={id} className="flex cursor-pointer items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5 text-sm dark:bg-slate-800">
                      <span>{label}</span>
                      <input type="checkbox" checked={dashboardSections.includes(id)} onChange={() => toggleDashboardSection(id)} className="h-4 w-4 accent-green-600" />
                    </label>
                  ))}
                </div>
              </section>

              <div className="space-y-5">
                <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <h3 className="mb-3 text-sm font-semibold">Layout & density</h3>
                  <label className="mb-3 block text-sm">Spacing
                    <select className="input mt-1.5" value={dashboardDensity} onChange={(e) => setDashboardDensity(e.target.value)}>
                      <option value="comfortable">Comfortable spacing</option><option value="compact">Compact – fit more data</option>
                    </select>
                  </label>
                  <label className="block text-sm">KPI card layout
                    <select className="input mt-1.5" value={dashboardColumns} onChange={(e) => setDashboardColumns(e.target.value)}>
                      <option value="default">Responsive (automatic)</option><option value="wide">Wide – up to 4 columns</option><option value="single">Two-column layout</option>
                    </select>
                  </label>
                </section>

                <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <h3 className="mb-3 text-sm font-semibold">Dashboard appearance</h3>
                  <label className="mb-3 block text-sm">Accent theme
                    <select className="input mt-1.5" value={dashboardAccent} onChange={(e) => setDashboardAccent(e.target.value)}>
                      <option value="green">Herbs Green</option><option value="forest">Forest green</option><option value="olive">Organic olive</option>
                    </select>
                  </label>
                  <label className="flex items-center justify-between gap-3 text-sm">
                    <span>Show dashboard helper tips</span>
                    <input type="checkbox" checked={showDashboardTips} onChange={(e) => setShowDashboardTips(e.target.checked)} className="h-4 w-4 accent-green-600" />
                  </label>
                </section>

                <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <h3 className="text-sm font-semibold">Chart management</h3>
                  <p className="muted mt-1 text-xs">{customCharts.length} custom chart{customCharts.length === 1 ? '' : 's'} added to this dashboard</p>
                  <button type="button" className="btn-primary mt-3 inline-flex w-full items-center justify-center gap-2" onClick={() => { setDashboardSettingsOpen(false); setIsChartBuilderOpen(true); }}><Plus size={15} /> Create a custom chart</button>
                </section>
              </div>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
              <button type="button" className="btn text-red-600 dark:text-red-400" onClick={() => { if (window.confirm('Reset dashboard layout and remove all custom charts?')) resetDashboardSettings(); }}>Reset dashboard</button>
              <button type="button" className="btn-primary justify-center" onClick={() => setDashboardSettingsOpen(false)}>Save preferences</button>
            </div>
          </div>
        </div>
      )}

      {/* CHART CUSTOMIZATION BUILDER */}
      {isChartBuilderOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsChartBuilderOpen(false); }}>
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900" role="dialog" aria-modal="true" aria-labelledby="chart-builder-title">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div><div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400"><BarChart3 size={20} /></div><h2 id="chart-builder-title" className="text-lg font-semibold">Customize your dashboard</h2><p className="muted mt-1 text-sm">Build a chart from the available dashboard metrics.</p></div>
              <button type="button" className="icon-btn" onClick={() => setIsChartBuilderOpen(false)} aria-label="Close chart builder"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium sm:col-span-2">Chart title<input className="input mt-1.5" value={chartDraft.title} maxLength={48} onChange={(e) => setChartDraft((d) => ({ ...d, title: e.target.value }))} placeholder="e.g. Monthly revenue" /></label>
              <label className="text-sm font-medium">Chart type<select className="input mt-1.5" value={chartDraft.type} onChange={(e) => setChartDraft((d) => ({ ...d, type: e.target.value }))}><option value="line">Line chart</option><option value="bar">Bar chart</option><option value="area">Area chart</option><option value="pie">Pie chart</option></select></label>
              <label className="text-sm font-medium">Data to visualize<select className="input mt-1.5" value={chartDraft.metric} onChange={(e) => setChartDraft((d) => ({ ...d, metric: e.target.value }))}>{Object.entries(CUSTOM_CHART_METRICS).map(([key, metric]) => <option key={key} value={key}>{metric.label}</option>)}</select></label>
              <label className="text-sm font-medium">Chart color<div className="mt-1.5 flex items-center gap-3 rounded-lg border border-slate-200 p-2 dark:border-slate-700"><input type="color" className="h-9 w-12 cursor-pointer rounded border-0 bg-transparent" value={chartDraft.color} onChange={(e) => setChartDraft((d) => ({ ...d, color: e.target.value }))} /><span className="muted text-xs">{chartDraft.color.toUpperCase()}</span></div></label>
              <div className="flex flex-col justify-center gap-3 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
                <label className="flex items-center gap-2"><input type="checkbox" checked={chartDraft.grid} onChange={(e) => setChartDraft((d) => ({ ...d, grid: e.target.checked }))} /> Show grid lines</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={chartDraft.legend} onChange={(e) => setChartDraft((d) => ({ ...d, legend: e.target.checked }))} /> Show legend</label>
              </div>
            </div>
            <div className="mt-5 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Preview</span><span className="text-xs text-slate-400">Sample dashboard data</span></div>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  {chartDraft.type === 'bar' ? <ReBarChart data={CUSTOM_CHART_METRICS[chartDraft.metric].data(months, revenueSeries, orderSeries)}><CartesianGrid strokeDasharray="3 3" vertical={false} opacity={chartDraft.grid ? 0.3 : 0} /><XAxis dataKey="label" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip /><ReBar dataKey="value" fill={chartDraft.color} radius={[4, 4, 0, 0]} /></ReBarChart>
                    : chartDraft.type === 'area' ? <AreaChart data={CUSTOM_CHART_METRICS[chartDraft.metric].data(months, revenueSeries, orderSeries)}><CartesianGrid strokeDasharray="3 3" vertical={false} opacity={chartDraft.grid ? 0.3 : 0} /><XAxis dataKey="label" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip /><Area dataKey="value" type="monotone" stroke={chartDraft.color} fill={chartDraft.color} fillOpacity={0.18} /></AreaChart>
                      : chartDraft.type === 'pie' ? <PieChart><Tooltip /><Pie data={CUSTOM_CHART_METRICS[chartDraft.metric].data(months, revenueSeries, orderSeries)} dataKey="value" nameKey="label" outerRadius={70}>{CUSTOM_CHART_METRICS[chartDraft.metric].data(months, revenueSeries, orderSeries).map((entry, index) => <Cell key={entry.label} fill={CUSTOM_CHART_COLORS[index % CUSTOM_CHART_COLORS.length]} />)}</Pie></PieChart>
                        : <ReLineChart data={CUSTOM_CHART_METRICS[chartDraft.metric].data(months, revenueSeries, orderSeries)}><CartesianGrid strokeDasharray="3 3" vertical={false} opacity={chartDraft.grid ? 0.3 : 0} /><XAxis dataKey="label" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip /><Line dataKey="value" type="monotone" stroke={chartDraft.color} strokeWidth={2.5} dot={false} /></ReLineChart>}
                </ResponsiveContainer>
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" className="btn justify-center" onClick={() => setIsChartBuilderOpen(false)}>Cancel</button><button type="button" className="btn-primary justify-center" onClick={addCustomChart}><Plus size={16} /> Add to dashboard</button></div>
          </div>
        </div>
      )}


    </main>
  );
}