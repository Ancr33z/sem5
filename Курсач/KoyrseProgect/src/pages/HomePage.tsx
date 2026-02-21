import React from 'react';
import { useNavigate } from 'react-router-dom';
import Navigation from '../components/Navigation';

const HomePage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <h1 style={{ fontSize: '48px', marginBottom: '30px', color: '#fff' }}>
          Welcome to Burger Restaurant
        </h1>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', marginTop: '40px' }}>
          <button
            onClick={() => navigate('/menu')}
            style={{
              padding: '15px 30px',
              background: '#308400',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              fontSize: '18px',
              cursor: 'pointer',
            }}
          >
            View Menu
          </button>
          <button
            onClick={() => navigate('/about')}
            style={{
              padding: '15px 30px',
              background: '#308400',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              fontSize: '18px',
              cursor: 'pointer',
            }}
          >
            About Us
          </button>
        </div>
        <img
          src="/images/MainPageBurger.png"
          alt="Burger"
          style={{ maxWidth: '600px', width: '100%', marginTop: '40px' }}
        />
      </div>
    </div>
  );
};

export default HomePage;

