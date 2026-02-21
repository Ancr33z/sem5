import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api';
import Navigation from '../components/Navigation';
import { Review } from '../types';

const AboutPage: React.FC = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearchText, setDebouncedSearchText] = useState('');
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadReviews();
  }, []);

  // Debounce для поиска: обновляем debouncedSearchText только после 500ms паузы
  useEffect(() => {
    // Очищаем предыдущий таймер
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // Устанавливаем новый таймер
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSearchText(searchText);
    }, 500); // 500ms задержка

    // Очистка при размонтировании
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [searchText]);

  useEffect(() => {
    loadReviews(debouncedSearchText);
  }, [debouncedSearchText]);

  const loadReviews = async (search?: string) => {
    try {
      const reviewsData = await api.getReviews(search);
      console.log('Loaded reviews:', reviewsData);
      setReviews(reviewsData || []);
    } catch (err) {
      console.error('Error loading reviews:', err);
      setReviews([]);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <style>{`
        mark {
          background-color: #ffeb3b;
          color: #000;
          padding: 2px 4px;
          border-radius: 3px;
          font-weight: bold;
        }
      `}</style>
      <div style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
        <h1 style={{ color: 'white', marginBottom: '30px' }}>About Us</h1>

        <div style={{ background: '#E9E9E9', padding: '20px', borderRadius: '10px', marginBottom: '30px' }}>
          <h2 style={{ marginBottom: '20px' }}>Reviews</h2>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
            <input
              type="text"
              placeholder="Search reviews..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              style={{
                flex: 1,
                padding: '10px',
                borderRadius: '10px',
                border: 'none',
                fontSize: '16px',
              }}
            />
            <button
              onClick={() => setSearchText('')}
              style={{
                padding: '10px 20px',
                background: '#666',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
              }}
            >
              Reset
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {!reviews || reviews.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                {debouncedSearchText ? 'Отзывы не найдены' : 'Пока нет отзывов'}
              </div>
            ) : (
              // Сортируем по релевантности (rank), если есть поисковый запрос
              [...reviews].sort((a, b) => {
                if (debouncedSearchText) {
                  return (b.rank || 0) - (a.rank || 0);
                }
                return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
              }).map((review) => (
                <div
                  key={review.id}
                  style={{
                    padding: '15px',
                    background: 'white',
                    borderRadius: '10px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <div>
                      <div style={{ fontWeight: 'bold' }}>
                        {review.burgerNameHighlighted && review.burgerNameHighlighted.trim() !== '' ? (
                          <span dangerouslySetInnerHTML={{ __html: review.burgerNameHighlighted }} />
                        ) : (
                          review.burgerName
                        )}
                      </div>
                      <div style={{ fontSize: '14px', color: '#666' }}>by {review.userName}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                        {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                      </div>
                      <div style={{ fontSize: '12px', color: '#666' }}>
                        {new Date(review.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div style={{ marginTop: '10px' }}>
                    {review.reviewTextHighlighted && review.reviewTextHighlighted.trim() !== '' ? (
                      <div dangerouslySetInnerHTML={{ __html: review.reviewTextHighlighted }} />
                    ) : (
                      <div>{review.reviewText}</div>
                    )}
                  </div>
                </div>
              )))
            }
          </div>
        </div>
      </div>
    </div>
  );
};

export default AboutPage;

