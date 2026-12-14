import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  CornerDownLeft,
  LayoutDashboard,
  Package,
  Warehouse,
  Users,
  CreditCard,
  PlusCircle,
  X,
  FileText,
  Images,
  Building2,
  Receipt,
  Tag,
  CalendarRange,
  FileSpreadsheet,
  UserCog,
  Bell
} from 'lucide-react';
import axios from 'axios';
import config from '../config';

const getFromConfig = (endpoint) => {
  const token = sessionStorage.getItem('token') || localStorage.getItem('token');
  const base = String(config.apiUrl || '/api/').replace(/\/$/, '');
  const path = String(endpoint || '').replace(/^\/+/, '');
  return axios.get(`${base}/${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
};

const CORE_PAGES = [
  // 1. Navigation & Overview
  {
    id: 'page-dashboard',
    label: 'Dashboard',
    group: 'Pages',
    path: '/dashboard',
    desc: 'Real-time sales, analytics & store overview',
    icon: LayoutDashboard,
    badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    searchQueryText: 'dashboard overview home analytics sales stats metrics',
  },
  // 2. Catalog & Products
  {
    id: 'page-products',
    label: 'Products Catalog',
    group: 'Products',
    path: '/products',
    desc: 'Browse organic products, pricing & inventory records',
    icon: Package,
    badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    searchQueryText: 'products catalog items herbs powders oils skin care stock mrp price',
  },
  {
    id: 'page-product-gallery',
    label: 'Product Gallery',
    group: 'Products',
    path: '/product-gallery',
    desc: 'Showcase high-resolution product images & videos',
    icon: Images,
    badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    searchQueryText: 'product gallery showcase images videos photos media cloudflare r2 bucket',
  },
  {
    id: 'page-addproduct',
    label: 'Add New Product',
    group: 'Products',
    path: '/addproduct',
    desc: 'Register a new organic SKU, price, images, video & specifications',
    icon: PlusCircle,
    badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    searchQueryText: 'add product new item create register sku gst tax variants video pdf specification',
  },
  // 3. Vouchers & Accounting
  {
    id: 'page-vouchers',
    label: 'Vouchers & Entries',
    group: 'Vouchers',
    path: '/vouchers',
    desc: 'Payment, Receipt, Contra & Journal voucher records with bank incharge details',
    icon: Receipt,
    badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    searchQueryText: 'vouchers entries voucher payment receipt contra journal accounts bank incharge transactions',
  },
  {
    id: 'page-addvoucher',
    label: 'Add Voucher Entry',
    group: 'Vouchers',
    path: '/vouchers/add',
    desc: 'Create new voucher with heads, amount, debit/credit and bank allocation',
    icon: PlusCircle,
    badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    searchQueryText: 'add voucher create voucher new entry payment receipt journal contra',
  },
  {
    id: 'page-voucher-heads',
    label: 'Voucher Heads (Ledgers)',
    group: 'Vouchers',
    path: '/voucher-heads',
    desc: 'Manage income, expense, asset & liability ledger accounts',
    icon: Tag,
    badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    searchQueryText: 'voucher heads ledgers categories income expense asset liability heads account',
  },
  {
    id: 'page-reports',
    label: 'Voucher Accounting Reports',
    group: 'Vouchers',
    path: '/reports',
    desc: 'Financial statement reports, bank summaries, debit/credit ledger exports',
    icon: FileSpreadsheet,
    badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    searchQueryText: 'reports voucher reports accounting statements balance sheet debit credit excel export pdf',
  },
  {
    id: 'page-fy-report',
    label: 'Financial Year Report',
    group: 'Vouchers',
    path: '/financial-year-report',
    desc: 'Multi-year fiscal comparison, annual income vs expense summary & analytics',
    icon: CalendarRange,
    badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    searchQueryText: 'financial year report fy report fiscal annual summary statement balance comparison',
  },
  // 4. Administration
  {
    id: 'page-company',
    label: 'Company Management',
    group: 'Companies',
    path: '/company',
    desc: 'Manage corporate entities, branches, GST, bank accounts & logos',
    icon: Building2,
    badgeColor: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    searchQueryText: 'company companies corporate branches gst banks herbs green biotech private limited',
  },
  {
    id: 'page-addcompany',
    label: 'Add Company',
    group: 'Companies',
    path: '/company/add',
    desc: 'Register a new corporate entity, address, logo, and assigned administrator',
    icon: PlusCircle,
    badgeColor: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    searchQueryText: 'add company create company new corporate branch register entity',
  },
  {
    id: 'page-users',
    label: 'Users & Roles Management',
    group: 'Users',
    path: '/users',
    desc: 'Admin & Accountant credentials, role assignments, passwords & access controls',
    icon: UserCog,
    badgeColor: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    searchQueryText: 'users user management accounts admin accountant roles permissions passwords block status',
  },
  {
    id: 'page-finance-year',
    label: 'Financial Years',
    group: 'Administration',
    path: '/finance-year',
    desc: 'Manage fiscal year definitions, active accounting cycles & lock periods',
    icon: CalendarRange,
    badgeColor: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    searchQueryText: 'financial year fy fiscal cycle periods 2024-2025 2025-2026 2026-2027 lock dates',
  },
  // 5. Operations & CRM
  {
    id: 'page-inventory',
    label: 'Inventory & Warehouses',
    group: 'Operations',
    path: '/inventory',
    desc: 'Track warehouse stock, inter-warehouse transfers & contact country codes',
    icon: Warehouse,
    badgeColor: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
    searchQueryText: 'inventory warehouses stock transfer receive remove locations india malaysia singapore sri lanka',
  },
  {
    id: 'page-customers',
    label: 'Customers CRM',
    group: 'Operations',
    path: '/customers',
    desc: 'Customer directory, orders, WhatsApp & mobile numbers',
    icon: Users,
    badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    searchQueryText: 'customers crm leads clients contact phone mobile whatsapp orders address',
  },
  {
    id: 'page-payments',
    label: 'Payments & Transactions',
    group: 'Finance',
    path: '/payments',
    desc: 'Customer orders, invoices, payment methods & refund records',
    icon: CreditCard,
    badgeColor: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
    searchQueryText: 'payments transactions orders upi card banking refund amount invoice',
  },
  {
    id: 'page-notifications',
    label: 'Notifications & Alerts',
    group: 'System',
    path: '/notifications',
    desc: 'System activity logs, low stock warnings & operational alerts',
    icon: Bell,
    badgeColor: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    searchQueryText: 'notifications alerts messages warnings stock system activity',
  },
  {
    id: 'page-jobs',
    label: 'Jobs & Company Postings',
    group: 'Operations',
    path: '/jobs',
    desc: 'Manage job openings, eligibility, closing dates & company postings',
    icon: FileText,
    badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    searchQueryText: 'jobs openings careers recruitment company postings',
  },
  {
    id: 'page-candidates',
    label: 'Candidates',
    group: 'Operations',
    path: '/candidates',
    desc: 'Manage candidate profiles, qualifications, resumes & first call status',
    icon: Users,
    badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    searchQueryText: 'candidates applicants resumes interviews recruitment',
  },
  {
    id: 'page-contact-forms',
    label: 'Contact Forms',
    group: 'Operations',
    path: '/contact-forms',
    desc: 'View and manage website contact form inquiries',
    icon: FileText,
    badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    searchQueryText: 'contact forms inquiries messages leads support',
  },
  {
    id: 'page-investors',
    label: 'Investors',
    group: 'Operations',
    path: '/investors',
    desc: 'View and manage investor inquiries and partner companies',
    icon: Users,
    badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    searchQueryText: 'investors partners inquiries funding company',
  },
  {
    id: 'page-geo-map',
    label: 'Geography (Countries, States, Cities)',
    group: 'System',
    path: '/geo-map',
    desc: 'Browse countries, states, and cities directory',
    icon: Warehouse,
    badgeColor: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
    searchQueryText: 'geo map geography countries states cities locations',
  },
];

export default function CommandPalette({ onClose, initialQuery = '' }) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [dynamicItems, setDynamicItems] = useState([]);
  const searchInputRef = useRef(null);

  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  // Sync initial query if updated externally
  useEffect(() => {
    if (initialQuery) {
      setSearchQuery(initialQuery);
    }
  }, [initialQuery]);

  // Asynchronously load real entities from database (companies, users, vouchers, voucher heads)
  useEffect(() => {
    let isMounted = true;
    async function loadDynamicRecords() {
      try {
        const results = [];

        // 1. Fetch Companies
        try {
          const compRes = await getFromConfig('/companies/list?all=true');
          const companies = compRes.data?.data || compRes.data?.companies || [];
          if (Array.isArray(companies)) {
            companies.forEach((c) => {
              results.push({
                id: `company-${c.id}`,
                label: c.name || `Company #${c.id}`,
                group: 'Companies',
                path: '/company',
                desc: `${c.email || ''} ${c.mobile ? '· ' + c.mobile : ''} ${c.adminUserName ? '· Admin: ' + c.adminUserName : ''}`,
                icon: Building2,
                badgeColor: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
                searchQueryText: `${c.name} ${c.email || ''} ${c.website || ''} ${c.mobile || ''} ${c.whatsapp || ''} ${c.adminUserName || ''}`,
              });
            });
          }
        } catch {
          // Fallback to localStorage if offline
        }

        // 2. Fetch Users
        try {
          const usersRes = await getFromConfig('/users/list?all=true');
          const users = usersRes.data?.users || usersRes.data?.data || [];
          if (Array.isArray(users)) {
            users.forEach((u) => {
              results.push({
                id: `user-${u.id}`,
                label: u.name || u.userName || `User #${u.id}`,
                group: 'Users',
                path: '/users',
                desc: `${u.email || ''} · Role: ${u.role || 'User'} · Status: ${u.status || 'Active'}`,
                icon: UserCog,
                badgeColor: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
                searchQueryText: `${u.name} ${u.email || ''} ${u.mobile || ''} ${u.role || ''} ${u.userName || ''}`,
              });
            });
          }
        } catch {
          // Silently ignore if unauthenticated or offline
        }

        // 3. Fetch Voucher Heads
        try {
          const headsRes = await getFromConfig('/voucher-heads/list?all=true');
          const heads = headsRes.data?.data || headsRes.data?.voucherHeads || [];
          if (Array.isArray(heads)) {
            heads.forEach((h) => {
              results.push({
                id: `head-${h.id}`,
                label: h.name,
                group: 'Vouchers',
                path: '/voucher-heads',
                desc: `Ledger Head · Type: ${h.type || 'Expense'} · ${h.description || ''}`,
                icon: Tag,
                badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
                searchQueryText: `${h.name} ${h.type || ''} ${h.description || ''}`,
              });
            });
          }
        } catch {
          // Silently ignore
        }

        // 4. Fetch Recent Vouchers
        try {
          const vchRes = await getFromConfig('/vouchers/list?pageSize=40');
          const vouchers = vchRes.data?.data || [];
          if (Array.isArray(vouchers)) {
            vouchers.forEach((v) => {
              results.push({
                id: `voucher-${v.id}`,
                label: `${v.name || 'VCH'}: ₹${Number(v.total || v.amount || 0).toLocaleString('en-IN')}`,
                group: 'Vouchers',
                path: '/vouchers',
                desc: `${v.voucherHeadName || v.type || 'Entry'} · ${v.description || ''} · ${v.bankName || ''}`,
                icon: Receipt,
                badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
                searchQueryText: `${v.name || ''} ${v.description || ''} ${v.bankName || ''} ${v.inchargeUserName || ''} ${v.voucherHeadName || ''}`,
              });
            });
          }
        } catch {
          // Silently ignore
        }

        // 5. Fetch Recent Documents
        try {
          const docRes = await getFromConfig('/documents/list?limit=50');
          const docs = docRes.data?.data || [];
          if (Array.isArray(docs)) {
            docs.forEach((d) => {
              const ref = d.document_reference_number || `DOC #${d.id}`;
              const docType = String(d.document_type || d.type || 'Document').toUpperCase();
              const grandTotal = Number(d.grand_total || d.total_amount || 0).toLocaleString('en-IN');
              results.push({
                id: `document-${d.id}`,
                label: `${ref} (${docType}): ₹${grandTotal}`,
                group: 'Documents',
                path: '/documents',
                desc: `${d.company_name || 'Company'} · ${d.document_date || ''} · ${d.total_item || 0} items`,
                icon: FileText,
                badgeColor: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
                searchQueryText: `${ref} ${d.type || ''} ${d.document_type || ''} ${d.company_name || ''} ${d.private_note || ''} ${d.public_note || ''}`,
              });
            });
          }
        } catch {
          // Silently ignore
        }

        // 5. Fetch Jobs & Candidates
        try {
          const jobsRes = await getFromConfig('/jobs/list?all=true');
          const jobs = jobsRes.data?.data || [];
          if (Array.isArray(jobs)) {
            jobs.forEach((j) => {
              results.push({
                id: `job-${j.id}`,
                label: j.title,
                group: 'Operations',
                path: `/jobs/edit/${j.id}`,
                desc: `Job · ${j.country_name || 'Global'} · Openings: ${j.opening_count ?? 1} · ${j.status || 'active'}`,
                icon: FileText,
                badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
                searchQueryText: `${j.title} ${j.education || ''} ${j.country_name || ''} ${j.description || ''}`,
              });
            });
          }
        } catch {
          // Silently ignore
        }

        try {
          const candRes = await getFromConfig('/candidates/list?all=true');
          const candidates = candRes.data?.data || [];
          if (Array.isArray(candidates)) {
            candidates.forEach((ca) => {
              results.push({
                id: `cand-${ca.id}`,
                label: ca.full_name,
                group: 'Operations',
                path: `/candidates/edit/${ca.id}`,
                desc: `Candidate · ${ca.email || ca.phone || ''} ${ca.job_title ? '· ' + ca.job_title : ''}`,
                icon: Users,
                badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
                searchQueryText: `${ca.full_name} ${ca.email || ''} ${ca.phone || ''} ${ca.whatsapp_number || ''} ${ca.education || ''} ${ca.job_title || ''} ${ca.country_name || ''} ${ca.city_name || ''}`,
              });
            });
          }
        } catch {
          // Silently ignore
        }

        // 6. Fetch Contact Forms & Investors
        try {
          const cfRes = await getFromConfig('/contacts/list?all=true');
          const contacts = cfRes.data?.data || [];
          if (Array.isArray(contacts)) {
            contacts.forEach((cf) => {
              results.push({
                id: `contact-form-${cf.id}`,
                label: cf.name,
                group: 'Operations',
                path: `/contact-forms/edit/${cf.id}`,
                desc: `Contact · ${cf.email || ''} ${cf.phone ? '· ' + cf.phone : ''}`,
                icon: FileText,
                badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
                searchQueryText: `${cf.name} ${cf.email || ''} ${cf.phone || ''} ${cf.whatsapp || ''} ${cf.description || ''} ${cf.company_name || ''} ${cf.website_name || ''}`,
              });
            });
          }
        } catch {
          // Silently ignore
        }

        try {
          const invRes = await getFromConfig('/investors/list?all=true');
          const investors = invRes.data?.data || [];
          if (Array.isArray(investors)) {
            investors.forEach((inv) => {
              results.push({
                id: `investor-${inv.id}`,
                label: inv.name,
                group: 'Operations',
                path: `/investors/edit/${inv.id}`,
                desc: `Investor · ${inv.investor_company_name || inv.email || ''}`,
                icon: Users,
                badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
                searchQueryText: `${inv.name} ${inv.investor_company_name || ''} ${inv.email || ''} ${inv.phone || ''} ${inv.whatsapp || ''} ${inv.company_name || ''} ${inv.website_name || ''}`,
              });
            });
          }
        } catch {
          // Silently ignore
        }

        if (isMounted && results.length > 0) {
          setDynamicItems(results);
        }
      } catch (err) {
        console.error('CommandPalette record fetch error:', err);
      }
    }

    loadDynamicRecords();
    return () => {
      isMounted = false;
    };
  }, []);

  // Collect all searchable items: core pages + local storage + dynamic backend entities
  const allItems = useMemo(() => {
    const list = [...CORE_PAGES, ...dynamicItems];

    // 1. Organic Products from LocalStorage
    try {
      const rawProducts = localStorage.getItem('herbsGreenProducts');
      if (rawProducts) {
        const products = JSON.parse(rawProducts);
        if (Array.isArray(products)) {
          products.forEach((p) => {
            const name = p.name || 'Unnamed Product';
            list.push({
              id: `prod-${p.id || p.sku || name}`,
              label: name,
              group: 'Products',
              path: '/products',
              desc: `SKU: ${p.sku || 'N/A'} · ₹${p.sellingPrice || p.mrp || 0} · Stock: ${p.stockQuantity ?? 0} units · ${p.category || 'Herbal'}`,
              icon: Package,
              badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
              searchQueryText: `${name} ${p.sku || ''} ${p.category || ''} ${p.subcategory || ''} ${p.material || ''} ${p.brand || ''}`,
            });
          });
        }
      }
    } catch (e) {
      console.error(e);
    }

    // 2. Warehouses & Hubs
    try {
      const rawWh = localStorage.getItem('herbsGreenWarehouses');
      if (rawWh) {
        const warehouses = JSON.parse(rawWh);
        if (Array.isArray(warehouses)) {
          warehouses.forEach((w) => {
            list.push({
              id: `wh-${w.id || w.code}`,
              label: w.name,
              group: 'Operations',
              path: '/inventory',
              desc: `${w.city ? w.city + ', ' : ''}${w.country} (${w.phoneCountryCode || '+91'}) · Manager: ${w.manager || 'N/A'} · Code: ${w.code}`,
              icon: Warehouse,
              badgeColor: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
              searchQueryText: `${w.name} ${w.country} ${w.city || ''} ${w.manager || ''} ${w.code} ${w.phoneCountryCode || ''} ${w.phoneNumber || ''}`,
            });
          });
        }
      }
    } catch (e) {
      console.error(e);
    }

    // 3. Customers
    try {
      const rawCust = localStorage.getItem('herbsGreenCustomers');
      if (rawCust) {
        const customers = JSON.parse(rawCust);
        if (Array.isArray(customers)) {
          customers.forEach((c) => {
            list.push({
              id: `cust-${c.id || c.email}`,
              label: c.name,
              group: 'Operations',
              path: '/customers',
              desc: `${c.email || ''} · ${c.mobileCountryCode || '+91'} ${c.mobileNumber || c.phone || ''} · ${c.city || ''} · Orders: ${c.orders ?? 0}`,
              icon: Users,
              badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
              searchQueryText: `${c.name} ${c.email || ''} ${c.phone || ''} ${c.mobileNumber || ''} ${c.city || ''}`,
            });
          });
        }
      }
    } catch (e) {
      console.error(e);
    }

    // 4. Payments & Orders
    try {
      const rawPay = localStorage.getItem('herbsGreenPayments');
      if (rawPay) {
        const payments = JSON.parse(rawPay);
        if (Array.isArray(payments)) {
          payments.forEach((pay) => {
            list.push({
              id: `pay-${pay.id}`,
              label: `${pay.order || pay.id}`,
              group: 'Finance',
              path: '/payments',
              desc: `${pay.customer || 'Customer'} · ₹${pay.amount || 0} · Method: ${pay.method} · Status: ${pay.status}`,
              icon: CreditCard,
              badgeColor: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
              searchQueryText: `${pay.order || ''} ${pay.id} ${pay.customer || ''} ${pay.method || ''} ${pay.status || ''} ${pay.reference || ''}`,
            });
          });
        }
      }
    } catch (e) {
      console.error(e);
    }

    return list;
  }, [dynamicItems]);

  // Filtered search results with multi-term keyword matching
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const queryTokens = q.split(/\s+/).filter(Boolean);

    let filtered = allItems;
    if (selectedFilter !== 'All') {
      filtered = filtered.filter((item) => {
        if (selectedFilter === 'Pages') {
          return item.id.startsWith('page-');
        }
        return item.group === selectedFilter;
      });
    }

    if (queryTokens.length === 0) {
      // If query is empty, show top items
      return filtered.slice(0, 10);
    }

    return filtered
      .filter((item) => {
        const text = `${item.label} ${item.group} ${item.desc} ${item.searchQueryText || ''}`.toLowerCase();
        return queryTokens.every((token) => text.includes(token));
      })
      .slice(0, 16);
  }, [searchQuery, selectedFilter, allItems]);

  const navigateToPage = (path) => {
    navigate(path);
    onClose();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      onClose();
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelectedIndex((idx) => Math.min(searchResults.length - 1, idx + 1));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelectedIndex((idx) => Math.max(0, idx - 1));
      return;
    }

    if (event.key === 'Enter' && searchResults[selectedIndex]) {
      event.preventDefault();
      navigateToPage(searchResults[selectedIndex].path);
    }
  };

  const filters = ['All', 'Pages', 'Documents', 'Products', 'Vouchers', 'Companies', 'Users', 'Operations', 'Finance'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-[10vh] backdrop-blur-sm animate-fadeIn"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Universal Search"
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 transition-all"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Top Input Header */}
        <div className="flex items-center gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <Search size={18} />
          </div>

          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search products, vouchers, users, companies, pages…"
            aria-label="Search"
            className="h-10 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedIndex(0);
                searchInputRef.current?.focus();
              }}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              aria-label="Clear query"
            >
              <X size={16} />
            </button>
          )}

          <kbd className="hidden sm:inline-block rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-400 dark:border-slate-700 dark:text-slate-500">
            Esc
          </kbd>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 px-4 py-2.5 dark:border-slate-800 scrollbar-none">
          {filters.map((filter) => {
            const active = selectedFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => {
                  setSelectedFilter(filter);
                  setSelectedIndex(0);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-2">
          {searchResults.length === 0 ? (
            <div className="p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500 mb-3">
                <Search size={22} />
              </div>
              <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">
                No results found for "{searchQuery}"
              </p>
              <p className="muted mt-1 text-xs">
                Try searching by product name, SKU, user name, company name, voucher number, or page title.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {searchResults.map((item, index) => {
                const isSelected = index === selectedIndex;
                const IconComponent = item.icon || FileText;

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => navigateToPage(item.path)}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl p-3 text-left transition ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            isSelected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          <IconComponent size={18} />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm truncate">
                              {item.label}
                            </span>
                            <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${item.badgeColor || 'bg-slate-100 text-slate-600'}`}>
                              {item.group}
                            </span>
                          </div>
                          {item.desc && (
                            <p className="muted text-xs truncate mt-0.5">
                              {item.desc}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <span>Open</span>
                            <CornerDownLeft size={13} />
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-800">↑</kbd>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-800">↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-800">↵</kbd>
              Select
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-800">esc</kbd>
              Close
            </span>
          </div>

          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            Herbs Green Global Search
          </span>
        </div>
      </div>
    </div>
  );
}
