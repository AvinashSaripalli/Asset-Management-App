import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import API from '../../services/api';

export const fetchMyRequests = createAsyncThunk(
  'requests/fetchMy',
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get('/requests/my');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const fetchApprovalQueue = createAsyncThunk(
  'requests/fetchApprovals',
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get('/requests/approvals');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const fetchRequestById = createAsyncThunk(
  'requests/fetchById',
  async (id, { rejectWithValue }) => {
    try {
      const response = await API.get(`/requests/${id}`);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const createAssetRequest = createAsyncThunk(
  'requests/create',
  async (data, { rejectWithValue }) => {
    try {
      const response = await API.post('/requests', data);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const processRequestAction = createAsyncThunk(
  'requests/processAction',
  async ({ id, action, payload = {} }, { rejectWithValue }) => {
    try {
      const response = await API.post(`/requests/${id}/action`, { action, ...payload });
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

const requestSlice = createSlice({
  name: 'requests',
  initialState: {
    myRequests: [],
    approvals: [],
    current: null,
    statuses: null,
    loading: false,
    actionLoading: false,
    error: null,
  },
  reducers: {
    clearCurrent: (state) => {
      state.current = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyRequests.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchMyRequests.fulfilled, (state, action) => {
        state.loading = false;
        state.myRequests = action.payload;
      })
      .addCase(fetchMyRequests.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchApprovalQueue.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchApprovalQueue.fulfilled, (state, action) => {
        state.loading = false;
        state.approvals = action.payload;
      })
      .addCase(fetchApprovalQueue.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchRequestById.fulfilled, (state, action) => {
        state.current = action.payload;
      })
      .addCase(createAssetRequest.fulfilled, (state, action) => {
        state.myRequests.unshift(action.payload);
      })
      .addCase(processRequestAction.pending, (state) => {
        state.actionLoading = true;
      })
      .addCase(processRequestAction.fulfilled, (state, action) => {
        state.actionLoading = false;
        const updated = action.payload;
        state.myRequests = state.myRequests.map((r) => (r.id === updated.id ? updated : r));
        state.approvals = state.approvals.filter((r) => r.id !== updated.id);
        if (state.current?.id === updated.id) state.current = updated;
      })
      .addCase(processRequestAction.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      });
  },
});

export const { clearCurrent } = requestSlice.actions;
export default requestSlice.reducer;
