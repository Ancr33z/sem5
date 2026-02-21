import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import Navigation from '../components/Navigation';
import { OrderItem } from '../types';

const ManageOrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      const ordersData = await api.getOrders();
      setOrders(ordersData);
      setLoading(false);
    } catch (err) {
      console.error('Error loading orders:', err);
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (orderId: number, status: 'confirmed' | 'cancelled') => {
    if (!confirm(`Are you sure you want to ${status} order #${orderId}?`)) {
      return;
    }

    try {
      await api.updateOrderStatus(orderId, status);
      await loadOrders();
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

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <h1 style={{ color: 'white' }}>Manage Orders</h1>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={loadOrders}
              style={{
                padding: '10px 20px',
                background: '#22C55E',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
              }}
            >
              Refresh
            </button>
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
        </div>

        {loading ? (
          <div style={{ color: 'white', textAlign: 'center' }}>Loading...</div>
        ) : (
          <div style={{ background: '#E9E9E9', padding: '20px', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #ccc' }}>
                  <th style={{ padding: '10px', textAlign: 'left' }}>ID</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Total Amount</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Created At</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Status</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} style={{ borderBottom: '1px solid #ddd' }}>
                    <td style={{ padding: '10px' }}>{order.id}</td>
                    <td style={{ padding: '10px' }}>${order.totalAmount.toFixed(2)}</td>
                    <td style={{ padding: '10px' }}>{new Date(order.createdAt).toLocaleString()}</td>
                    <td style={{ padding: '10px', color: getStatusColor(order.paymentStatus), fontWeight: 'bold' }}>
                      {order.paymentStatus}
                    </td>
                    <td style={{ padding: '10px' }}>
                      {order.paymentStatus === 'pending' && (
                        <div style={{ display: 'flex', gap: '5px' }}>
                          <button
                            onClick={() => handleUpdateStatus(order.id, 'confirmed')}
                            style={{
                              padding: '5px 15px',
                              background: 'green',
                              color: 'white',
                              border: 'none',
                              borderRadius: '5px',
                              cursor: 'pointer',
                              fontSize: '12px',
                            }}
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(order.id, 'cancelled')}
                            style={{
                              padding: '5px 15px',
                              background: 'red',
                              color: 'white',
                              border: 'none',
                              borderRadius: '5px',
                              cursor: 'pointer',
                              fontSize: '12px',
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ManageOrdersPage;

