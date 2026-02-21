import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { clearCart } from '../store/slices/cartSlice';
import { api } from '../services/api';
import Navigation from '../components/Navigation';
import { PaymentMethod } from '../types';

const PaymentPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { items, appliedPromotion } = useAppSelector((state) => state.cart);
  const currentUser = useAppSelector((state) => state.user.currentUser);
  const [paymentMethod, setPaymentMethod] = useState<'CreditCard' | 'PayPal' | 'Cash'>('CreditCard');
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expirationDate, setExpirationDate] = useState('');
  const [cvv, setCvv] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('');
  const [paypalEmail, setPaypalEmail] = useState('');
  const [paypalPassword, setPaypalPassword] = useState('');
  const [error, setError] = useState('');

  const baseTotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
  const total = appliedPromotion
    ? appliedPromotion.discountType === 'percentage'
      ? baseTotal - baseTotal * (appliedPromotion.discountValue / 100)
      : appliedPromotion.discountType === 'fixed_amount'
      ? Math.max(0, baseTotal - appliedPromotion.discountValue)
      : baseTotal
    : baseTotal;

  const validateExpirationDate = (exp: string) => {
    if (!exp || exp.length !== 5 || exp[2] !== '/') return false;
    const [month, year] = exp.split('/');
    const monthNum = parseInt(month, 10);
    const yearNum = 2000 + parseInt(year, 10);
    if (monthNum < 1 || monthNum > 12) return false;
    const lastDay = new Date(yearNum, monthNum, 0);
    return lastDay >= new Date();
  };

  const validateInput = () => {
    if (paymentMethod === 'CreditCard') {
      if (!cardholderName.trim()) {
        setError('Введите имя держателя карты');
        return false;
      }
      const cleanCardNumber = cardNumber.replace(/\s/g, '');
      if (cleanCardNumber.length !== 16 || !/^\d+$/.test(cleanCardNumber)) {
        setError('Номер карты должен содержать 16 цифр');
        return false;
      }
      if (!validateExpirationDate(expirationDate)) {
        setError('Срок действия карты неверный или истёк');
        return false;
      }
      if (cvv.length !== 3 || !/^\d+$/.test(cvv)) {
        setError('CVV должен содержать 3 цифры');
        return false;
      }
      if (!postalCode.trim()) {
        setError('Введите почтовый индекс');
        return false;
      }
      if (!country.trim()) {
        setError('Введите страну');
        return false;
      }
    } else if (paymentMethod === 'PayPal') {
      if (!paypalEmail.trim()) {
        setError('Введите email для PayPal');
        return false;
      }
      // Простая проверка email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(paypalEmail)) {
        setError('Введите корректный email');
        return false;
      }
      if (!paypalPassword.trim()) {
        setError('Введите пароль PayPal');
        return false;
      }
      if (paypalPassword.length < 6) {
        setError('Пароль должен содержать минимум 6 символов');
        return false;
      }
    }
    return true;
  };

  const handleConfirm = async () => {
    setError('');
    if (!validateInput()) return;

    if (!currentUser) {
      setError('Пользователь не авторизован');
      return;
    }

    try {
      // Рассчитываем сумму скидки
      const discountAmount = appliedPromotion
        ? appliedPromotion.discountType === 'percentage'
          ? baseTotal * (appliedPromotion.discountValue / 100)
          : appliedPromotion.discountType === 'fixed_amount'
          ? Math.min(appliedPromotion.discountValue, baseTotal)
          : 0
        : 0;

      const result = await api.createOrder({
        userId: currentUser.id,
        items: items,
        totalAmount: total,
        paymentMethod: paymentMethod,
        promotionId: appliedPromotion?.id || null,
        discountAmount: discountAmount,
        paymentDetails: paymentMethod === 'CreditCard' ? {
          cardholderName,
          cardNumber: cardNumber.replace(/\s/g, ''),
          expirationDate,
          cvv,
          postalCode,
          country,
        } : paymentMethod === 'PayPal' ? {
          email: paypalEmail,
        } : {},
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      dispatch(clearCart());
      alert(`Order #${result.orderId} completed, total $${total.toFixed(2)}`);
      navigate('/account');
    } catch (err: any) {
      setError('Ошибка при создании заказа: ' + err.message);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', maxWidth: '800px', margin: '0 auto' }}>
        <h1 style={{ color: 'white', marginBottom: '30px' }}>Payment</h1>
        
        <div style={{ background: '#E9E9E9', padding: '20px', borderRadius: '10px', marginBottom: '20px' }}>
          <h2 style={{ marginBottom: '20px' }}>Payment Method</h2>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
            <button
              onClick={() => setPaymentMethod('CreditCard')}
              style={{
                padding: '15px',
                background: paymentMethod === 'CreditCard' ? '#308400' : '#22C55E',
                color: 'white',
                border: paymentMethod === 'CreditCard' ? '3px solid #308400' : 'none',
                borderRadius: '10px',
                cursor: 'pointer',
                flex: 1,
              }}
            >
              Credit Card
            </button>
            <button
              onClick={() => setPaymentMethod('PayPal')}
              style={{
                padding: '15px',
                background: paymentMethod === 'PayPal' ? '#308400' : '#22C55E',
                color: 'white',
                border: paymentMethod === 'PayPal' ? '3px solid #308400' : 'none',
                borderRadius: '10px',
                cursor: 'pointer',
                flex: 1,
              }}
            >
              PayPal
            </button>
            <button
              onClick={() => setPaymentMethod('Cash')}
              style={{
                padding: '15px',
                background: paymentMethod === 'Cash' ? '#308400' : '#22C55E',
                color: 'white',
                border: paymentMethod === 'Cash' ? '3px solid #308400' : 'none',
                borderRadius: '10px',
                cursor: 'pointer',
                flex: 1,
              }}
            >
              Cash
            </button>
          </div>

          {paymentMethod === 'CreditCard' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <input
                type="text"
                placeholder="Cardholder Name"
                value={cardholderName}
                onChange={(e) => setCardholderName(e.target.value)}
                style={{ padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              />
              <input
                type="text"
                placeholder="Card Number"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value.replace(/\D/g, '').replace(/(.{4})/g, '$1 ').trim())}
                maxLength={19}
                style={{ padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              />
              <div style={{ display: 'flex', gap: '10px' }}>
                <input
                  type="text"
                  placeholder="MM/YY"
                  value={expirationDate}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    if (val.length <= 2) {
                      setExpirationDate(val);
                    } else {
                      setExpirationDate(val.slice(0, 2) + '/' + val.slice(2, 4));
                    }
                  }}
                  maxLength={5}
                  style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
                />
                <input
                  type="text"
                  placeholder="CVV"
                  value={cvv}
                  onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  maxLength={3}
                  style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
                />
              </div>
              <input
                type="text"
                placeholder="Postal Code"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                style={{ padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              />
              <input
                type="text"
                placeholder="Country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                style={{ padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              />
            </div>
          )}

          {paymentMethod === 'PayPal' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '10px', 
                padding: '15px', 
                background: '#0070ba', 
                borderRadius: '10px',
                marginBottom: '10px'
              }}>
                <div style={{ 
                  width: '40px', 
                  height: '40px', 
                  background: 'white', 
                  borderRadius: '50%', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  fontSize: '20px',
                  fontWeight: 'bold',
                  color: '#0070ba'
                }}>
                  P
                </div>
                <div style={{ color: 'white', fontWeight: 'bold', fontSize: '18px' }}>
                  PayPal
                </div>
              </div>
              <input
                type="email"
                placeholder="Email"
                value={paypalEmail}
                onChange={(e) => setPaypalEmail(e.target.value)}
                style={{ padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              />
              <input
                type="password"
                placeholder="Password"
                value={paypalPassword}
                onChange={(e) => setPaypalPassword(e.target.value)}
                style={{ padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              />
              <div style={{ 
                fontSize: '12px', 
                color: '#666', 
                padding: '10px', 
                background: '#f5f5f5', 
                borderRadius: '5px',
                textAlign: 'center'
              }}>
                By continuing, you agree to PayPal's Terms and Conditions
              </div>
            </div>
          )}

          {paymentMethod === 'Cash' && (
            <div style={{ 
              padding: '20px', 
              background: '#f5f5f5', 
              borderRadius: '10px',
              textAlign: 'center',
              color: '#666'
            }}>
              <div style={{ fontSize: '18px', marginBottom: '10px' }}>💵</div>
              <div>Payment will be made upon delivery</div>
            </div>
          )}
        </div>

        <div style={{ background: '#E9E9E9', padding: '20px', borderRadius: '10px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '24px', fontWeight: 'bold' }}>
            <span>Total:</span>
            <span>${total.toFixed(2)}</span>
          </div>
        </div>

        {error && (
          <div style={{ color: 'red', marginBottom: '10px', padding: '10px', background: '#E9E9E9', borderRadius: '10px' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => navigate('/basket')}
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
            onClick={handleConfirm}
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
            Confirm Payment
          </button>
        </div>
      </div>
    </div>
  );
};

export default PaymentPage;

