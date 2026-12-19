import axios, { AxiosError } from "axios";
import type { ApiError } from "../types";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "",
  withCredentials: true,
});

let accessToken = "";
let refreshPromise: Promise<string> | null = null;

export function setAccessToken(token: string) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const original = error.config;
    const url = original?.url || "";
    const skipRefresh = url.includes("/auth/login") || url.includes("/auth/refresh") || url.includes("/auth/logout") || url.includes("/auth/register");
    if (error.response?.status === 401 && original && !skipRefresh && !original.headers?.["X-Retry"]) {
      try {
        const token = await refreshAccessToken();
        original.headers = original.headers ?? {};
        original.headers.Authorization = `Bearer ${token}`;
        original.headers["X-Retry"] = "1";
        return api(original);
      } catch {
        setAccessToken("");
      }
    }
    return Promise.reject(error);
  },
);

export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = api
      .post("/api/v1/auth/refresh/", {})
      .then((response) => {
        setAccessToken(response.data.access);
        return response.data.access as string;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export function apiMessage(error: unknown) {
  const axiosError = error as AxiosError<ApiError>;
  return axiosError.response?.data?.detail || "Something went wrong. Please try again.";
}

export function apiErrors(error: unknown) {
  const axiosError = error as AxiosError<ApiError>;
  return axiosError.response?.data?.errors || {};
}

export default api;
