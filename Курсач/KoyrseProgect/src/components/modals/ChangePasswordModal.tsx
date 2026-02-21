import React, { useState } from 'react';
import { api } from '../../services/api';

interface ChangePasswordModalProps {
  userId: number;
  onClose: () => void;
  onSuccess: () => void;
}

const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ userId, onClose, onSuccess }) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const isValidPassword = (pwd: string) => {
    let hasLetter = false;
    let hasDigit = false;
    for (const c of pwd) {
      if (/[A-Za-z]/.test(c)) hasLetter = true;
      if (/\d/.test(c)) hasDigit = true;
      if (hasLetter && hasDigit) return true;
    }
    return false;
  };

  const handleSave = async () => {
    setError('');
    
    if (!password || password !== confirmPassword) {
      setError('Пароли не совпадают или пустые');
      return;
    }

    if (!isValidPassword(password)) {
      setError('Пароль должен содержать минимум одну букву и одну цифру');
      return;
    }

    try {
      await api.changePassword(userId, password);
      alert('Пароль успешно установлен');
      onSuccess();
    } catch (err: any) {
      setError('Ошибка: ' + err.message);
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
          width: '400px',
          maxWidth: '90%',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginBottom: '20px' }}>Change Password</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <input
            type="password"
            placeholder="New Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
          />
          <input
            type="password"
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            style={{ padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
          />
          {error && <div style={{ color: 'red', fontSize: '14px' }}>{error}</div>}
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

export default ChangePasswordModal;

