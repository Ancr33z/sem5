using System;
using System.Globalization;
using System.Linq;
using System.Windows.Data;
using lab4_5.Models;

namespace lab4_5
{
    public class CartQuantityConverter : IValueConverter
    {
        // value — это сам MenuItemm
        public object Convert(object value, Type targetType, object parameter, CultureInfo culture)
        {
            if (value is MenuItemm item)
            {
                var cartItem = CartSession.Instance.CartItems
                                  .FirstOrDefault(ci => ci.Item.Id == item.Id);
                return cartItem != null ? cartItem.Quantity.ToString() : "0";
            }
            return "0";
        }

        public object ConvertBack(object value, Type targetType, object parameter, CultureInfo culture)
            => throw new NotImplementedException();
    }
}
