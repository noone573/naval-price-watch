import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { RequireRole, NotFound } from './components/Layout.jsx';
import { Icon } from './components/ui.jsx';
import PublicDashboard from './pages/public/Dashboard.jsx';
import AuthPage from './pages/public/Auth.jsx';
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard.jsx'));
const FieldPriceInput = lazy(() => import('./pages/admin/FieldPriceInput.jsx'));
const Validation = lazy(() => import('./pages/admin/Validation.jsx'));
const Products = lazy(() => import('./pages/admin/Products.jsx'));
const Markets = lazy(() => import('./pages/admin/Markets.jsx'));
const Vendors = lazy(() => import('./pages/admin/Vendors.jsx'));
const Users = lazy(() => import('./pages/admin/Users.jsx'));
const Reports = lazy(() => import('./pages/admin/Reports.jsx'));
const Notifications = lazy(() => import('./pages/admin/Notifications.jsx'));
const Logs = lazy(() => import('./pages/admin/Logs.jsx'));
const Settings = lazy(() => import('./pages/admin/Settings.jsx'));
const AdminHelp = lazy(() => import('./pages/admin/Help.jsx'));
const VendorDashboard = lazy(() => import('./pages/vendor/Dashboard.jsx'));
const VendorPriceInput = lazy(() => import('./pages/vendor/PriceInput.jsx'));
const Profile = lazy(() => import('./pages/vendor/Profile.jsx'));
const VendorHelp = lazy(() => import('./pages/vendor/Help.jsx'));

export default function App() {
  const { user, bootError, refresh } = useAuth();
  if (user === undefined) return <div className="boot" role="status"><span className="spinner" aria-hidden="true" />Loading price data...</div>;
  if (bootError) return (
    <div className="center-page"><div className="card narrow"><Icon name="alert" className="big warn" /><h1>Cannot load Price Watch</h1>
      <p>{bootError.message}</p><p className="muted small">The server could not be reached. Please try again.</p>
      <div className="row-actions center"><button className="btn btn-primary" onClick={refresh}>Try again</button></div></div></div>
  );
  return (
    <Routes>
      <Route path="/" element={<PublicDashboard />} />
      <Route path="/auth" element={user ? <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/vendor/dashboard'} replace /> : <AuthPage />} />
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/admin/*" element={<RequireRole role="admin" />}>
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="price-input" element={<FieldPriceInput />} />
        <Route path="price-validation" element={<Validation />} />
        <Route path="products" element={<Products />} />
        <Route path="markets" element={<Markets />} />
        <Route path="vendors" element={<Vendors />} />
        <Route path="users" element={<Users />} />
        <Route path="reports" element={<Reports />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="logs" element={<Logs />} />
        <Route path="settings" element={<Settings />} />
        <Route path="help" element={<AdminHelp />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/vendor" element={<Navigate to="/vendor/dashboard" replace />} />
      <Route path="/vendor/*" element={<RequireRole role="vendor" />}>
        <Route path="dashboard" element={<VendorDashboard />} />
        <Route path="price-input" element={<VendorPriceInput />} />
        <Route path="profile" element={<Profile />} />
        <Route path="help" element={<VendorHelp />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
