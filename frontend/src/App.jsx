import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/dashboard";
import InventoryWarehouses from "./pages/InventoryWarehouses";
import ProductList from "./pages/product/ProductList";
import ProductForm from "./pages/product/ProductForm";
import ProductGallery from "./pages/product/ProductGallery";
import Customers from "./pages/Customers";
import Payments from "./pages/Payments";
import Users from "./pages/Users";
import UserForm from "./pages/UserForm";
import FinanceYear from "./pages/FinanceYear";
import CompanyList from "./pages/company/CompanyList";
import CompanyAdd from "./pages/company/CompanyAdd";
import CompanyEdit from "./pages/company/CompanyEdit";
import VoucherHeads from "./pages/voucher/VoucherHeads";
import Voucher from "./pages/voucher/Voucher";
import VoucherAdd from "./pages/voucher/VoucherAdd";
import VoucherEdit from "./pages/voucher/VoucherEdit";
import VoucherReports from "./pages/voucher/VoucherReports";
import VoucherFYReport from "./pages/voucher/VoucherFYReport";
import DocumentPage from "./pages/document/Document";
import DocumentAdd from "./pages/document/DocumentAdd";
import DocumentEdit from "./pages/document/DocumentEdit";
import NotificationsPage from "./pages/NotificationsPage";
import Websites from "./pages/website/Websites";
import WebsiteAdd from "./pages/website/WebsiteAdd";
import WebsiteEdit from "./pages/website/WebsiteEdit";
import WebsiteContent from "./pages/website/WebsiteContent";
import CountryList from "./pages/geo/CountryList";
import StateList from "./pages/geo/StateList";
import CityList from "./pages/geo/CityList";
import Jobs from "./pages/job/Jobs";
import JobForm from "./pages/job/JobForm";
import Candidates from "./pages/candidate/Candidates";
import CandidateForm from "./pages/candidate/CandidateForm";
import AdminLayout from "./layouts/AdminLayout";
import { authService } from "./services/authService";

// ==========================================
// PROTECTED ROUTE
// ==========================================
export const ProtectedRoute = ({ children }) => {
    if (!authService.isAuthenticated()) {
        return <Navigate to="/login" replace />;
    }

    return children;
};

export const AdminRoute = ({ children }) => {
    if (!authService.isAuthenticated()) {
        return <Navigate to="/login" replace />;
    }
    if (!authService.isAdmin()) {
        return <Navigate to={authService.getDefaultRoute()} replace />;
    }

    return children;
};

export const PageRoute = ({ pageKey, children }) => {
    if (!authService.isAuthenticated()) {
        return <Navigate to="/login" replace />;
    }
    if (!authService.canAccessPage(pageKey)) {
        const fallback = authService.getDefaultRoute();
        if (fallback === `/${pageKey}`) return children;
        return <Navigate to={fallback} replace />;
    }

    return children;
};

// ==========================================
// APP
// ==========================================
const App = () => {
    return (
        <BrowserRouter>
            <Routes>
                {/* PUBLIC ROUTE */}
                <Route path="/login" element={<Login />} />

                {/* PROTECTED ROUTES IN ADMIN LAYOUT */}
                <Route
                    element={
                        <ProtectedRoute>
                            <AdminLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route path="/dashboard" element={<PageRoute pageKey="dashboard"><Dashboard /></PageRoute>} />
                    <Route path="/products" element={<PageRoute pageKey="products"><ProductList /></PageRoute>} />
                    <Route path="/categories" element={<PageRoute pageKey="categories"><ProductList defaultTab="categories" /></PageRoute>} />
                    <Route path="/category" element={<PageRoute pageKey="categories"><ProductList defaultTab="categories" /></PageRoute>} />
                    <Route path="/product-gallery" element={<PageRoute pageKey="product-gallery"><ProductGallery /></PageRoute>} />
                    <Route path="/gallery" element={<PageRoute pageKey="product-gallery"><ProductGallery /></PageRoute>} />
                    <Route path="/products/gallery" element={<PageRoute pageKey="product-gallery"><ProductGallery /></PageRoute>} />
                    <Route path="/inventory" element={<PageRoute pageKey="inventory"><InventoryWarehouses /></PageRoute>} />
                    <Route path="/addproduct" element={<PageRoute pageKey="products"><ProductForm /></PageRoute>} />
                    <Route path="/editproduct/:id" element={<PageRoute pageKey="products"><ProductForm /></PageRoute>} />
                    <Route path="/product/edit/:id" element={<PageRoute pageKey="products"><ProductForm /></PageRoute>} />
                    <Route path="/products/edit/:id" element={<PageRoute pageKey="products"><ProductForm /></PageRoute>} />
                    <Route path="/customers" element={<PageRoute pageKey="customers"><Customers /></PageRoute>} />
                    <Route path="/payments" element={<PageRoute pageKey="payments"><Payments /></PageRoute>} />
                    <Route path="/users" element={<AdminRoute><Users /></AdminRoute>} />
                    <Route path="/users/add" element={<AdminRoute><UserForm /></AdminRoute>} />
                    <Route path="/users/edit/:id" element={<AdminRoute><UserForm /></AdminRoute>} />
                    <Route path="/finance-year" element={<AdminRoute><FinanceYear /></AdminRoute>} />
                    <Route path="/financeYear" element={<AdminRoute><FinanceYear /></AdminRoute>} />
                    <Route path="/company" element={<AdminRoute><CompanyList /></AdminRoute>} />
                    <Route path="/companies" element={<AdminRoute><CompanyList /></AdminRoute>} />
                    <Route path="/company/add" element={<AdminRoute><CompanyAdd /></AdminRoute>} />
                    <Route path="/companies/add" element={<AdminRoute><CompanyAdd /></AdminRoute>} />
                    <Route path="/addcompany" element={<AdminRoute><CompanyAdd /></AdminRoute>} />
                    <Route path="/company/edit" element={<AdminRoute><CompanyEdit /></AdminRoute>} />
                    <Route path="/companies/edit" element={<AdminRoute><CompanyEdit /></AdminRoute>} />
                    <Route path="/editcompany" element={<AdminRoute><CompanyEdit /></AdminRoute>} />
                    <Route path="/company/edit/:id" element={<AdminRoute><CompanyEdit /></AdminRoute>} />
                    <Route path="/companies/edit/:id" element={<AdminRoute><CompanyEdit /></AdminRoute>} />
                    <Route path="/editcompany/:id" element={<AdminRoute><CompanyEdit /></AdminRoute>} />
                    <Route path="/voucher-heads" element={<VoucherHeads />} />
                    <Route path="/voucherheads" element={<VoucherHeads />} />
                    <Route path="/vouchers" element={<PageRoute pageKey="vouchers"><Voucher /></PageRoute>} />
                    <Route path="/voucher" element={<PageRoute pageKey="vouchers"><Voucher /></PageRoute>} />
                    <Route path="/entries" element={<Navigate to="/vouchers" replace />} />
                    <Route path="/vouchers/add" element={<PageRoute pageKey="vouchers"><VoucherAdd /></PageRoute>} />
                    <Route path="/voucher/add" element={<PageRoute pageKey="vouchers"><VoucherAdd /></PageRoute>} />
                    <Route path="/entries/add" element={<Navigate to="/vouchers/add" replace />} />
                    <Route path="/vouchers/edit" element={<PageRoute pageKey="vouchers"><VoucherEdit /></PageRoute>} />
                    <Route path="/voucher/edit" element={<PageRoute pageKey="vouchers"><VoucherEdit /></PageRoute>} />
                    <Route path="/editvoucher" element={<PageRoute pageKey="vouchers"><VoucherEdit /></PageRoute>} />
                    <Route path="/vouchers/edit/:id" element={<PageRoute pageKey="vouchers"><VoucherEdit /></PageRoute>} />
                    <Route path="/voucher/edit/:id" element={<PageRoute pageKey="vouchers"><VoucherEdit /></PageRoute>} />
                    <Route path="/entries/edit/:id" element={<Navigate to="/vouchers" replace />} />
                    <Route path="/addvoucher" element={<PageRoute pageKey="vouchers"><VoucherAdd /></PageRoute>} />
                    <Route path="/editvoucher/:id" element={<PageRoute pageKey="vouchers"><VoucherEdit /></PageRoute>} />
                    <Route path="/addentry" element={<Navigate to="/vouchers/add" replace />} />
                    <Route path="/editentry/:id" element={<Navigate to="/vouchers" replace />} />
                    <Route path="/reports" element={<PageRoute pageKey="reports"><VoucherReports /></PageRoute>} />
                    <Route path="/report" element={<PageRoute pageKey="reports"><VoucherReports /></PageRoute>} />
                    <Route path="/voucher-reports" element={<PageRoute pageKey="reports"><VoucherReports /></PageRoute>} />
                    <Route path="/voucher/reports" element={<PageRoute pageKey="reports"><VoucherReports /></PageRoute>} />
                    <Route path="/financial-year-report" element={<PageRoute pageKey="financial-year-report"><VoucherFYReport /></PageRoute>} />
                    <Route path="/financialyearreport" element={<PageRoute pageKey="financial-year-report"><VoucherFYReport /></PageRoute>} />
                    <Route path="/voucher-fy-report" element={<PageRoute pageKey="financial-year-report"><VoucherFYReport /></PageRoute>} />
                    <Route path="/voucher/fy-report" element={<PageRoute pageKey="financial-year-report"><VoucherFYReport /></PageRoute>} />
                    <Route path="/documents" element={<PageRoute pageKey="documents"><DocumentPage /></PageRoute>} />
                    <Route path="/document" element={<PageRoute pageKey="documents"><DocumentPage /></PageRoute>} />
                    <Route path="/documents/add" element={<PageRoute pageKey="documents"><DocumentAdd /></PageRoute>} />
                    <Route path="/document/add" element={<PageRoute pageKey="documents"><DocumentAdd /></PageRoute>} />
                    <Route path="/adddocument" element={<PageRoute pageKey="documents"><DocumentAdd /></PageRoute>} />
                    <Route path="/documents/edit" element={<PageRoute pageKey="documents"><DocumentEdit /></PageRoute>} />
                    <Route path="/documents/edit/:id" element={<PageRoute pageKey="documents"><DocumentEdit /></PageRoute>} />
                    <Route path="/document/edit" element={<PageRoute pageKey="documents"><DocumentEdit /></PageRoute>} />
                    <Route path="/document/edit/:id" element={<PageRoute pageKey="documents"><DocumentEdit /></PageRoute>} />
                    <Route path="/management/customers" element={<PageRoute pageKey="customers"><Customers /></PageRoute>} />
                    <Route path="/management/payments" element={<PageRoute pageKey="payments"><Payments /></PageRoute>} />
                    <Route path="/jobs" element={<PageRoute pageKey="jobs"><Jobs /></PageRoute>} />
                    <Route path="/jobs/add" element={<PageRoute pageKey="jobs"><JobForm /></PageRoute>} />
                    <Route path="/jobs/edit/:id" element={<PageRoute pageKey="jobs"><JobForm /></PageRoute>} />
                    <Route path="/candidates" element={<PageRoute pageKey="candidates"><Candidates /></PageRoute>} />
                    <Route path="/candidates/add" element={<PageRoute pageKey="candidates"><CandidateForm /></PageRoute>} />
                    <Route path="/candidates/edit/:id" element={<PageRoute pageKey="candidates"><CandidateForm /></PageRoute>} />
                    <Route path="/websites" element={<AdminRoute><Websites /></AdminRoute>} />
                    <Route path="/website" element={<AdminRoute><Websites /></AdminRoute>} />
                    <Route path="/websites/add" element={<AdminRoute><WebsiteAdd /></AdminRoute>} />
                    <Route path="/website/add" element={<AdminRoute><WebsiteAdd /></AdminRoute>} />
                    <Route path="/addwebsite" element={<AdminRoute><WebsiteAdd /></AdminRoute>} />
                    <Route path="/websites/edit/:id" element={<AdminRoute><WebsiteEdit /></AdminRoute>} />
                    <Route path="/website/edit/:id" element={<AdminRoute><WebsiteEdit /></AdminRoute>} />
                    <Route path="/editwebsite/:id" element={<AdminRoute><WebsiteEdit /></AdminRoute>} />
                    <Route path="/websites/:id/content" element={<AdminRoute><WebsiteContent /></AdminRoute>} />
                    <Route path="/website/:id/content" element={<AdminRoute><WebsiteContent /></AdminRoute>} />
                    <Route path="/notifications" element={<PageRoute pageKey="notifications"><NotificationsPage /></PageRoute>} />
                    <Route path="/account/notifications" element={<PageRoute pageKey="notifications"><NotificationsPage /></PageRoute>} />
                    {/* Geography: Country, State & City */}
                    <Route path="/geo-map" element={<PageRoute pageKey="geo-map"><CountryList /></PageRoute>} />
                    <Route path="/geomap" element={<PageRoute pageKey="geo-map"><CountryList /></PageRoute>} />
                    <Route path="/geography" element={<PageRoute pageKey="geo-map"><CountryList /></PageRoute>} />
                    <Route path="/countries" element={<PageRoute pageKey="geo-map"><CountryList /></PageRoute>} />
                    <Route path="/country" element={<PageRoute pageKey="geo-map"><CountryList /></PageRoute>} />
                    <Route path="/geo-map/states" element={<PageRoute pageKey="geo-map"><StateList /></PageRoute>} />
                    <Route path="/states" element={<PageRoute pageKey="geo-map"><StateList /></PageRoute>} />
                    <Route path="/state" element={<PageRoute pageKey="geo-map"><StateList /></PageRoute>} />
                    <Route path="/geo-map/cities" element={<PageRoute pageKey="geo-map"><CityList /></PageRoute>} />
                    <Route path="/cities" element={<PageRoute pageKey="geo-map"><CityList /></PageRoute>} />
                    <Route path="/city" element={<PageRoute pageKey="geo-map"><CityList /></PageRoute>} />
                </Route>

                {/* DEFAULT ROUTE */}
                <Route
                    path="/"
                    element={<Navigate to="/dashboard" replace />}
                />

                {/* UNKNOWN ROUTE */}
                <Route
                    path="*"
                    element={<Navigate to="/dashboard" replace />}
                />
            </Routes>
        </BrowserRouter>
    );
};

export default App;
