// src/components/home/EstimateCalculator.jsx - Interactive shipping cost estimator powered by TanStack Query
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Calculator, Info, Loader2 } from "lucide-react";
import api from "../../services/api";

export default function EstimateCalculator() {
  const [formData, setFormData] = useState({
    originHubId: "",
    destinationHubId: "",
    weightKg: "2.5",
    itemType: "GENERAL",
    isHomeDelivery: true,
  });

  // Fetch active Dispatch Points from backend
  const { data: hubs = [], isLoading: hubsLoading } = useQuery({
    queryKey: ["dispatchHubs"],
    queryFn: async () => {
      const res = await api.get("/hubs");
      return res.data.data;
    },
  });

  // Mutation to request temporary cost estimate
  const estimateMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post("/shipments/estimate", payload);
      return res.data.data;
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.originHubId || !formData.destinationHubId) return;

    estimateMutation.mutate({
      originHubId: formData.originHubId,
      destinationHubId: formData.destinationHubId,
      weightKg: Number(formData.weightKg),
      itemType: formData.itemType,
      homeDeliveryFee: 0, // Optional last-mile fee is set at the hub
    });
  };

  const result = estimateMutation.data;

  return (
    <div className="rounded-2xl border border-border-light bg-surface-light p-6 shadow-lg dark:border-border-dark dark:bg-card-dark sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-500">
          <Calculator className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Instant Shipping Estimator
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Get a quick cost preview before visiting a dispatch point
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="originHub">Origin Dispatch Hub (Point A)</label>
            <select
              id="originHub"
              required
              disabled={hubsLoading}
              value={formData.originHubId}
              onChange={(e) =>
                setFormData({ ...formData, originHubId: e.target.value })
              }
            >
              <option value="">
                {hubsLoading ? "Loading hubs..." : "Select origin hub"}
              </option>
              {hubs.map((hub) => (
                <option key={hub.id} value={hub.id}>
                  {hub.name} ({hub.state})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="destinationHub">
              Nearest Destination Hub (Point B)
            </label>
            <select
              id="destinationHub"
              required
              disabled={hubsLoading}
              value={formData.destinationHubId}
              onChange={(e) =>
                setFormData({ ...formData, destinationHubId: e.target.value })
              }
            >
              <option value="">
                {hubsLoading ? "Loading hubs..." : "Select destination hub"}
              </option>
              {hubs.map((hub) => (
                <option key={hub.id} value={hub.id}>
                  {hub.name} ({hub.state})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="weightKg">Estimated Weight (kg)</label>
            <input
              id="weightKg"
              type="number"
              step="0.1"
              min="0.1"
              required
              value={formData.weightKg}
              onChange={(e) =>
                setFormData({ ...formData, weightKg: e.target.value })
              }
            />
          </div>

          <div>
            <label htmlFor="itemType">Package Category</label>
            <select
              id="itemType"
              value={formData.itemType}
              onChange={(e) =>
                setFormData({ ...formData, itemType: e.target.value })
              }
            >
              <option value="GENERAL">General Goods</option>
              <option value="ELECTRONICS">Electronics</option>
              <option value="FRAGILE">Fragile Items</option>
              <option value="PERISHABLE">Perishables</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={estimateMutation.isPending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
        >
          {estimateMutation.isPending && (
            <Loader2 className="h-4 w-4 animate-spin" />
          )}
          {estimateMutation.isPending
            ? "Calculating..."
            : "Calculate Shipping Estimate"}
        </button>
      </form>

      {/* Error Message */}
      {estimateMutation.isError && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {estimateMutation.error?.response?.data?.message ||
            "Could not generate estimate."}
        </div>
      )}

      {/* Estimate Breakdown Card */}
      {result && (
        <div className="mt-6 rounded-xl border border-brand-500/30 bg-brand-50/60 p-4 dark:bg-brand-900/20">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Estimated Total:
            </span>
            <span className="text-2xl font-extrabold text-brand-700 dark:text-brand-500">
              ₦{result.finalAmount?.toLocaleString()}
            </span>
          </div>

          <div className="mt-3 space-y-1 border-t border-slate-200 pt-2.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
            <div className="flex justify-between">
              <span>Hub-to-Hub Distance:</span>
              <span className="font-medium">
                {result.estimatedDistanceKm} km
              </span>
            </div>
            <div className="flex justify-between">
              <span>Estimate Reference:</span>
              <span className="font-mono font-medium">{result.estimateId}</span>
            </div>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-lg bg-white/80 p-2.5 text-xs text-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-500" />
            <p>
              Final price is confirmed after physical weighing at the Dispatch
              Point. <strong>Hub discounts up to 40%</strong> (10%–40%) may be
              applied by the Hub Admin at check-in.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
