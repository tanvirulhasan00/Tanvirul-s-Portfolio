import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

interface UIState {
  theme: "light" | "dark";
  mobileNavOpen: boolean;
  toasts: Array<{
    id: string;
    title: string;
    description?: string;
    variant?: "default" | "destructive" | "success";
  }>;
}

const initialState: UIState = {
  theme: "light",
  mobileNavOpen: false,
  toasts: [],
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === "light" ? "dark" : "light";
    },
    setTheme(state, action: PayloadAction<"light" | "dark">) {
      state.theme = action.payload;
    },
    toggleMobileNav(state) {
      state.mobileNavOpen = !state.mobileNavOpen;
    },
    setMobileNav(state, action: PayloadAction<boolean>) {
      state.mobileNavOpen = action.payload;
    },
    addToast(
      state,
      action: PayloadAction<{
        id: string;
        title: string;
        description?: string;
        variant?: "default" | "destructive" | "success";
      }>
    ) {
      state.toasts.push(action.payload);
    },
    removeToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
    clearToasts(state) {
      state.toasts = [];
    },
  },
});

export const {
  toggleTheme,
  setTheme,
  toggleMobileNav,
  setMobileNav,
  addToast,
  removeToast,
  clearToasts,
} = uiSlice.actions;
export default uiSlice.reducer;