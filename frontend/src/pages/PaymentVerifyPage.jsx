// Handles Paystack return redirects (/payment/verify?reference=...):
// src/pages/PaymentVerifyPage.jsx
// - Verifies Paystack payment reference on redirect

import { useSearchParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import api from "../services/api";

export default function PaymentVerifyPage() {
  const [searchParams] = useSearchParams();
  const reference = searchParams.get("reference") || searchParams.get("trxref");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["verifyPaystack", reference],
    queryFn: async () => {
      const res = await api.get(
        `/shipments/pay/verify/${encodeURIComponent(reference)}`,
      );
      return res.data.data;
    },
    enabled: Boolean(reference),
    retry: false,
  });

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="w-full rounded-2xl border border-border-light bg-surface-light p-8 shadow-sm dark:border-border-dark dark:bg-card-dark">
        {!reference && (
          <>
            <XCircle className="mx-auto h-12 w-12 text-red-500" />
            <h1 className="mt-4 text-xl font-bold">
              Missing Payment Reference
            </h1>
            <Link
              to="/dashboard"
              className="mt-6 inline-block rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Return to Dashboard
            </Link>
          </>
        )}

        {reference && isLoading && (
          <>
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-brand-600" />
            <h1 className="mt-4 text-xl font-bold">
              Verifying Your Payment...
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Confirming transaction with Paystack
            </p>
          </>
        )}

        {data && (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-brand-600" />
            <h1 className="mt-4 text-xl font-bold">Payment Confirmed!</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Waybill{" "}
              <span className="font-mono font-bold">{data.trackingCode}</span>{" "}
              is now valid and ready for dispatch.
            </p>
            <Link
              to="/dashboard"
              className="mt-6 inline-block rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Go to Dashboard
            </Link>
          </>
        )}

        {isError && (
          <>
            <XCircle className="mx-auto h-12 w-12 text-red-500" />
            <h1 className="mt-4 text-xl font-bold">Verification Failed</h1>
            <p className="mt-2 text-sm text-red-600 dark:text-red-400">
              {error?.response?.data?.message || "Could not verify payment."}
            </p>
            <Link
              to="/dashboard"
              className="mt-6 inline-block rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Back to Dashboard
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
