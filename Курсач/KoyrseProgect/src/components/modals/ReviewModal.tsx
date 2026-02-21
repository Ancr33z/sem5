import React, { useState, useEffect } from 'react';
import { useAppSelector } from '../../store/hooks';
import { api } from '../../services/api';

interface ReviewModalProps {
  menuItemId: number;
  menuItemName: string;
  isOpen: boolean;
  onClose: () => void;
  onReviewAdded: () => void;
}

interface Review {
  id: number;
  rating: number;
  reviewText: string;
  userName: string;
  createdAt: string;
}

const ReviewModal: React.FC<ReviewModalProps> = ({
  menuItemId,
  menuItemName,
  isOpen,
  onClose,
  onReviewAdded,
}) => {
  const currentUser = useAppSelector((state) => state.user.currentUser);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && menuItemId) {
      loadReviews();
    }
  }, [isOpen, menuItemId]);

  const loadReviews = async () => {
    try {
      const data = await api.getReviewsByMenuItem(menuItemId);
      setReviews(data.reviews || []);
      setAverageRating(data.averageRating || 0);
      setReviewCount(data.reviewCount || 0);
    } catch (err) {
      console.error('Error loading reviews:', err);
    }
  };

  const handleSubmitReview = async () => {
    if (!currentUser?.id) {
      alert('Необходимо войти в систему');
      return;
    }

    if (!reviewText.trim()) {
      alert('Введите текст отзыва');
      return;
    }

    setLoading(true);
    try {
      await api.addReview({
        userId: currentUser.id,
        menuItemId,
        rating,
        reviewText,
      });
      setReviewText('');
      setRating(5);
      await loadReviews();
      onReviewAdded();
      alert('Отзыв сохранён.');
    } catch (err: any) {
      alert('Ошибка при сохранении отзыва: ' + (err.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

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
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#E9E9E9',
          borderRadius: '10px',
          padding: '30px',
          maxWidth: '600px',
          width: '90%',
          maxHeight: '80vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2 style={{ margin: 0 }}>{menuItemName}</h2>
          <button
            onClick={onClose}
            style={{
              background: '#666',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              padding: '5px 15px',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ marginBottom: '20px', padding: '15px', background: 'white', borderRadius: '10px' }}>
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

        {currentUser?.id && (
          <div style={{ marginBottom: '20px', padding: '15px', background: 'white', borderRadius: '10px' }}>
            <h3 style={{ marginBottom: '15px' }}>Оставить отзыв</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '5px' }}>Оценка:</label>
                <select
                  value={rating}
                  onChange={(e) => setRating(parseInt(e.target.value))}
                  style={{ padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px', width: '100%' }}
                >
                  {[1, 2, 3, 4, 5].map((r) => (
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
                  style={{ padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px', width: '100%', resize: 'vertical' }}
                />
              </div>
              <button
                onClick={handleSubmitReview}
                disabled={loading}
                style={{
                  padding: '10px 20px',
                  background: loading ? '#999' : '#308400',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontSize: '16px',
                }}
              >
                {loading ? 'Сохранение...' : 'Сохранить отзыв'}
              </button>
            </div>
          </div>
        )}

        <div>
          <h3 style={{ marginBottom: '15px' }}>Отзывы</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {reviews.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                Пока нет отзывов. Будьте первым!
              </div>
            ) : (
              reviews.map((review) => (
                <div
                  key={review.id}
                  style={{
                    padding: '15px',
                    background: 'white',
                    borderRadius: '10px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <div style={{ fontWeight: 'bold' }}>{review.userName}</div>
                    <div>
                      <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                        {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                      </div>
                      <div style={{ fontSize: '12px', color: '#666' }}>
                        {new Date(review.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div style={{ marginTop: '10px' }}>{review.reviewText}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReviewModal;

