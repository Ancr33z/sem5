import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

const SignPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Проверка совпадения паролей (только клиентская проверка)
    if (password !== confirmPassword) {
      setError('Пароли не совпадают');
      return;
    }

    try {
      const result = await api.register({
        fullName,
        phoneNumber,
        email,
        password,
        accountType: 'user',
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      navigate('/home');
    } catch (err: any) {
      setError('Ошибка регистрации: ' + (err.error || err.message));
    }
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
          Sign Up
        </h2>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Your name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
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
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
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
            type="text"
            placeholder="Phone"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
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
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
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
            <div style={{ color: 'red', marginBottom: '10px', fontSize: '14px' }}>
              {error}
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
            Register
          </button>
        </form>
        <button
          onClick={() => navigate('/login')}
          style={{
            background: 'none',
            border: 'none',
            textDecoration: 'underline',
            color: '#333',
            cursor: 'pointer',
            fontSize: '12px',
          }}
        >
          Already have an account? Log in
        </button>
      </div>
    </div>
  );
};

export default SignPage;

