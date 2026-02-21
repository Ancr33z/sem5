import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Promotion } from '../../types';

interface PromotionsState {
  promotions: Promotion[];
}

const initialState: PromotionsState = {
  promotions: [],
};

const promotionsSlice = createSlice({
  name: 'promotions',
  initialState,
  reducers: {
    setPromotions: (state, action: PayloadAction<Promotion[]>) => {
      state.promotions = action.payload;
    },
    addPromotion: (state, action: PayloadAction<Promotion>) => {
      state.promotions.push(action.payload);
    },
    updatePromotion: (state, action: PayloadAction<Promotion>) => {
      const index = state.promotions.findIndex((p) => p.id === action.payload.id);
      if (index !== -1) {
        state.promotions[index] = action.payload;
      }
    },
  },
});

export const { setPromotions, addPromotion, updatePromotion } = promotionsSlice.actions;
export default promotionsSlice.reducer;

