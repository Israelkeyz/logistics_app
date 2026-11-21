// src/pages/dashboard/AgentDashboard.jsx
// - Delivery Agent tasks & 6-digit PIN delivery verification

// - Agent dashboard with fixed sidebar & scrollable content
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Truck,
  KeyRound,
  User,
  Phone,
  MapPin,
  CheckCircle2,
} from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import ProfileSettingsTab from "../../components/dashboard/ProfileSettingsTab";
import DashboardShell from "../../components/dashboard/DashboardShell";

export default function AgentDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("tasks");
  const [pinInputs, setPinInputs] = useState({});
  const [feedback, setFeedback] = useState({});

  // Fetch shipments assigned to this delivery agent
  const { data, isLoading } = useQuery({
    queryKey: ["agentShipments"],
    queryFn: async () => {
      const res = await api.get("/shipments", { params: { limit: 50 } });
      return res.data.data;
    },
  });

  // Verify recipient's 6-digit release PIN
  const verifyPinMutation = useMutation({
    mutationFn: async ({ shipmentId, deliveryCode }) => {
      const res = await api.post(`/shipments/${shipmentId}/verify-delivery`, {
        deliveryCode,
      });
      return res.data;
    },
    onSuccess: (resData, variables) => {
      setFeedback((prev) => ({
        ...prev,
        [variables.shipmentId]: { type: "success", text: resData.message },
      }));
      queryClient.invalidateQueries({ queryKey: ["agentShipments"] });
    },
    onError: (err, variables) => {
      setFeedback((prev) => ({
        ...prev,
        [variables.shipmentId]: {
          type: "error",
          text: err.response?.data?.message || "Invalid delivery code",
        },
      }));
    },
  });

  const shipments = data?.shipments || [];

  return (
    <DashboardShell
      title="Delivery Agent"
      subtitle="Linehaul & PIN handovers"
      tabs={[
        { id: "tasks", label: `Deliveries (${shipments.length})`, icon: Truck },
        { id: "profile", label: "Profile & Vehicles", icon: User },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {activeTab === "tasks" && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold">Assigned Deliveries</h2>

          {isLoading ? (
            <p className="text-sm text-slate-500">Loading assigned tasks...</p>
          ) : shipments.length === 0 ? (
            <div className="rounded-2xl border border-border-light bg-surface-light p-10 text-center text-sm text-slate-500 dark:border-border-dark dark:bg-card-dark">
              No deliveries currently assigned to you.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {shipments.map((s) => {
                const isLastMileAssignee = s.lastMileAgentId === user?.id;
                const msg = feedback[s.id];

                return (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-border-light bg-surface-light p-5 shadow-xs dark:border-border-dark dark:bg-card-dark"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-base font-bold text-brand-600 dark:text-brand-500">
                        {s.trackingCode}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold dark:bg-slate-800">
                        {s.status.replaceAll("_", " ")}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-semibold">
                      {s.itemDescription} ({s.weightKg} kg)
                    </p>
                    <p className="text-xs text-slate-500">
                      Route: {s.originHub?.name} →{" "}
                      {s.destinationHub?.name || "Direct"}
                    </p>

                    {isLastMileAssignee ? (
                      <div className="mt-4 space-y-1.5 rounded-xl bg-surface-muted p-3.5 text-xs dark:bg-slate-800/70">
                        <p className="font-bold text-slate-800 dark:text-slate-100">
                          Recipient: {s.recipientName}
                        </p>
                        {s.recipientPhone && (
                          <p className="flex items-center gap-1.5 text-brand-600 dark:text-brand-500">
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
                              ? `Home Delivery: ${s.recipientAddress}`
                              : "Pickup at Destination Hub"}
                          </span>
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 rounded-lg bg-slate-100 p-2.5 text-xs text-slate-500 dark:bg-slate-800">
                        Linehaul Transit Task: Deliver package to{" "}
                        <strong>{s.destinationHub?.name}</strong>.
                      </p>
                    )}

                    {isLastMileAssignee && s.status !== "DELIVERED" && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          verifyPinMutation.mutate({
                            shipmentId: s.id,
                            deliveryCode: pinInputs[s.id] || "",
                          });
                        }}
                        className="mt-4 flex gap-2"
                      >
                        <input
                          type="text"
                          maxLength={6}
                          required
                          placeholder="Enter 6-digit recipient PIN"
                          value={pinInputs[s.id] || ""}
                          onChange={(e) =>
                            setPinInputs((prev) => ({
                              ...prev,
                              [s.id]: e.target.value,
                            }))
                          }
                          className="font-mono tracking-widest"
                        />
                        <button
                          type="submit"
                          disabled={verifyPinMutation.isPending}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Confirm
                        </button>
                      </form>
                    )}

                    {s.status === "DELIVERED" && (
                      <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-brand-600 dark:text-brand-500">
                        <CheckCircle2 className="h-4 w-4" />
                        Delivered & Verified
                      </div>
                    )}

                    {msg && (
                      <p
                        className={`mt-2 text-xs font-medium ${
                          msg.type === "success"
                            ? "text-brand-600"
                            : "text-red-500"
                        }`}
                      >
                        {msg.text}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "profile" && <ProfileSettingsTab />}
    </DashboardShell>
  );
}
