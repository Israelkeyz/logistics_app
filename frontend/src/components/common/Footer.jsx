// src/components/common/Footer.jsx - Public site footer (excluded from DashboardLayout)
import { Link } from "react-router-dom";
import { Package } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-border-light bg-surface-light py-10 dark:border-border-dark dark:bg-surface-dark">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Package className="h-5 w-5 text-brand-600 dark:text-brand-500" />
          <span className="font-bold text-slate-900 dark:text-white">
            NaijaDrop Logistics
          </span>
        </div>

        <div className="flex flex-wrap justify-center gap-6 text-sm text-slate-500 dark:text-slate-400">
          <Link
            to="/"
            className="hover:text-brand-600 dark:hover:text-brand-500"
          >
            Home
          </Link>
          <Link
            to="/track"
            className="hover:text-brand-600 dark:hover:text-brand-500"
          >
            Track Waybill
          </Link>
          <Link
            to="/register"
            className="hover:text-brand-600 dark:hover:text-brand-500"
          >
            Merchant Registration
          </Link>
        </div>

        <p className="text-xs text-slate-400 dark:text-slate-500">
          © {new Date().getFullYear()} NaijaDrop Nationwide Dispatch. All rights
          reserved.
        </p>
      </div>
    </footer>
  );
}
