import React, { useEffect, useState } from 'react';
import { useAppSelector } from '../../store/hooks';
import { api } from '../../services/api';
import { MenuItem } from '../../types';

interface MenuItemDetailModalProps {
  menuItem: MenuItem | null;
  isOpen: boolean;
  onClose: () => void;
  onReviewAdded?: () => void;
}

const MenuItemDetailModal: React.FC<MenuItemDetailModalProps> = ({
  menuItem,
  isOpen,
  onClose,
  onReviewAdded,
}) => {
  const currentUser = useAppSelector((state) => state.user.currentUser);
  const [reviews, setReviews] = useState<any[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && menuItem) {
      loadReviews();
    }
  }, [isOpen, menuItem]);

  const loadReviews = async () => {
    if (!menuItem) return;
    setLoading(true);
    try {
      const data = await api.getReviewsByMenuItem(menuItem.id);
      setReviews(data.reviews || []);
      setAverageRating(data.averageRating || 0);
      setReviewCount(data.reviewCount || 0);
    } catch (err) {
      console.error('Error loading reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!currentUser?.id || !menuItem) return;
    if (!reviewText.trim()) {
      alert('Введите текст отзыва');
      return;
    }

    setSubmitting(true);
    try {
      await api.addReview({
        userId: currentUser.id,
        menuItemId: menuItem.id,
        rating,
        reviewText,
      });
      setReviewText('');
      setRating(5);
      await loadReviews();
      onReviewAdded?.();
      alert('Отзыв сохранён.');
    } catch (err: any) {
      alert('Ошибка при сохранении отзыва: ' + (err.error || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !menuItem) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
        padding: '20px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#E9E9E9',
          borderRadius: '10px',
          padding: '30px',
          maxWidth: '800px',
          width: '90%',
          maxHeight: '90vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: 0, marginBottom: '10px' }}>{menuItem.name}</h2>
            <div style={{ fontSize: '14px', color: '#666', marginBottom: '15px' }}>
              {menuItem.category}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: '#667',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              padding: '5px 15px',
              cursor: 'pointer',
              fontSize: '18px',
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ display: 'flex', gap: '20px', marginBottom: '30px' }}>
          <img
            src={menuItem.imagePath || '/images/burger.png'}
            alt={menuItem.name}
            style={{
              width: '300px',
              height: '300px',
              objectFit: 'cover',
              borderRadius: '10px',
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ marginBottom: '15px' }}>
              <h3 style={{ marginBottom: '10px' }}>Описание</h3>
              <p style={{ color: '#666', lineHeight: '1.6' }}>{menuItem.description}</p>
            </div>
            <div style={{ marginBottom: '15px' }}>
              <h3 style={{ marginBottom: '10px' }}>Полное описание</h3>
              <p style={{ color: '#666', lineHeight: '1.6' }}>{menuItem.fullDescription || menuItem.description}</p>
            </div>
            <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#308400' }}>
              ${menuItem.price}
            </div>
          </div>
        </div>

        {/* Рейтинг и отзывы */}
        <div style={{ marginBottom: '20px', padding: '15px', background: 'white', borderRadius: '10px' }}>
          <h3 style={{ marginBottom: '15px' }}>Оценки и отзывы</h3>
          <div style={{ marginBottom: '15px' }}>
            <div style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '5px' }}>
              {averageRating > 0 ? averageRating.toFixed(1) : 'Нет оценок'}
              {' '}
              {averageRating > 0 && (
                <span style={{ fontSize: '18px' }}>
                  {'★'.repeat(Math.round(averageRating))}{'☆'.repeat(5 - Math.round(averageRating))}
                </span>
              )}
            </div>
            <div style={{ fontSize: '14px', color: '#666' }}>
              {reviewCount} {reviewCount === 1 ? 'отзыв' : reviewCount < 5 ? 'отзыва' : 'отзывов'}
            </div>
          </div>

          {/* Форма добавления отзыва */}
          {currentUser?.id && (
            <div style={{ marginTop: '20px', padding: '15px', background: '#f5f5f5', borderRadius: '10px' }}>
              <h4 style={{ marginBottom: '15px' }}>Оставить отзыв</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '5px' }}>Оценка:</label>
                  <select
                    value={rating}
                    onChange={(e) => setRating(parseInt(e.target.value))}
                    style={{
                      width: '100%',
                      padding: '8px',
                      borderRadius: '5px',
                      border: '1px solid #ddd',
                    }}
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} {r === 1 ? 'звезда' : r < 5 ? 'звезды' : 'звезд'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '5px' }}>Текст отзыва:</label>
                  <textarea
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="Ваш отзыв..."
                    rows={4}
                    style={{
                      width: '100%',
                      padding: '8px',
                      borderRadius: '5px',
                      border: '1px solid #ddd',
                      resize: 'vertical',
                    }}
                  />
                </div>
                <button
                  onClick={handleSubmitReview}
                  disabled={submitting}
                  style={{
                    padding: '10px 20px',
                    background: submitting ? '#999' : '#308400',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    fontSize: '16px',
                  }}
                >
                  {submitting ? 'Сохранение...' : 'Сохранить отзыв'}
                </button>
              </div>
            </div>
          )}

          {/* Список отзывов */}
          {loading ? (
            <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>Загрузка отзывов...</div>
          ) : reviews.length === 0 ? (
            <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>Пока нет отзывов</div>
          ) : (
            <div style={{ marginTop: '20px' }}>
              <h4 style={{ marginBottom: '15px' }}>Отзывы</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                {reviews.map((review) => (
                  <div
                    key={review.id}
                    style={{
                      padding: '15px',
                      background: '#f9f9f9',
                      borderRadius: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                      <div style={{ fontWeight: 'bold' }}>{review.userName}</div>
                      <div>
                        <div style={{ fontSize: '16px' }}>
                          {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                        </div>
                        <div style={{ fontSize: '12px', color: '#666' }}>
                          {new Date(review.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <div style={{ color: '#666' }}>{review.reviewText}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MenuItemDetailModal;

