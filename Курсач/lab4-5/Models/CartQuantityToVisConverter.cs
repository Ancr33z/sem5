using System;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Data;
using lab4_5.Models;

namespace lab4_5
{
    public class CartQuantityToVisConverter : IValueConverter
    {
        // value — это сам MenuItemm
        public object Convert(object value, Type targetType, object parameter, CultureInfo culture)
        {
            if (value is MenuItemm item)
            {
                var qty = CartSession.Instance.CartItems
                              .FirstOrDefault(ci => ci.Item.Id == item.Id)
                              ?.Quantity ?? 0;
                return qty >= 1
                    ? Visibility.Visible
                    : Visibility.Collapsed;
            }
            return Visibility.Collapsed;
        }

        public object ConvertBack(object value, Type targetType, object parameter, CultureInfo culture)
            => throw new NotImplementedException();
    }
}
