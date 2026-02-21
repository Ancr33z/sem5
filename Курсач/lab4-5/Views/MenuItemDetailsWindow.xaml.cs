using lab4_5.Models;
using System.Windows;

namespace lab4_5.Views
{
    public partial class MenuItemDetailsWindow : Window
    {
        private readonly MenuItemm _item;

        public MenuItemDetailsWindow(MenuItemm item)
        {
            InitializeComponent();
            _item = item;
            DataContext = item;
        }

        private void AddToCart_Click(object sender, RoutedEventArgs e)
        {
            CartSession.Instance.AddItem(_item);
            MessageBox.Show($"«{_item.Name}» добавлено в корзину");
        }

        private void Close_Click(object sender, RoutedEventArgs e)
        {
            Close();
        }
    }
}
