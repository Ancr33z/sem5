import React, { useState, useEffect } from 'react';
import { Promotion } from '../../types';

interface EditPromotionModalProps {
  promotion: Promotion;
  onClose: () => void;
  onSave: (promo: Promotion) => void;
}

const EditPromotionModal: React.FC<EditPromotionModalProps> = ({ promotion, onClose, onSave }) => {
  const [description, setDescription] = useState(promotion.description);
  const [discountType, setDiscountType] = useState(promotion.discountType);
  const [discountValue, setDiscountValue] = useState(promotion.discountValue.toString());
  const [specialApplication, setSpecialApplication] = useState(promotion.specialApplication || '');
  const [validFrom, setValidFrom] = useState(new Date(promotion.validFrom).toISOString().split('T')[0]);
  const [validTo, setValidTo] = useState(new Date(promotion.validTo).toISOString().split('T')[0]);
  const [usageLimit, setUsageLimit] = useState(promotion.usageLimit.toString());
  const [minOrderAmount, setMinOrderAmount] = useState(promotion.minOrderAmount.toString());
  const [active, setActive] = useState(promotion.active);
  const [errors, setErrors] = useState<string[]>([]);

  const handleSave = () => {
    const newErrors: string[] = [];

    if (!description.trim()) newErrors.push('Описание не может быть пустым.');
    if (!discountType) newErrors.push('Выберите тип скидки.');
    if (!discountValue || parseFloat(discountValue) < 0) {
      newErrors.push('Значение скидки должно быть неотрицательным числом.');
    }
    if (!validFrom) newErrors.push('Укажите дату начала действия акции.');
    if (!validTo) newErrors.push('Укажите дату окончания действия акции.');
    if (validFrom && validTo && new Date(validTo) < new Date(validFrom)) {
      newErrors.push('Дата окончания не может быть раньше даты начала.');
    }
    if (!usageLimit || parseInt(usageLimit) < 0) {
      newErrors.push('Лимит использований должен быть неотрицательным целым числом.');
    }
    if (!minOrderAmount || parseFloat(minOrderAmount) < 0) {
      newErrors.push('Минимальная сумма заказа должна быть неотрицательным числом.');
    }

    if (newErrors.length > 0) {
      setErrors(newErrors);
      return;
    }

    const updatedPromo: Promotion = {
      ...promotion,
      description: description.trim(),
      discountType: discountType as 'percentage' | 'fixed_amount' | 'special_offer',
      discountValue: parseFloat(discountValue),
      specialApplication: specialApplication.trim() || undefined,
      validFrom: new Date(validFrom).toISOString(),
      validTo: new Date(validTo).toISOString(),
      usageLimit: parseInt(usageLimit),
      minOrderAmount: parseFloat(minOrderAmount),
      active,
    };

    onSave(updatedPromo);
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
          width: '600px',
          maxWidth: '90%',
          maxHeight: '90vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ marginBottom: '20px' }}>Edit Promotion</h2>
        {errors.length > 0 && (
          <div style={{ background: '#ffebee', padding: '10px', borderRadius: '5px', marginBottom: '15px' }}>
            {errors.map((err, idx) => (
              <div key={idx} style={{ color: 'red', fontSize: '14px' }}>
                {err}
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '5px' }}>Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px' }}>Discount Type</label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as any)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            >
              <option value="percentage">Percentage</option>
              <option value="fixed_amount">Fixed Amount</option>
              <option value="special_offer">Special Offer</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px' }}>Discount Value</label>
            <input
              type="number"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px' }}>Special Application</label>
            <input
              type="text"
              value={specialApplication}
              onChange={(e) => setSpecialApplication(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '5px' }}>Valid From</label>
              <input
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '5px' }}>Valid To</label>
              <input
                type="date"
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
              />
            </div>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px' }}>Usage Limit</label>
            <input
              type="number"
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px' }}>Min Order Amount</label>
            <input
              type="number"
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', fontSize: '16px' }}
            />
          </div>
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              Active
            </label>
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

export default EditPromotionModal;

