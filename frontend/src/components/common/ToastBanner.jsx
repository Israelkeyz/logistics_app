// src/components/common/ToastBanner.jsx
// - Floating feedback toast for action success or failure

// [FIXED] - Floating feedback toast with full Light & Night Mode support
import { useEffect } from "react";
import { CheckCircle2, XCircle, X } from "lucide-react";

export default function ToastBanner({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      onClose();
    }, 4500);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const isSuccess = toast.type === "success";

  return (
    <div className="fixed right-4 bottom-4 z-50 max-w-sm">
      <div
        role="status"
        className={`flex items-start gap-3 rounded-xl border p-4 text-sm shadow-xl backdrop-blur-md transition-colors ${
          isSuccess
            ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-500/40 dark:bg-slate-900 dark:text-slate-100"
            : "border-red-300 bg-red-50 text-red-950 dark:border-red-500/40 dark:bg-slate-900 dark:text-slate-100"
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
        )}
        <p className="flex-1 text-xs font-medium leading-relaxed">
          {toast.message}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="rounded p-0.5 text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
