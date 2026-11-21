// src/layouts/DashboardLayout.jsx
// - Clean dashboard shell with Navbar only (no Footer)
// - Viewport-locked dashboard shell (Navbar only, no Footer)

import { Outlet } from "react-router-dom";
import Navbar from "../components/common/Navbar";

export default function DashboardLayout() {
  return (
    <div className="flex h-screen flex-col overflow-hidden">
      {/* Top Navbar stays fixed at the top of the viewport */}
      <Navbar />

      {/* Remaining height is allocated to the sidebar + scrollable tab content */}
      <main className="flex min-h-0 flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}
