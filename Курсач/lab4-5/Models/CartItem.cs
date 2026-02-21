using System.Collections.ObjectModel;


namespace lab4_5.Models
{
    public class CartItem
    {
        public MenuItemm Item { get; }
        
        private int _quantity;
        public int Quantity
        {
            get => _quantity;
            set
            {
                if (value < 1) return;
                _quantity = value;
                // Здесь можно вызывать INotifyPropertyChanged, если нужно обновлять UI динамически
            }
        }

        public decimal TotalPrice 
            => decimal.Parse(Item.Price) * Quantity;

        public CartItem(MenuItemm item)
        {
            Item = item;
            _quantity = 1;
        }
    }
}
