import { Navigate, Outlet } from "react-router-dom";
import SnakeLoader from "../components/common/SnakeLoader";
import { useAuth } from "../stores/auth";

export default function ProtectedRoute() {
  const { user, ready } = useAuth();
  if (!ready) return <SnakeLoader size="full" />;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}
