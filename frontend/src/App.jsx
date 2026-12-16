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
import ItemTypeList from "./pages/product/ItemTypeList";
import ItemTypeForm from "./pages/product/ItemTypeForm";
import LocationList from "./pages/location/LocationList";
import LocationForm from "./pages/location/LocationForm";
import LocationTypeList from "./pages/location/LocationTypeList";
import LocationTypeForm from "./pages/location/LocationTypeForm";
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
import ContactForms from "./pages/contact/ContactForms";
import ContactFormPage from "./pages/contact/ContactFormPage";
import Investors from "./pages/investor/Investors";
import InvestorForm from "./pages/investor/InvestorForm";
import R2Buckets from "./pages/r2/R2Buckets";
import R2Management from "./pages/r2/R2Management";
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

                    {/* Products, Categories, Gallery & Inventory */}
                    <Route path="/products" element={<PageRoute pageKey="products"><ProductList /></PageRoute>} />
                    <Route path="/categories" element={<PageRoute pageKey="categories"><ProductList defaultTab="categories" /></PageRoute>} />
                    <Route path="/item-types" element={<PageRoute pageKey="item-types"><ItemTypeList /></PageRoute>} />
                    <Route path="/item-types/add" element={<PageRoute pageKey="item-types"><ItemTypeForm /></PageRoute>} />
                    <Route path="/item-types/edit/:id" element={<PageRoute pageKey="item-types"><ItemTypeForm /></PageRoute>} />
                    <Route path="/locations" element={<PageRoute pageKey="locations"><LocationList /></PageRoute>} />
                    <Route path="/locations/add" element={<PageRoute pageKey="locations"><LocationForm /></PageRoute>} />
                    <Route path="/locations/edit/:id" element={<PageRoute pageKey="locations"><LocationForm /></PageRoute>} />
                    <Route path="/location-types" element={<PageRoute pageKey="location-types"><LocationTypeList /></PageRoute>} />
                    <Route path="/location-types/add" element={<PageRoute pageKey="location-types"><LocationTypeForm /></PageRoute>} />
                    <Route path="/location-types/edit/:id" element={<PageRoute pageKey="location-types"><LocationTypeForm /></PageRoute>} />
                    <Route path="/product-gallery" element={<PageRoute pageKey="product-gallery"><ProductGallery /></PageRoute>} />
                    <Route path="/inventory" element={<PageRoute pageKey="inventory"><InventoryWarehouses /></PageRoute>} />
                    <Route path="/addproduct" element={<PageRoute pageKey="products"><ProductForm /></PageRoute>} />
                    <Route path="/editproduct/:id" element={<PageRoute pageKey="products"><ProductForm /></PageRoute>} />

                    {/* Business: Customers, Payments, Vouchers, Documents, Reports, Jobs, Candidates */}
                    <Route path="/customers" element={<PageRoute pageKey="customers"><Customers /></PageRoute>} />
                    <Route path="/payments" element={<PageRoute pageKey="payments"><Payments /></PageRoute>} />
                    <Route path="/vouchers" element={<PageRoute pageKey="vouchers"><Voucher /></PageRoute>} />
                    <Route path="/vouchers/add" element={<PageRoute pageKey="vouchers"><VoucherAdd /></PageRoute>} />
                    <Route path="/vouchers/edit" element={<PageRoute pageKey="vouchers"><VoucherEdit /></PageRoute>} />
                    <Route path="/vouchers/edit/:id" element={<PageRoute pageKey="vouchers"><VoucherEdit /></PageRoute>} />
                    <Route path="/reports" element={<PageRoute pageKey="reports"><VoucherReports /></PageRoute>} />
                    <Route path="/financial-year-report" element={<PageRoute pageKey="financial-year-report"><VoucherFYReport /></PageRoute>} />
                    <Route path="/documents" element={<PageRoute pageKey="documents"><DocumentPage /></PageRoute>} />
                    <Route path="/documents/add" element={<PageRoute pageKey="documents"><DocumentAdd /></PageRoute>} />
                    <Route path="/documents/edit" element={<PageRoute pageKey="documents"><DocumentEdit /></PageRoute>} />
                    <Route path="/documents/edit/:id" element={<PageRoute pageKey="documents"><DocumentEdit /></PageRoute>} />
                    <Route path="/jobs" element={<PageRoute pageKey="jobs"><Jobs /></PageRoute>} />
                    <Route path="/jobs/add" element={<PageRoute pageKey="jobs"><JobForm /></PageRoute>} />
                    <Route path="/jobs/edit/:id" element={<PageRoute pageKey="jobs"><JobForm /></PageRoute>} />
                    <Route path="/candidates" element={<PageRoute pageKey="candidates"><Candidates /></PageRoute>} />
                    <Route path="/candidates/add" element={<PageRoute pageKey="candidates"><CandidateForm /></PageRoute>} />
                    <Route path="/candidates/edit/:id" element={<PageRoute pageKey="candidates"><CandidateForm /></PageRoute>} />
                    <Route path="/contact-forms" element={<PageRoute pageKey="contact-forms"><ContactForms /></PageRoute>} />
                    <Route path="/contact-forms/add" element={<PageRoute pageKey="contact-forms"><ContactFormPage /></PageRoute>} />
                    <Route path="/contact-forms/edit/:id" element={<PageRoute pageKey="contact-forms"><ContactFormPage /></PageRoute>} />
                    <Route path="/investors" element={<PageRoute pageKey="investors"><Investors /></PageRoute>} />
                    <Route path="/investors/add" element={<PageRoute pageKey="investors"><InvestorForm /></PageRoute>} />
                    <Route path="/investors/edit/:id" element={<PageRoute pageKey="investors"><InvestorForm /></PageRoute>} />
                    <Route path="/r2-buckets" element={<PageRoute pageKey="r2-buckets"><R2Buckets /></PageRoute>} />
                    <Route path="/r2-management" element={<PageRoute pageKey="r2-management"><R2Management /></PageRoute>} />

                    {/* Administration */}
                    <Route path="/users" element={<AdminRoute><Users /></AdminRoute>} />
                    <Route path="/users/add" element={<AdminRoute><UserForm /></AdminRoute>} />
                    <Route path="/users/edit/:id" element={<AdminRoute><UserForm /></AdminRoute>} />
                    <Route path="/finance-year" element={<AdminRoute><FinanceYear /></AdminRoute>} />
                    <Route path="/company" element={<AdminRoute><CompanyList /></AdminRoute>} />
                    <Route path="/company/add" element={<AdminRoute><CompanyAdd /></AdminRoute>} />
                    <Route path="/company/edit" element={<AdminRoute><CompanyEdit /></AdminRoute>} />
                    <Route path="/company/edit/:id" element={<AdminRoute><CompanyEdit /></AdminRoute>} />
                    <Route path="/voucher-heads" element={<AdminRoute><VoucherHeads /></AdminRoute>} />
                    <Route path="/websites" element={<AdminRoute><Websites /></AdminRoute>} />
                    <Route path="/websites/add" element={<AdminRoute><WebsiteAdd /></AdminRoute>} />
                    <Route path="/websites/edit/:id" element={<AdminRoute><WebsiteEdit /></AdminRoute>} />
                    <Route path="/websites/:id/content" element={<AdminRoute><WebsiteContent /></AdminRoute>} />

                    {/* Notifications & Geography */}
                    <Route path="/notifications" element={<PageRoute pageKey="notifications"><NotificationsPage /></PageRoute>} />
                    <Route path="/geo-map" element={<PageRoute pageKey="geo-map"><CountryList /></PageRoute>} />
                    <Route path="/geo-map/states" element={<PageRoute pageKey="geo-map"><StateList /></PageRoute>} />
                    <Route path="/geo-map/cities" element={<PageRoute pageKey="geo-map"><CityList /></PageRoute>} />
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
