// services/email.service.js - Transactional email sender using Brevo API
import "dotenv/config";
import axios from "axios";

/**
 * Low-level helper to send an email via Brevo's transactional email endpoint.
 * Gracefully skips and logs if BREVO_API_KEY is missing during early testing.
 */
const sendBrevoEmail = async ({ toEmail, toName, subject, htmlContent }) => {
  // Guard against missing recipient or unconfigured API key
  if (!toEmail) return;

  if (
    !process.env.BREVO_API_KEY ||
    process.env.BREVO_API_KEY.includes("your_brevo_api_key")
  ) {
    console.log(
      `📧 [Email Mock - Brevo key not set] To: ${toEmail} | Subject: ${subject}`,
    );
    return;
  }

  try {
    await axios.post(
      "https://api.brevo.com/v3/smtp/email",
      {
        sender: {
          name: process.env.BREVO_SENDER_NAME || "Logistics Service",
          email: process.env.BREVO_SENDER_EMAIL || "no-reply@example.com",
        },
        to: [
          {
            email: toEmail,
            name: toName || toEmail,
          },
        ],
        subject,
        htmlContent,
      },
      {
        headers: {
          "api-key": process.env.BREVO_API_KEY,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      },
    );
    console.log(
      `📧 Email sent successfully via Brevo to ${toEmail}: "${subject}"`,
    );
  } catch (err) {
    // Log email error without failing primary transaction flow
    console.error(
      "❌ Brevo email dispatch failed:",
      err.response?.data || err.message,
    );
  }
};

/**
 * Notify sender and recipient when payment is confirmed and shipment becomes valid.
 */
export const sendPaymentConfirmedEmails = async (shipment) => {
  // 1. Email to Sender
  await sendBrevoEmail({
    toEmail: shipment.senderEmail,
    toName: shipment.senderName,
    subject: `Payment Confirmed - Waybill ${shipment.trackingCode}`,
    htmlContent: `
      <h2>Payment Confirmed</h2>
      <p>Hello ${shipment.senderName},</p>
      <p>Your payment of <strong>₦${shipment.finalAmount.toLocaleString()}</strong> has been confirmed for tracking code <strong>${shipment.trackingCode}</strong>.</p>
      <p>Your shipment is now valid and queued for dispatch from <strong>${shipment.originHub?.name || "Origin Hub"}</strong>.</p>
    `,
  });

  // 2. Email to Recipient (inform them a package is on the way)
  await sendBrevoEmail({
    toEmail: shipment.recipientEmail,
    toName: shipment.recipientName,
    subject: `Shipment Incoming - Tracking Code ${shipment.trackingCode}`,
    htmlContent: `
      <h2>A Package Is On Its Way to You</h2>
      <p>Hello ${shipment.recipientName},</p>
      <p><strong>${shipment.senderName}</strong> has initiated a shipment (<strong>${shipment.itemDescription}</strong>) with tracking code <strong>${shipment.trackingCode}</strong>.</p>
      <p>We will notify you again once it arrives at the destination hub/pickup point.</p>
    `,
  });
};

/**
 * Notify recipient when shipment arrives at Point B (destination hub) and provide
 * the 6-digit deliveryCode required to confirm handover with the delivery agent.
 */
export const sendArrivedAtDestinationEmails = async (shipment) => {
  const deliveryModeText = shipment.isHomeDelivery
    ? `Home delivery to: <strong>${shipment.recipientAddress}</strong>`
    : `Pickup at destination hub: <strong>${shipment.destinationHub?.name || "Destination Dispatch Point"}</strong>`;

  await sendBrevoEmail({
    toEmail: shipment.recipientEmail,
    toName: shipment.recipientName,
    subject: `Package Arrived - Delivery PIN for ${shipment.trackingCode}`,
    htmlContent: `
      <h2>Your Package Has Arrived at the Destination Hub</h2>
      <p>Hello ${shipment.recipientName},</p>
      <p>Your shipment (<strong>${shipment.trackingCode}</strong>) has arrived at <strong>${shipment.destinationHub?.name || "the destination hub"}</strong>.</p>
      <p>${deliveryModeText}</p>
      <p><strong>Your Delivery Release Code:</strong> <span style="font-size: 20px; letter-spacing: 3px;">${shipment.deliveryCode}</span></p>
      <p><em>Important:</em> Share this 6-digit code <strong>only</strong> with the delivery agent/hub staff when you physically receive your item.</p>
    `,
  });
};

/**
 * Notify sender and recipient once deliveryCode is verified and item is marked DELIVERED.
 */
export const sendDeliveryCompletedEmails = async (shipment) => {
  await sendBrevoEmail({
    toEmail: shipment.senderEmail,
    toName: shipment.senderName,
    subject: `Delivered - Waybill ${shipment.trackingCode}`,
    htmlContent: `
      <h2>Shipment Delivered</h2>
      <p>Hello ${shipment.senderName},</p>
      <p>Your shipment <strong>${shipment.trackingCode}</strong> has been successfully delivered to <strong>${shipment.recipientName}</strong>.</p>
    `,
  });

  await sendBrevoEmail({
    toEmail: shipment.recipientEmail,
    toName: shipment.recipientName,
    subject: `Delivery Confirmed - ${shipment.trackingCode}`,
    htmlContent: `
      <h2>Delivery Confirmed</h2>
      <p>Hello ${shipment.recipientName},</p>
      <p>Thank you for confirming receipt of shipment <strong>${shipment.trackingCode}</strong>.</p>
    `,
  });
};
