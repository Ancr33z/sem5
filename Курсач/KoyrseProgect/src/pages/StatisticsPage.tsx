import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { api } from '../services/api';
import Navigation from '../components/Navigation';

interface GeneralStats {
  total_users: number;
  total_orders: number;
  total_revenue: number;
  total_menu_items: number;
  total_reviews: number;
  active_promotions: number;
  pending_orders: number;
  completed_orders: number;
}

interface SalesStats {
  total_sales: number;
  order_count: number;
  average_order_value: number;
  daily_sales: Array<{
    date: string;
    total: number;
    count: number;
  }>;
}

interface PopularItem {
  menu_item_id: number;
  name: string;
  category: string;
  price: number;
  total_quantity: number;
  total_revenue: number;
  order_count: number;
  average_rating: number;
  review_count: number;
}

interface UserStats {
  total_users: number;
  active_users: number;
  new_users_today: number;
  new_users_week: number;
  new_users_month: number;
  banned_users: number;
  top_customers: Array<{
    user_id: number;
    full_name: string;
    email: string;
    total_orders: number;
    total_spent: number;
    average_order_value: number;
    last_order_date: string;
  }>;
}

interface ReviewsStats {
  total_reviews: number;
  average_rating: number;
  rating_distribution: Array<{
    rating: number;
    count: number;
  }>;
  recent_reviews: Array<{
    id: number;
    rating: number;
    review_text: string;
    user_name: string;
    menu_item_name: string;
    created_at: string;
  }>;
}

interface PromotionsStats {
  total_promotions: number;
  active_promotions: number;
  expired_promotions: number;
  promotions_list: Array<{
    id: number;
    promo_code: string;
    description: string;
    discount_type: string;
    discount_value: number;
    valid_from: string;
    valid_to: string;
    active: boolean;
    is_expired: boolean;
    is_active_now: boolean;
  }>;
}

const StatisticsPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = useAppSelector((state) => state.user.currentUser);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'general' | 'sales' | 'items' | 'users' | 'reviews' | 'promotions'>('general');
  
  const [generalStats, setGeneralStats] = useState<GeneralStats | null>(null);
  const [salesStats, setSalesStats] = useState<SalesStats | null>(null);
  const [popularItems, setPopularItems] = useState<PopularItem[]>([]);
  const [usersStats, setUsersStats] = useState<UserStats | null>(null);
  const [reviewsStats, setReviewsStats] = useState<ReviewsStats | null>(null);
  const [promotionsStats, setPromotionsStats] = useState<PromotionsStats | null>(null);
  
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  useEffect(() => {
    if (!currentUser || currentUser.accountType !== 'admin') {
      navigate('/account');
      return;
    }
    loadStatistics();
  }, [currentUser, activeTab, dateFrom, dateTo]);

  const loadStatistics = async () => {
    if (!currentUser) return;
    
    setLoading(true);
    try {
      switch (activeTab) {
        case 'general':
          const general = await api.getGeneralStatistics(currentUser.id);
          setGeneralStats(general);
          break;
        case 'sales':
          const sales = await api.getSalesStatistics(
            currentUser.id,
            dateFrom || undefined,
            dateTo || undefined
          );
          setSalesStats(sales);
          break;
        case 'items':
          const items = await api.getPopularItems(
            currentUser.id,
            10,
            dateFrom || undefined,
            dateTo || undefined
          );
          setPopularItems(items.items || []);
          break;
        case 'users':
          const users = await api.getUsersStatistics(currentUser.id);
          setUsersStats(users);
          break;
        case 'reviews':
          const reviews = await api.getReviewsStatistics(currentUser.id);
          setReviewsStats(reviews);
          break;
        case 'promotions':
          const promotions = await api.getPromotionsStatistics(currentUser.id);
          setPromotionsStats(promotions);
          break;
      }
    } catch (err: any) {
      const errorMessage = err.error || err.message || '';
      
      // Проверяем, связана ли ошибка с будущей датой
      if (errorMessage.includes('будущем') || errorMessage.includes('не может быть в будущем')) {
        // Сбрасываем даты при ошибке с будущей датой
        setDateFrom('');
        setDateTo('');
        alert('Ошибка: ' + errorMessage + '\nДаты были сброшены.');
      } else {
        alert('Ошибка при загрузке статистики: ' + errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: 'RUB',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('ru-RU');
  };

  if (!currentUser || currentUser.accountType !== 'admin') {
    return null;
  }

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', maxWidth: '1400px', margin: '0 auto' }}>
        <h1 style={{ color: 'white', marginBottom: '30px' }}>Статистика</h1>

        {/* Табы */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
          {(['general', 'sales', 'items', 'users', 'reviews', 'promotions'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '10px 20px',
                background: activeTab === tab ? '#308400' : '#E9E9E9',
                color: activeTab === tab ? 'white' : '#333',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
                fontWeight: activeTab === tab ? 'bold' : 'normal',
              }}
            >
              {tab === 'general' && 'Общая'}
              {tab === 'sales' && 'Продажи'}
              {tab === 'items' && 'Популярные блюда'}
              {tab === 'users' && 'Пользователи'}
              {tab === 'reviews' && 'Отзывы'}
              {tab === 'promotions' && 'Промокоды'}
            </button>
          ))}
        </div>

        {/* Фильтры по дате (для продаж и популярных блюд) */}
        {(activeTab === 'sales' || activeTab === 'items') && (
          <div style={{ 
            background: '#E9E9E9', 
            padding: '15px', 
            borderRadius: '10px', 
            marginBottom: '20px',
            display: 'flex',
            gap: '10px',
            alignItems: 'center',
            flexWrap: 'wrap'
          }}>
            <label>
              С:
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                style={{ marginLeft: '5px', padding: '5px', borderRadius: '5px', border: '1px solid #ccc' }}
              />
            </label>
            <label>
              По:
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                style={{ marginLeft: '5px', padding: '5px', borderRadius: '5px', border: '1px solid #ccc' }}
              />
            </label>
            <button
              onClick={() => {
                setDateFrom('');
                setDateTo('');
              }}
              style={{
                padding: '5px 15px',
                background: '#666',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer',
              }}
            >
              Сбросить
            </button>
          </div>
        )}

        {/* Контент */}
        <div style={{ background: '#E9E9E9', padding: '30px', borderRadius: '10px' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px' }}>Загрузка...</div>
          ) : (
            <>
              {/* Общая статистика */}
              {activeTab === 'general' && generalStats && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
                  <StatCard title="Всего пользователей" value={generalStats.total_users} />
                  <StatCard title="Всего заказов" value={generalStats.total_orders} />
                  <StatCard title="Общая выручка" value={formatCurrency(generalStats.total_revenue)} />
                  <StatCard title="Элементов меню" value={generalStats.total_menu_items} />
                  <StatCard title="Всего отзывов" value={generalStats.total_reviews} />
                  <StatCard title="Активных промокодов" value={generalStats.active_promotions} />
                  <StatCard title="Заказов в ожидании" value={generalStats.pending_orders} />
                  <StatCard title="Завершенных заказов" value={generalStats.completed_orders} />
                </div>
              )}

              {/* Статистика продаж */}
              {activeTab === 'sales' && salesStats && (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px', marginBottom: '30px' }}>
                    <StatCard title="Общая сумма продаж" value={formatCurrency(salesStats.total_sales)} />
                    <StatCard title="Количество заказов" value={salesStats.order_count} />
                    <StatCard title="Средний чек" value={formatCurrency(salesStats.average_order_value)} />
                  </div>
                  
                  {salesStats.daily_sales && salesStats.daily_sales.length > 0 && (
                    <div>
                      <h3 style={{ marginBottom: '15px' }}>Продажи по дням</h3>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', background: 'white', borderRadius: '10px' }}>
                          <thead>
                            <tr style={{ background: '#308400', color: 'white' }}>
                              <th style={{ padding: '10px', textAlign: 'left' }}>Дата</th>
                              <th style={{ padding: '10px', textAlign: 'right' }}>Сумма</th>
                              <th style={{ padding: '10px', textAlign: 'right' }}>Заказов</th>
                            </tr>
                          </thead>
                          <tbody>
                            {salesStats.daily_sales.map((day, idx) => (
                              <tr key={idx} style={{ borderBottom: '1px solid #ddd' }}>
                                <td style={{ padding: '10px' }}>{formatDate(day.date)}</td>
                                <td style={{ padding: '10px', textAlign: 'right' }}>{formatCurrency(day.total)}</td>
                                <td style={{ padding: '10px', textAlign: 'right' }}>{day.count}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Популярные блюда */}
              {activeTab === 'items' && (
                <div>
                  <h3 style={{ marginBottom: '15px' }}>Топ популярных блюд</h3>
                  {popularItems.length > 0 ? (
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', background: 'white', borderRadius: '10px' }}>
                        <thead>
                          <tr style={{ background: '#308400', color: 'white' }}>
                            <th style={{ padding: '10px', textAlign: 'left' }}>Название</th>
                            <th style={{ padding: '10px', textAlign: 'left' }}>Категория</th>
                            <th style={{ padding: '10px', textAlign: 'right' }}>Цена</th>
                            <th style={{ padding: '10px', textAlign: 'right' }}>Кол-во</th>
                            <th style={{ padding: '10px', textAlign: 'right' }}>Выручка</th>
                            <th style={{ padding: '10px', textAlign: 'right' }}>Заказов</th>
                            <th style={{ padding: '10px', textAlign: 'right' }}>Рейтинг</th>
                            <th style={{ padding: '10px', textAlign: 'right' }}>Отзывов</th>
                          </tr>
                        </thead>
                        <tbody>
                          {popularItems.map((item, idx) => (
                            <tr key={idx} style={{ borderBottom: '1px solid #ddd' }}>
                              <td style={{ padding: '10px', fontWeight: 'bold' }}>{item.name}</td>
                              <td style={{ padding: '10px' }}>{item.category}</td>
                              <td style={{ padding: '10px', textAlign: 'right' }}>{formatCurrency(item.price)}</td>
                              <td style={{ padding: '10px', textAlign: 'right' }}>{item.total_quantity}</td>
                              <td style={{ padding: '10px', textAlign: 'right', fontWeight: 'bold' }}>{formatCurrency(item.total_revenue)}</td>
                              <td style={{ padding: '10px', textAlign: 'right' }}>{item.order_count}</td>
                              <td style={{ padding: '10px', textAlign: 'right' }}>{item.average_rating.toFixed(1)}</td>
                              <td style={{ padding: '10px', textAlign: 'right' }}>{item.review_count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div>Нет данных</div>
                  )}
                </div>
              )}

              {/* Статистика пользователей */}
              {activeTab === 'users' && usersStats && (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '30px' }}>
                    <StatCard title="Всего пользователей" value={usersStats.total_users} />
                    <StatCard title="Активных пользователей" value={usersStats.active_users} />
                    <StatCard title="Новых сегодня" value={usersStats.new_users_today} />
                    <StatCard title="Новых за неделю" value={usersStats.new_users_week} />
                    <StatCard title="Новых за месяц" value={usersStats.new_users_month} />
                    <StatCard title="Заблокированных" value={usersStats.banned_users} />
                  </div>
                  
                  {usersStats.top_customers && usersStats.top_customers.length > 0 && (
                    <div>
                      <h3 style={{ marginBottom: '15px' }}>Топ клиентов</h3>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', background: 'white', borderRadius: '10px' }}>
                          <thead>
                            <tr style={{ background: '#308400', color: 'white' }}>
                              <th style={{ padding: '10px', textAlign: 'left' }}>Имя</th>
                              <th style={{ padding: '10px', textAlign: 'left' }}>Email</th>
                              <th style={{ padding: '10px', textAlign: 'right' }}>Заказов</th>
                              <th style={{ padding: '10px', textAlign: 'right' }}>Потрачено</th>
                              <th style={{ padding: '10px', textAlign: 'right' }}>Средний чек</th>
                              <th style={{ padding: '10px', textAlign: 'left' }}>Последний заказ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {usersStats.top_customers.map((customer, idx) => (
                              <tr key={idx} style={{ borderBottom: '1px solid #ddd' }}>
                                <td style={{ padding: '10px', fontWeight: 'bold' }}>{customer.full_name}</td>
                                <td style={{ padding: '10px' }}>{customer.email}</td>
                                <td style={{ padding: '10px', textAlign: 'right' }}>{customer.total_orders}</td>
                                <td style={{ padding: '10px', textAlign: 'right', fontWeight: 'bold' }}>{formatCurrency(customer.total_spent)}</td>
                                <td style={{ padding: '10px', textAlign: 'right' }}>{formatCurrency(customer.average_order_value)}</td>
                                <td style={{ padding: '10px' }}>{formatDate(customer.last_order_date)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Статистика отзывов */}
              {activeTab === 'reviews' && reviewsStats && (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '30px' }}>
                    <StatCard title="Всего отзывов" value={reviewsStats.total_reviews} />
                    <StatCard title="Средний рейтинг" value={reviewsStats.average_rating.toFixed(2)} />
                  </div>
                  
                  {reviewsStats.rating_distribution && reviewsStats.rating_distribution.length > 0 && (
                    <div style={{ marginBottom: '30px' }}>
                      <h3 style={{ marginBottom: '15px' }}>Распределение по рейтингам</h3>
                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        {reviewsStats.rating_distribution.map((dist) => (
                          <div key={dist.rating} style={{ 
                            background: 'white', 
                            padding: '15px', 
                            borderRadius: '10px',
                            textAlign: 'center',
                            minWidth: '100px'
                          }}>
                            <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#308400' }}>{dist.rating} ⭐</div>
                            <div style={{ fontSize: '18px', marginTop: '5px' }}>{dist.count}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {reviewsStats.recent_reviews && reviewsStats.recent_reviews.length > 0 && (
                    <div>
                      <h3 style={{ marginBottom: '15px' }}>Последние отзывы</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {reviewsStats.recent_reviews.map((review) => (
                          <div key={review.id} style={{ 
                            background: 'white', 
                            padding: '15px', 
                            borderRadius: '10px' 
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                              <div>
                                <strong>{review.user_name}</strong> о <strong>{review.menu_item_name}</strong>
                              </div>
                              <div>
                                {review.rating} ⭐ | {formatDate(review.created_at)}
                              </div>
                            </div>
                            <div>{review.review_text}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Статистика промокодов */}
              {activeTab === 'promotions' && promotionsStats && (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '30px' }}>
                    <StatCard title="Всего промокодов" value={promotionsStats.total_promotions} />
                    <StatCard title="Активных" value={promotionsStats.active_promotions} />
                    <StatCard title="Истекших" value={promotionsStats.expired_promotions} />
                  </div>
                  
                  {promotionsStats.promotions_list && promotionsStats.promotions_list.length > 0 && (
                    <div>
                      <h3 style={{ marginBottom: '15px' }}>Список промокодов</h3>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', background: 'white', borderRadius: '10px' }}>
                          <thead>
                            <tr style={{ background: '#308400', color: 'white' }}>
                              <th style={{ padding: '10px', textAlign: 'left' }}>Код</th>
                              <th style={{ padding: '10px', textAlign: 'left' }}>Описание</th>
                              <th style={{ padding: '10px', textAlign: 'left' }}>Тип скидки</th>
                              <th style={{ padding: '10px', textAlign: 'right' }}>Значение</th>
                              <th style={{ padding: '10px', textAlign: 'left' }}>Действует с</th>
                              <th style={{ padding: '10px', textAlign: 'left' }}>Действует до</th>
                              <th style={{ padding: '10px', textAlign: 'center' }}>Статус</th>
                            </tr>
                          </thead>
                          <tbody>
                            {promotionsStats.promotions_list.map((promo) => (
                              <tr key={promo.id} style={{ borderBottom: '1px solid #ddd' }}>
                                <td style={{ padding: '10px', fontWeight: 'bold' }}>{promo.promo_code}</td>
                                <td style={{ padding: '10px' }}>{promo.description}</td>
                                <td style={{ padding: '10px' }}>{promo.discount_type}</td>
                                <td style={{ padding: '10px', textAlign: 'right' }}>{promo.discount_value}</td>
                                <td style={{ padding: '10px' }}>{promo.valid_from ? formatDate(promo.valid_from) : '-'}</td>
                                <td style={{ padding: '10px' }}>{promo.valid_to ? formatDate(promo.valid_to) : '-'}</td>
                                <td style={{ padding: '10px', textAlign: 'center' }}>
                                  <span style={{
                                    padding: '5px 10px',
                                    borderRadius: '5px',
                                    background: promo.is_active_now ? '#22C55E' : promo.is_expired ? '#EF4444' : '#FBBF24',
                                    color: 'white',
                                    fontSize: '12px',
                                    fontWeight: 'bold'
                                  }}>
                                    {promo.is_active_now ? 'Активен' : promo.is_expired ? 'Истек' : 'Неактивен'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const StatCard: React.FC<{ title: string; value: string | number }> = ({ title, value }) => (
  <div style={{ 
    background: 'white', 
    padding: '20px', 
    borderRadius: '10px',
    textAlign: 'center',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
  }}>
    <div style={{ fontSize: '14px', color: '#666', marginBottom: '10px' }}>{title}</div>
    <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#308400' }}>{value}</div>
  </div>
);

export default StatisticsPage;

