import type { CategoryId } from '../data/storeData';

export type PageId =
  | 'home'
  | 'shop'
  | 'product'
  | 'packages'
  | 'services'
  | 'contact'
  | 'checkout'
  | 'policies'
  | 'calculator'
  | 'admin';

export interface CartItem {
  productId: string;
  packageId?: string;
  variant: string;
  quantity: number;
  customTitle?: string;
  customPrice?: number;
}

export interface NavigateOptions {
  category?: CategoryId | 'all';
  productId?: string;
  searchQuery?: string;
}
