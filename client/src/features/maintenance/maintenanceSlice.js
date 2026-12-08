import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import API from '../../services/api';

export const fetchAllMaintenance = createAsyncThunk(
  'maintenance/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get('/maintenance');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const createMaintenance = createAsyncThunk(
  'maintenance/create',
  async (data, { rejectWithValue }) => {
    try {
      const response = await API.post('/maintenance', data);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const deleteMaintenance = createAsyncThunk(
  'maintenance/delete',
  async (id, { rejectWithValue }) => {
    try {
      await API.delete(`/maintenance/${id}`);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

const maintenanceSlice = createSlice({
  name: 'maintenance',
  initialState: {
    records: [],
    loading: false,
    error: null,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAllMaintenance.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAllMaintenance.fulfilled, (state, action) => {
        state.loading = false;
        state.records = action.payload;
      })
      .addCase(fetchAllMaintenance.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createMaintenance.fulfilled, (state, action) => {
        state.records.unshift(action.payload);
      })
      .addCase(deleteMaintenance.fulfilled, (state, action) => {
        state.records = state.records.filter((r) => r.id !== action.payload);
      });
  },
});

export default maintenanceSlice.reducer;
