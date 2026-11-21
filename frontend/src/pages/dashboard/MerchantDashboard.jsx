// src/pages/dashboard/MerchantDashboard.jsx
// - E-Commerce Merchant dashboard with KPIs, orders & rate estimator
// - Merchant dashboard with fixed sidebar & scrollable content

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Package,
  Calculator,
  User,
  CreditCard,
  TrendingUp,
  CheckCircle2,
  Clock,
} from "lucide-react";
import api from "../../services/api";
import EstimateCalculator from "../../components/home/EstimateCalculator";
import ProfileSettingsTab from "../../components/dashboard/ProfileSettingsTab";
import DashboardShell from "../../components/dashboard/DashboardShell";

export default function MerchantDashboard() {
  const [activeTab, setActiveTab] = useState("orders");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");

  // Fetch merchant shipments
  const { data, isLoading } = useQuery({
    queryKey: ["merchantShipments", page, statusFilter],
    queryFn: async () => {
      const res = await api.get("/shipments", {
        params: {
          page,
          limit: 10,
          ...(statusFilter && { status: statusFilter }),
        },
      });
      return res.data.data;
    },
  });

  // Trigger Paystack online payment
  const paystackMutation = useMutation({
    mutationFn: async (shipmentId) => {
      const res = await api.post(`/shipments/${shipmentId}/pay/online`);
      return res.data.data;
    },
    onSuccess: (payData) => {
      if (payData?.authorizationUrl) {
        window.location.href = payData.authorizationUrl;
      }
    },
  });

  const shipments = data?.shipments || [];
  const pagination = data?.pagination;
  const totalOrders = pagination?.totalItems || 0;
  const pageSpend = shipments
    .filter((s) => s.paymentStatus === "PAID")
    .reduce((sum, s) => sum + s.finalAmount, 0);
  const pendingCount = shipments.filter(
    (s) => s.paymentStatus === "PENDING",
  ).length;

  return (
    <DashboardShell
      title="Merchant Hub"
      subtitle="Dispatch & rate calculator"
      tabs={[
        { id: "orders", label: "Merchant Shipments", icon: Package },
        { id: "estimator", label: "Cost Estimator", icon: Calculator },
        { id: "profile", label: "Merchant Profile", icon: User },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {/* Merchant KPI Overview */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border-light bg-surface-light p-5 dark:border-border-dark dark:bg-card-dark">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Merchant Dispatches</span>
            <TrendingUp className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold">{totalOrders}</p>
        </div>

        <div className="rounded-2xl border border-border-light bg-surface-light p-5 dark:border-border-dark dark:bg-card-dark">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Paid Logistics Spend (Current View)</span>
            <CheckCircle2 className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-brand-600 dark:text-brand-500">
            ₦{pageSpend.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-border-light bg-surface-light p-5 dark:border-border-dark dark:bg-card-dark">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Awaiting Payment</span>
            <Clock className="h-4 w-4 text-accent-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold">{pendingCount}</p>
        </div>
      </div>

      {activeTab === "orders" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Customer Order Shipments</h2>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-56"
            >
              <option value="">All Shipment Statuses</option>
              <option value="PENDING_PAYMENT">Pending Payment</option>
              <option value="PAID_AT_ORIGIN">Paid at Origin</option>
              <option value="IN_TRANSIT_TO_HUB_B">In Transit</option>
              <option value="ARRIVED_HUB_B">Arrived at Destination Hub</option>
              <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
              <option value="DELIVERED">Delivered</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border-light bg-surface-light dark:border-border-dark dark:bg-card-dark">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-light bg-slate-50 text-xs uppercase text-slate-500 dark:border-border-dark dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Waybill</th>
                  <th className="px-4 py-3">Buyer / Recipient</th>
                  <th className="px-4 py-3">Destination</th>
                  <th className="px-4 py-3">Fee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light dark:divide-border-dark">
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      Loading merchant shipments...
                    </td>
                  </tr>
                ) : shipments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No shipments recorded yet. Drop off items at any hub using
                      your registered merchant email.
                    </td>
                  </tr>
                ) : (
                  shipments.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-mono font-bold text-brand-600 dark:text-brand-500">
                        {s.trackingCode}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{s.recipientName}</p>
                        <p className="text-xs text-slate-500">
                          {s.recipientPhone}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {s.destinationHub?.state || s.recipientAddress}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        ₦{s.finalAmount?.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {s.status.replaceAll("_", " ")}
                      </td>
                      <td className="px-4 py-3">
                        {s.paymentStatus === "PAID" ? (
                          <span className="text-xs font-bold text-brand-600">
                            PAID
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => paystackMutation.mutate(s.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Pay Now
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs">
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-lg border border-border-light px-3 py-1.5 disabled:opacity-40 dark:border-border-dark"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-border-light px-3 py-1.5 disabled:opacity-40 dark:border-border-dark"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "estimator" && (
        <div className="mx-auto max-w-xl">
          <EstimateCalculator />
        </div>
      )}

      {activeTab === "profile" && <ProfileSettingsTab />}
    </DashboardShell>
  );
}
