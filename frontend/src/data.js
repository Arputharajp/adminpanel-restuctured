// Demo data for Herbs Green organic products.
// Replace these arrays with API/database responses before using as live business reporting.
export const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Revenue in INR lakhs, order counts, and other figures are illustrative demo values.
export const revenueSeries = [3.8, 4.1, 4.0, 4.6, 4.9, 5.2, 5.5, 5.3, 5.8, 6.1, 6.4, 6.8];
export const orderSeries = [820, 890, 865, 970, 1015, 1080, 1135, 1102, 1210, 1285, 1340, 1420];
export const refundMonths = ['Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
export const refundSeries = [2.8, 2.6, 2.9, 2.4, 2.3, 2.5, 2.1, 1.9];

export const products = [];

export const categories = [];

export const ads = [
  { name: 'Organic search', roi: '—', revenue: '₹8.4L', budget: '₹0', conv: '4.8%', cac: '₹0' },
  { name: 'Instagram & Facebook', roi: '—', revenue: '₹5.6L', budget: '₹0.9L', conv: '3.2%', cac: '₹74' },
  { name: 'WhatsApp orders', roi: '—', revenue: '₹4.1L', budget: '₹0', conv: '8.1%', cac: '₹0' },
  { name: 'Repeat customers', roi: '—', revenue: '₹8.7L', budget: '₹0.2L', conv: '12.6%', cac: '₹18' },
];

export const stock = [];
export const warehouses = [];
export const channels = [
  { name: 'Organic search', scores: [82, 74, 68, 79, 86] },
  { name: 'Social media', scores: [88, 83, 62, 72, 65] },
  { name: 'WhatsApp', scores: [58, 76, 91, 84, 88] },
];
export const channelCols = ['Reach', 'Engagement', 'Conversion', 'Orders', 'Repeat'];
export const orderStatus = [
  { label: 'Pending', count: 46, pct: 4.2, color: '#f59e0b' },
  { label: 'Processing', count: 128, pct: 11.7, color: '#0ea5e9' },
  { label: 'Packed', count: 176, pct: 16.1, color: '#8b5cf6' },
  { label: 'Shipped', count: 214, pct: 19.6, color: '#0d9488' },
  { label: 'Delivered', count: 510, pct: 46.7, color: '#10b981' },
  { label: 'Cancelled', count: 18, pct: 1.7, color: '#ef4444' },
];
export const payments = [
  ['UPI payments lead with 54% share', 'Most-used checkout option for online orders', 'Live'],
  ['Cash on delivery accounts for 22%', 'Monitor RTO and delivery confirmation', 'Today'],
  ['Cards and net banking contribute 16%', 'Useful for higher-value orders', 'Today'],
  ['Wallets and other methods contribute 8%', 'Review payment success by provider', 'Yesterday'],
  ['Payment reconciliation pending', 'Check gateway settlements against orders', 'Action'],
  ['Refunds under review', 'Verify returned goods before processing refunds', 'Review'],
  ['COD confirmation recommended', 'Confirm high-value COD orders before dispatch', 'Tip'],
];
export const returns = [
  { label: 'Damaged or leaking package', pct: 32 },
  { label: 'Product quality concern', pct: 26 },
  { label: 'Wrong item delivered', pct: 18 },
  { label: 'Late delivery', pct: 14 },
  { label: 'Customer changed mind', pct: 10 },
];
export const recommendations = [
  { tag: 'High Impact', tone: 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-400', text: 'Moringa powder and turmeric powder are the strongest herbal-powder sellers. Review raw-material availability and maintain a safe reorder buffer.', cta: 'Review Stock', to: '/reports/inventory-and-logistics/stock-summary' },
  { tag: 'Positive Trend', tone: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400', text: 'Repeat purchases are an important growth opportunity for consumables such as herbal tea, oils and daily-use powders. Test a reorder reminder after the expected usage cycle.', cta: 'Review Customers', to: '/reports/crm-and-sales-pipeline/activity' },
  { tag: 'Action Needed', tone: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400', text: 'Track batch number, packed date and best-before date for every organic product. Prioritize near-expiry batches using FEFO (first-expiry, first-out).', cta: 'Review Inventory', to: '/reports/inventory-and-logistics/stock-summary' },
];
export const initialNotices = [
  { id: 1, title: 'New organic product order', time: '5m', body: 'A new order for organic turmeric powder is awaiting confirmation.', group: 'Today', unread: true },
  { id: 2, title: 'Low stock alert', time: '42m', body: 'Moringa powder stock is below its reorder threshold.', group: 'Today', unread: true },
  { id: 3, title: 'Batch expiry reminder', time: '3h', body: 'Review the best-before date for the next herbal tea batch.', group: 'Today', unread: true },
  { id: 4, title: 'Weekly store insight ready', time: 'Yesterday', body: 'Review product sales, repeat orders and inventory health.', group: 'Earlier', unread: true },
];
