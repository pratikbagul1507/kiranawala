import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute, { GuestRoute, OpenShopRoute } from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
import Register from './pages/Register.jsx';
import RegisterForm from './pages/RegisterForm.jsx';
import Login from './pages/Login.jsx';
import Shops from './pages/Shops.jsx';
import ShopDetail from './pages/ShopDetail.jsx';
import Cart from './pages/Cart.jsx';
import Orders from './pages/Orders.jsx';
import OrderDetail from './pages/OrderDetail.jsx';
import OwnerOrders from './pages/OwnerOrders.jsx';
import OwnerProducts from './pages/OwnerProducts.jsx';
import MyLocation from './pages/MyLocation.jsx';
import BillBook from './pages/BillBook.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import Subscription from './pages/Subscription.jsx';
import OwnerCatalog from './pages/OwnerCatalog.jsx';
import NotFound from './pages/NotFound.jsx';
import ProductForm from './pages/ProductForm.jsx';

export default function App() {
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
