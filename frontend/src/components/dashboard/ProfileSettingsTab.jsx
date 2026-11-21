// src/components/dashboard/ProfileSettingsTab.jsx
// - Shared profile, Cloudinary avatar & agent vehicle editor

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Camera, Save, Loader2, ShieldAlert } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { removeUnderscore } from "../../utils/format";

const ALL_VEHICLES = ["MOTORCYCLE", "VAN", "CAR", "TRUCK"];

export default function ProfileSettingsTab() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [vehicleTypes, setVehicleTypes] = useState(user?.vehicleTypes || []);
  const [statusMessage, setStatusMessage] = useState("");

  // Profile info mutation (PATCH /api/users/profile)
  const profileMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.patch("/users/profile", payload);
      return res.data.data;
    },
    onSuccess: (updatedUser) => {
      setUser((prev) => ({ ...prev, ...updatedUser }));
      setStatusMessage("Profile updated successfully!");
    },
  });

  // Cloudinary avatar upload mutation (PATCH /api/users/avatar)
  const avatarMutation = useMutation({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append("avatar", file);
      const res = await api.patch("/users/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      setUser((prev) => ({ ...prev, avatarUrl: data.avatarUrl }));
      setStatusMessage("Avatar uploaded to Cloudinary!");
    },
  });

  const handleToggleVehicle = (vehicle) => {
    setVehicleTypes((prev) =>
      prev.includes(vehicle)
        ? prev.filter((v) => v !== vehicle)
        : [...prev, vehicle],
    );
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    setStatusMessage("");
    profileMutation.mutate({
      name,
      phone,
      ...(user?.role === "DELIVERY_AGENT" && { vehicleTypes }),
    });
  };

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-border-light bg-surface-light p-6 shadow-xs dark:border-border-dark dark:bg-card-dark">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
        Account & Profile Settings
      </h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Update your personal details and profile photo
      </p>

      {/* Avatar Upload Section */}
      <div className="mt-6 flex items-center gap-4 border-b border-border-light pb-6 dark:border-border-dark">
        <div className="relative">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="h-20 w-20 rounded-full object-cover ring-2 ring-brand-500"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-600 text-2xl font-bold text-white">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
          )}

          <label
            htmlFor="avatarUpload"
            className="absolute right-0 bottom-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-slate-900 text-white shadow-md transition hover:bg-brand-600"
            title="Upload new avatar"
          >
            {avatarMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
          </label>
          <input
            id="avatarUpload"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            disabled={avatarMutation.isPending}
            onChange={(e) => {
              if (e.target.files?.[0]) avatarMutation.mutate(e.target.files[0]);
            }}
          />
        </div>

        <div>
          <p className="font-semibold text-slate-900 dark:text-white">
            {user?.name}
          </p>
          <p className="text-xs text-slate-500">{user?.email}</p>
          <span className="mt-1.5 inline-block rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-500">
            Role: {removeUnderscore(user?.role)}
          </span>
        </div>
      </div>

      {/* Read-Only Role / Assigned Hub Notice */}
      <div className="mt-4 flex items-center gap-2 rounded-lg bg-slate-100 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <ShieldAlert className="h-4 w-4 shrink-0 text-accent-500" />
        <span>
          Account roles and dispatch hub assignments are locked and managed
          solely by administrators.
          {user?.managedHub && ` Assigned Hub: ${user.managedHub.name}.`}
        </span>
      </div>

      {/* Editable Form */}
      <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
        <div>
          <label htmlFor="profileName">Full / Business Name</label>
          <input
            id="profileName"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="profilePhone">Telephone Number</label>
          <input
            id="profilePhone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        {/* Delivery Agent Available Vehicles */}
        {user?.role === "DELIVERY_AGENT" && (
          <div>
            <label>Available Means of Transportation</label>
            <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {ALL_VEHICLES.map((veh) => {
                const selected = vehicleTypes.includes(veh);
                return (
                  <button
                    key={veh}
                    type="button"
                    onClick={() => handleToggleVehicle(veh)}
                    className={`rounded-lg border py-2 text-xs font-semibold transition ${
                      selected
                        ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-500"
                        : "border-border-light text-slate-600 dark:border-border-dark dark:text-slate-300"
                    }`}
                  >
                    {veh}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {(profileMutation.isError || avatarMutation.isError) && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {profileMutation.error?.response?.data?.message ||
              avatarMutation.error?.response?.data?.message ||
              "Failed to update profile."}
          </div>
        )}

        {statusMessage && (
          <div className="rounded-lg border border-brand-500/40 bg-brand-50 p-3 text-xs font-medium text-brand-700 dark:bg-brand-900/20 dark:text-brand-500">
            {statusMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={profileMutation.isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
        >
          {profileMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Changes
        </button>
      </form>
    </div>
  );
}
