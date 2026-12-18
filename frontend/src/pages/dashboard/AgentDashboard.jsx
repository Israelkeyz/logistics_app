// src/pages/dashboard/AgentDashboard.jsx
// - Delivery Agent tasks & 6-digit PIN delivery verification

// - Agent dashboard with fixed sidebar & scrollable content
// import { useState } from "react";
// import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
// import {
//   Truck,
//   KeyRound,
//   User,
//   Phone,
//   MapPin,
//   CheckCircle2,
// } from "lucide-react";
// import api from "../../services/api";
// import { useAuth } from "../../context/AuthContext";
// import ProfileSettingsTab from "../../components/dashboard/ProfileSettingsTab";
// import DashboardShell from "../../components/dashboard/DashboardShell";

// export default function AgentDashboard() {
//   const { user } = useAuth();
//   const queryClient = useQueryClient();
//   const [activeTab, setActiveTab] = useState("tasks");
//   const [pinInputs, setPinInputs] = useState({});
//   const [feedback, setFeedback] = useState({});

//   // Fetch shipments assigned to this delivery agent
//   const { data, isLoading } = useQuery({
//     queryKey: ["agentShipments"],
//     queryFn: async () => {
//       const res = await api.get("/shipments", { params: { limit: 50 } });
//       return res.data.data;
//     },
//   });

//   // Verify recipient's 6-digit release PIN
//   const verifyPinMutation = useMutation({
//     mutationFn: async ({ shipmentId, deliveryCode }) => {
//       const res = await api.post(`/shipments/${shipmentId}/verify-delivery`, {
//         deliveryCode,
//       });
//       return res.data;
//     },
//     onSuccess: (resData, variables) => {
//       setFeedback((prev) => ({
//         ...prev,
//         [variables.shipmentId]: { type: "success", text: resData.message },
//       }));
//       queryClient.invalidateQueries({ queryKey: ["agentShipments"] });
//     },
//     onError: (err, variables) => {
//       setFeedback((prev) => ({
//         ...prev,
//         [variables.shipmentId]: {
//           type: "error",
//           text: err.response?.data?.message || "Invalid delivery code",
//         },
//       }));
//     },
//   });

//   const shipments = data?.shipments || [];

//   return (
//     <DashboardShell
//       title="Delivery Agent"
//       subtitle="Linehaul & PIN handovers"
//       tabs={[
//         { id: "tasks", label: `Deliveries (${shipments.length})`, icon: Truck },
//         { id: "profile", label: "Profile & Vehicles", icon: User },
//       ]}
//       activeTab={activeTab}
//       onTabChange={setActiveTab}
//     >
//       {activeTab === "tasks" && (
//         <div className="space-y-4">
//           <h2 className="text-xl font-bold">Assigned Deliveries</h2>

//           {isLoading ? (
//             <p className="text-sm text-slate-500">Loading assigned tasks...</p>
//           ) : shipments.length === 0 ? (
//             <div className="rounded-2xl border border-border-light bg-surface-light p-10 text-center text-sm text-slate-500 dark:border-border-dark dark:bg-card-dark">
//               No deliveries currently assigned to you.
//             </div>
//           ) : (
//             <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
//               {shipments.map((s) => {
//                 const isLastMileAssignee = s.lastMileAgentId === user?.id;
//                 const msg = feedback[s.id];

//                 return (
//                   <div
//                     key={s.id}
//                     className="rounded-2xl border border-border-light bg-surface-light p-5 shadow-xs dark:border-border-dark dark:bg-card-dark"
//                   >
//                     <div className="flex items-center justify-between">
//                       <span className="font-mono text-base font-bold text-brand-600 dark:text-brand-500">
//                         {s.trackingCode}
//                       </span>
//                       <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold dark:bg-slate-800">
//                         {s.status.replaceAll("_", " ")}
//                       </span>
//                     </div>

//                     <p className="mt-2 text-sm font-semibold">
//                       {s.itemDescription} ({s.weightKg} kg)
//                     </p>
//                     <p className="text-xs text-slate-500">
//                       Route: {s.originHub?.name} →{" "}
//                       {s.destinationHub?.name || "Direct"}
//                     </p>

//                     {isLastMileAssignee ? (
//                       <div className="mt-4 space-y-1.5 rounded-xl bg-surface-muted p-3.5 text-xs dark:bg-slate-800/70">
//                         <p className="font-bold text-slate-800 dark:text-slate-100">
//                           Recipient: {s.recipientName}
//                         </p>
//                         {s.recipientPhone && (
//                           <p className="flex items-center gap-1.5 text-brand-600 dark:text-brand-500">
//                             <Phone className="h-3.5 w-3.5" />
//                             <a
//                               href={`tel:${s.recipientPhone}`}
//                               className="underline"
//                             >
//                               {s.recipientPhone}
//                             </a>
//                           </p>
//                         )}
//                         <p className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
//                           <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
//                           <span>
//                             {s.isHomeDelivery
//                               ? `Home Delivery: ${s.recipientAddress}`
//                               : "Pickup at Destination Hub"}
//                           </span>
//                         </p>
//                       </div>
//                     ) : (
//                       <p className="mt-3 rounded-lg bg-slate-100 p-2.5 text-xs text-slate-500 dark:bg-slate-800">
//                         Linehaul Transit Task: Deliver package to{" "}
//                         <strong>{s.destinationHub?.name}</strong>.
//                       </p>
//                     )}

//                     {isLastMileAssignee && s.status !== "DELIVERED" && (
//                       <form
//                         onSubmit={(e) => {
//                           e.preventDefault();
//                           verifyPinMutation.mutate({
//                             shipmentId: s.id,
//                             deliveryCode: pinInputs[s.id] || "",
//                           });
//                         }}
//                         className="mt-4 flex gap-2"
//                       >
//                         <input
//                           type="text"
//                           maxLength={6}
//                           required
//                           placeholder="Enter 6-digit recipient PIN"
//                           value={pinInputs[s.id] || ""}
//                           onChange={(e) =>
//                             setPinInputs((prev) => ({
//                               ...prev,
//                               [s.id]: e.target.value,
//                             }))
//                           }
//                           className="font-mono tracking-widest"
//                         />
//                         <button
//                           type="submit"
//                           disabled={verifyPinMutation.isPending}
//                           className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
//                         >
//                           <KeyRound className="h-3.5 w-3.5" />
//                           Confirm
//                         </button>
//                       </form>
//                     )}

//                     {s.status === "DELIVERED" && (
//                       <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-brand-600 dark:text-brand-500">
//                         <CheckCircle2 className="h-4 w-4" />
//                         Delivered & Verified
//                       </div>
//                     )}

//                     {msg && (
//                       <p
//                         className={`mt-2 text-xs font-medium ${
//                           msg.type === "success"
//                             ? "text-brand-600"
//                             : "text-red-500"
//                         }`}
//                       >
//                         {msg.text}
//                       </p>
//                     )}
//                   </div>
//                 );
//               })}
//             </div>
//           )}
//         </div>
//       )}

//       {activeTab === "profile" && <ProfileSettingsTab />}
//     </DashboardShell>
//   );
// }

// src/pages/dashboard/AgentDashboard.jsx - Full Delivery Agent dashboard with 6-digit release PIN verification
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Truck,
  KeyRound,
  User,
  Phone,
  MapPin,
  CheckCircle2,
  Package,
  Store,
  Loader2,
  Search,
} from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import ProfileSettingsTab from "../../components/dashboard/ProfileSettingsTab";
import DashboardShell from "../../components/dashboard/DashboardShell";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import ToastBanner from "../../components/common/ToastBanner";

const STATUS_FILTERS = [
  { id: "ALL", label: "All Assigned" },
  { id: "PENDING_PIN", label: "Awaiting PIN" },
  { id: "PICKUP", label: "Hub Pickups" },
  { id: "HOME_DELIVERY", label: "Home Deliveries" },
  { id: "DELIVERED", label: "Delivered" },
];

export default function AgentDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState("tasks");
  const [filterMode, setFilterMode] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Per-shipment 6-digit release PIN inputs & inline feedback
  const [pinInputs, setPinInputs] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [verifyingId, setVerifyingId] = useState(null);

  // Confirmation dialog & Night-Mode-ready toast
  const [confirmState, setConfirmState] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message, id: Date.now() });
  };

  // Fetch all shipments scoped to this agent (linehaul + last-mile + delivered)
  const { data, isLoading } = useQuery({
    queryKey: ["agentShipments"],
    queryFn: async () => {
      const res = await api.get("/shipments", { params: { limit: 100 } });
      return res.data.data;
    },
  });

  const shipments = data?.shipments || [];

  // Verify the recipient's 6-digit delivery release code at Hub B (pickup or doorstep)
  const verifyPinMutation = useMutation({
    mutationFn: async ({ shipmentId, deliveryCode }) => {
      setVerifyingId(shipmentId);
      const res = await api.post(`/shipments/${shipmentId}/verify-delivery`, {
        deliveryCode: deliveryCode.trim(),
      });
      return res.data;
    },
    onSuccess: (resData, variables) => {
      setVerifyingId(null);
      setRowErrors((prev) => {
        const next = { ...prev };
        delete next[variables.shipmentId];
        return next;
      });
      setPinInputs((prev) => {
        const next = { ...prev };
        delete next[variables.shipmentId];
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["agentShipments"] });
      showToast(
        "success",
        resData?.message || "Delivery verified and marked DELIVERED.",
      );
    },
    onError: (err, variables) => {
      setVerifyingId(null);
      const message =
        err?.response?.data?.message ||
        "Invalid 6-digit release code. Please try again.";
      setRowErrors((prev) => ({ ...prev, [variables.shipmentId]: message }));
      showToast("error", message);
    },
  });

  // Compute summary metrics across all assigned shipments for this agent
  const metrics = useMemo(() => {
    const lastMileItems = shipments.filter(
      (s) => s.lastMileAgentId === user?.id,
    );
    const awaitingPin = lastMileItems.filter(
      (s) =>
        s.status !== "DELIVERED" &&
        ["ARRIVED_HUB_B", "OUT_FOR_DELIVERY"].includes(s.status),
    ).length;
    const pickups = lastMileItems.filter((s) => !s.isHomeDelivery).length;
    const delivered = shipments.filter((s) => s.status === "DELIVERED").length;

    return {
      total: shipments.length,
      awaitingPin,
      pickups,
      delivered,
    };
  }, [shipments, user?.id]);

  // Apply filter pills and search query
  const filteredShipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return shipments.filter((s) => {
      const isLastMile = s.lastMileAgentId === user?.id;
      const canEnterPin =
        isLastMile &&
        s.status !== "DELIVERED" &&
        ["ARRIVED_HUB_B", "OUT_FOR_DELIVERY"].includes(s.status);

      if (filterMode === "PENDING_PIN" && !canEnterPin) return false;
      if (filterMode === "PICKUP" && (!isLastMile || s.isHomeDelivery))
        return false;
      if (filterMode === "HOME_DELIVERY" && (!isLastMile || !s.isHomeDelivery))
        return false;
      if (filterMode === "DELIVERED" && s.status !== "DELIVERED") return false;

      if (!q) return true;
      return (
        s.trackingCode?.toLowerCase().includes(q) ||
        s.recipientName?.toLowerCase().includes(q) ||
        s.itemDescription?.toLowerCase().includes(q) ||
        s.destinationHub?.name?.toLowerCase().includes(q)
      );
    });
  }, [shipments, user?.id, filterMode, searchQuery]);

  const handleRequestPinVerification = (e, shipment) => {
    e.preventDefault();
    const code = (pinInputs[shipment.id] || "").trim();

    if (!/^\d{6}$/.test(code)) {
      setRowErrors((prev) => ({
        ...prev,
        [shipment.id]: "Enter a valid 6-digit numeric release code.",
      }));
      return;
    }

    setConfirmState({
      title: "Confirm Delivery Release",
      message: `Release waybill ${shipment.trackingCode} to ${shipment.recipientName} using PIN ${code}? This marks the shipment as DELIVERED.`,
      confirmLabel: "Release Parcel",
      onConfirm: () =>
        verifyPinMutation.mutateAsync({
          shipmentId: shipment.id,
          deliveryCode: code,
        }),
    });
  };

  const handleConfirmProceed = async () => {
    if (!confirmState?.onConfirm) return;
    try {
      await confirmState.onConfirm();
    } finally {
      setConfirmState(null);
    }
  };

  return (
    <DashboardShell
      title="Delivery Agent"
      subtitle={
        user?.agentHub?.name
          ? `Hub: ${user.agentHub.name}`
          : "Linehaul & PIN handovers"
      }
      tabs={[
        { id: "tasks", label: `Deliveries (${metrics.total})`, icon: Truck },
        { id: "profile", label: "Profile & Vehicles", icon: User },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {activeTab === "tasks" && (
        <div className="space-y-5">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-card-dark">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Assigned Total
              </span>
              <p className="mt-1 text-2xl font-extrabold">{metrics.total}</p>
            </div>
            <div className="rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-card-dark">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Awaiting PIN
              </span>
              <p className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                {metrics.awaitingPin}
              </p>
            </div>
            <div className="rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-card-dark">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Hub Pickups
              </span>
              <p className="mt-1 text-2xl font-extrabold">{metrics.pickups}</p>
            </div>
            <div className="rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-card-dark">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Delivered
              </span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {metrics.delivered}
              </p>
            </div>
          </div>

          {/* Filter Pills & Search */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    filterMode === f.id
                      ? "bg-brand-600 text-white"
                      : "border border-border-light bg-surface-light text-slate-700 hover:bg-slate-100 dark:border-border-dark dark:bg-card-dark dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search tracking, recipient, item..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {/* Shipment Cards */}
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
            </div>
          ) : filteredShipments.length === 0 ? (
            <div className="rounded-2xl border border-border-light bg-surface-light p-10 text-center text-sm text-slate-500 dark:border-border-dark dark:bg-card-dark">
              No shipments match the selected filter for your account.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredShipments.map((s) => {
                const isLastMileAssignee = s.lastMileAgentId === user?.id;
                const isDelivered = s.status === "DELIVERED";
                const canEnterPin =
                  isLastMileAssignee &&
                  !isDelivered &&
                  ["ARRIVED_HUB_B", "OUT_FOR_DELIVERY"].includes(s.status);
                const isRowVerifying =
                  verifyPinMutation.isPending && verifyingId === s.id;
                const rowError = rowErrors[s.id];

                return (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between rounded-2xl border border-border-light bg-surface-light p-5 shadow-xs dark:border-border-dark dark:bg-card-dark"
                  >
                    <div>
                      {/* Top Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-base font-bold text-brand-600 dark:text-brand-400">
                          {s.trackingCode}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isLastMileAssignee && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                              {s.isHomeDelivery ? (
                                <>
                                  <Truck className="h-3 w-3" /> HOME DELIVERY
                                </>
                              ) : (
                                <>
                                  <Store className="h-3 w-3" /> HUB PICKUP
                                </>
                              )}
                            </span>
                          )}
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {s.status.replaceAll("_", " ")}
                          </span>
                        </div>
                      </div>

                      {/* Item & Route */}
                      <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                        {s.itemDescription}{" "}
                        <span className="font-normal text-slate-500">
                          ({s.weightKg} kg, Qty: {s.quantity ?? 1})
                        </span>
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <Package className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {s.originHub?.name || "Origin"} →{" "}
                          {s.destinationHub?.name || "Destination"}
                        </span>
                      </p>

                      {/* Recipient Contact & Handover Mode */}
                      {isLastMileAssignee ? (
                        <div className="mt-3.5 space-y-1.5 rounded-xl bg-surface-muted p-3.5 text-xs dark:bg-slate-800/70">
                          <p className="font-bold text-slate-900 dark:text-slate-100">
                            Recipient: {s.recipientName}
                          </p>
                          {s.recipientPhone && (
                            <p className="flex items-center gap-1.5 text-brand-600 dark:text-brand-400">
                              <Phone className="h-3.5 w-3.5" />
                              <a
                                href={`tel:${s.recipientPhone}`}
                                className="underline"
                              >
                                {s.recipientPhone}
                              </a>
                            </p>
                          )}
                          <p className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>
                              {s.isHomeDelivery
                                ? `Doorstep: ${s.recipientAddress}`
                                : `Collect at Hub B: ${s.destinationHub?.name || "Destination Hub"}`}
                            </span>
                          </p>
                        </div>
                      ) : (
                        <p className="mt-3.5 rounded-lg bg-slate-100 p-2.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          Linehaul Transit Leg: Deliver to{" "}
                          <strong>
                            {s.destinationHub?.name || "Destination Hub"}
                          </strong>
                          .
                        </p>
                      )}
                    </div>

                    {/* Footer: 6-Digit Release PIN Form or Delivered Status */}
                    <div className="mt-4 border-t border-border-light pt-3.5 dark:border-border-dark">
                      {canEnterPin && (
                        <form
                          onSubmit={(e) => handleRequestPinVerification(e, s)}
                          className="space-y-2"
                        >
                          <label
                            htmlFor={`pin-${s.id}`}
                            className="mb-1 text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            {s.isHomeDelivery
                              ? "Customer Release PIN (Doorstep Handover)"
                              : "Customer Release PIN (Hub B Pickup)"}
                          </label>
                          <div className="flex gap-2">
                            <input
                              id={`pin-${s.id}`}
                              type="text"
                              inputMode="numeric"
                              pattern="\d{6}"
                              maxLength={6}
                              required
                              placeholder="6-digit PIN"
                              value={pinInputs[s.id] || ""}
                              onChange={(e) => {
                                const digitsOnly = e.target.value
                                  .replace(/\D/g, "")
                                  .slice(0, 6);
                                setPinInputs((prev) => ({
                                  ...prev,
                                  [s.id]: digitsOnly,
                                }));
                                if (rowErrors[s.id]) {
                                  setRowErrors((prev) => {
                                    const next = { ...prev };
                                    delete next[s.id];
                                    return next;
                                  });
                                }
                              }}
                              className="font-mono tracking-[0.25em]"
                            />
                            <button
                              type="submit"
                              disabled={isRowVerifying}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
                            >
                              {isRowVerifying ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <KeyRound className="h-3.5 w-3.5" />
                              )}
                              {isRowVerifying ? "Verifying..." : "Release"}
                            </button>
                          </div>
                          {rowError && (
                            <p className="text-xs font-medium text-red-600 dark:text-red-400">
                              {rowError}
                            </p>
                          )}
                        </form>
                      )}

                      {isDelivered && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" />
                            Delivered & PIN Verified
                          </span>
                          {s.deliveredAt && (
                            <span className="text-slate-500 dark:text-slate-400">
                              {new Date(s.deliveredAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      )}

                      {!canEnterPin && !isDelivered && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          PIN entry unlocks once the shipment arrives at
                          Destination Hub B.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "profile" && <ProfileSettingsTab />}

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        isPending={verifyPinMutation.isPending}
        onConfirm={handleConfirmProceed}
        onCancel={() => !verifyPinMutation.isPending && setConfirmState(null)}
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </DashboardShell>
  );
}
