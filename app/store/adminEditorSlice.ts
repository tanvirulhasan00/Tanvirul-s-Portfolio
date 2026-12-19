import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

interface AdminEditorState {
  draft: Record<string, unknown>;
  isDirty: boolean;
  currentEditId: string | null;
}

const initialState: AdminEditorState = {
  draft: {},
  isDirty: false,
  currentEditId: null,
};

const adminEditorSlice = createSlice({
  name: "adminEditor",
  initialState,
  reducers: {
    setDraft(state, action: PayloadAction<Record<string, unknown>>) {
      state.draft = action.payload;
      state.isDirty = true;
    },
    updateDraftField(state, action: PayloadAction<{ key: string; value: unknown }>) {
      state.draft[action.payload.key] = action.payload.value;
      state.isDirty = true;
    },
    setCurrentEditId(state, action: PayloadAction<string | null>) {
      state.currentEditId = action.payload;
    },
    clearDirty(state) {
      state.isDirty = false;
    },
    resetEditor(state) {
      state.draft = {};
      state.isDirty = false;
      state.currentEditId = null;
    },
  },
});

export const {
  setDraft,
  updateDraftField,
  setCurrentEditId,
  clearDirty,
  resetEditor,
} = adminEditorSlice.actions;
export default adminEditorSlice.reducer;