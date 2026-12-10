import { create } from "zustand";
import { createRef } from "react";
import { Location } from "@/types/locate";
import { Organizer } from "@/types/organizer";

export interface AppState {
  domLoaded: boolean;
  setDomLoaded: () => void;
  installPromptBannerRef: any;
  getFuegoBannerRef: any;
  organizers: Organizer[],
  setOrganizers: (organizer: Organizer[]) => void
  organizerLoaded: boolean,
  setOrganizerLoaded: () => void;
  /** 場地清單：從資料庫（contents / locations）載入，_app 啟動時抓一次 */
  locations: Location[],
  setLocations: (locations: Location[]) => void
}

export const useAppState = create<AppState>(set => ({
  domLoaded: false,
  setDomLoaded: () => set(() => ({ domLoaded: true })),
  installPromptBannerRef: createRef(),
  getFuegoBannerRef: createRef(),
  organizers: [],
  setOrganizers: (organizers: Organizer[]) => set(() => ({ organizers })),
  organizerLoaded: false,
  setOrganizerLoaded: () => set(() => ({ organizerLoaded: true })),
  locations: [],
  setLocations: (locations: Location[]) => set(() => ({ locations })),
}));
