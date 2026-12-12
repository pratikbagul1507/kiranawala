import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export const homeFor = (user) => (user.role === 'admin' ? '/admin' : user.role === 'owner' ? '/owner' : '/shops');
const Loading = () => <p className="p-10 text-center text-gray-500">Loading…</p>;

// Register pages: only for visitors who are not logged in
export function GuestRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (user) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}

// Only logged-in users of the allowed roles can enter; everyone else is sent to /login.
export default function ProtectedRoute({ role, roles = role && [role] }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}

// Owner pages close when the plan has ended or the shop is not approved
export function OpenShopRoute() {
  const { user } = useAuth();
  return user.shop?.access?.locked ? <Navigate to="/owner/subscription" replace /> : <Outlet />;
}
