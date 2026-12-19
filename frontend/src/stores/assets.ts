import { create } from "zustand";
import api from "../api/client";
import type { SiteAsset } from "../types";

type AssetState = {
  assets: Record<string, SiteAsset>;
  load: () => Promise<void>;
};

export const useAssets = create<AssetState>((set) => ({
  assets: {},
  load: async () => {
    try {
      const response = await api.get("/api/v1/site-assets/");
      set({ assets: response.data.assets || {} });
    } catch {
      set({ assets: {} });
    }
  },
}));
