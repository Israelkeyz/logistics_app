// src/components/dashboard/UserDetailsModal.jsx
// - Modal showing full details of a clicked user

import { useQuery } from "@tanstack/react-query";
import { Loader2, Mail, Phone, Shield, MapPin, Truck } from "lucide-react";
import Modal from "../common/Modal";
import api from "../../services/api";

export default function UserDetailsModal({ userId, onClose }) {
  const {
    data: user,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["userDetails", userId],
    queryFn: async () => {
      const res = await api.get(`/users/${userId}`);
      return res.data.data;
    },
    enabled: Boolean(userId),
  });

  return (
    <Modal
      isOpen={Boolean(userId)}
      onClose={onClose}
      title="User Full Profile Details"
    >
      {isLoading && (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
        </div>
      )}

      {isError && (
        <p className="text-sm text-red-600 dark:text-red-400">
          Unable to load full details for this user.
        </p>
      )}

      {user && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-16 w-16 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-600 text-xl font-bold text-white">
                {user.name?.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                {user.name}
              </h4>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-500">
                <Shield className="h-3 w-3" />
                {user.role}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-xl bg-surface-muted p-4 text-sm dark:bg-slate-800/70">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-slate-400" />
              <span>{user.email}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-slate-400" />
              <span>{user.phone}</span>
            </div>
            {user.managedHub && (
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-600" />
                <span>
                  Manages Hub: <strong>{user.managedHub.name}</strong> (
                  {user.managedHub.state})
                </span>
              </div>
            )}
            {user.agentHub && (
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-600" />
                <span>
                  Stationed at Hub: <strong>{user.agentHub.name}</strong>
                </span>
              </div>
            )}
            {user.vehicleTypes?.length > 0 && (
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-brand-600" />
                <span>
                  Vehicles: <strong>{user.vehicleTypes.join(", ")}</strong>
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-center text-xs">
            <div className="rounded-lg border border-border-light p-3 dark:border-border-dark">
              <span className="block text-lg font-bold text-slate-900 dark:text-white">
                {user._count?.sentShipments ?? 0}
              </span>
              <span className="text-slate-500">Sent Shipments</span>
            </div>
            <div className="rounded-lg border border-border-light p-3 dark:border-border-dark">
              <span className="block text-lg font-bold text-slate-900 dark:text-white">
                {user._count?.drivenShipments ?? 0}
              </span>
              <span className="text-slate-500">Linehaul Trips</span>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
