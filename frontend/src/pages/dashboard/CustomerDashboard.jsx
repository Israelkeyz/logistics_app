// src/pages/dashboard/CustomerDashboard.jsx
// - Customer dashboard with shipments & online Paystack payment
// - Customer dashboard with fixed sidebar & scrollable tab pane
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Package,
  User,
  CreditCard,
  Loader2,
  Search,
  AlertCircle,
} from "lucide-react";
import api from "../../services/api";
import ProfileSettingsTab from "../../components/dashboard/ProfileSettingsTab";
import DashboardShell from "../../components/dashboard/DashboardShell";

export default function CustomerDashboard() {
  const [activeTab, setActiveTab] = useState("shipments");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [payingShipmentId, setPayingShipmentId] = useState(null);
  const [paymentError, setPaymentError] = useState("");

  // Fetch shipments belonging to the logged-in customer
  const { data, isLoading } = useQuery({
    queryKey: ["myShipments", page, search],
    queryFn: async () => {
      const res = await api.get("/shipments", {
        params: { page, limit: 8, search },
      });
      return res.data.data;
    },
  });

  // Initialize Paystack checkout for pending shipments
  const paystackMutation = useMutation({
    mutationFn: async (shipmentId) => {
      setPaymentError("");
      setPayingShipmentId(shipmentId);
      const res = await api.post(`/shipments/${shipmentId}/pay/online`);
      return res.data.data;
    },
    onSuccess: (payData) => {
      if (payData?.authorizationUrl) {
        window.location.href = payData.authorizationUrl;
      } else {
        setPayingShipmentId(null);
        setPaymentError("Paystack did not return an authorization URL.");
      }
    },
    onError: (err) => {
      setPayingShipmentId(null);
      setPaymentError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to initialize online payment.",
      );
    },
  });

  const shipments = data?.shipments || [];
  const pagination = data?.pagination;

  return (
    <DashboardShell
      title="Customer Portal"
      subtitle="Track & pay for shipments"
      tabs={[
        { id: "shipments", label: "My Shipments", icon: Package },
        { id: "profile", label: "My Profile", icon: User },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {activeTab === "shipments" && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="text-xl font-bold">My Waybills & Shipments</h2>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search tracking code..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>
          </div>

          {paymentError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{paymentError}</span>
            </div>
          )}

          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
            </div>
          ) : shipments.length === 0 ? (
            <div className="rounded-2xl border border-border-light bg-surface-light p-10 text-center text-sm text-slate-500 dark:border-border-dark dark:bg-card-dark">
              No shipments found for your account yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border-light bg-surface-light dark:border-border-dark dark:bg-card-dark">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border-light bg-slate-50 text-xs uppercase text-slate-500 dark:border-border-dark dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3">Tracking</th>
                    <th className="px-4 py-3">Route</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-light dark:divide-border-dark">
                  {shipments.map((s) => {
                    const isRowPaying =
                      paystackMutation.isPending && payingShipmentId === s.id;

                    return (
                      <tr key={s.id}>
                        <td className="px-4 py-3.5 font-mono font-bold text-brand-600 dark:text-brand-500">
                          {s.trackingCode}
                        </td>
                        <td className="px-4 py-3.5">
                          {s.originHub?.state} →{" "}
                          {s.destinationHub?.state || "Direct"}
                        </td>
                        <td className="px-4 py-3.5">{s.recipientName}</td>
                        <td className="px-4 py-3.5 font-semibold">
                          ₦{s.finalAmount?.toLocaleString()}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-slate-800">
                            {s.status
                              .replace(/IN_TRANSIT_TO_HUB_B/g, "IN TRANSIT")
                              .replace(/PAID_AT_ORIGIN/g, "PAID")}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          {s.paymentStatus === "PAID" ? (
                            <span className="font-semibold text-brand-600 dark:text-brand-500">
                              PAID
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => paystackMutation.mutate(s.id)}
                              disabled={isRowPaying}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
                            >
                              {isRowPaying ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CreditCard className="h-3.5 w-3.5" />
                              )}
                              {isRowPaying ? "Redirecting..." : "Pay Online"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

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

      {activeTab === "profile" && <ProfileSettingsTab />}
    </DashboardShell>
  );
}
