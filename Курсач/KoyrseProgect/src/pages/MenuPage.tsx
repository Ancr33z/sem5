import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setMenuItems, setSearchText, setPriceSortDirection, setFilteredItems } from '../store/slices/menuSlice';
import { addItem, removeItem } from '../store/slices/cartSlice';
import { api } from '../services/api';
import Navigation from '../components/Navigation';
import ReviewModal from '../components/modals/ReviewModal';
import MenuItemDetailModal from '../components/modals/MenuItemDetailModal';
import { MenuItem } from '../types';

const MenuPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { items, filteredItems, searchText, priceSortDirection } = useAppSelector((state) => state.menu);
  const cartItems = useAppSelector((state) => state.cart.items);
  const currentUser = useAppSelector((state) => state.user.currentUser);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedItemForReview, setSelectedItemForReview] = useState<MenuItem | null>(null);
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<MenuItem | null>(null);
  const [itemRatings, setItemRatings] = useState<Record<number, { average: number; count: number }>>({});
  const [debouncedSearchText, setDebouncedSearchText] = useState(searchText);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(20); // Количество элементов на странице
  const [totalItems, setTotalItems] = useState(0); // Общее количество элементов
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadingRef = useRef(false); // Защита от повторных запросов
  const lastSearchRef = useRef<string | undefined>(undefined); // Последний выполненный поиск
  const lastPageRef = useRef<number>(1); // Последняя загруженная страница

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
    // При изменении debouncedSearchText сбрасываем на первую страницу
    if (debouncedSearchText !== lastSearchRef.current) {
      setCurrentPage(1);
      lastPageRef.current = 0; // Сбрасываем, чтобы загрузить новую страницу
    }
  }, [debouncedSearchText]);

  useEffect(() => {
    // Загружаем меню при изменении страницы или поискового запроса
    if ((debouncedSearchText !== lastSearchRef.current || currentPage !== lastPageRef.current) && !loadingRef.current) {
      loadMenuItems();
    }
  }, [debouncedSearchText, currentPage]);

  useEffect(() => {
    applyFilterAndSort();
  }, [items, priceSortDirection]);

  const loadMenuItems = async () => {
    // Защита от повторных вызовов
    if (loadingRef.current) {
      console.log('[MenuPage] Загрузка уже выполняется, пропускаем повторный запрос');
      return;
    }
    
    try {
      loadingRef.current = true;
      setLoading(true);
      setError(null); // Очищаем предыдущие ошибки при новой загрузке
      lastSearchRef.current = debouncedSearchText;
      lastPageRef.current = currentPage;
      
      const offset = (currentPage - 1) * itemsPerPage;
      
      // Загружаем элементы для текущей страницы
      console.log(`[MenuPage] Загрузка страницы ${currentPage}... search="${debouncedSearchText || 'all'}", offset=${offset}, limit=${itemsPerPage}`);
      
      const pageItems = await api.getMenuItems(debouncedSearchText || undefined, itemsPerPage, offset);
      
      if (!pageItems || !Array.isArray(pageItems)) {
        console.warn('[MenuPage] Получен невалидный ответ от сервера');
        dispatch(setMenuItems([]));
        setLoading(false);
        loadingRef.current = false;
        return;
      }
      
      console.log(`[MenuPage] Загружено ${pageItems.length} элементов для страницы ${currentPage}`);
      
      // Если загрузили меньше, чем itemsPerPage, значит это последняя страница
      // Устанавливаем totalItems примерно (текущая страница * itemsPerPage + загруженные)
      if (pageItems.length < itemsPerPage) {
        setTotalItems((currentPage - 1) * itemsPerPage + pageItems.length);
      } else {
        // Если загрузили полную страницу, предполагаем, что есть еще страницы
        // Устанавливаем минимум на следующую страницу
        setTotalItems(currentPage * itemsPerPage + 1);
      }
      
      dispatch(setMenuItems(pageItems));
      
      setLoading(false);
      loadingRef.current = false;
      
      // Загружаем рейтинги для элементов текущей страницы
      if (pageItems.length > 0) {
        await loadRatingsForItems(pageItems);
      }
    } catch (err: any) {
      console.error('[MenuPage] Error loading menu:', err);
      setLoading(false);
      loadingRef.current = false;
      lastSearchRef.current = undefined; // Сбрасываем, чтобы можно было повторить
      lastPageRef.current = 0;
      
      // Устанавливаем сообщение об ошибке для пользователя
      const errorMessage = err?.error || err?.error_message || err?.message || 'Не удалось загрузить меню. Попробуйте обновить страницу.';
      setError(errorMessage);
      
      // Устанавливаем пустой массив при ошибке
      dispatch(setMenuItems([]));
    }
  };

  const loadRatingsForItems = async (items: MenuItem[]) => {
    const ratings: Record<number, { average: number; count: number }> = {};
    for (const item of items) {
      try {
        const data = await api.getReviewsByMenuItem(item.id);
        ratings[item.id] = {
          average: data.averageRating || 0,
          count: data.reviewCount || 0,
        };
      } catch (err) {
        ratings[item.id] = { average: 0, count: 0 };
      }
    }
    setItemRatings(ratings);
  };

  const applyFilterAndSort = () => {
    let filtered = [...items];

    if (priceSortDirection === 1) {
      filtered = filtered.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
    } else if (priceSortDirection === -1) {
      filtered = filtered.sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
    } else {
      filtered = filtered.sort((a, b) => a.name.localeCompare(b.name));
    }

    dispatch(setFilteredItems(filtered));
  };


  const handleAddToCart = (item: MenuItem) => {
    dispatch(addItem({ item }));
  };

  const handleRemoveFromCart = (item: MenuItem) => {
    dispatch(removeItem(item));
  };

  const getItemQuantity = (itemId: number) => {
    const cartItem = cartItems.find((ci) => ci.item.id === itemId);
    return cartItem ? cartItem.quantity : 0;
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#A4BA91', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ color: 'white', fontSize: '24px' }}>Loading...</div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px' }}>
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
              onClick={() => {
                setError(null);
                loadMenuItems(); // Попытка перезагрузить
              }}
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
              Повторить
            </button>
            <button
              onClick={() => setError(null)}
              style={{
                background: 'rgba(255,255,255,0.2)',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                padding: '5px 15px',
                cursor: 'pointer',
                marginLeft: '10px',
              }}
            >
              ✕
            </button>
          </div>
        )}
        
        <div style={{ marginBottom: '30px', display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Search..."
            value={searchText}
            onChange={(e) => dispatch(setSearchText(e.target.value))}
            style={{
              flex: 1,
              padding: '10px',
              borderRadius: '10px',
              border: 'none',
              fontSize: '16px',
            }}
          />
          <button
            onClick={() => dispatch(setPriceSortDirection(1))}
            style={{
              padding: '10px 20px',
              background: priceSortDirection === 1 ? '#308400' : '#22C55E',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              cursor: 'pointer',
            }}
          >
            Price ↑
          </button>
          <button
            onClick={() => dispatch(setPriceSortDirection(-1))}
            style={{
              padding: '10px 20px',
              background: priceSortDirection === -1 ? '#308400' : '#22C55E',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              cursor: 'pointer',
            }}
          >
            Price ↓
          </button>
          {currentUser?.accountType === 'admin' && (
            <button
              onClick={() => navigate('/add-item')}
              style={{
                padding: '10px 20px',
                background: '#308400',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
              }}
            >
              Add Item
            </button>
          )}
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: '20px',
        }}>
          {filteredItems.map((item) => {
            const quantity = getItemQuantity(item.id);
            return (
              <div
                key={item.id}
                onClick={() => setSelectedItemForDetail(item)}
                style={{
                  background: '#E9E9E9',
                  borderRadius: '10px',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  cursor: 'pointer',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-5px)';
                  e.currentTarget.style.boxShadow = '0 5px 15px rgba(0,0,0,0.2)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <img
                  src={item.imagePath || '/images/burger.png'}
                  alt={item.name}
                  style={{ width: '100%', height: '200px', objectFit: 'cover', borderRadius: '10px', marginBottom: '15px' }}
                />
                <h3 style={{ marginBottom: '10px', fontSize: '20px' }}>
                  {item.nameHighlight && item.nameHighlight.includes('<mark>') ? (
                    <span dangerouslySetInnerHTML={{ __html: item.nameHighlight }} />
                  ) : (
                    item.name
                  )}
                </h3>
                <p style={{ marginBottom: '10px', color: '#667', fontSize: '14px' }}>
                  {item.highlight && item.highlight.includes('<mark>') ? (
                    <span dangerouslySetInnerHTML={{ __html: item.highlight }} />
                  ) : (
                    item.description
                  )}
                </p>
                <div style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  {itemRatings[item.id] && itemRatings[item.id].average > 0 ? (
                    <>
                      <span style={{ fontSize: '16px', fontWeight: 'bold' }}>
                        {itemRatings[item.id].average.toFixed(1)}
                      </span>
                      <span style={{ fontSize: '16px' }}>
                        {'★'.repeat(Math.round(itemRatings[item.id].average))}
                        {'☆'.repeat(5 - Math.round(itemRatings[item.id].average))}
                      </span>
                      <span style={{ fontSize: '12px', color: '#666' }}>
                        ({itemRatings[item.id].count})
                      </span>
                    </>
                  ) : (
                    <span style={{ fontSize: '14px', color: '#666' }}>Нет оценок</span>
                  )}
                  <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>
                    {currentUser?.accountType === 'admin' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/add-item/${item.id}`);
                        }}
                        style={{
                          padding: '5px 15px',
                          background: '#308400',
                          color: 'white',
                          border: 'none',
                          borderRadius: '5px',
                          cursor: 'pointer',
                          fontSize: '12px',
                        }}
                      >
                        Редактировать
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItemForReview(item);
                      }}
                      style={{
                        padding: '5px 15px',
                        background: '#22C55E',
                        color: 'white',
                        border: 'none',
                        borderRadius: '5px',
                        cursor: 'pointer',
                        fontSize: '12px',
                      }}
                    >
                      Отзывы
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                  <span style={{ fontSize: '18px', fontWeight: 'bold' }}>${item.price}</span>
                  {quantity > 0 ? (
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveFromCart(item);
                        }}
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
                      <span style={{ fontSize: '18px', fontWeight: 'bold' }}>{quantity}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddToCart(item);
                        }}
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
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddToCart(item);
                      }}
                      style={{
                        padding: '10px 20px',
                        background: '#308400',
                        color: 'white',
                        border: 'none',
                        borderRadius: '10px',
                        cursor: 'pointer',
                      }}
                    >
                      Add to Cart
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        
        {/* Пагинация */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px', padding: '20px' }}>
          <button
            onClick={() => setCurrentPage(1)}
            disabled={currentPage === 1 || loading}
            style={{
              padding: '10px 20px',
              background: currentPage === 1 || loading ? '#ccc' : '#308400',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              cursor: currentPage === 1 || loading ? 'not-allowed' : 'pointer',
            }}
          >
            В начало
          </button>
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1 || loading}
            style={{
              padding: '10px 20px',
              background: currentPage === 1 || loading ? '#ccc' : '#308400',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              cursor: currentPage === 1 || loading ? 'not-allowed' : 'pointer',
            }}
          >
            Предыдущая
          </button>
          <span style={{ color: 'white', fontSize: '16px' }}>
            Страница {currentPage} {totalItems > 0 && `из ${Math.ceil(totalItems / itemsPerPage)}`}
          </span>
          <button
            onClick={() => setCurrentPage(prev => prev + 1)}
            disabled={loading || (totalItems > 0 && currentPage >= Math.ceil(totalItems / itemsPerPage))}
            style={{
              padding: '10px 20px',
              background: (loading || (totalItems > 0 && currentPage >= Math.ceil(totalItems / itemsPerPage))) ? '#ccc' : '#308400',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              cursor: (loading || (totalItems > 0 && currentPage >= Math.ceil(totalItems / itemsPerPage))) ? 'not-allowed' : 'pointer',
            }}
          >
            Следующая
          </button>
        </div>
        
        {filteredItems.length > 0 && (
          <div style={{ textAlign: 'center', padding: '10px', color: 'white' }}>
            Показано элементов: {filteredItems.length} {totalItems > 0 && `из ${totalItems}`}
          </div>
        )}
      </div>
      {selectedItemForReview && (
        <ReviewModal
          menuItemId={selectedItemForReview.id}
          menuItemName={selectedItemForReview.name}
          isOpen={!!selectedItemForReview}
          onClose={() => {
            setSelectedItemForReview(null);
            // Обновляем рейтинги после закрытия модального окна
            loadRatingsForItems(items);
          }}
          onReviewAdded={() => {
            // Обновляем рейтинги после добавления отзыва
            loadRatingsForItems(items);
          }}
        />
      )}
      {selectedItemForDetail && (
        <MenuItemDetailModal
          menuItem={selectedItemForDetail}
          isOpen={!!selectedItemForDetail}
          onClose={() => {
            setSelectedItemForDetail(null);
            // Обновляем рейтинги после закрытия модального окна
            loadRatingsForItems(items);
          }}
          onReviewAdded={() => {
            // Обновляем рейтинги после добавления отзыва
            loadRatingsForItems(items);
          }}
        />
      )}
    </div>
  );
};

export default MenuPage;

