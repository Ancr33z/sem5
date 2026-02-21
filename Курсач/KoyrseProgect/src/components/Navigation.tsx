import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAppSelector, useAppDispatch } from '../store/hooks';
import { clearUser } from '../store/slices/userSlice';
import { clearCart } from '../store/slices/cartSlice';

const Navigation: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((state) => state.user.currentUser);
  const cartItems = useAppSelector((state) => state.cart.items);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isActive = (path: string) => location.pathname === path;

  // Закрываем меню при клике вне его
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };

    if (showUserMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showUserMenu]);

  const handleLogout = () => {
    dispatch(clearUser());
    dispatch(clearCart());
    setShowUserMenu(false);
    navigate('/login');
  };

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '10px 0',
      gap: '120px',
      borderBottom: '1px solid #eee',
    }}>
      <button
        onClick={() => navigate('/home')}
        style={{
          background: 'none',
          border: 'none',
          fontSize: '16px',
          color: isActive('/home') ? '#308400' : '#333',
          cursor: 'pointer',
        }}
      >
        Home
      </button>
      <button
        onClick={() => navigate('/menu')}
        style={{
          background: 'none',
          border: 'none',
          fontSize: '16px',
          color: isActive('/menu') ? '#308400' : '#333',
          cursor: 'pointer',
        }}
      >
        Menu
      </button>
      <button
        onClick={() => navigate('/about')}
        style={{
          background: 'none',
          border: 'none',
          fontSize: '16px',
          color: isActive('/about') ? '#308400' : '#333',
          cursor: 'pointer',
        }}
      >
        About
      </button>
      <button
        onClick={() => navigate('/promo-codes')}
        style={{
          background: 'none',
          border: 'none',
          fontSize: '16px',
          color: isActive('/promo-codes') ? '#308400' : '#333',
          cursor: 'pointer',
        }}
      >
        Promo Codes
      </button>
      <div style={{ position: 'relative' }} ref={menuRef}>
        <button
          onClick={() => setShowUserMenu(!showUserMenu)}
          style={{
            background: 'none',
            border: 'none',
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            overflow: 'hidden',
            cursor: 'pointer',
            border: '2px solid #308400',
          }}
        >
          <img
            src={
              currentUser?.imagePath
                ? currentUser.imagePath.startsWith('http') || currentUser.imagePath.startsWith('/images/')
                  ? currentUser.imagePath
                  : `/images/${currentUser.imagePath}`
                : '/images/account.jpg'
            }
            alt="Account"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/images/account.jpg';
            }}
          />
        </button>
        {showUserMenu && (
          <div
            style={{
              position: 'absolute',
              top: '50px',
              right: '0',
              background: 'white',
              borderRadius: '10px',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
              minWidth: '150px',
              zIndex: 1000,
              border: '1px solid #ddd',
            }}
          >
            <div style={{ padding: '10px', borderBottom: '1px solid #eee' }}>
              <div style={{ fontWeight: 'bold', fontSize: '14px' }}>
                {currentUser?.fullName || 'User'}
              </div>
              <div style={{ fontSize: '12px', color: '#666' }}>
                {currentUser?.email || ''}
              </div>
            </div>
            <button
              onClick={() => {
                navigate('/account');
                setShowUserMenu(false);
              }}
              style={{
                width: '100%',
                padding: '10px 15px',
                background: 'none',
                border: 'none',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#333',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#f5f5f5';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'none';
              }}
            >
              Account
            </button>
            <button
              onClick={handleLogout}
              style={{
                width: '100%',
                padding: '10px 15px',
                background: 'none',
                border: 'none',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#dc2626',
                borderTop: '1px solid #eee',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#fee2e2';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'none';
              }}
            >
              Logout
            </button>
          </div>
        )}
      </div>
      <button
        onClick={() => navigate('/basket')}
        style={{
          background: 'none',
          border: 'none',
          width: '40px',
          height: '40px',
          cursor: 'pointer',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img 
          src="/images/Bascket.jpeg" 
          alt="Basket" 
          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
          onError={(e) => {
            // Fallback на SVG иконку корзины, если изображение не найдено
            (e.target as HTMLImageElement).src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZD0iTTcgNEgxN0wxNS41IDIwSDguNUw3IDRaIiBzdHJva2U9IiMzMDg0MDAiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+CjxwYXRoIGQ9Ik0zIDZIMjEiIHN0cm9rZT0iIzMwODQwMCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KPC9zdmc+';
          }}
        />
        {cartItems.length > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-5px',
              right: '-5px',
              background: '#308400',
              color: 'white',
              borderRadius: '50%',
              width: '20px',
              height: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 'bold',
            }}
          >
            {cartItems.reduce((sum, item) => sum + item.quantity, 0)}
          </span>
        )}
      </button>
    </div>
  );
};

export default Navigation;

