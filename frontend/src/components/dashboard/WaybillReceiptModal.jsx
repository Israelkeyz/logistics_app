// src/components/dashboard/WaybillReceiptModal.jsx
// - Printable / downloadable waybill modal
// - Allows Hub Admins to view and print/download any generated waybill receipt

import { Printer } from "lucide-react";
import Modal from "../common/Modal";

export default function WaybillReceiptModal({ shipment, onClose }) {
  if (!shipment) return null;

  return (
    <Modal
      isOpen={Boolean(shipment)}
      onClose={onClose}
      title={`Waybill Receipt — ${shipment.trackingCode}`}
    >
      <div className="space-y-4 text-sm">
        <div className="flex items-center justify-between rounded-xl bg-surface-muted p-4 dark:bg-slate-800/70">
          <div>
            <p className="text-xs text-slate-500">Tracking Number</p>
            <p className="font-mono text-lg font-bold text-brand-600 dark:text-brand-500">
              {shipment.trackingCode}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Payment Status</p>
            <span className="font-bold">{shipment.paymentStatus}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">Sender</p>
            <p className="font-semibold">{shipment.senderName}</p>
            <p className="text-xs text-slate-500">{shipment.senderPhone}</p>
            <p className="text-xs text-slate-500">{shipment.senderEmail}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">
              Recipient
            </p>
            <p className="font-semibold">{shipment.recipientName}</p>
            <p className="text-xs text-slate-500">{shipment.recipientPhone}</p>
            <p className="text-xs text-slate-500">
              {shipment.recipientAddress}
            </p>
          </div>
        </div>

        <div className="border-t border-border-light pt-3 dark:border-border-dark">
          <p className="text-xs font-bold uppercase text-slate-400">
            Route & Cargo
          </p>
          <p className="mt-1">
            <strong>From:</strong> {shipment.originHub?.name} →{" "}
            <strong>To:</strong> {shipment.destinationHub?.name || "Direct"}
          </p>
          <p>
            <strong>Item:</strong> {shipment.itemDescription} (
            {shipment.itemType}, {shipment.weightKg} kg, Qty:{" "}
            {shipment.quantity})
          </p>
          <p>
            <strong>Delivery Type:</strong>{" "}
            {shipment.isHomeDelivery ? "Home Delivery" : "Hub Pickup"}
          </p>
        </div>

        <div className="rounded-xl border border-border-light p-3.5 dark:border-border-dark">
          <div className="flex justify-between text-xs text-slate-500">
            <span>Subtotal:</span>
            <span>₦{shipment.subtotalAmount?.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-xs text-slate-500">
            <span>Hub Discount ({shipment.discountPercent}%):</span>
            <span>
              -₦
              {(
                shipment.subtotalAmount - shipment.finalAmount
              )?.toLocaleString()}
            </span>
          </div>
          <div className="mt-2 flex justify-between border-t border-border-light pt-2 text-base font-bold dark:border-border-dark">
            <span>Total Due:</span>
            <span className="text-brand-600 dark:text-brand-500">
              ₦{shipment.finalAmount?.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Printer className="h-4 w-4" />
            Print / Save as PDF
          </button>
        </div>
      </div>
    </Modal>
  );
}
