import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { lazyPage } from './lib/lazyPage.js';
import { API_URL } from './lib/api.js';
import Layout from './components/Layout.jsx';
import ProtectedRoute, { GuestRoute, OpenShopRoute } from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';

// Only Home and Login are in the first download; other pages load when they are opened.
const Register = lazyPage(() => import('./pages/Register.jsx'));
const RegisterForm = lazyPage(() => import('./pages/RegisterForm.jsx'));
const Shops = lazyPage(() => import('./pages/Shops.jsx'));
const ShopDetail = lazyPage(() => import('./pages/ShopDetail.jsx'));
const Cart = lazyPage(() => import('./pages/Cart.jsx'));
const Orders = lazyPage(() => import('./pages/Orders.jsx'));
const OrderDetail = lazyPage(() => import('./pages/OrderDetail.jsx'));
const OwnerOrders = lazyPage(() => import('./pages/OwnerOrders.jsx'));
const OwnerProducts = lazyPage(() => import('./pages/OwnerProducts.jsx'));
const MyLocation = lazyPage(() => import('./pages/MyLocation.jsx'));
const BillBook = lazyPage(() => import('./pages/BillBook.jsx'));
const AdminDashboard = lazyPage(() => import('./pages/AdminDashboard.jsx'));
const Subscription = lazyPage(() => import('./pages/Subscription.jsx'));
const OwnerPayments = lazyPage(() => import('./pages/OwnerPayments.jsx'));
const OwnerCatalog = lazyPage(() => import('./pages/OwnerCatalog.jsx'));
const NotFound = lazyPage(() => import('./pages/NotFound.jsx'));
const ProductForm = lazyPage(() => import('./pages/ProductForm.jsx'));

export default function App() {
  // Wake the serverless backend (and its database) while the visitor is still reading or typing
  useEffect(() => { fetch(`${API_URL}/api/health`).catch(() => {}); }, []);
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route element={<GuestRoute />}>
          <Route path="/register" element={<Register />} />
          <Route path="/register/owner" element={<RegisterForm role="owner" />} />
          <Route path="/register/customer" element={<RegisterForm role="customer" />} />
        </Route>
        <Route path="/login" element={<Login />} />

        <Route element={<ProtectedRoute role="customer" />}>
          <Route path="/shops" element={<Shops />} />
          <Route path="/shops/:slug" element={<ShopDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/orders" element={<Orders />} />
        </Route>

        <Route element={<ProtectedRoute roles={['customer', 'owner']} />}>
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/location" element={<MyLocation />} />
          <Route path="/billbook" element={<BillBook />} />
        </Route>

        <Route element={<ProtectedRoute role="owner" />}>
          <Route path="/owner/subscription" element={<Subscription />} />
          <Route element={<OpenShopRoute />}>
            <Route path="/owner" element={<OwnerOrders />} />
            <Route path="/owner/payments" element={<OwnerPayments />} />
            <Route path="/owner/products" element={<OwnerProducts />} />
            <Route path="/owner/catalog" element={<OwnerCatalog />} />
            <Route path="/owner/products/new" element={<ProductForm />} />
            <Route path="/owner/products/:id/edit" element={<ProductForm />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute role="admin" />}>
          <Route path="/admin" element={<AdminDashboard />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
