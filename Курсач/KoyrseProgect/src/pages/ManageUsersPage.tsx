import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import Navigation from '../components/Navigation';
import UserFormModal from '../components/modals/UserFormModal';
import { User } from '../types';

const ManageUsersPage: React.FC = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [editingUser, setEditingUser] = useState<User | null | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const usersData = await api.getUsers();
      setUsers(usersData);
      setLoading(false);
    } catch (err) {
      console.error('Error loading users:', err);
      setLoading(false);
    }
  };

  const handleBan = async (user: User) => {
    if (!confirm(`Are you sure you want to ban user «${user.fullName}» (ID=${user.id})?`)) {
      return;
    }

    try {
      await api.banUser(user.id, true);
      await loadUsers();
    } catch (err: any) {
      alert('Ошибка при блокировке: ' + err.message);
    }
  };

  const handleUnban = async (user: User) => {
    if (!confirm(`Are you sure you want to unban user «${user.fullName}» (ID=${user.id})?`)) {
      return;
    }

    try {
      await api.banUser(user.id, false);
      await loadUsers();
    } catch (err: any) {
      alert('Ошибка при разблокировке: ' + err.message);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <h1 style={{ color: 'white' }}>Manage Users</h1>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => setEditingUser(null)}
              style={{
                padding: '10px 20px',
                background: '#308400',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
              }}
            >
              Add User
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
                  <th style={{ padding: '10px', textAlign: 'left' }}>Name</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Email</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Phone</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Type</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Banned</th>
                  <th style={{ padding: '10px', textAlign: 'left' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} style={{ borderBottom: '1px solid #ddd' }}>
                    <td style={{ padding: '10px' }}>{user.id}</td>
                    <td style={{ padding: '10px' }}>{user.fullName}</td>
                    <td style={{ padding: '10px' }}>{user.email}</td>
                    <td style={{ padding: '10px' }}>{user.phoneNumber}</td>
                    <td style={{ padding: '10px' }}>{user.accountType}</td>
                    <td style={{ padding: '10px' }}>{user.banned ? 'Yes' : 'No'}</td>
                    <td style={{ padding: '10px' }}>
                      <div style={{ display: 'flex', gap: '5px' }}>
                        <button
                          onClick={() => setEditingUser(user)}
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
                          Edit
                        </button>
                        {user.banned ? (
                          <button
                            onClick={() => handleUnban(user)}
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
                            Unban
                          </button>
                        ) : (
                          <button
                            onClick={() => handleBan(user)}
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
                            Ban
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {editingUser !== undefined && (
        <UserFormModal
          user={editingUser}
          onClose={() => setEditingUser(undefined)}
          onSave={async () => {
            await loadUsers();
            setEditingUser(undefined);
          }}
        />
      )}
    </div>
  );
};

export default ManageUsersPage;

