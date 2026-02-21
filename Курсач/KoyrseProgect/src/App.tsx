import { Routes, Route, Navigate } from 'react-router-dom';
import { useAppSelector } from './store/hooks';
import LoginPage from './pages/LoginPage';
import SignPage from './pages/SignPage';
import HomePage from './pages/HomePage';
import MenuPage from './pages/MenuPage';
import BasketPage from './pages/BasketPage';
import PaymentPage from './pages/PaymentPage';
import AccountPage from './pages/AccountPage';
import AboutPage from './pages/AboutPage';
import PromotionsPage from './pages/PromotionsPage';
import ViewPromotionsPage from './pages/ViewPromotionsPage';
import ManageUsersPage from './pages/ManageUsersPage';
import ManageOrdersPage from './pages/ManageOrdersPage';
import AddItemPage from './pages/AddItemPage';
import DataManagementPage from './pages/DataManagementPage';
import StatisticsPage from './pages/StatisticsPage';

const App: React.FC = () => {
  const isAuthenticated = useAppSelector((state) => state.user.isAuthenticated);

  return (
    <Routes>
      <Route path="/login" element={!isAuthenticated ? <LoginPage /> : <Navigate to="/home" />} />
      <Route path="/sign" element={!isAuthenticated ? <SignPage /> : <Navigate to="/home" />} />
      <Route
        path="/home"
        element={isAuthenticated ? <HomePage /> : <Navigate to="/login" />}
      />
      <Route
        path="/menu"
        element={isAuthenticated ? <MenuPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/basket"
        element={isAuthenticated ? <BasketPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/payment"
        element={isAuthenticated ? <PaymentPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/account"
        element={isAuthenticated ? <AccountPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/about"
        element={isAuthenticated ? <AboutPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/promotions"
        element={isAuthenticated ? <PromotionsPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/promo-codes"
        element={isAuthenticated ? <ViewPromotionsPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/manage-users"
        element={isAuthenticated ? <ManageUsersPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/manage-orders"
        element={isAuthenticated ? <ManageOrdersPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/add-item"
        element={isAuthenticated ? <AddItemPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/add-item/:id"
        element={isAuthenticated ? <AddItemPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/data-management"
        element={isAuthenticated ? <DataManagementPage /> : <Navigate to="/login" />}
      />
      <Route
        path="/statistics"
        element={isAuthenticated ? <StatisticsPage /> : <Navigate to="/login" />}
      />
      <Route path="/" element={<Navigate to={isAuthenticated ? "/home" : "/login"} />} />
    </Routes>
  );
};

export default App;

