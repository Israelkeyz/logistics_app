// src/services/api.js - Centralized Axios client with JWT interceptor
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach JWT token from localStorage to outgoing requests if available
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("logistics_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

export default api;
6;
