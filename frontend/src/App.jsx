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
        return <Navigate to="/dashboard" replace />;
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
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/products" element={<ProductList />} />
                    <Route path="/categories" element={<ProductList defaultTab="categories" />} />
                    <Route path="/category" element={<ProductList defaultTab="categories" />} />
                    <Route path="/product-gallery" element={<ProductGallery />} />
                    <Route path="/gallery" element={<ProductGallery />} />
                    <Route path="/products/gallery" element={<ProductGallery />} />
                    <Route path="/inventory" element={<InventoryWarehouses />} />
                    <Route path="/addproduct" element={<ProductForm />} />
                    <Route path="/editproduct/:id" element={<ProductForm />} />
                    <Route path="/product/edit/:id" element={<ProductForm />} />
                    <Route path="/products/edit/:id" element={<ProductForm />} />
                    <Route path="/customers" element={<Customers />} />
                    <Route path="/payments" element={<Payments />} />
                    <Route path="/users" element={<AdminRoute><Users /></AdminRoute>} />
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
                    <Route path="/vouchers" element={<Voucher />} />
                    <Route path="/voucher" element={<Voucher />} />
                    <Route path="/entries" element={<Navigate to="/vouchers" replace />} />
                    <Route path="/vouchers/add" element={<VoucherAdd />} />
                    <Route path="/voucher/add" element={<VoucherAdd />} />
                    <Route path="/entries/add" element={<Navigate to="/vouchers/add" replace />} />
                    <Route path="/vouchers/edit" element={<VoucherEdit />} />
                    <Route path="/voucher/edit" element={<VoucherEdit />} />
                    <Route path="/editvoucher" element={<VoucherEdit />} />
                    <Route path="/vouchers/edit/:id" element={<VoucherEdit />} />
                    <Route path="/voucher/edit/:id" element={<VoucherEdit />} />
                    <Route path="/entries/edit/:id" element={<Navigate to="/vouchers" replace />} />
                    <Route path="/addvoucher" element={<VoucherAdd />} />
                    <Route path="/editvoucher/:id" element={<VoucherEdit />} />
                    <Route path="/addentry" element={<Navigate to="/vouchers/add" replace />} />
                    <Route path="/editentry/:id" element={<Navigate to="/vouchers" replace />} />
                    <Route path="/reports" element={<VoucherReports />} />
                    <Route path="/report" element={<VoucherReports />} />
                    <Route path="/voucher-reports" element={<VoucherReports />} />
                    <Route path="/voucher/reports" element={<VoucherReports />} />
                    <Route path="/financial-year-report" element={<VoucherFYReport />} />
                    <Route path="/financialyearreport" element={<VoucherFYReport />} />
                    <Route path="/voucher-fy-report" element={<VoucherFYReport />} />
                    <Route path="/voucher/fy-report" element={<VoucherFYReport />} />
                    <Route path="/documents" element={<DocumentPage />} />
                    <Route path="/document" element={<DocumentPage />} />
                    <Route path="/documents/add" element={<DocumentAdd />} />
                    <Route path="/document/add" element={<DocumentAdd />} />
                    <Route path="/adddocument" element={<DocumentAdd />} />
                    <Route path="/documents/edit" element={<DocumentEdit />} />
                    <Route path="/documents/edit/:id" element={<DocumentEdit />} />
                    <Route path="/document/edit" element={<DocumentEdit />} />
                    <Route path="/document/edit/:id" element={<DocumentEdit />} />
                    <Route path="/management/customers" element={<Customers />} />
                    <Route path="/management/payments" element={<Payments />} />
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
                    <Route path="/notifications" element={<NotificationsPage />} />
                    <Route path="/account/notifications" element={<NotificationsPage />} />
                    {/* Geography: Country, State & City */}
                    <Route path="/geo-map" element={<AdminRoute><CountryList /></AdminRoute>} />
                    <Route path="/geomap" element={<AdminRoute><CountryList /></AdminRoute>} />
                    <Route path="/geography" element={<AdminRoute><CountryList /></AdminRoute>} />
                    <Route path="/countries" element={<AdminRoute><CountryList /></AdminRoute>} />
                    <Route path="/country" element={<AdminRoute><CountryList /></AdminRoute>} />
                    <Route path="/geo-map/states" element={<AdminRoute><StateList /></AdminRoute>} />
                    <Route path="/states" element={<AdminRoute><StateList /></AdminRoute>} />
                    <Route path="/state" element={<AdminRoute><StateList /></AdminRoute>} />
                    <Route path="/geo-map/cities" element={<AdminRoute><CityList /></AdminRoute>} />
                    <Route path="/cities" element={<AdminRoute><CityList /></AdminRoute>} />
                    <Route path="/city" element={<AdminRoute><CityList /></AdminRoute>} />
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
