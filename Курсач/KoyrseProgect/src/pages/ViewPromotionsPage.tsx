import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setPromotions } from '../store/slices/promotionsSlice';
import { api } from '../services/api';
import Navigation from '../components/Navigation';
import { Promotion } from '../types';

const ViewPromotionsPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const promotions = useAppSelector((state) => state.promotions.promotions);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    loadPromotions();
  }, []);

  const loadPromotions = async () => {
    try {
      const promotionsData = await api.getPromotions();
      dispatch(setPromotions(promotionsData));
    } catch (err) {
      console.error('Error loading promotions:', err);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch (err) {
      // Fallback для старых браузеров
      const textArea = document.createElement('textarea');
      textArea.value = code;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    }
  };

  // Фильтруем только активные промокоды
  const activePromotions = promotions.filter((promo) => {
    if (!promo.active) return false;
    const now = new Date();
    const validFrom = new Date(promo.validFrom);
    const validTo = new Date(promo.validTo);
    return now >= validFrom && now <= validTo;
  });

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
        <h1 style={{ color: 'white', marginBottom: '30px' }}>Promo Codes</h1>

        {activePromotions.length === 0 ? (
          <div style={{ 
            background: '#E9E9E9', 
            padding: '40px', 
            borderRadius: '10px',
            textAlign: 'center',
            color: '#666'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '20px' }}>🎁</div>
            <div style={{ fontSize: '18px' }}>No active promo codes available at the moment</div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
            {activePromotions.map((promo) => (
              <div
                key={promo.id}
                style={{
                  background: '#E9E9E9',
                  padding: '20px',
                  borderRadius: '10px',
                  border: '2px solid #308400',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '15px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#308400', marginBottom: '5px' }}>
                      {promo.discountType === 'percentage' 
                        ? `${promo.discountValue}% OFF` 
                        : `$${promo.discountValue} OFF`}
                    </div>
                    <div style={{ fontSize: '14px', color: '#666' }}>
                      {promo.description || 'Special offer'}
                    </div>
                  </div>
                </div>

                <div style={{ 
                  background: '#fff', 
                  padding: '15px', 
                  borderRadius: '8px',
                  border: '2px dashed #308400',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px'
                }}>
                  <div style={{ 
                    fontFamily: 'monospace', 
                    fontSize: '18px', 
                    fontWeight: 'bold',
                    color: '#308400',
                    letterSpacing: '2px'
                  }}>
                    {promo.promoCode}
                  </div>
                  <button
                    onClick={() => handleCopyCode(promo.promoCode)}
                    style={{
                      padding: '8px 15px',
                      background: copiedCode === promo.promoCode ? '#22C55E' : '#308400',
                      color: 'white',
                      border: 'none',
                      borderRadius: '5px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: 'bold',
                      whiteSpace: 'nowrap',
                      transition: 'background 0.3s',
                    }}
                  >
                    {copiedCode === promo.promoCode ? '✓ Copied!' : 'Copy'}
                  </button>
                </div>

                {promo.specialApplication && (
                  <div style={{ 
                    fontSize: '12px', 
                    color: '#666',
                    fontStyle: 'italic',
                    padding: '10px',
                    background: '#f5f5f5',
                    borderRadius: '5px'
                  }}>
                    {promo.specialApplication}
                  </div>
                )}

                <div style={{ fontSize: '12px', color: '#666', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div>
                    Valid from: {new Date(promo.validFrom).toLocaleDateString()}
                  </div>
                  <div>
                    Valid until: {new Date(promo.validTo).toLocaleDateString()}
                  </div>
                  {promo.minOrderAmount && promo.minOrderAmount > 0 && (
                    <div style={{ color: '#308400', fontWeight: 'bold' }}>
                      Minimum order: ${promo.minOrderAmount}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ marginTop: '30px', textAlign: 'center' }}>
          <button
            onClick={() => navigate('/basket')}
            style={{
              padding: '10px 30px',
              background: '#308400',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              fontSize: '16px',
              cursor: 'pointer',
            }}
          >
            Go to Basket
          </button>
        </div>
      </div>
    </div>
  );
};

export default ViewPromotionsPage;

