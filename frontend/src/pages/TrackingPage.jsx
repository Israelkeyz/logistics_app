// src/pages/TrackingPage.jsx - Public waybill tracking page with visual milestone stepper
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  PackageCheck,
  MapPin,
  CreditCard,
  CheckCircle2,
  Circle,
  Loader2,
} from "lucide-react";
import api from "../services/api";

const MILESTONES = [
  { key: "PENDING_PAYMENT", label: "Waybill Created (Awaiting Payment)" },
  { key: "PAID_AT_ORIGIN", label: "Payment Confirmed at Origin Hub" },
  { key: "IN_TRANSIT_TO_HUB_B", label: "In Transit to Destination Hub" },
  {
    key: "ARRIVED_HUB_B",
    label: "Arrived at Destination Hub (PIN Sent to Recipient)",
  },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery / Ready for Handover" },
  { key: "DELIVERED", label: "Delivered & Verified" },
];

export default function TrackingPage() {
  const [inputCode, setInputCode] = useState("");
  const [submittedCode, setSubmittedCode] = useState("");

  const {
    data: shipment,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["trackShipment", submittedCode],
    queryFn: async () => {
      const res = await api.get(
        `/shipments/track/${encodeURIComponent(submittedCode)}`,
      );
      return res.data.data;
    },
    enabled: Boolean(submittedCode),
    retry: false,
  });

  const handleSearch = (e) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    setSubmittedCode(inputCode.trim().toUpperCase());
  };

  // Determine current milestone index for visual progress bar
  const currentStepIndex = shipment
    ? MILESTONES.findIndex((m) => m.key === shipment.status)
    : -1;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
          Track Your Waybill
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Enter your tracking number (e.g.,{" "}
          <span className="font-mono">TRK-9957347</span>) to view live transit
          status
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSearch}
        className="mt-8 flex flex-col gap-3 sm:flex-row"
      >
        <input
          type="text"
          placeholder="Enter tracking code (e.g. TRK-1234567)"
          value={inputCode}
          onChange={(e) => setInputCode(e.target.value)}
          className="flex-1 font-mono uppercase"
          required
        />
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          Track
        </button>
      </form>

      {/* Error State */}
      {isError && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error?.response?.data?.message ||
            "Waybill not found. Please check your tracking code."}
        </div>
      )}

      {/* Tracking Result Card */}
      {shipment && (
        <div className="mt-8 rounded-2xl border border-border-light bg-surface-light p-6 shadow-sm dark:border-border-dark dark:bg-card-dark sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-light pb-5 dark:border-border-dark">
            <div>
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Tracking Code
              </span>
              <h2 className="font-mono text-xl font-bold text-slate-900 dark:text-white">
                {shipment.trackingCode}
              </h2>
            </div>

            <span className="rounded-full bg-brand-100 px-3.5 py-1 text-xs font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-500">
              {shipment.status.replaceAll("_", " ")}
            </span>
          </div>

          {/* Route & Package Summary */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-surface-muted p-4 dark:bg-slate-800/60">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <MapPin className="h-3.5 w-3.5 text-brand-600" />
                Origin Hub
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {shipment.originHub?.name || "N/A"}
              </p>
              <p className="text-xs text-slate-500">
                {shipment.originHub?.state}
              </p>
            </div>

            <div className="rounded-xl bg-surface-muted p-4 dark:bg-slate-800/60">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <PackageCheck className="h-3.5 w-3.5 text-brand-600" />
                Destination Hub
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {shipment.destinationHub?.name || "Direct Dispatch"}
              </p>
              <p className="text-xs text-slate-500">
                {shipment.isHomeDelivery ? "Home Delivery" : "Hub Pickup"}
              </p>
            </div>

            <div className="rounded-xl bg-surface-muted p-4 dark:bg-slate-800/60">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <CreditCard className="h-3.5 w-3.5 text-brand-600" />
                Payment Status
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {shipment.paymentStatus}
              </p>
              <p className="text-xs text-slate-500">
                ₦{shipment.finalAmount?.toLocaleString()} ({shipment.weightKg}{" "}
                kg)
              </p>
            </div>
          </div>

          {/* Visual Milestone Progress */}
          <div className="mt-8">
            <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
              Shipment Progress
            </h3>
            <ol className="space-y-4">
              {MILESTONES.map((step, idx) => {
                const isCompleted = currentStepIndex >= idx;
                return (
                  <li key={step.key} className="flex items-center gap-3">
                    {isCompleted ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-600 dark:text-brand-500" />
                    ) : (
                      <Circle className="h-5 w-5 shrink-0 text-slate-300 dark:text-slate-600" />
                    )}
                    <span
                      className={`text-sm ${
                        isCompleted
                          ? "font-semibold text-slate-900 dark:text-white"
                          : "text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
