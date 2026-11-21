// src/pages/dashboard/HubAdminDashboard.jsx
// - Hub Admin operations, waybills, assignments & user management
// - Includes all 4 tabs: Hub Shipments (paginated + filtered + offline payment + driver assignment + arrival confirmation + receipt modal),
//   Generate Waybill (with 0–40% hub discount & home delivery fee),
//   Agents & Users (paginated + name filter + click-to-open User Details Modal + promote Customer to Delivery Agent),
//   and My Profile:

// - Hub Admin dashboard with fixed sidebar & scrollable content
// - Hub Admin dashboard with confirmations, toasts & live waybill price preview
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Package,
  FilePlus2,
  Users,
  User,
  Receipt,
  CheckCircle,
  Truck,
  Calculator,
  Loader2,
} from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import ProfileSettingsTab from "../../components/dashboard/ProfileSettingsTab";
import UserDetailsModal from "../../components/dashboard/UserDetailsModal";
import WaybillReceiptModal from "../../components/dashboard/WaybillReceiptModal";
import DashboardShell from "../../components/dashboard/DashboardShell";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import ToastBanner from "../../components/common/ToastBanner";
import { removeUnderscore } from "../../utils/format";

export default function HubAdminDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("shipments");

  // Confirmation dialog & toast state
  const [confirmState, setConfirmState] = useState(null);
  const [toast, setToast] = useState(null);

  // Shipments pagination & filter state
  const [shipPage, setShipPage] = useState(1);
  const [shipStatus, setShipStatus] = useState("");
  const [shipSearch, setShipSearch] = useState("");
  const [receiptShipment, setReceiptShipment] = useState(null);

  // Users pagination & filter state
  const [userPage, setUserPage] = useState(1);
  const [userNameFilter, setUserNameFilter] = useState("");
  const [selectedUserId, setSelectedUserId] = useState(null);

  // Waybill form state
  const [waybillForm, setWaybillForm] = useState({
    senderName: "",
    senderPhone: "",
    senderEmail: "",
    recipientName: "",
    recipientPhone: "",
    recipientEmail: "",
    recipientAddress: "",
    isHomeDelivery: true,
    homeDeliveryFee: "0",
    destinationHubId: "",
    itemDescription: "",
    itemType: "GENERAL",
    weightKg: "1.0",
    quantity: "1",
    discountPercent: "0",
  });

  // Live potential price preview state (auto-updates as form fields change)
  const [livePreview, setLivePreview] = useState(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message, id: Date.now() });
  };

  // Fetch Hub Shipments
  const { data: shipmentsData, isLoading: shipsLoading } = useQuery({
    queryKey: ["hubShipments", shipPage, shipStatus, shipSearch],
    queryFn: async () => {
      const res = await api.get("/shipments", {
        params: {
          page: shipPage,
          limit: 8,
          ...(shipStatus && { status: shipStatus }),
          ...(shipSearch && { search: shipSearch }),
        },
      });
      return res.data.data;
    },
  });

  // Fetch Hubs for Destination Dropdown
  const { data: hubs = [] } = useQuery({
    queryKey: ["dispatchHubs"],
    queryFn: async () => {
      const res = await api.get("/hubs");
      return res.data.data;
    },
  });

  // Fetch Delivery Agents for Assignment Dropdowns
  const { data: agentsListData } = useQuery({
    queryKey: ["hubAgentsDropdown"],
    queryFn: async () => {
      const res = await api.get("/users", {
        params: { role: "DELIVERY_AGENT", limit: 100 },
      });
      return res.data.data;
    },
  });

  // Fetch Paginated Users for Users Tab
  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ["hubUsersList", userPage, userNameFilter],
    queryFn: async () => {
      const res = await api.get("/users", {
        params: {
          page: userPage,
          limit: 8,
          ...(userNameFilter && { name: userNameFilter }),
        },
      });
      return res.data.data;
    },
  });

  // Recalculate potential waybill price whenever pricing inputs change
  useEffect(() => {
    const parsedWeight = Number(waybillForm.weightKg);
    const parsedHomeFee = Math.max(Number(waybillForm.homeDeliveryFee) || 0, 0);
    const parsedDiscount = Math.min(
      Math.max(Number(waybillForm.discountPercent) || 0, 0),
      40,
    );

    if (!user?.managedHubId || !parsedWeight || parsedWeight <= 0) {
      setLivePreview(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsPreviewLoading(true);
      try {
        const res = await api.post("/shipments/estimate", {
          originHubId: user.managedHubId,
          destinationHubId: waybillForm.destinationHubId || undefined,
          weightKg: parsedWeight,
          itemType: waybillForm.itemType,
          homeDeliveryFee: parsedHomeFee,
        });

        if (cancelled) return;

        const est = res.data.data;
        // Base subtotal before discount (server estimate has 0% discount)
        const rawSubtotal = Number(est.subtotalAmount ?? est.finalAmount ?? 0);
        const discountAmount = Number(
          ((rawSubtotal * parsedDiscount) / 100).toFixed(2),
        );
        const potentialFinalAmount = Number(
          (rawSubtotal - discountAmount).toFixed(2),
        );

        setLivePreview({
          estimatedDistanceKm: est.estimatedDistanceKm ?? 0,
          subtotalAmount: rawSubtotal,
          discountPercent: parsedDiscount,
          discountAmount,
          potentialFinalAmount,
        });
      } catch {
        if (!cancelled) setLivePreview(null);
      } finally {
        if (!cancelled) setIsPreviewLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    user?.managedHubId,
    waybillForm.destinationHubId,
    waybillForm.weightKg,
    waybillForm.itemType,
    waybillForm.homeDeliveryFee,
    waybillForm.discountPercent,
  ]);

  // Mutations with toast feedback
  const createWaybillMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post("/shipments", payload);
      return res.data.data;
    },
    onSuccess: (resData) => {
      queryClient.invalidateQueries({ queryKey: ["hubShipments"] });
      setReceiptShipment(resData.shipment);
      setActiveTab("shipments");
      showToast(
        "success",
        `Waybill ${resData.shipment.trackingCode} generated successfully.`,
      );
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to generate waybill.",
      );
    },
  });

  const markOfflinePaidMutation = useMutation({
    mutationFn: ({ id, paymentMethod }) =>
      api.patch(`/shipments/${id}/pay/offline`, { paymentMethod }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["hubShipments"] });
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
      queryClient.invalidateQueries({ queryKey: ["hubShipments"] });
      showToast(
        "success",
        "Linehaul driver assigned. Shipment is now in transit.",
      );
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
      queryClient.invalidateQueries({ queryKey: ["hubShipments"] });
      showToast(
        "success",
        "Arrival at destination hub confirmed. PIN sent to recipient.",
      );
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to confirm arrival.",
      );
    },
  });

  const assignLastMileMutation = useMutation({
    mutationFn: ({ id, agentId }) =>
      api.patch(`/shipments/${id}/assign-last-mile`, { agentId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hubShipments"] });
      showToast("success", "Last-mile delivery agent assigned.");
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to assign last-mile agent.",
      );
    },
  });

  const promoteToAgentMutation = useMutation({
    mutationFn: (targetUserId) =>
      api.patch(`/users/${targetUserId}/role`, {
        role: "DELIVERY_AGENT",
        vehicleTypes: ["MOTORCYCLE"],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hubUsersList"] });
      queryClient.invalidateQueries({ queryKey: ["hubAgentsDropdown"] });
      showToast("success", "User promoted to Delivery Agent.");
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.message || "Failed to promote user to agent.",
      );
    },
  });

  const isAnyActionPending =
    markOfflinePaidMutation.isPending ||
    assignLinehaulMutation.isPending ||
    arriveHubBMutation.isPending ||
    assignLastMileMutation.isPending ||
    promoteToAgentMutation.isPending;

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

  const shipments = shipmentsData?.shipments || [];
  const shipPagination = shipmentsData?.pagination;
  const agents = agentsListData?.users || [];
  const directoryUsers = usersData?.users || [];
  const userPagination = usersData?.pagination;

  const handleCreateWaybill = (e) => {
    e.preventDefault();
    createWaybillMutation.mutate({
      ...waybillForm,
      originHubId: user?.managedHubId,
      weightKg: Number(waybillForm.weightKg),
      quantity: Number(waybillForm.quantity),
      homeDeliveryFee: Number(waybillForm.homeDeliveryFee),
      discountPercent: Number(waybillForm.discountPercent),
    });
  };

  return (
    <DashboardShell
      title="Hub Operations"
      subtitle={user?.managedHub?.name || "Dispatch Point"}
      tabs={[
        { id: "shipments", label: "Hub Shipments", icon: Package },
        { id: "create-waybill", label: "Generate Waybill", icon: FilePlus2 },
        { id: "users", label: "Agents & Customers", icon: Users },
        { id: "profile", label: "My Profile", icon: User },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {/* TAB 1: HUB SHIPMENTS */}
      {activeTab === "shipments" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Hub Shipments</h2>
            <div className="flex w-full flex-wrap gap-3 sm:w-auto">
              <input
                type="text"
                placeholder="Search tracking, sender, recipient..."
                value={shipSearch}
                onChange={(e) => {
                  setShipSearch(e.target.value);
                  setShipPage(1);
                }}
                className="w-full sm:w-64"
              />
              <select
                value={shipStatus}
                onChange={(e) => {
                  setShipStatus(e.target.value);
                  setShipPage(1);
                }}
                className="w-full sm:w-52"
              >
                <option value="">All Statuses</option>
                <option value="PENDING_PAYMENT">Pending Payment</option>
                <option value="PAID_AT_ORIGIN">Paid at Origin</option>
                <option value="IN_TRANSIT_TO_HUB_B">In Transit to Hub B</option>
                <option value="ARRIVED_HUB_B">Arrived at Hub B</option>
                <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                <option value="DELIVERED">Delivered</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border-light bg-surface-light dark:border-border-dark dark:bg-card-dark">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-border-light bg-slate-50 text-xs uppercase text-slate-500 dark:border-border-dark dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Waybill</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Amount / Pay</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Hub Actions</th>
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
                      Loading hub shipments...
                    </td>
                  </tr>
                ) : (
                  shipments.map((s) => {
                    const isOriginHub = s.originHubId === user?.managedHubId;
                    const isDestHub = s.destinationHubId === user?.managedHubId;

                    return (
                      <tr key={s.id}>
                        <td className="px-4 py-3 font-mono font-bold text-brand-600 dark:text-brand-500">
                          {s.trackingCode}
                        </td>
                        <td className="px-4 py-3">
                          {s.originHub?.state} →{" "}
                          {s.destinationHub?.state || "Direct"}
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
                          {isOriginHub && s.paymentStatus === "PENDING" && (
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  requestConfirmation({
                                    title: "Confirm Cash Payment",
                                    message: `Mark waybill ${s.trackingCode} (₦${s.finalAmount?.toLocaleString()}) as PAID via CASH?`,
                                    confirmLabel: "Confirm Cash Paid",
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
                                    confirmLabel: "Confirm POS Paid",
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

                          {isOriginHub && s.status === "PAID_AT_ORIGIN" && (
                            <select
                              value=""
                              onChange={(e) => {
                                const driverId = e.target.value;
                                if (!driverId) return;
                                const driverName =
                                  agents.find((a) => a.id === driverId)?.name ||
                                  "selected driver";
                                requestConfirmation({
                                  title: "Assign Linehaul Driver",
                                  message: `Assign ${driverName} to transport waybill ${s.trackingCode} to ${s.destinationHub?.name || "destination hub"}?`,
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
                              <option value="">
                                Assign Linehaul Driver...
                              </option>
                              {agents.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.name} (
                                  {a.vehicleTypes?.join("/") || "Agent"})
                                </option>
                              ))}
                            </select>
                          )}

                          {isDestHub && s.status === "IN_TRANSIT_TO_HUB_B" && (
                            <button
                              type="button"
                              onClick={() =>
                                requestConfirmation({
                                  title: "Confirm Hub Arrival",
                                  message: `Confirm that waybill ${s.trackingCode} has arrived at ${user?.managedHub?.name || "this hub"} and send the 6-digit PIN to the recipient?`,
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

                          {isDestHub && s.status === "ARRIVED_HUB_B" && (
                            <select
                              value=""
                              onChange={(e) => {
                                const agentId = e.target.value;
                                if (!agentId) return;
                                const agentName =
                                  agents.find((a) => a.id === agentId)?.name ||
                                  "selected agent";
                                requestConfirmation({
                                  title: "Assign Last-Mile Delivery Agent",
                                  message: `Assign ${agentName} for last-mile delivery of waybill ${s.trackingCode}?`,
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
                              <option value="">Assign Delivery Agent...</option>
                              {agents.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.name} (
                                  {a.vehicleTypes?.join("/") || "Agent"})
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
                    );
                  })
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

      {/* TAB 2: GENERATE WAYBILL */}
      {activeTab === "create-waybill" && (
        <form
          onSubmit={handleCreateWaybill}
          className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-border-light bg-surface-light p-6 dark:border-border-dark dark:bg-card-dark"
        >
          <h2 className="text-lg font-bold">
            Generate New Waybill at {user?.managedHub?.name}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label>Sender Name</label>
              <input
                type="text"
                required
                value={waybillForm.senderName}
                onChange={(e) =>
                  setWaybillForm({ ...waybillForm, senderName: e.target.value })
                }
              />
            </div>
            <div>
              <label>Sender Phone</label>
              <input
                type="tel"
                required
                value={waybillForm.senderPhone}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    senderPhone: e.target.value,
                  })
                }
              />
            </div>
            <div>
              <label>Sender Email (Auto-links account)</label>
              <input
                type="email"
                required
                value={waybillForm.senderEmail}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    senderEmail: e.target.value,
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label>Recipient Name</label>
              <input
                type="text"
                required
                value={waybillForm.recipientName}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    recipientName: e.target.value,
                  })
                }
              />
            </div>
            <div>
              <label>Recipient Phone</label>
              <input
                type="tel"
                required
                value={waybillForm.recipientPhone}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    recipientPhone: e.target.value,
                  })
                }
              />
            </div>
            <div>
              <label>Recipient Email</label>
              <input
                type="email"
                required
                value={waybillForm.recipientEmail}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    recipientEmail: e.target.value,
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label>Destination Hub (Point B)</label>
              <select
                required
                value={waybillForm.destinationHubId}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    destinationHubId: e.target.value,
                  })
                }
              >
                <option value="">Select destination hub</option>
                {hubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.state})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Recipient Street Address</label>
              <input
                type="text"
                required
                value={waybillForm.recipientAddress}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    recipientAddress: e.target.value,
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label>Item Description</label>
              <input
                type="text"
                required
                value={waybillForm.itemDescription}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    itemDescription: e.target.value,
                  })
                }
              />
            </div>
            <div>
              <label>Category</label>
              <select
                value={waybillForm.itemType}
                onChange={(e) =>
                  setWaybillForm({ ...waybillForm, itemType: e.target.value })
                }
              >
                <option value="GENERAL">General</option>
                <option value="ELECTRONICS">Electronics</option>
                <option value="FRAGILE">Fragile</option>
                <option value="PERISHABLE">Perishable</option>
              </select>
            </div>
            <div>
              <label>Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={waybillForm.weightKg}
                onChange={(e) =>
                  setWaybillForm({ ...waybillForm, weightKg: e.target.value })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label>Delivery Mode</label>
              <select
                value={waybillForm.isHomeDelivery ? "true" : "false"}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    isHomeDelivery: e.target.value === "true",
                  })
                }
              >
                <option value="true">Home Delivery</option>
                <option value="false">Hub Pickup Only</option>
              </select>
            </div>
            <div>
              <label>Extra Home Delivery Fee (₦)</label>
              <input
                type="number"
                min="0"
                value={waybillForm.homeDeliveryFee}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    homeDeliveryFee: e.target.value,
                  })
                }
              />
            </div>
            <div>
              <label>Hub Discount (Up to 40%)</label>
              <select
                value={waybillForm.discountPercent}
                onChange={(e) =>
                  setWaybillForm({
                    ...waybillForm,
                    discountPercent: e.target.value,
                  })
                }
              >
                <option value="0">0% (No Discount)</option>
                <option value="10">10% Discount</option>
                <option value="20">20% Discount</option>
                <option value="30">30% Discount</option>
                <option value="40">40% Discount</option>
              </select>
            </div>
          </div>

          {/* UPDATED */}
          {/* Live Potential Price Preview Box */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 transition-colors dark:border-emerald-500/30 dark:bg-slate-800/80">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                <Calculator className="h-4 w-4" />
                <span>Potential Waybill Price Preview</span>
              </div>
              {isPreviewLoading && (
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600 dark:text-emerald-400" />
              )}
            </div>

            {livePreview ? (
              <div className="mt-3 space-y-1.5 text-xs sm:text-sm">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Estimated Distance:</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {livePreview.estimatedDistanceKm} km
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Subtotal:</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    ₦{livePreview.subtotalAmount.toLocaleString()}
                  </span>
                </div>
                {livePreview.discountPercent > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>Hub Discount ({livePreview.discountPercent}%):</span>
                    <span className="font-semibold">
                      -₦{livePreview.discountAmount.toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="flex items-baseline justify-between border-t border-emerald-200/80 pt-2 text-base font-extrabold text-slate-900 dark:border-slate-700 dark:text-white">
                  <span>Potential Final Amount:</span>
                  <span className="text-xl text-emerald-700 dark:text-emerald-400">
                    ₦{livePreview.potentialFinalAmount.toLocaleString()}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Enter a valid weight (and optional destination hub) to see live
                pricing updates.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={createWaybillMutation.isPending}
            className="rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {createWaybillMutation.isPending
              ? "Generating Waybill..."
              : "Generate Official Waybill"}
          </button>
        </form>
      )}

      {/* TAB 3: AGENTS & CUSTOMERS DIRECTORY */}
      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Delivery Agents & Customers</h2>
            <input
              type="text"
              placeholder="Filter by name..."
              value={userNameFilter}
              onChange={(e) => {
                setUserNameFilter(e.target.value);
                setUserPage(1);
              }}
              className="w-full sm:w-64"
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border-light bg-surface-light dark:border-border-dark dark:bg-card-dark">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-light bg-slate-50 text-xs uppercase text-slate-500 dark:border-border-dark dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Name (Click for Details)</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Vehicles</th>
                  <th className="px-4 py-3">Action</th>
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
                  directoryUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedUserId(u.id)}
                          className="font-semibold text-brand-600 hover:underline dark:text-brand-500"
                        >
                          {u.name}
                        </button>
                      </td>
                      <td className="px-4 py-3">{u.phone}</td>
                      <td className="px-4 py-3 text-xs font-bold">
                        {removeUnderscore(u.role)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {u.vehicleTypes?.length
                          ? u.vehicleTypes.join(", ")
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {u.role === "CUSTOMER" && (
                          <button
                            type="button"
                            onClick={() =>
                              requestConfirmation({
                                title: "Promote to Delivery Agent",
                                message: `Promote ${u.name} (${u.phone}) from CUSTOMER to DELIVERY_AGENT?`,
                                confirmLabel: "Promote to Agent",
                                onConfirm: () =>
                                  promoteToAgentMutation.mutateAsync(u.id),
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1 text-xs font-semibold text-white hover:bg-brand-700"
                          >
                            <Truck className="h-3.5 w-3.5" />
                            Make Delivery Agent
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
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
