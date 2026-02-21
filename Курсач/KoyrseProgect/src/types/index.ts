export interface User {
  id: number;
  fullName: string;
  phoneNumber: string;
  accountType: 'admin' | 'user' | 'guest';
  createdAt: string;
  email: string;
  password?: string;
  imagePath?: string;
  banned: boolean;
}

export interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: string;
  imagePath: string;
  fullDescription: string;
  category: string;
  // Поля для полнотекстового поиска (опциональные)
  highlight?: string | null; // Подсветка найденных слов в описании (если есть)
  nameHighlight?: string | null; // Подсветка найденных слов в названии (если есть)
  rank?: number | null; // Релевантность результата поиска (если есть)
}

export interface CartItem {
  item: MenuItem;
  quantity: number;
  totalPrice: number;
}

export interface Promotion {
  id: number;
  promoCode: string;
  description: string;
  discountType: 'percentage' | 'fixed_amount' | 'special_offer';
  discountValue: number;
  specialApplication?: string;
  validFrom: string;
  validTo: string;
  usageLimit: number;
  minOrderAmount: number;
  active: boolean;
}

export interface OrderItem {
  id: number;
  totalAmount: number;
  createdAt: string;
  paymentStatus: 'pending' | 'confirmed' | 'cancelled';
  statusColor?: string;
  promotionId?: number | null;
  discountAmount?: number;
  promoCode?: string | null;
}

export interface Review {
  id: number;
  burgerName: string;
  burgerNameHighlighted?: string | null; // Подсветка найденных слов в названии бургера
  userName: string;
  rating: number;
  reviewText: string;
  reviewTextHighlighted: string;
  createdAt: string;
  rank: number;
}

export interface UserReview {
  id: number;
  menuItemId: number;
  burgerName: string;
  rating: number;
  reviewText: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface PaymentMethod {
  type: 'CreditCard' | 'PayPal' | 'Cash';
  cardholderName?: string;
  cardNumber?: string;
  expirationDate?: string;
  cvv?: string;
  postalCode?: string;
  country?: string;
}

