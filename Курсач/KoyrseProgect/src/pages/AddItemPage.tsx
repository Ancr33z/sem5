import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { api } from '../services/api';
import Navigation from '../components/Navigation';
import { MenuItem } from '../types';

const AddItemPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const isEditMode = !!id;
  const menuItems = useAppSelector((state) => state.menu.items);
  const currentUser = useAppSelector((state) => state.user.currentUser);
  
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [category, setCategory] = useState('Классика');
  const [error, setError] = useState('');

  const categories = ['Классика', 'Чизбургеры', 'Веган'];

  useEffect(() => {
    if (isEditMode && id) {
      const menuItem = menuItems.find(item => item.id === parseInt(id));
      if (menuItem) {
        setName(menuItem.name);
        setDescription(menuItem.description);
        setPrice(menuItem.price.toString());
        setImagePath(menuItem.imagePath || '');
        setFullDescription(menuItem.fullDescription || menuItem.description);
        setCategory(menuItem.category || 'Классика');
      } else {
        // Если элемент не найден в store, загружаем из API
        api.getMenuItems().then((items: MenuItem[]) => {
          const item = items.find(i => i.id === parseInt(id));
          if (item) {
            setName(item.name);
            setDescription(item.description);
            setPrice(item.price.toString());
            setImagePath(item.imagePath || '');
            setFullDescription(item.fullDescription || item.description);
            setCategory(item.category || 'Классика');
          }
        }).catch(() => {
          setError('Элемент меню не найден');
        });
      }
    }
  }, [id, isEditMode, menuItems]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      if (!currentUser || !currentUser.id) {
        setError('Необходима авторизация для добавления/изменения элементов меню');
        return;
      }

      const priceNum = parseFloat(price);
      const itemData = {
        name: name.trim(),
        description: description.trim(),
        price: priceNum,
        imagePath: imagePath.trim(),
        fullDescription: fullDescription.trim() || description.trim(),
        category: category,
        userId: currentUser.id,
      };

      if (isEditMode && id) {
        await api.updateMenuItem(parseInt(id), itemData);
        alert('Burger updated successfully!');
      } else {
        await api.addMenuItem(itemData);
        alert('Burger added successfully!');
      }
      
      navigate('/menu');
    } catch (err: any) {
      setError(`Ошибка при ${isEditMode ? 'обновлении' : 'добавлении'}: ` + (err.error || err.message));
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', maxWidth: '800px', margin: '0 auto' }}>
        <h1 style={{ color: 'white', marginBottom: '30px' }}>
          {isEditMode ? 'Edit Menu Item' : 'Add Menu Item'}
        </h1>
        
        <form onSubmit={handleSubmit} style={{ background: '#E9E9E9', padding: '30px', borderRadius: '10px' }}>
          {error && (
            <div style={{ color: 'red', marginBottom: '15px', padding: '10px', background: '#ffebee', borderRadius: '5px' }}>
              {error}
            </div>
          )}
          
          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              required
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Description *</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              required
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Full Description</label>
            <textarea
              value={fullDescription}
              onChange={(e) => setFullDescription(e.target.value)}
              rows={5}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Price *</label>
            <input
              type="number"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              required
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Image Path *</label>
            <input
              type="text"
              value={imagePath}
              onChange={(e) => setImagePath(e.target.value)}
              placeholder="/images/burger.png"
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              required
            />
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              onClick={() => navigate('/menu')}
              style={{
                padding: '10px 20px',
                background: '#666',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              style={{
                flex: 1,
                padding: '10px 20px',
                background: '#308400',
                color: 'white',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
                fontSize: '18px',
              }}
              >
              {isEditMode ? 'Update Item' : 'Add Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddItemPage;

