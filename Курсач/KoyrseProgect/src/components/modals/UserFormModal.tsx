import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { User } from '../../types';

interface UserFormModalProps {
  user: User | null;
  onClose: () => void;
  onSave: () => void;
}

const UserFormModal: React.FC<UserFormModalProps> = ({ user, onClose, onSave }) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [accountType, setAccountType] = useState<'admin' | 'user' | 'guest'>('user');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setEmail(user.email);
      setPhoneNumber(user.phoneNumber);
      setAccountType(user.accountType);
    } else {
      setFullName('');
      setEmail('');
      setPhoneNumber('');
      setAccountType('user');
    }
  }, [user]);

  const validateFullName = (name: string) => {
    return /^[\p{L}]+(?: [\p{L}]+)+$/u.test(name);
  };

  const validateEmail = (email: string) => {
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  };

  const validatePhone = (phone: string) => {
    return /^\+\d{7,15}$/.test(phone);
  };

  const handleSave = async () => {
    setError('');

    if (!fullName.trim() || !validateFullName(fullName)) {
      setError('Full Name is required and must contain at least two words with only letters.');
      return;
    }

    if (!email.trim() || !validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!phoneNumber.trim() || !validatePhone(phoneNumber)) {
      setError('Phone number is required and must be in the format +1234567890 without spaces or other characters.');
      return;
    }

    const allowedTypes = ['admin', 'user', 'guest'];
    if (!accountType || !allowedTypes.includes(accountType)) {
      setError(`Account Type is required and must be one of the following: ${allowedTypes.join(', ')}.`);
      return;
    }

    try {
      if (user) {
        await api.updateUser(user.id, {
          fullName,
          email,
          phoneNumber,
          accountType,
        });
      } else {
        await api.createUser({
          fullName,
          email,
          phoneNumber,
          accountType,
        });
      }
      onSave();
    } catch (err: any) {
      setError('Ошибка при сохранении: ' + err.message);
    }
  };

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
          padding: '30px',
          borderRadius: '10px',
          width: '500px',
          maxWidth: '90%',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginBottom: '20px' }}>{user ? 'Edit User' : 'Add User'}</h2>
        {error && (
          <div style={{ background: '#ffebee', padding: '10px', borderRadius: '5px', marginBottom: '15px', color: 'red' }}>
            {error}
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '5px' }}>Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px' }}>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px' }}>Phone Number</label>
            <input
              type="text"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px' }}>Account Type</label>
            <select
              value={accountType}
              onChange={(e) => setAccountType(e.target.value as any)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            >
              <option value="admin">Admin</option>
              <option value="user">User</option>
              <option value="guest">Guest</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={handleSave}
              style={{
                flex: 1,
                padding: '10px',
                background: '#308400',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
              }}
            >
              Save
            </button>
            <button
              onClick={onClose}
              style={{
                flex: 1,
                padding: '10px',
                background: '#666',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserFormModal;

