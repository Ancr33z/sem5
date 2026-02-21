import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { MenuItem } from '../../types';

interface MenuState {
  items: MenuItem[];
  filteredItems: MenuItem[];
  searchText: string;
  priceSortDirection: 0 | 1 | -1; // 0 = нет сортировки, 1 = по возрастанию, -1 = по убыванию
}

const initialState: MenuState = {
  items: [],
  filteredItems: [],
  searchText: '',
  priceSortDirection: 0,
};

const menuSlice = createSlice({
  name: 'menu',
  initialState,
  reducers: {
    setMenuItems: (state, action: PayloadAction<MenuItem[]>) => {
      state.items = action.payload;
      state.filteredItems = action.payload;
    },
    setSearchText: (state, action: PayloadAction<string>) => {
      state.searchText = action.payload;
    },
    setPriceSortDirection: (state, action: PayloadAction<0 | 1 | -1>) => {
      state.priceSortDirection = action.payload;
    },
    setFilteredItems: (state, action: PayloadAction<MenuItem[]>) => {
      state.filteredItems = action.payload;
    },
    addMenuItem: (state, action: PayloadAction<MenuItem>) => {
      state.items.push(action.payload);
      state.filteredItems.push(action.payload);
    },
    removeMenuItem: (state, action: PayloadAction<number>) => {
      state.items = state.items.filter((item) => item.id !== action.payload);
      state.filteredItems = state.filteredItems.filter((item) => item.id !== action.payload);
    },
  },
});

export const { setMenuItems, setSearchText, setPriceSortDirection, setFilteredItems, addMenuItem, removeMenuItem } = menuSlice.actions;
export default menuSlice.reducer;

