// src/App.jsx - Full router with Public Layout, Auth Pages, Paystack Callback & Protected Dashboard
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import DashboardLayout from "./layouts/DashboardLayout";
import ProtectedRoute from "./components/common/ProtectedRoute";
import HomePage from "./pages/HomePage";
import TrackingPage from "./pages/TrackingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import PaymentVerifyPage from "./pages/PaymentVerifyPage";
import DashboardRouter from "./pages/dashboard/DashboardRouter";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Pages (Navbar + Content + Footer) */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/track" element={<TrackingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/payment/verify" element={<PaymentVerifyPage />} />
        </Route>

        {/* Protected User Dashboards (Navbar + Content Only, No Footer) */}
        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard/*" element={<DashboardRouter />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
