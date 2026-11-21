// src/pages/RegisterPage.jsx
// - Public registration for Customers and E-Commerce Merchants
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { UserCheck, Store, Loader2 } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "CUSTOMER",
  });

  const { loginSuccess } = useAuth();
  const navigate = useNavigate();

  const registerMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post("/auth/register", payload);
      return res.data.data;
    },
    onSuccess: (data) => {
      loginSuccess(data.user, data.token);
      navigate("/dashboard");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    registerMutation.mutate(formData);
  };

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-lg flex-col justify-center px-4 py-12">
      <div className="rounded-2xl border border-border-light bg-surface-light p-8 shadow-sm dark:border-border-dark dark:bg-card-dark">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Create an Account
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Register as an individual sender or an e-commerce merchant
          </p>
        </div>

        {/* Account Type Selector (Customer vs Merchant) */}
        <div className="mb-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setFormData({ ...formData, role: "CUSTOMER" })}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition ${
              formData.role === "CUSTOMER"
                ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-500"
                : "border-border-light text-slate-600 dark:border-border-dark dark:text-slate-300"
            }`}
          >
            <UserCheck className="h-4 w-4" />
            Customer
          </button>

          <button
            type="button"
            onClick={() => setFormData({ ...formData, role: "MERCHANT" })}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition ${
              formData.role === "MERCHANT"
                ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-500"
                : "border-border-light text-slate-600 dark:border-border-dark dark:text-slate-300"
            }`}
          >
            <Store className="h-4 w-4" />
            Merchant
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name">
              {formData.role === "MERCHANT"
                ? "Business / Merchant Name"
                : "Full Name"}
            </label>
            <input
              id="name"
              type="text"
              required
              placeholder={
                formData.role === "MERCHANT"
                  ? "Kemi Fashion Store"
                  : "Chinedu Okafor"
              }
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                required
                placeholder="you@example.com"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
              />
            </div>

            <div>
              <label htmlFor="phone">Phone Number</label>
              <input
                id="phone"
                type="tel"
                required
                placeholder="08012345678"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
              />
            </div>
          </div>

          <div>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={formData.password}
              onChange={(e) =>
                setFormData({ ...formData, password: e.target.value })
              }
            />
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Applying as a Delivery Agent or Hub Admin? Register as a Customer
            first, and an administrator will upgrade your account role.
          </p>

          {registerMutation.isError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {registerMutation.error?.response?.data?.message ||
                "Registration failed."}
            </div>
          )}

          <button
            type="submit"
            disabled={registerMutation.isPending}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {registerMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            {registerMutation.isPending
              ? "Creating Account..."
              : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-brand-600 hover:underline dark:text-brand-500"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
