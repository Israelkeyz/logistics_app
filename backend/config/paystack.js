// config/paystack.js - Configured Axios instance for Paystack API requests
import "dotenv/config";
import axios from "axios";

// Create a pre-configured HTTP client for Paystack
const paystackClient = axios.create({
  baseURL: "https://api.paystack.co",
  headers: {
    Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
    "Content-Type": "application/json",
  },
});

export default paystackClient;
