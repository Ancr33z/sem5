import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { OrderItem } from '../../types';

interface OrdersState {
  orders: OrderItem[];
}

const initialState: OrdersState = {
  orders: [],
};

const ordersSlice = createSlice({
  name: 'orders',
  initialState,
  reducers: {
    setOrders: (state, action: PayloadAction<OrderItem[]>) => {
      state.orders = action.payload;
    },
    addOrder: (state, action: PayloadAction<OrderItem>) => {
      state.orders.unshift(action.payload);
    },
    updateOrderStatus: (state, action: PayloadAction<{ id: number; status: 'pending' | 'confirmed' | 'cancelled' }>) => {
      const order = state.orders.find((o) => o.id === action.payload.id);
      if (order) {
        order.paymentStatus = action.payload.status;
        order.statusColor = action.payload.status === 'confirmed' ? 'green' : action.payload.status === 'cancelled' ? 'red' : 'gray';
      }
    },
  },
});

export const { setOrders, addOrder, updateOrderStatus } = ordersSlice.actions;
export default ordersSlice.reducer;

