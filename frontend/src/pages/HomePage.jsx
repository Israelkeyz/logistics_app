// src/pages/HomePage.jsx - Landing page with hero, estimate widget, and active hubs directory
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ShieldCheck, Truck, MapPin, Store } from "lucide-react";
import EstimateCalculator from "../components/home/EstimateCalculator";
import api from "../services/api";

import heroImg from "../assets/heroLogistics.jpg";

export default function HomePage() {
  const { data: hubs = [] } = useQuery({
    queryKey: ["dispatchHubs"],
    queryFn: async () => {
      const res = await api.get("/hubs");
      return res.data.data;
    },
  });

  return (
    <div>
      {/* Hero Section */}
      <section className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
        {/* Hero Image */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url(${heroImg})`, // ← change this URL
          }}
        />
        {/* Gradient Overlay (keeps the dark brand look) */}
        {/* <div className="absolute inset-0 bg-gradient-to-br from-brand-950/90 via-brand-900/85 to-ink-950/90" /> */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-white via-white/96 to-brand-50 transition-colors duration-300 dark:from-slate-950/92 dark:via-slate-900/82 dark:to-slate-900/98"
        />
        <div className="relative grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-100 px-3.5 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-500">
              Nationwide Dispatch Across Nigeria
            </span>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Fast, PIN-Verified Cargo & Parcel Delivery.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              Ship from any of our city dispatch points to pickup hubs or right
              to your recipient&apos;s doorstep, backed by real-time waybill
              tracking and recipient-only 6-digit delivery codes.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/track"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-brand-600 dark:hover:bg-brand-700"
              >
                Track a Waybill
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-border-light bg-surface-light px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-border-dark dark:bg-card-dark dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <Store className="h-4 w-4 text-brand-600 dark:text-brand-500" />
                Register as Merchant
              </Link>
            </div>

            {/* Key Value Props */}
            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600 dark:text-brand-500" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    6-Digit Release PIN
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No parcel is marked delivered until the recipient shares
                    their unique release code.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Truck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600 dark:text-brand-500" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Hub Pickup or Doorstep
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Collect at the destination hub or coordinate last-mile
                    delivery with our dispatched agent.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Cost Estimator */}
          <div className="lg:col-span-6">
            <EstimateCalculator />
          </div>
        </div>
      </section>

      {/* Active Dispatch Hubs Section */}
      <section className="border-t border-border-light bg-surface-light py-14 dark:border-border-dark dark:bg-card-dark/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Active Dispatch Points (DPs)
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Drop off packages at any of our verified city terminals
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {hubs.map((hub) => (
              <div
                key={hub.id}
                className="rounded-xl border border-border-light bg-surface-muted p-5 dark:border-border-dark dark:bg-card-dark"
              >
                <div className="flex items-center gap-2 text-brand-600 dark:text-brand-500">
                  <MapPin className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    {hub.state}
                  </span>
                </div>
                <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
                  {hub.name}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {hub.address}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
