/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { AuthModal } from './components/AuthModal';
import { CustomerLayout } from './components/CustomerChrome';
import { HomePage } from './pages/customer/HomePage';
import { MenuPage } from './pages/customer/MenuPage';
import { SpecialOffersPage } from './pages/customer/SpecialOffersPage';
import { GalleryPage } from './pages/customer/GalleryPage';
import { AboutPage } from './pages/customer/AboutPage';
import { ContactPage } from './pages/customer/ContactPage';
import { FoodDetailsPage } from './pages/customer/FoodDetailsPage';
import { CartPage } from './pages/customer/CartPage';
import { CheckoutPage } from './pages/customer/CheckoutPage';
import { OrderTrackingPage } from './pages/customer/OrderTrackingPage';
import { AccountPage } from './pages/customer/AccountPage';
import { ReservationPage } from './pages/customer/ReservationPage';
import { StaffPortalPage } from './pages/staff/StaffPortalPage';

const AppRouter: React.FC = () => {
  const { route } = useStore();

  switch (route.view) {
    case 'home':
      return (
        <CustomerLayout>
          <HomePage />
        </CustomerLayout>
      );
    case 'menu':
      return (
        <CustomerLayout>
          <MenuPage
            key={`${route.category ?? 'ALL'}-${route.query ?? ''}`}
            initialCategory={route.category}
            initialQuery={route.query}
          />
        </CustomerLayout>
      );
    case 'offers':
      return (
        <CustomerLayout>
          <SpecialOffersPage />
        </CustomerLayout>
      );
    case 'gallery':
      return (
        <CustomerLayout>
          <GalleryPage />
        </CustomerLayout>
      );
    case 'about':
      return (
        <CustomerLayout>
          <AboutPage />
        </CustomerLayout>
      );
    case 'contact':
      return (
        <CustomerLayout>
          <ContactPage />
        </CustomerLayout>
      );
    case 'reserve':
      return (
        <CustomerLayout>
          <ReservationPage
            key={route.referenceNumber ?? 'new'}
            initialReference={route.referenceNumber}
          />
        </CustomerLayout>
      );
    case 'dish':
      return (
        <CustomerLayout>
          <FoodDetailsPage key={route.dishId} dishId={route.dishId} />
        </CustomerLayout>
      );
    case 'cart':
      return (
        <CustomerLayout>
          <CartPage />
        </CustomerLayout>
      );
    case 'checkout':
      return (
        <CustomerLayout>
          <CheckoutPage />
        </CustomerLayout>
      );
    case 'tracking':
      return (
        <CustomerLayout>
          <OrderTrackingPage key={route.orderId} orderId={route.orderId} />
        </CustomerLayout>
      );
    case 'account':
      return (
        <CustomerLayout>
          <AccountPage />
        </CustomerLayout>
      );
    case 'manage':
      return <StaffPortalPage key={route.tab ?? 'dashboard'} initialTab={route.tab} />;
    default:
      return (
        <CustomerLayout>
          <HomePage />
        </CustomerLayout>
      );
  }
};

export default function App() {
  return (
    <StoreProvider>
      <AppRouter />
      <AuthModal />
    </StoreProvider>
  );
}
