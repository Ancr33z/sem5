import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setOrders, updateOrderStatus } from '../store/slices/ordersSlice';
import { addItem, clearCart } from '../store/slices/cartSlice';
import { updateUser, clearUser } from '../store/slices/userSlice';
import { api } from '../services/api';
import Navigation from '../components/Navigation';
import ChangePasswordModal from '../components/modals/ChangePasswordModal';
import { MenuItem, UserReview } from '../types';

const AccountPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((state) => state.user.currentUser);
  const orders = useAppSelector((state) => state.orders.orders);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'orders' | 'reviews'>('orders');
  const [reviews, setReviews] = useState<UserReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [editingReview, setEditingReview] = useState<UserReview | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editReviewText, setEditReviewText] = useState('');

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.fullName || '');
      setEmail(currentUser.email || '');
      setPhone(currentUser.phoneNumber || '');
      setImagePath(currentUser.imagePath || '');
      loadOrders();
    }
  }, [currentUser]);

  useEffect(() => {
    if (activeTab === 'reviews' && currentUser) {
      loadReviews();
    }
  }, [activeTab, currentUser]);

  const loadOrders = async () => {
    if (!currentUser) return;
    try {
      const ordersData = await api.getOrders(currentUser.id);
      dispatch(setOrders(ordersData));
      setLoading(false);
    } catch (err) {
      console.error('Error loading orders:', err);
      setLoading(false);
    }
  };

  const loadReviews = async () => {
    if (!currentUser) return;
    setReviewsLoading(true);
    try {
      const reviewsData = await api.getUserReviews(currentUser.id);
      setReviews(reviewsData || []);
    } catch (err) {
      console.error('Error loading reviews:', err);
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  };

  const handleEditReview = (review: UserReview) => {
    setEditingReview(review);
    setEditRating(review.rating);
    setEditReviewText(review.reviewText);
  };

  const handleSaveReview = async () => {
    if (!currentUser || !editingReview) return;
    
    try {
      await api.updateReview(editingReview.id, {
        userId: currentUser.id,
        rating: editRating,
        reviewText: editReviewText,
      });
      setEditingReview(null);
      await loadReviews();
      alert('Отзыв обновлен успешно!');
    } catch (err: any) {
      alert('Ошибка при обновлении отзыва: ' + (err.error || err.message));
    }
  };

  const handleDeleteReview = async (reviewId: number) => {
    if (!currentUser) return;
    if (!confirm('Вы уверены, что хотите удалить этот отзыв?')) return;
    
    try {
      await api.deleteReview(reviewId, currentUser.id);
      await loadReviews();
      alert('Отзыв удален успешно!');
    } catch (err: any) {
      alert('Ошибка при удалении отзыва: ' + (err.error || err.message));
    }
  };

  const handleSave = async () => {
    if (!currentUser) return;

    try {
      await api.updateUser(currentUser.id, {
        fullName: name,
        email,
        phoneNumber: phone,
        imagePath: imagePath || currentUser.imagePath,
      });

      dispatch(updateUser({
        fullName: name,
        email,
        phoneNumber: phone,
        imagePath: imagePath || currentUser.imagePath,
      }));

      alert('Changes saved successfully!');
    } catch (err: any) {
      alert('Ошибка при сохранении: ' + (err.error || err.message));
    }
  };

  const handleRepeatOrder = async (orderId: number) => {
    try {
      const items = await api.getOrderItems(orderId);
      items.forEach((item: any) => {
        const menuItem: MenuItem = {
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.price,
          imagePath: item.imagePath,
          fullDescription: item.fullDescription || item.description,
          category: item.category || '',
        };
        dispatch(addItem({ item: menuItem, quantity: item.quantity }));
      });
      alert(`Order #${orderId} repeated: ${items.length} items added to cart.`);
      navigate('/basket');
    } catch (err: any) {
      alert('Ошибка при повторении заказа: ' + err.message);
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: 'confirmed' | 'cancelled') => {
    if (!currentUser || currentUser.accountType !== 'admin') return;

    try {
      await api.updateOrderStatus(orderId, status);
      dispatch(updateOrderStatus({ id: orderId, status }));
      await loadOrders();
      alert(`Order #${orderId} is now ${status}.`);
    } catch (err: any) {
      alert('Ошибка при обновлении статуса: ' + err.message);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'green';
      case 'cancelled': return 'red';
      default: return 'gray';
    }
  };

  if (!currentUser) {
    return <div>Loading...</div>;
  }

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
        <h1 style={{ color: 'white', marginBottom: '30px' }}>Account</h1>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '30px' }}>
          <div style={{ background: '#E9E9E9', padding: '20px', borderRadius: '10px' }}>
            <h2 style={{ marginBottom: '20px' }}>Profile</h2>
            
            {/* Отображение картинки пользователя */}
            <div style={{ marginBottom: '20px', textAlign: 'center' }}>
              <div style={{
                width: '150px',
                height: '150px',
                borderRadius: '50%',
                margin: '0 auto 15px',
                overflow: 'hidden',
                border: '3px solid #308400',
                background: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <img
                  src={
                    imagePath
                      ? imagePath.startsWith('http') || imagePath.startsWith('/images/')
                        ? imagePath
                        : `/images/${imagePath}`
                      : currentUser?.imagePath
                      ? currentUser.imagePath.startsWith('http') || currentUser.imagePath.startsWith('/images/')
                        ? currentUser.imagePath
                        : `/images/${currentUser.imagePath}`
                      : '/images/account.jpg'
                  }
                  alt="User avatar"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/images/account.jpg';
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Full Name</label>
              <input
                type="text"
                value={name || ''}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter full name"
                style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '16px' }}
              />
            </div>
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Email</label>
              <input
                type="email"
                value={email || ''}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter email"
                style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '16px' }}
              />
            </div>
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Phone</label>
              <input
                type="text"
                value={phone || ''}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter phone number"
                style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '16px' }}
              />
            </div>
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Profile Image</label>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      try {
                        const result = await api.uploadImage(file);
                        setImagePath(result.imagePath);
                        alert('Изображение загружено успешно!');
                      } catch (err: any) {
                        alert('Ошибка при загрузке: ' + (err.error || err.message));
                      }
                    }
                  }}
                  style={{ flex: 1, padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '16px' }}
                />
              </div>
              <input
                type="text"
                value={imagePath || ''}
                onChange={(e) => setImagePath(e.target.value)}
                placeholder="Или введите путь к изображению (например, account.jpg)"
                style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '16px', marginTop: '10px' }}
              />
              <small style={{ color: '#666', fontSize: '12px' }}>
                Загрузите изображение или введите путь к файлу (например, account.jpg) или полный URL
              </small>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                onClick={handleSave}
                style={{
                  padding: '10px 20px',
                  background: '#308400',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: 'pointer',
                }}
              >
                Save Changes
              </button>
              <button
                onClick={() => setShowChangePassword(true)}
                style={{
                  padding: '10px 20px',
                  background: '#22C55E',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: 'pointer',
                }}
              >
                Change Password
              </button>
              <button
                onClick={() => {
                  dispatch(clearUser());
                  dispatch(clearCart());
                  navigate('/login');
                }}
                style={{
                  padding: '10px 20px',
                  background: '#dc2626',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: 'pointer',
                }}
              >
                Logout
              </button>
            </div>
            {currentUser.accountType === 'admin' && (
              <div style={{ marginTop: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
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
                  Add Menu Item
                </button>
                <button
                  onClick={() => navigate('/promotions')}
                  style={{
                    padding: '10px 20px',
                    background: '#308400',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    cursor: 'pointer',
                  }}
                >
                  Promotions
                </button>
                <button
                  onClick={() => navigate('/manage-users')}
                  style={{
                    padding: '10px 20px',
                    background: '#308400',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    cursor: 'pointer',
                  }}
                >
                  Manage Users
                </button>
                <button
                  onClick={() => navigate('/manage-orders')}
                  style={{
                    padding: '10px 20px',
                    background: '#308400',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    cursor: 'pointer',
                  }}
                >
                  Manage Orders
                </button>
                <button
                  onClick={() => navigate('/data-management')}
                  style={{
                    padding: '10px 20px',
                    background: '#308400',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    cursor: 'pointer',
                  }}
                >
                  Data Management
                </button>
                <button
                  onClick={() => navigate('/statistics')}
                  style={{
                    padding: '10px 20px',
                    background: '#308400',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    cursor: 'pointer',
                  }}
                >
                  Statistics
                </button>
              </div>
            )}
          </div>

          <div style={{ background: '#E9E9E9', padding: '20px', borderRadius: '10px' }}>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', borderBottom: '2px solid #ccc', paddingBottom: '10px' }}>
              <button
                onClick={() => setActiveTab('orders')}
                style={{
                  padding: '10px 20px',
                  background: activeTab === 'orders' ? '#308400' : '#ccc',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontWeight: activeTab === 'orders' ? 'bold' : 'normal',
                }}
              >
                Orders
              </button>
              <button
                onClick={() => setActiveTab('reviews')}
                style={{
                  padding: '10px 20px',
                  background: activeTab === 'reviews' ? '#308400' : '#ccc',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontWeight: activeTab === 'reviews' ? 'bold' : 'normal',
                }}
              >
                My Reviews
              </button>
            </div>

            {activeTab === 'orders' ? (
              <>
                <h2 style={{ marginBottom: '20px' }}>Orders</h2>
                {loading ? (
                  <div>Loading orders...</div>
                ) : orders.length === 0 ? (
                  <div>No orders yet</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {orders.map((order) => (
                      <div
                        key={order.id}
                        style={{
                          padding: '15px',
                          background: 'white',
                          borderRadius: '10px',
                          border: `2px solid ${getStatusColor(order.paymentStatus)}`,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <div>
                            <div style={{ fontWeight: 'bold' }}>Order #{order.id}</div>
                            <div style={{ fontSize: '14px', color: '#666' }}>
                              {new Date(order.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                          <div>
                            <div style={{ fontWeight: 'bold', color: getStatusColor(order.paymentStatus) }}>
                              {order.paymentStatus}
                            </div>
                            <div>${order.totalAmount.toFixed(2)}</div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <button
                            onClick={() => handleRepeatOrder(order.id)}
                            style={{
                              padding: '5px 15px',
                              background: '#22C55E',
                              color: 'white',
                              border: 'none',
                              borderRadius: '5px',
                              cursor: 'pointer',
                              fontSize: '14px',
                            }}
                          >
                            Repeat
                          </button>
                          {currentUser.accountType === 'admin' && order.paymentStatus === 'pending' && (
                            <>
                              <button
                                onClick={() => handleUpdateOrderStatus(order.id, 'confirmed')}
                                style={{
                                  padding: '5px 15px',
                                  background: 'green',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '5px',
                                  cursor: 'pointer',
                                  fontSize: '14px',
                                }}
                              >
                                Confirm
                              </button>
                              <button
                                onClick={() => handleUpdateOrderStatus(order.id, 'cancelled')}
                                style={{
                                  padding: '5px 15px',
                                  background: 'red',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '5px',
                                  cursor: 'pointer',
                                  fontSize: '14px',
                                }}
                              >
                                Cancel
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 style={{ marginBottom: '20px' }}>My Reviews</h2>
                {reviewsLoading ? (
                  <div>Loading reviews...</div>
                ) : reviews.length === 0 ? (
                  <div>No reviews yet</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    {reviews.map((review) => (
                      <div
                        key={review.id}
                        style={{
                          padding: '15px',
                          background: 'white',
                          borderRadius: '10px',
                          border: '2px solid #308400',
                        }}
                      >
                        {editingReview?.id === review.id ? (
                          <div>
                            <div style={{ marginBottom: '10px' }}>
                              <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>{review.burgerName}</div>
                              <div style={{ fontSize: '12px', color: '#666' }}>
                                {new Date(review.createdAt).toLocaleDateString()}
                              </div>
                            </div>
                            <div style={{ marginBottom: '10px' }}>
                              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Rating</label>
                              <select
                                value={editRating}
                                onChange={(e) => setEditRating(parseInt(e.target.value))}
                                style={{ width: '100%', padding: '5px', borderRadius: '5px', border: '1px solid #ccc' }}
                              >
                                {[1, 2, 3, 4, 5].map((r) => (
                                  <option key={r} value={r}>{r} {r === 1 ? 'star' : 'stars'}</option>
                                ))}
                              </select>
                            </div>
                            <div style={{ marginBottom: '10px' }}>
                              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Review Text</label>
                              <textarea
                                value={editReviewText}
                                onChange={(e) => setEditReviewText(e.target.value)}
                                rows={4}
                                style={{ width: '100%', padding: '5px', borderRadius: '5px', border: '1px solid #ccc', fontSize: '14px' }}
                              />
                            </div>
                            <div style={{ display: 'flex', gap: '10px' }}>
                              <button
                                onClick={handleSaveReview}
                                style={{
                                  padding: '5px 15px',
                                  background: '#22C55E',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '5px',
                                  cursor: 'pointer',
                                  fontSize: '14px',
                                }}
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setEditingReview(null)}
                                style={{
                                  padding: '5px 15px',
                                  background: '#666',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '5px',
                                  cursor: 'pointer',
                                  fontSize: '14px',
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                              <div>
                                <div style={{ fontWeight: 'bold' }}>{review.burgerName}</div>
                                <div style={{ fontSize: '14px', color: '#666' }}>
                                  {new Date(review.createdAt).toLocaleDateString()}
                                </div>
                              </div>
                              <div>
                                <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                                  {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                                </div>
                              </div>
                            </div>
                            <div style={{ marginBottom: '10px' }}>
                              {review.reviewText}
                            </div>
                            <div style={{ display: 'flex', gap: '10px' }}>
                              <button
                                onClick={() => handleEditReview(review)}
                                style={{
                                  padding: '5px 15px',
                                  background: '#308400',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '5px',
                                  cursor: 'pointer',
                                  fontSize: '14px',
                                }}
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDeleteReview(review.id)}
                                style={{
                                  padding: '5px 15px',
                                  background: '#dc2626',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '5px',
                                  cursor: 'pointer',
                                  fontSize: '14px',
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {showChangePassword && currentUser && (
        <ChangePasswordModal
          userId={currentUser.id}
          onClose={() => setShowChangePassword(false)}
          onSuccess={() => setShowChangePassword(false)}
        />
      )}
    </div>
  );
};

export default AccountPage;

