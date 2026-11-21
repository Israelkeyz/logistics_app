// src/pages/dashboard/DashboardRouter.jsx
// - Dispatches user to their role-specific dashboard

import { useAuth } from "../../context/AuthContext";
import CustomerDashboard from "./CustomerDashboard";
import MerchantDashboard from "./MerchantDashboard";
import AgentDashboard from "./AgentDashboard";
import HubAdminDashboard from "./HubAdminDashboard";
import SuperAdminDashboard from "./SuperAdminDashboard";

export default function DashboardRouter() {
  const { user } = useAuth();

  if (!user) return null;

  switch (user.role) {
    case "CUSTOMER":
      return <CustomerDashboard />;
    case "MERCHANT":
      return <MerchantDashboard />;
    case "DELIVERY_AGENT":
      return <AgentDashboard />;
    case "HUB_ADMIN":
      return <HubAdminDashboard />;
    case "SUPER_ADMIN":
      return <SuperAdminDashboard />;
    default:
      return <CustomerDashboard />;
  }
}
