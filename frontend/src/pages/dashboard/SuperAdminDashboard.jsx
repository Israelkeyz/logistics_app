// src/pages/dashboard/SuperAdminDashboard.jsx - Super Admin oversight, analytics, users, hubs & live pricing editor
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Package,
  Users,
  MapPin,
  Sliders,
  User,
  Receipt,
  CheckCircle,
  Plus,
  Save,
  Loader2,
} from "lucide-react";
import api from "../../services/api";
import DashboardShell from "../../components/dashboard/DashboardShell";
import ProfileSettingsTab from "../../components/dashboard/ProfileSettingsTab";
import UserDetailsModal from "../../components/dashboard/UserDetailsModal";
import WaybillReceiptModal from "../../components/dashboard/WaybillReceiptModal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import ToastBanner from "../../components/common/ToastBanner";
import { removeUnderscore } from "../../utils/format";

export default function SuperAdminDashboard() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("overview");

  // Confirmation dialog & dark-mode-ready toast state
  const [confirmState, setConfirmState] = useState(null);
  const [toast, setToast] = useState(null);

  // Shipments filters & pagination
  const [shipPage, setShipPage] = useState(1);
  const [shipStatus, setShipStatus] = useState("");
  const [shipPayment, setShipPayment] = useState("");
  const [shipHubId, setShipHubId] = useState("");
  const [shipSearch, setShipSearch] = useState("");
  const [receiptShipment, setReceiptShipment] = useState(null);

  // Users filters, pagination & role selection
  const [userPage, setUserPage] = useState(1);
  const [userRoleFilter, setUserRoleFilter] = useState("");
  const [userNameFilter, setUserNameFilter] = useState("");
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [roleDrafts, setRoleDrafts] = useState({});

  // New Dispatch Hub form state
  const [hubForm, setHubForm] = useState({
    name: "",
    city: "",
    state: "",
    address: "",
    latitude: "",
    longitude: "",
  });

  // Live Pricing Algorithm form state
  const [pricingForm, setPricingForm] = useState({
    baseFee: "1500",
    perKgRate: "250",
    perKmRate: "50",
    GENERAL: "1.0",
    ELECTRONICS: "1.4",
    FRAGILE: "1.5",
    PERISHABLE: "1.3",
  });

  const showToast = (type, message) => {
    setToast({ type, message, id: Date.now() });
  };

  const requestConfirmation = ({ title, message, confirmLabel, onConfirm }) => {
    setConfirmState({ title, message, confirmLabel, onConfirm });
  };

  const handleConfirmProceed = async () => {
    if (!confirmState?.onConfirm) return;
    try {
      await confirmState.onConfirm();
    } finally {
      setConfirmState(null);
    }
  };

  // 1. Platform Stats Query
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["adminStats"],
    queryFn: async () => {
      const res = await api.get("/admin/stats");
      return res.data.data;
    },
  });

  // 2. All Shipments Query
  const { data: shipmentsData, isLoading: shipsLoading } = useQuery({
    queryKey: [
      "superAdminShipments",
      shipPage,
      shipStatus,
      shipPayment,
      shipHubId,
      shipSearch,
    ],
    queryFn: async () => {
      const res = await api.get("/shipments", {
        params: {
          page: shipPage,
          limit: 10,
          ...(shipStatus && { status: shipStatus }),
          ...(shipPayment && { paymentStatus: shipPayment }),
          ...(shipHubId && { hubId: shipHubId }),
          ...(shipSearch && { search: shipSearch }),
        },
      });
      return res.data.data;
    },
  });

  // 3. Dispatch Hubs Query (including inactive for hub management)
  const { data: hubs = [], isLoading: hubsLoading } = useQuery({
    queryKey: ["superAdminHubs"],
    queryFn: async () => {
      const res = await api.get("/hubs", {
        params: { includeInactive: "true" },
      });
      return res.data.data;
    },
  });

  // 4. All Users Query
  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ["superAdminUsers", userPage, userRoleFilter, userNameFilter],
    queryFn: async () => {
      const res = await api.get("/users", {
        params: {
          page: userPage,
          limit: 10,
          ...(userRoleFilter && { role: userRoleFilter }),
          ...(userNameFilter && { name: userNameFilter }),
        },
      });
      return res.data.data;
    },
  });

  // 5. Delivery Agents List for Assignment Dropdowns
  const { data: agentsData } = useQuery({
    queryKey: ["superAdminAgents"],
    queryFn: async () => {
      const res = await api.get("/users", {
        params: { role: "DELIVERY_AGENT", limit: 100 },
      });
      return res.data.data;
    },
  });

  // 6. Pricing Rules Query & Sync into Form
  const { data: pricingRule, isLoading: pricingLoading } = useQuery({
    queryKey: ["pricingRules"],
    queryFn: async () => {
      const res = await api.get("/admin/pricing");
      return res.data.data;
    },
  });

  useEffect(() => {
    if (!pricingRule) return;
    const mults = pricingRule.itemTypeMultipliers || {};
    setPricingForm({
      baseFee: String(pricingRule.baseFee ?? 1500),
      perKgRate: String(pricingRule.perKgRate ?? 250),
      perKmRate: String(pricingRule.perKmRate ?? 50),
      GENERAL: String(mults.GENERAL ?? 1.0),
      ELECTRONICS: String(mults.ELECTRONICS ?? 1.4),
      FRAGILE: String(mults.FRAGILE ?? 1.5),
      PERISHABLE: String(mults.PERISHABLE ?? 1.3),
    });
  }, [pricingRule]);

  // Shipment Mutations
  const markOfflinePaidMutation = useMutation({
    mutationFn: ({ id, paymentMethod }) =>
      api.patch(`/shipments/${id}/pay/offline`, { paymentMethod }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["superAdminShipments"] });
      queryClient.invalidateQueries({ queryKey: ["adminStats"] });
      showToast("success", `Offline ${vars.paymentMethod} payment confirmed.`);
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to confirm offline payment.",
      );
    },
  });

  const assignLinehaulMutation = useMutation({
    mutationFn: ({ id, driverId }) =>
      api.patch(`/shipments/${id}/assign-linehaul`, { driverId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["superAdminShipments"] });
      showToast("success", "Linehaul driver assigned.");
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to assign linehaul driver.",
      );
    },
  });

  const arriveHubBMutation = useMutation({
    mutationFn: (id) => api.patch(`/shipments/${id}/arrive-hub-b`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["superAdminShipments"] });
      showToast("success", "Hub arrival confirmed and delivery PIN sent.");
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to confirm hub arrival.",
      );
    },
  });

  const assignLastMileMutation = useMutation({
    mutationFn: ({ id, agentId }) =>
      api.patch(`/shipments/${id}/assign-last-mile`, { agentId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["superAdminShipments"] });
      showToast("success", "Last-mile delivery agent assigned.");
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to assign last-mile agent.",
      );
    },
  });

  // User Role & Hub Assignment Mutation
  const updateUserRoleMutation = useMutation({
    mutationFn: ({ targetUserId, role, managedHubId }) =>
      api.patch(`/users/${targetUserId}/role`, {
        role,
        ...(managedHubId && { managedHubId }),
      }),
    onSuccess: (resData) => {
      queryClient.invalidateQueries({ queryKey: ["superAdminUsers"] });
      queryClient.invalidateQueries({ queryKey: ["superAdminAgents"] });
      queryClient.invalidateQueries({ queryKey: ["adminStats"] });
      showToast(
        "success",
        `Updated ${resData.data.data.name} to ${resData.data.data.role}.`,
      );
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to update user role.",
      );
    },
  });

  // Dispatch Hub Mutations
  const createHubMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post("/hubs", payload);
      return res.data.data;
    },
    onSuccess: (newHub) => {
      queryClient.invalidateQueries({ queryKey: ["superAdminHubs"] });
      queryClient.invalidateQueries({ queryKey: ["dispatchHubs"] });
      queryClient.invalidateQueries({ queryKey: ["adminStats"] });
      setHubForm({
        name: "",
        city: "",
        state: "",
        address: "",
        latitude: "",
        longitude: "",
      });
      showToast("success", `Dispatch Hub "${newHub.name}" created.`);
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to create dispatch hub.",
      );
    },
  });

  const toggleHubStatusMutation = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/hubs/${id}`, { isActive }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["superAdminHubs"] });
      queryClient.invalidateQueries({ queryKey: ["dispatchHubs"] });
      showToast(
        "success",
        `Hub ${vars.isActive ? "activated" : "deactivated"}.`,
      );
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to update hub status.",
      );
    },
  });

  // Pricing Algorithm Mutation
  const updatePricingMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.patch("/admin/pricing", payload);
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pricingRules"] });
      showToast("success", "Pricing algorithm updated live.");
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to update pricing rules.",
      );
    },
  });

  const isAnyActionPending =
    markOfflinePaidMutation.isPending ||
    assignLinehaulMutation.isPending ||
    arriveHubBMutation.isPending ||
    assignLastMileMutation.isPending ||
    updateUserRoleMutation.isPending ||
    createHubMutation.isPending ||
    toggleHubStatusMutation.isPending ||
    updatePricingMutation.isPending;

  const shipments = shipmentsData?.shipments || [];
  const shipPagination = shipmentsData?.pagination;
  const users = usersData?.users || [];
  const userPagination = usersData?.pagination;
  const agents = agentsData?.users || [];

  const getDraftForUser = (u) =>
    roleDrafts[u.id] || {
      role: u.role,
      managedHubId: u.managedHubId || hubs[0]?.id || "",
    };

  const handleCreateHubSubmit = (e) => {
    e.preventDefault();
    const payload = {
      name: hubForm.name,
      city: hubForm.city,
      state: hubForm.state,
      address: hubForm.address,
      ...(hubForm.latitude !== "" && { latitude: Number(hubForm.latitude) }),
      ...(hubForm.longitude !== "" && { longitude: Number(hubForm.longitude) }),
    };

    requestConfirmation({
      title: "Create Dispatch Point",
      message: `Add new dispatch hub "${payload.name}" in ${payload.city}, ${payload.state}?`,
      confirmLabel: "Create Hub",
      onConfirm: () => createHubMutation.mutateAsync(payload),
    });
  };

  const handlePricingSubmit = (e) => {
    e.preventDefault();
    const payload = {
      baseFee: Number(pricingForm.baseFee),
      perKgRate: Number(pricingForm.perKgRate),
      perKmRate: Number(pricingForm.perKmRate),
      itemTypeMultipliers: {
        GENERAL: Number(pricingForm.GENERAL),
        ELECTRONICS: Number(pricingForm.ELECTRONICS),
        FRAGILE: Number(pricingForm.FRAGILE),
        PERISHABLE: Number(pricingForm.PERISHABLE),
      },
    };

    requestConfirmation({
      title: "Update Live Pricing Algorithm",
      message: `Apply new rates (Base: ₦${payload.baseFee.toLocaleString()}, Per Kg: ₦${payload.perKgRate}, Per Km: ₦${payload.perKmRate}) to all future estimates and waybills?`,
      confirmLabel: "Apply Pricing Changes",
      onConfirm: () => updatePricingMutation.mutateAsync(payload),
    });
  };

  return (
    <DashboardShell
      title="Super Admin"
      subtitle="Nationwide oversight & controls"
      tabs={[
        { id: "overview", label: "Global Overview", icon: BarChart3 },
        { id: "shipments", label: "All Shipments", icon: Package },
        { id: "users", label: "Users & Roles", icon: Users },
        { id: "hubs", label: "Dispatch Hubs", icon: MapPin },
        { id: "pricing", label: "Pricing Rules", icon: Sliders },
        { id: "profile", label: "My Profile", icon: User },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {/* TAB 1: GLOBAL OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <h2 className="text-xl font-bold">Nationwide Platform Overview</h2>

          {statsLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-border-light bg-surface-light p-5 dark:border-border-dark dark:bg-card-dark">
                  <span className="text-xs font-medium text-slate-500">
                    Confirmed Revenue
                  </span>
                  <p className="mt-2 text-2xl font-extrabold text-brand-600 dark:text-brand-400">
                    ₦{(stats?.revenue?.totalPaidNgn ?? 0).toLocaleString()}
                  </p>
                </div>

                <div className="rounded-2xl border border-border-light bg-surface-light p-5 dark:border-border-dark dark:bg-card-dark">
                  <span className="text-xs font-medium text-slate-500">
                    Total Waybills
                  </span>
                  <p className="mt-2 text-2xl font-extrabold">
                    {stats?.shipments?.total ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-border-light bg-surface-light p-5 dark:border-border-dark dark:bg-card-dark">
                  <span className="text-xs font-medium text-slate-500">
                    Delivered Parcels
                  </span>
                  <p className="mt-2 text-2xl font-extrabold text-brand-600 dark:text-brand-400">
                    {stats?.shipments?.delivered ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-border-light bg-surface-light p-5 dark:border-border-dark dark:bg-card-dark">
                  <span className="text-xs font-medium text-slate-500">
                    Active Dispatch Hubs
                  </span>
                  <p className="mt-2 text-2xl font-extrabold">
                    {stats?.hubs?.activeCount ?? 0}
                  </p>
                </div>
              </div>

              {/* Role Distribution Breakdown */}
              <div className="rounded-2xl border border-border-light bg-surface-light p-6 dark:border-border-dark dark:bg-card-dark">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                  Registered Users by Role ({stats?.users?.totalUsers ?? 0}{" "}
                  Total)
                </h3>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    "CUSTOMER",
                    "MERCHANT",
                    "DELIVERY_AGENT",
                    "HUB_ADMIN",
                    "SUPER_ADMIN",
                  ].map((roleKey) => (
                    <div
                      key={roleKey}
                      className="rounded-xl bg-surface-muted p-4 dark:bg-slate-800/70"
                    >
                      <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        {roleKey.replaceAll("_", " ")}
                      </span>
                      <span className="mt-1 block text-xl font-extrabold">
                        {stats?.users?.byRole?.[roleKey] ?? 0}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: ALL SHIPMENTS */}
      {activeTab === "shipments" && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold">All Nationwide Shipments</h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              placeholder="Search tracking, sender, recipient..."
              value={shipSearch}
              onChange={(e) => {
                setShipSearch(e.target.value);
                setShipPage(1);
              }}
            />

            <select
              value={shipHubId}
              onChange={(e) => {
                setShipHubId(e.target.value);
                setShipPage(1);
              }}
            >
              <option value="">All Dispatch Hubs</option>
              {hubs.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.state})
                </option>
              ))}
            </select>

            <select
              value={shipStatus}
              onChange={(e) => {
                setShipStatus(e.target.value);
                setShipPage(1);
              }}
            >
              <option value="">All Shipment Statuses</option>
              <option value="PENDING_PAYMENT">Pending Payment</option>
              <option value="PAID_AT_ORIGIN">Paid at Origin</option>
              <option value="IN_TRANSIT_TO_HUB_B">In Transit to Hub B</option>
              <option value="ARRIVED_HUB_B">Arrived at Hub B</option>
              <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
              <option value="DELIVERED">Delivered</option>
            </select>

            <select
              value={shipPayment}
              onChange={(e) => {
                setShipPayment(e.target.value);
                setShipPage(1);
              }}
            >
              <option value="">All Payment States</option>
              <option value="PENDING">PENDING</option>
              <option value="PAID">PAID</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border-light bg-surface-light dark:border-border-dark dark:bg-card-dark">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-border-light bg-slate-50 text-xs uppercase text-slate-500 dark:border-border-dark dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Waybill</th>
                  <th className="px-4 py-3">Origin → Dest</th>
                  <th className="px-4 py-3">Amount / Pay</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Admin Actions</th>
                  <th className="px-4 py-3">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light dark:divide-border-dark">
                {shipsLoading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      Loading shipments...
                    </td>
                  </tr>
                ) : shipments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No shipments match the selected filters.
                    </td>
                  </tr>
                ) : (
                  shipments.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-mono font-bold text-brand-600 dark:text-brand-400">
                        {s.trackingCode}
                      </td>
                      <td className="px-4 py-3">
                        {s.originHub?.name || "N/A"} →{" "}
                        {s.destinationHub?.name || "Direct"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold">
                          ₦{s.finalAmount?.toLocaleString()}
                        </span>
                        <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold dark:bg-slate-800">
                          {s.paymentStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {s.status.replaceAll("_", " ")}
                      </td>
                      <td className="px-4 py-3">
                        {s.paymentStatus === "PENDING" && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                requestConfirmation({
                                  title: "Confirm Cash Payment",
                                  message: `Mark waybill ${s.trackingCode} (₦${s.finalAmount?.toLocaleString()}) as PAID via CASH?`,
                                  confirmLabel: "Confirm Cash",
                                  onConfirm: () =>
                                    markOfflinePaidMutation.mutateAsync({
                                      id: s.id,
                                      paymentMethod: "CASH",
                                    }),
                                })
                              }
                              className="rounded bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-brand-700"
                            >
                              Paid Cash
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestConfirmation({
                                  title: "Confirm POS Payment",
                                  message: `Mark waybill ${s.trackingCode} (₦${s.finalAmount?.toLocaleString()}) as PAID via POS?`,
                                  confirmLabel: "Confirm POS",
                                  onConfirm: () =>
                                    markOfflinePaidMutation.mutateAsync({
                                      id: s.id,
                                      paymentMethod: "POS",
                                    }),
                                })
                              }
                              className="rounded bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-700"
                            >
                              Paid POS
                            </button>
                          </div>
                        )}

                        {s.status === "PAID_AT_ORIGIN" && (
                          <select
                            value=""
                            onChange={(e) => {
                              const driverId = e.target.value;
                              if (!driverId) return;
                              const driverName =
                                agents.find((a) => a.id === driverId)?.name ||
                                "driver";
                              requestConfirmation({
                                title: "Assign Linehaul Driver",
                                message: `Assign ${driverName} for linehaul transit of ${s.trackingCode}?`,
                                confirmLabel: "Assign Driver",
                                onConfirm: () =>
                                  assignLinehaulMutation.mutateAsync({
                                    id: s.id,
                                    driverId,
                                  }),
                              });
                            }}
                            className="py-1 text-xs"
                          >
                            <option value="">Assign Linehaul Driver...</option>
                            {agents.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name}
                              </option>
                            ))}
                          </select>
                        )}

                        {s.status === "IN_TRANSIT_TO_HUB_B" && (
                          <button
                            type="button"
                            onClick={() =>
                              requestConfirmation({
                                title: "Confirm Destination Arrival",
                                message: `Mark ${s.trackingCode} as ARRIVED at destination hub and send 6-digit PIN to recipient?`,
                                confirmLabel: "Confirm Arrival",
                                onConfirm: () =>
                                  arriveHubBMutation.mutateAsync(s.id),
                              })
                            }
                            className="inline-flex items-center gap-1 rounded bg-accent-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-accent-500"
                          >
                            <CheckCircle className="h-3.5 w-3.5" />
                            Confirm Arrival
                          </button>
                        )}

                        {s.status === "ARRIVED_HUB_B" && (
                          <select
                            value=""
                            onChange={(e) => {
                              const agentId = e.target.value;
                              if (!agentId) return;
                              const agentName =
                                agents.find((a) => a.id === agentId)?.name ||
                                "agent";
                              requestConfirmation({
                                title: "Assign Last-Mile Agent",
                                message: `Assign ${agentName} for last-mile delivery of ${s.trackingCode}?`,
                                confirmLabel: "Assign Agent",
                                onConfirm: () =>
                                  assignLastMileMutation.mutateAsync({
                                    id: s.id,
                                    agentId,
                                  }),
                              });
                            }}
                            className="py-1 text-xs"
                          >
                            <option value="">Assign Last-Mile Agent...</option>
                            {agents.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setReceiptShipment(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border-light px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-border-dark dark:hover:bg-slate-800"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          Waybill
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {shipPagination && shipPagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs">
              <span>
                Page {shipPagination.page} of {shipPagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!shipPagination.hasPrevPage}
                  onClick={() => setShipPage((p) => p - 1)}
                  className="rounded-lg border border-border-light px-3 py-1.5 disabled:opacity-40 dark:border-border-dark"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!shipPagination.hasNextPage}
                  onClick={() => setShipPage((p) => p + 1)}
                  className="rounded-lg border border-border-light px-3 py-1.5 disabled:opacity-40 dark:border-border-dark"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: USERS, ROLE PROMOTIONS & HUB ADMIN ASSIGNMENTS */}
      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">
              Users, Role Escalation & Hub Admins
            </h2>
            <div className="flex w-full flex-wrap gap-3 sm:w-auto">
              <input
                type="text"
                placeholder="Search by user name..."
                value={userNameFilter}
                onChange={(e) => {
                  setUserNameFilter(e.target.value);
                  setUserPage(1);
                }}
                className="w-full sm:w-56"
              />
              <select
                value={userRoleFilter}
                onChange={(e) => {
                  setUserRoleFilter(e.target.value);
                  setUserPage(1);
                }}
                className="w-full sm:w-48"
              >
                <option value="">All Roles</option>
                <option value="CUSTOMER">CUSTOMER</option>
                <option value="MERCHANT">MERCHANT</option>
                <option value="DELIVERY_AGENT">DELIVERY_AGENT</option>
                <option value="HUB_ADMIN">HUB_ADMIN</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border-light bg-surface-light dark:border-border-dark dark:bg-card-dark">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-border-light bg-slate-50 text-xs uppercase text-slate-500 dark:border-border-dark dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Name (Click for Details)</th>
                  <th className="px-4 py-3">Current Role / Hub</th>
                  <th className="px-4 py-3">Assign Role</th>
                  <th className="px-4 py-3">Managed Hub (Hub Admin)</th>
                  <th className="px-4 py-3">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light dark:divide-border-dark">
                {usersLoading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-slate-500"
                    >
                      Loading users...
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const draft = getDraftForUser(u);
                    const isSuper = u.role === "SUPER_ADMIN";

                    return (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedUserId(u.id)}
                            className="font-semibold text-brand-600 hover:underline dark:text-brand-400"
                          >
                            {u.name}
                          </button>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className="font-bold">
                            {removeUnderscore(u.role)}
                          </span>
                          {u.managedHub && (
                            <p className="text-slate-500">
                              Hub: {u.managedHub.name}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            disabled={isSuper}
                            value={draft.role}
                            onChange={(e) =>
                              setRoleDrafts((prev) => ({
                                ...prev,
                                [u.id]: { ...draft, role: e.target.value },
                              }))
                            }
                            className="py-1 text-xs"
                          >
                            <option value="CUSTOMER">Customer</option>
                            <option value="MERCHANT">Merchant</option>
                            <option value="DELIVERY_AGENT">
                              Delivery Agent
                            </option>
                            <option value="HUB_ADMIN">Hub Admin</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            disabled={isSuper || draft.role !== "HUB_ADMIN"}
                            value={draft.managedHubId}
                            onChange={(e) =>
                              setRoleDrafts((prev) => ({
                                ...prev,
                                [u.id]: {
                                  ...draft,
                                  managedHubId: e.target.value,
                                },
                              }))
                            }
                            className="py-1 text-xs"
                          >
                            <option value="">Select Hub...</option>
                            {hubs.map((h) => (
                              <option key={h.id} value={h.id}>
                                {h.name} ({h.state})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          {!isSuper && (
                            <button
                              type="button"
                              onClick={() => {
                                const assignedHubName =
                                  hubs.find((h) => h.id === draft.managedHubId)
                                    ?.name || "";
                                requestConfirmation({
                                  title: "Update User Role & Hub",
                                  message: `Set ${u.name}'s role to ${draft.role}${
                                    draft.role === "HUB_ADMIN" &&
                                    assignedHubName
                                      ? ` managing ${assignedHubName}`
                                      : ""
                                  }?`,
                                  confirmLabel: "Update Role",
                                  onConfirm: () =>
                                    updateUserRoleMutation.mutateAsync({
                                      targetUserId: u.id,
                                      role: draft.role,
                                      managedHubId:
                                        draft.role === "HUB_ADMIN"
                                          ? draft.managedHubId
                                          : undefined,
                                    }),
                                });
                              }}
                              className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-semibold text-white hover:bg-brand-700"
                            >
                              Apply
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {userPagination && userPagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-xs">
              <span>
                Page {userPagination.page} of {userPagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!userPagination.hasPrevPage}
                  onClick={() => setUserPage((p) => p - 1)}
                  className="rounded-lg border border-border-light px-3 py-1.5 disabled:opacity-40 dark:border-border-dark"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!userPagination.hasNextPage}
                  onClick={() => setUserPage((p) => p + 1)}
                  className="rounded-lg border border-border-light px-3 py-1.5 disabled:opacity-40 dark:border-border-dark"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DISPATCH HUBS */}
      {activeTab === "hubs" && (
        <div className="space-y-6">
          <h2 className="text-xl font-bold">Dispatch Points Management</h2>

          <form
            onSubmit={handleCreateHubSubmit}
            className="grid grid-cols-1 gap-4 rounded-2xl border border-border-light bg-surface-light p-6 sm:grid-cols-3 dark:border-border-dark dark:bg-card-dark"
          >
            <div className="sm:col-span-3">
              <h3 className="text-sm font-bold">Add New Dispatch Point</h3>
            </div>
            <div>
              <label>Hub Name</label>
              <input
                type="text"
                required
                placeholder="Enugu Hub"
                value={hubForm.name}
                onChange={(e) =>
                  setHubForm({ ...hubForm, name: e.target.value })
                }
              />
            </div>
            <div>
              <label>City</label>
              <input
                type="text"
                required
                placeholder="Enugu"
                value={hubForm.city}
                onChange={(e) =>
                  setHubForm({ ...hubForm, city: e.target.value })
                }
              />
            </div>
            <div>
              <label>State</label>
              <input
                type="text"
                required
                placeholder="Enugu"
                value={hubForm.state}
                onChange={(e) =>
                  setHubForm({ ...hubForm, state: e.target.value })
                }
              />
            </div>
            <div className="sm:col-span-3">
              <label>Street Address</label>
              <input
                type="text"
                required
                placeholder="25 Ogui Road, Enugu"
                value={hubForm.address}
                onChange={(e) =>
                  setHubForm({ ...hubForm, address: e.target.value })
                }
              />
            </div>
            <div>
              <label>Latitude (Optional)</label>
              <input
                type="number"
                step="any"
                placeholder="6.4413"
                value={hubForm.latitude}
                onChange={(e) =>
                  setHubForm({ ...hubForm, latitude: e.target.value })
                }
              />
            </div>
            <div>
              <label>Longitude (Optional)</label>
              <input
                type="number"
                step="any"
                placeholder="7.4988"
                value={hubForm.longitude}
                onChange={(e) =>
                  setHubForm({ ...hubForm, longitude: e.target.value })
                }
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" />
                Create Hub
              </button>
            </div>
          </form>

          {hubsLoading ? (
            <p className="text-sm text-slate-500">Loading hubs...</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {hubs.map((h) => (
                <div
                  key={h.id}
                  className="flex items-start justify-between gap-4 rounded-2xl border border-border-light bg-surface-light p-5 dark:border-border-dark dark:bg-card-dark"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold">{h.name}</h4>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          h.isActive
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                            : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        {h.isActive ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {h.address} • {h.city}, {h.state}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                      Lat: {h.latitude}, Lng: {h.longitude}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      requestConfirmation({
                        title: h.isActive ? "Deactivate Hub" : "Activate Hub",
                        message: `${h.isActive ? "Deactivate" : "Activate"} ${h.name}?`,
                        confirmLabel: h.isActive ? "Deactivate" : "Activate",
                        onConfirm: () =>
                          toggleHubStatusMutation.mutateAsync({
                            id: h.id,
                            isActive: !h.isActive,
                          }),
                      })
                    }
                    className="rounded-lg border border-border-light px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-border-dark dark:hover:bg-slate-800"
                  >
                    {h.isActive ? "Disable" : "Enable"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: PRICING ALGORITHM EDITOR */}
      {activeTab === "pricing" && (
        <form
          onSubmit={handlePricingSubmit}
          className="mx-auto max-w-2xl space-y-6 rounded-2xl border border-border-light bg-surface-light p-6 dark:border-border-dark dark:bg-card-dark"
        >
          <div>
            <h2 className="text-lg font-bold">Live Pricing Algorithm Editor</h2>
            <p className="text-xs text-slate-500">
              Changes take effect immediately for new estimates and waybills
            </p>
          </div>

          {pricingLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label>Base Fee (₦)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={pricingForm.baseFee}
                    onChange={(e) =>
                      setPricingForm({
                        ...pricingForm,
                        baseFee: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label>Per Kg Rate (₦/kg)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={pricingForm.perKgRate}
                    onChange={(e) =>
                      setPricingForm({
                        ...pricingForm,
                        perKgRate: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label>Per Km Rate (₦/km)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={pricingForm.perKmRate}
                    onChange={(e) =>
                      setPricingForm({
                        ...pricingForm,
                        perKmRate: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Item Category Multipliers
                </h3>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {[
                    { key: "GENERAL", label: "General" },
                    { key: "ELECTRONICS", label: "Electronics" },
                    { key: "FRAGILE", label: "Fragile" },
                    { key: "PERISHABLE", label: "Perishable" },
                  ].map((item) => (
                    <div key={item.key}>
                      <label>{item.label}</label>
                      <input
                        type="number"
                        step="0.05"
                        min="0.1"
                        required
                        value={pricingForm[item.key]}
                        onChange={(e) =>
                          setPricingForm({
                            ...pricingForm,
                            [item.key]: e.target.value,
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <Save className="h-4 w-4" />
                Save Pricing Rules
              </button>
            </>
          )}
        </form>
      )}

      {/* TAB 6: PROFILE */}
      {activeTab === "profile" && <ProfileSettingsTab />}

      <UserDetailsModal
        userId={selectedUserId}
        onClose={() => setSelectedUserId(null)}
      />
      <WaybillReceiptModal
        shipment={receiptShipment}
        onClose={() => setReceiptShipment(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        isPending={isAnyActionPending}
        onConfirm={handleConfirmProceed}
        onCancel={() => !isAnyActionPending && setConfirmState(null)}
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </DashboardShell>
  );
}
