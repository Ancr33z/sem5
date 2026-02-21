using System.Collections.ObjectModel;
using System.Linq;

namespace lab4_5.Models
{
    public class CartSession
    {
        private static CartSession _instance;
        public static CartSession Instance => _instance ??= new CartSession();

        // Список агрегированных позиций
        public ObservableCollection<CartItem> CartItems { get; }
            = new ObservableCollection<CartItem>();

        private CartSession() { }

        public void AddItem(MenuItemm menuItem, int quantity = 1)
        {
            var existing = CartItems.FirstOrDefault(ci => ci.Item.Id == menuItem.Id);
            if (existing != null)
            {
                existing.Quantity += quantity;
            }
            else
            {
                var ci = new CartItem(menuItem);
                ci.Quantity = quantity;
                CartItems.Add(ci);
            }
        }

        // Уменьшить количество или удалить
        public void RemoveItem(MenuItemm menuItem)
        {
            var existing = CartItems.FirstOrDefault(ci => ci.Item.Id == menuItem.Id);
            if (existing == null) return;

            if (existing.Quantity > 1)
                existing.Quantity--;
            else
                CartItems.Remove(existing);
        }

        // Полностью убрать позицию
        public void RemoveCartItem(CartItem cartItem)
        {
            CartItems.Remove(cartItem);
        }

        // Очистить корзину
        public void ClearCart()
        {
            CartItems.Clear();
        }

        // Итоговая сумма
        public decimal GetTotal()
        {
            return CartItems.Sum(ci => ci.TotalPrice);
        }


    }
}
