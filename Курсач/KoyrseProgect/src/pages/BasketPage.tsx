import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { addItem, removeItem, removeCartItem, applyPromotion, removePromotion } from '../store/slices/cartSlice';
import { api } from '../services/api';
import Navigation from '../components/Navigation';

const BasketPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { items, appliedPromotion } = useAppSelector((state) => state.cart);
  const [promoCode, setPromoCode] = useState('');
  const [promoError, setPromoError] = useState('');

  const baseTotal = items.reduce((sum, item) => sum + item.totalPrice, 0);

  const calculateTotal = () => {
    if (!appliedPromotion) return baseTotal;

    switch (appliedPromotion.discountType) {
      case 'percentage':
        return baseTotal - baseTotal * (appliedPromotion.discountValue / 100);
      case 'fixed_amount':
        const discounted = baseTotal - appliedPromotion.discountValue;
        return discounted > 0 ? discounted : 0;
      case 'special_offer':
        return baseTotal;
      default:
        return baseTotal;
    }
  };

  const total = calculateTotal();

  const handleApplyPromo = async () => {
    setPromoError('');

    try {
      const promo = await api.getPromotionByCode(promoCode);
      
      if (!promo) {
        setPromoError('Промокод не найден или недействителен');
        return;
      }

      const now = new Date();
      if (!promo.active || new Date(promo.validFrom) > now || new Date(promo.validTo) < now) {
        setPromoError('Промокод неактивен или истёк');
        return;
      }

      if (baseTotal < promo.minOrderAmount) {
        setPromoError(`Минимальная сумма заказа для этого промокода: ${promo.minOrderAmount}`);
        return;
      }

      dispatch(applyPromotion(promo));
      setPromoCode('');
    } catch (err: any) {
      setPromoError(err.error || 'Ошибка применения промокода');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '30px' }}>
          <img
            src="/images/Bascket.jpeg"
            alt="Shopping Cart"
            style={{ width: '64px', height: '64px', objectFit: 'contain' }}
            onError={(e) => {
              // Fallback на checklist-icon если Bascket.jpeg не найден
              (e.target as HTMLImageElement).src = '/images/checklist-icon.svg';
            }}
          />
          <h1 style={{ color: 'white', margin: 0 }}>Shopping Cart</h1>
        </div>
        
        {items.length === 0 ? (
          <div style={{ background: '#E9E9E9', padding: '40px', borderRadius: '10px', textAlign: 'center' }}>
            <p style={{ fontSize: '18px' }}>Your cart is empty</p>
            <button
              onClick={() => navigate('/menu')}
              style={{
                marginTop: '20px',
                padding: '10px 20px',
                background: '#308400',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
              }}
            >
              Go to Menu
            </button>
          </div>
        ) : (
          <>
            <div style={{ background: '#E9E9E9', padding: '20px', borderRadius: '10px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                <input
                  type="text"
                  placeholder="Promo code"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '10px',
                    border: 'none',
                    fontSize: '16px',
                  }}
                />
                <button
                  onClick={handleApplyPromo}
                  style={{
                    padding: '10px 20px',
                    background: '#308400',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    cursor: 'pointer',
                  }}
                >
                  Apply
                </button>
              </div>
              {promoError && <div style={{ color: 'red', fontSize: '14px' }}>{promoError}</div>}
              {appliedPromotion && (
                <div style={{ marginTop: '10px', padding: '10px', background: '#22C55E', borderRadius: '5px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Promo: {appliedPromotion.promoCode}</span>
                    <button
                      onClick={() => dispatch(removePromotion())}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'white',
                        cursor: 'pointer',
                        fontSize: '18px',
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div style={{ background: '#E9E9E9', padding: '20px', borderRadius: '10px', marginBottom: '20px' }}>
              {items.map((cartItem) => (
                <div
                  key={cartItem.item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '15px 0',
                    borderBottom: '1px solid #ccc',
                  }}
                >
                  <div style={{ display: 'flex', gap: '15px', alignItems: 'center', flex: 1 }}>
                    <img
                      src={cartItem.item.imagePath || '/images/burger.png'}
                      alt={cartItem.item.name}
                      style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '5px' }}
                    />
                    <div>
                      <h3 style={{ margin: 0, marginBottom: '5px' }}>{cartItem.item.name}</h3>
                      <p style={{ margin: 0, color: '#666', fontSize: '14px' }}>${cartItem.item.price} each</p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <button
                        onClick={() => dispatch(removeItem(cartItem.item))}
                        style={{
                          padding: '5px 15px',
                          background: '#308400',
                          color: 'white',
                          border: 'none',
                          borderRadius: '5px',
                          cursor: 'pointer',
                        }}
                      >
                        -
                      </button>
                      <span style={{ fontSize: '18px', fontWeight: 'bold', minWidth: '30px', textAlign: 'center' }}>
                        {cartItem.quantity}
                      </span>
                      <button
                        onClick={() => dispatch(addItem({ item: cartItem.item }))}
                        style={{
                          padding: '5px 15px',
                          background: '#308400',
                          color: 'white',
                          border: 'none',
                          borderRadius: '5px',
                          cursor: 'pointer',
                        }}
                      >
                        +
                      </button>
                    </div>
                    <span style={{ fontSize: '18px', fontWeight: 'bold', minWidth: '80px', textAlign: 'right' }}>
                      ${cartItem.totalPrice.toFixed(2)}
                    </span>
                    <button
                      onClick={() => dispatch(removeCartItem(cartItem))}
                      style={{
                        padding: '5px 10px',
                        background: 'red',
                        color: 'white',
                        border: 'none',
                        borderRadius: '5px',
                        cursor: 'pointer',
                      }}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ background: '#E9E9E9', padding: '20px', borderRadius: '10px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                <span>Subtotal:</span>
                <span>${baseTotal.toFixed(2)}</span>
              </div>
              {appliedPromotion && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', color: '#22C55E' }}>
                  <span>Discount:</span>
                  <span>
                    {appliedPromotion.discountType === 'percentage'
                      ? `-${appliedPromotion.discountValue}%`
                      : `-$${appliedPromotion.discountValue.toFixed(2)}`}
                  </span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '24px', fontWeight: 'bold', marginTop: '10px', paddingTop: '10px', borderTop: '2px solid #ccc' }}>
                <span>Total:</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={() => navigate('/menu')}
                style={{
                  padding: '10px 20px',
                  background: '#666',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: 'pointer',
                }}
              >
                Back
              </button>
              <button
                onClick={() => navigate('/payment')}
                style={{
                  flex: 1,
                  padding: '15px',
                  background: '#308400',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  fontSize: '18px',
                  cursor: 'pointer',
                }}
              >
                Proceed to Payment
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default BasketPage;

