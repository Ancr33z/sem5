import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../store/hooks';
import { setUser } from '../store/slices/userSlice';
import { api } from '../services/api';
import { getServerStatus } from '../utils/serverCheck';
import ChangePasswordModal from '../components/modals/ChangePasswordModal';

const LoginPage: React.FC = () => {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [userId, setUserId] = useState<number | null>(null);
  const [serverStatus, setServerStatus] = useState<string>('');
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  useEffect(() => {
    // Проверяем статус сервера при загрузке страницы
    getServerStatus().then((status) => {
      if (!status.serverAvailable) {
        setError(status.message);
      } else if (!status.databaseConnected) {
        setError('⚠️ ' + status.message);
      }
      setServerStatus(status.message);
    });
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const result = await api.login(login, password);
      
      // Проверяем, есть ли ошибка в результате (может быть возвращена напрямую для 400/401)
      if (result.error) {
        setError(result.error);
        return;
      }

      // Проверяем, нужна ли смена пароля
      if (result.needsPassword) {
        setUserId(result.user.id);
        setShowChangePassword(true);
        return;
      }

      // Успешный вход
      if (result.user) {
        dispatch(setUser(result.user));
        navigate('/home');
        return;
      }

      // Если нет ни ошибки, ни пользователя - что-то пошло не так
      setError('Неизвестная ошибка при входе');
    } catch (err: any) {
      // Обрабатываем сетевые ошибки и другие исключения
      const errorMessage = err?.error || err?.error_message || err?.message || 'Ошибка подключения к серверу';
      setError(errorMessage);
    }
  };

  const handlePasswordChanged = () => {
    setShowChangePassword(false);
    handleLogin({ preventDefault: () => {} } as React.FormEvent);
  };

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      background: '#A4BA91',
    }}>
      <div style={{
        background: '#E9E9E9',
        padding: '40px',
        borderRadius: '10px',
        width: '484px',
        maxWidth: '90%',
      }}>
        <h2 style={{ textAlign: 'center', marginBottom: '30px', fontSize: '20px', fontWeight: 'bold' }}>
          Log in
        </h2>
        <form onSubmit={handleLogin}>
          <input
            type="text"
            placeholder="Phone"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            style={{
              width: '100%',
              padding: '10px',
              marginBottom: '15px',
              borderRadius: '10px',
              border: 'none',
              background: '#22C55E',
              fontSize: '16px',
            }}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{
              width: '100%',
              padding: '10px',
              marginBottom: '20px',
              borderRadius: '10px',
              border: 'none',
              background: '#22C55E',
              fontSize: '16px',
            }}
            required
          />
          {error && (
            <div style={{ 
              color: 'red', 
              marginBottom: '10px', 
              fontSize: '14px',
              padding: '10px',
              background: '#ffebee',
              borderRadius: '5px',
              whiteSpace: 'pre-line',
            }}>
              {error}
            </div>
          )}
          {serverStatus && !error && (
            <div style={{ 
              color: '#22C55E', 
              marginBottom: '10px', 
              fontSize: '12px',
              padding: '5px',
            }}>
              {serverStatus}
            </div>
          )}
          <button
            type="submit"
            style={{
              width: '100%',
              padding: '10px',
              background: '#308400',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              fontSize: '18px',
              marginBottom: '15px',
            }}
          >
            Continue
          </button>
        </form>
        <button
          onClick={() => navigate('/sign')}
          style={{
            background: 'none',
            border: 'none',
            textDecoration: 'underline',
            color: '#333',
            cursor: 'pointer',
            fontSize: '12px',
          }}
        >
          Sign In
        </button>
      </div>
      {showChangePassword && userId && (
        <ChangePasswordModal
          userId={userId}
          onClose={() => setShowChangePassword(false)}
          onSuccess={handlePasswordChanged}
        />
      )}
    </div>
  );
};

export default LoginPage;

