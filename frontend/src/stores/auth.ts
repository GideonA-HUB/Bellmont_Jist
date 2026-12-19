import { create } from "zustand";
import api, { refreshAccessToken, setAccessToken } from "../api/client";
import type { SessionUser } from "../types";

type AuthState = {
  user: SessionUser | null;
  ready: boolean;
  login: (payload: { email: string; password: string; remember_me?: boolean; otp?: string }) => Promise<void>;
  logout: () => Promise<void>;
  hydrate: () => Promise<void>;
  setUser: (user: SessionUser | null) => void;
};

export const useAuth = create<AuthState>((set) => ({
  user: null,
  ready: false,
  setUser: (user) => set({ user }),
  login: async (payload) => {
    const response = await api.post("/api/v1/auth/login/", payload);
    setAccessToken(response.data.access);
    set({ user: response.data.user, ready: true });
  },
  logout: async () => {
    await api.post("/api/v1/auth/logout/", {});
    setAccessToken("");
    set({ user: null });
  },
  hydrate: async () => {
    try {
      await refreshAccessToken();
      const me = await api.get("/api/v1/auth/me/");
      set({ user: me.data, ready: true });
    } catch {
      setAccessToken("");
      set({ user: null, ready: true });
    }
  },
}));
