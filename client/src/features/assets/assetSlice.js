import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import API from '../../services/api';

export const fetchAssets = createAsyncThunk(
  'assets/fetchAll',
  async (params = {}, { rejectWithValue }) => {
    try {
      const query = new URLSearchParams(params).toString();
      const response = await API.get(`/assets${query ? `?${query}` : ''}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const fetchAssetById = createAsyncThunk(
  'assets/fetchById',
  async (id, { rejectWithValue }) => {
    try {
      const response = await API.get(`/assets/${id}`);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const createAsset = createAsyncThunk(
  'assets/create',
  async (assetData, { rejectWithValue }) => {
    try {
      const response = await API.post('/assets', assetData);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const updateAsset = createAsyncThunk(
  'assets/update',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await API.put(`/assets/${id}`, data);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const deleteAsset = createAsyncThunk(
  'assets/delete',
  async (id, { rejectWithValue }) => {
    try {
      await API.delete(`/assets/${id}`);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const fetchAssetMeta = createAsyncThunk(
  'assets/fetchMeta',
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get('/assets/meta');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const fetchAssetPreview = createAsyncThunk(
  'assets/fetchPreview',
  async ({ company, category }, { rejectWithValue }) => {
    try {
      const query = new URLSearchParams({ company: company || '', category: category || '' }).toString();
      const response = await API.get(`/assets/preview?${query}`);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const assignAsset = createAsyncThunk(
  'assets/assign',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await API.post(`/assets/${id}/assign`, data);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const returnAsset = createAsyncThunk(
  'assets/return',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await API.post(`/assets/${id}/return`, data);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const exportAssets = createAsyncThunk(
  'assets/export',
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get('/assets/export');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

const assetSlice = createSlice({
  name: 'assets',
  initialState: {
    assets: [],
    selectedAsset: null,
    meta: null,
    pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
    filters: { search: '', categoryId: '', locationId: '', status: '' },
    loading: false,
    error: null,
  },
  reducers: {
    setFilters: (state, action) => {
      state.filters = { ...state.filters, ...action.payload };
    },
    clearSelected: (state) => {
      state.selectedAsset = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAssetMeta.fulfilled, (state, action) => {
        state.meta = action.payload;
      })
      .addCase(fetchAssets.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAssets.fulfilled, (state, action) => {
        state.loading = false;
        state.assets = action.payload.data;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchAssets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchAssetById.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAssetById.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedAsset = action.payload;
      })
      .addCase(fetchAssetById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createAsset.fulfilled, (state, action) => {
        state.assets.unshift(action.payload);
      })
      .addCase(updateAsset.fulfilled, (state, action) => {
        const idx = state.assets.findIndex((a) => a.id === action.payload.id);
        if (idx !== -1) state.assets[idx] = action.payload;
        if (state.selectedAsset?.id === action.payload.id) {
          state.selectedAsset = action.payload;
        }
      })
      .addCase(deleteAsset.fulfilled, (state, action) => {
        state.assets = state.assets.filter((a) => a.id !== action.payload);
      })
      .addCase(assignAsset.fulfilled, (state, action) => {
        const idx = state.assets.findIndex((a) => a.id === action.payload.id);
        if (idx !== -1) state.assets[idx] = action.payload;
        if (state.selectedAsset?.id === action.payload.id) {
          state.selectedAsset = action.payload;
        }
      })
      .addCase(returnAsset.fulfilled, (state, action) => {
        const idx = state.assets.findIndex((a) => a.id === action.payload.id);
        if (idx !== -1) state.assets[idx] = action.payload;
        if (state.selectedAsset?.id === action.payload.id) {
          state.selectedAsset = action.payload;
        }
      });
  },
});

export const { setFilters, clearSelected } = assetSlice.actions;
export default assetSlice.reducer;
