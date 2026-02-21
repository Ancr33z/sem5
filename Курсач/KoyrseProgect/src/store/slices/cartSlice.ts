import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { CartItem, MenuItem, Promotion } from '../../types';

interface CartState {
  items: CartItem[];
  appliedPromotion: Promotion | null;
}

const initialState: CartState = {
  items: [],
  appliedPromotion: null,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addItem: (state, action: PayloadAction<{ item: MenuItem; quantity?: number }>) => {
      const { item, quantity = 1 } = action.payload;
      const existingItem = state.items.find((ci) => ci.item.id === item.id);
      
      if (existingItem) {
        existingItem.quantity += quantity;
        existingItem.totalPrice = parseFloat(item.price) * existingItem.quantity;
      } else {
        state.items.push({
          item,
          quantity,
          totalPrice: parseFloat(item.price) * quantity,
        });
      }
    },
    removeItem: (state, action: PayloadAction<MenuItem>) => {
      const existingItem = state.items.find((ci) => ci.item.id === action.payload.id);
      if (existingItem) {
        if (existingItem.quantity > 1) {
          existingItem.quantity--;
          existingItem.totalPrice = parseFloat(existingItem.item.price) * existingItem.quantity;
        } else {
          state.items = state.items.filter((ci) => ci.item.id !== action.payload.id);
        }
      }
    },
    removeCartItem: (state, action: PayloadAction<CartItem>) => {
      state.items = state.items.filter((ci) => ci.item.id !== action.payload.item.id);
    },
    clearCart: (state) => {
      state.items = [];
      state.appliedPromotion = null;
    },
    applyPromotion: (state, action: PayloadAction<Promotion>) => {
      state.appliedPromotion = action.payload;
    },
    removePromotion: (state) => {
      state.appliedPromotion = null;
    },
  },
});

export const { addItem, removeItem, removeCartItem, clearCart, applyPromotion, removePromotion } = cartSlice.actions;
export default cartSlice.reducer;

