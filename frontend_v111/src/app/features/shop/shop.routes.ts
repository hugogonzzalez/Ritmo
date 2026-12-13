import { Routes } from '@angular/router';

export const SHOP_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/shop-home/shop-home').then(m => m.ShopHome)
  },
  {
    path: 'concerts',
    loadComponent: () => import('./pages/shop-list/shop-list').then(m => m.ShopList)
  },
  {
    path: 'cart',
    loadComponent: () => import('./pages/cart/cart').then(m => m.CartPage)
  },
  {
    path: 'checkout/:orderId',
    loadComponent: () => import('./pages/checkout/checkout').then(m => m.CheckoutPage)
  },
  {
    path: 'wishlist',
    loadComponent: () => import('./pages/wishlist/wishlist').then(m => m.WishlistPage)
  },
  {
    path: 'concerts/:slug',
    loadComponent: () => import('./pages/shop-detail/shop-detail').then(m => m.ShopDetail)
  }
];
