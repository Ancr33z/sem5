import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setPromotions, updatePromotion } from '../store/slices/promotionsSlice';
import { api } from '../services/api';
import Navigation from '../components/Navigation';
import EditPromotionModal from '../components/modals/EditPromotionModal';
import { Promotion } from '../types';

const PromotionsPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const promotions = useAppSelector((state) => state.promotions.promotions);
  const currentUser = useAppSelector((state) => state.user.currentUser);
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPromotions();
  }, []);

  const loadPromotions = async () => {
    try {
      setError(null);
      const promotionsData = await api.getPromotions();
      dispatch(setPromotions(promotionsData));
    } catch (err: any) {
      console.error('Error loading promotions:', err);
      const errorMessage = err?.error || err?.error_message || err?.message || 'Не удалось загрузить промокоды';
      setError(errorMessage);
    }
  };

  const handleEdit = (promo: Promotion) => {
    setEditingPromotion(promo);
  };

  const handleSave = async (promo: Promotion) => {
    try {
      setError(null);
      if (!currentUser || !currentUser.id) {
        setError('Необходима авторизация для изменения промокодов');
        return;
      }

      await api.updatePromotion(promo.id, { ...promo, userId: currentUser.id });
      dispatch(updatePromotion(promo));
      setEditingPromotion(null);
      await loadPromotions();
    } catch (err: any) {
      const errorMessage = err?.error || err?.error_message || err?.message || 'Ошибка при сохранении промокода';
      setError(errorMessage);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
        {/* Отображение ошибок */}
        {error && (
          <div style={{
            background: '#ff4444',
            color: 'white',
            padding: '15px 20px',
            borderRadius: '10px',
            marginBottom: '20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <span>{error}</span>
            <button
              onClick={() => setError(null)}
              style={{
                background: 'rgba(255,255,255,0.2)',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                padding: '5px 15px',
                cursor: 'pointer',
                marginLeft: '15px',
              }}
            >
              ✕
            </button>
          </div>
        )}
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <h1 style={{ color: 'white' }}>Promotions</h1>
          <button
            onClick={() => navigate('/account')}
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
        </div>

        <div style={{ background: '#E9E9E9', padding: '20px', borderRadius: '10px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #ccc' }}>
                <th style={{ padding: '10px', textAlign: 'left' }}>Code</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Description</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Type</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Value</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Valid From</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Valid To</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Active</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {promotions.map((promo) => (
                <tr key={promo.id} style={{ borderBottom: '1px solid #ddd' }}>
                  <td style={{ padding: '10px' }}>{promo.promoCode}</td>
                  <td style={{ padding: '10px' }}>{promo.description}</td>
                  <td style={{ padding: '10px' }}>{promo.discountType}</td>
                  <td style={{ padding: '10px' }}>
                    {promo.discountType === 'percentage' ? `${promo.discountValue}%` : `$${promo.discountValue}`}
                  </td>
                  <td style={{ padding: '10px' }}>{new Date(promo.validFrom).toLocaleDateString()}</td>
                  <td style={{ padding: '10px' }}>{new Date(promo.validTo).toLocaleDateString()}</td>
                  <td style={{ padding: '10px' }}>{promo.active ? 'Yes' : 'No'}</td>
                  <td style={{ padding: '10px' }}>
                    <button
                      onClick={() => handleEdit(promo)}
                      style={{
                        padding: '5px 15px',
                        background: '#308400',
                        color: 'white',
                        border: 'none',
                        borderRadius: '5px',
                        cursor: 'pointer',
                      }}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {editingPromotion && (
        <EditPromotionModal
          promotion={editingPromotion}
          onClose={() => setEditingPromotion(null)}
          onSave={handleSave}
        />
      )}
    </div>
  );
};

export default PromotionsPage;

