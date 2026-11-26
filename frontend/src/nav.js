import { AppWindow, LayoutDashboard, LayoutGrid } from 'lucide-react';
const slug = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ICONS = {
    Dashboards: LayoutDashboard,
    Applications: AppWindow,
    Layouts: LayoutGrid,
};
const RAW = [
    ['Main Category', [
            ['Dashboards', ['Ecommerce', 'Products', 'AI Analytics|NEW', 'Business Intelligence', 'Sales Analytics', 'Project Management', 'Finance', 'Accounting', 'Banking', 'Crypto Analytics', 'Logistics', 'Real Estate', 'Hospital Management', 'School Management', 'LMS Analytics', 'Hotel Management', 'Restaurant POS', 'Food Delivery', 'Travel & Booking', 'SEO Analytics', 'CRM', 'HRM']],
            ['Applications', ['Chat', 'AI Chat', ['Calls', ['Voice Call', 'Video Call']], 'Calendar', 'Email', 'File Manager', 'Kanban', 'Notes', 'To Do', 'Workflow & Approvals']],
            ['Layouts', ['Detached Sidebar', 'Two Sidebar Layout', 'Horizontal Menu Layout', 'Stacked Header Layout', 'Transparent Header Layout', 'Container Layout', 'Wide Layout', 'Right Sidebar Layout', 'RTL Layout', 'Bottom Navigation Layout', 'Dark Mode Layout']],
        ]],
    ['Ecommerce', ['Storefront', 'Products', 'Orders', 'Categories', 'Reviews']],
    ['Business Intelligence', ['BI Overview', 'Data Sources', 'KPI Builder', 'Insights']],
    ['Sales Analytics', ['Leads', 'Deals', 'Quotations', 'Pipeline']],
    ['Logistics', ['Inventory', 'Stock Transfer', 'Purchase Orders', 'Suppliers', 'Vehicles', 'Shipments']],
    ['Real Estate', ['Properties', 'Property Listings', 'Agents', 'Leads']],
    ['CRM', ['Customer Segments', 'Companies', 'Activities', 'Calls & Emails']],
    ['Project Management', ['Projects', 'Tasks', 'Team', 'Timesheets']],
    ['Finance', ['Accounts', 'Transactions', 'Budgets', 'Expenses']],
    ['Accounting', ['Ledger', 'Invoices', 'Tax Reports', 'Reconciliation']],
    ['Banking', ['Accounts', 'Cards', 'Transfers', 'Loans', "Int'l Wires"]],
    ['Crypto Analytics', ['Portfolio', 'Market Watch', 'Trends', 'Vault']],
    ['Hospital Management', ['Patients', 'Doctors', 'Appointments', 'Wards & Beds', 'Pharmacy', 'Ambulance', 'Billing']],
    ['School Management', ['Students', 'Classes', 'Attendance', 'Exams']],
    ['LMS Analytics', ['Courses', 'Learners', 'Assessments', 'Engagement']],
    ['Hotel Management', ['Rooms', 'Reservations', 'Guests', 'Housekeeping']],
    ['Restaurant POS', ['Orders', 'Menu', 'Tables', 'Kitchen Display']],
    ['Food Delivery', ['Live Orders', 'Riders', 'Restaurants', 'Delivery Zones']],
    ['Travel & Booking', ['Flights', 'Cabs', 'Cruises', 'Trips', 'Bookings', 'Itineraries']],
    ['SEO Analytics', ['Keyword Rank', 'Backlinks', 'Site Audit', 'Traffic']],
    ['HRM', ['Employees', 'Payroll', 'Leave Requests', 'Performance Reviews']],
    ['AI Analytics', ['AI Insights', 'Chatbot Assistant', 'Predictions', 'Model Settings']],
    ['Management', ['Customers', 'Invoices', 'Payments', ['Users & Access', ['Users', 'Roles', 'Permissions']]]],
    ['Reports', [
            ['Sales & Ecommerce', ['Sales', 'Revenue', 'Product Performance', 'Order Summary', 'Discount & Coupon', 'Customer Purchase', 'Cart Abandonment']],
            ['Inventory & Logistics', ['Stock Summary', 'Stock Movement', 'Purchase Order', 'Supplier Performance', 'Shipment / Delivery']],
            ['CRM & Sales Pipeline', ['Lead Conversion', 'Deals Pipeline', 'Sales Rep Performance', 'Activity']],
            ['HRM', ['Attendance', 'Payroll', 'Leave', 'Employee Performance']],
            ['Project Management', ['Project Progress', 'Task Completion', 'Time Tracking', 'Resource Utilization']],
            ['Support / Helpdesk', ['Ticket Summary', 'Agent Performance', 'SLA Compliance']],
            ['General', ['Traffic', 'User Activity', 'Audit Log', 'System Usage', 'Custom Report Builder']],
        ]],
    ['Insights', ['Activity Log', 'Audit Log']],
    ['UI Interface', [
            ['Base UI', ['Alerts', 'Accordion', 'Avatar', 'Badges', 'Buttons', 'Button Group', 'Breadcrumb', 'Card', 'Colors', 'Collapse', 'Dropdowns', 'Grid', 'Images', 'Modals', 'Offcanvas', 'Pagination', 'Popovers', 'Progress', 'Tabs', 'Typography']],
            ['Advanced UI', ['Dragula', 'Clipboard', 'Range Slider', 'Lightbox']],
            ['Forms', ['Form Elements', 'Select2', 'Form Picker']],
            ['Tables', ['Basic Tables', 'Data Table']],
            ['Charts', ['Apex Charts', 'Chart Js']],
            ['Icons', ['Fontawesome Icons', 'Lucide', 'Phosphor']],
        ]],
    ['Account', ['Profile', 'Settings', 'Notifications|5']],
    ['Pages', [['Authentication', ['Login', 'Register', 'Forgot Password', 'Reset Password', 'Lock Screen', 'Two-Factor Auth']], ['Error Pages', ['404 Not Found', '500 Server Error']]]],
    ['Support', ['Documentation', 'FAQ', 'Changelog']],
];
function build(items, trail) {
    return items.map((r) => {
        const name = typeof r === 'string' ? r : r[0];
        const kids = typeof r === 'string' ? undefined : r[1];
        const [label, badge] = name.split('|');
        const next = [...trail, slug(label)];
        const item = { label, badge, icon: ICONS[label] };
        if (kids)
            item.children = build(kids, next);
        else
            item.path = next.join('/') === 'main-category/dashboards/ecommerce' ? '/' : '/' + next.join('/');
        return item;
    });
}
export const SECTIONS = RAW.map(([label, items]) => ({
    label,
    items: build(items, [slug(label)]),
}));
function collect(items, group, out) {
    for (const it of items) {
        if (it.children)
            collect(it.children, `${group} › ${it.label}`, out);
        else if (it.path)
            out.push({ label: it.label, path: it.path, group });
    }
}
export const LEAVES = (() => {
    const out = [];
    for (const s of SECTIONS)
        collect(s.items, s.label, out);
    return out;
})();
export const findLeaf = (path) => LEAVES.find((l) => l.path === path);
