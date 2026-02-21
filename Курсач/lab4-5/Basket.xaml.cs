using lab4_5.Models;
using lab4_5.Views;
using Npgsql;
using System.Collections.ObjectModel;
using System.ComponentModel;
using System.Data;
using System.Windows;
using System.Windows.Controls;

namespace lab4_5
{
    public partial class Basket : Page, INotifyPropertyChanged
    {
        private Promotion _appliedPromotion = null;

        public Basket()
        {
            InitializeComponent();

            // Делаем this.DataContext = this, чтобы биндинги заработали
            DataContext = this;
        }

        // Биндим на этого свойства в XAML
        public ObservableCollection<CartItem> CartItems
            => CartSession.Instance.CartItems;

        // Реализация INotifyPropertyChanged, чтобы UI обновлялось после операций
        public event PropertyChangedEventHandler PropertyChanged;
        protected void OnPropertyChanged(string propName)
            => PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(propName));

        // Кнопка «+»
        private void Increase_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.CommandParameter is MenuItemm menuItem)
            {
                CartSession.Instance.AddItem(menuItem);
                RefreshBindings();
            }
        }

        // Кнопка «–»
        private void Decrease_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.CommandParameter is MenuItemm menuItem)
            {
                CartSession.Instance.RemoveItem(menuItem);
                RefreshBindings();
            }
        }

        // Кнопка «✕» (полностью удалить строку)
        private void Remove_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.CommandParameter is CartItem cartItem)
            {
                CartSession.Instance.RemoveCartItem(cartItem);
                RefreshBindings();
            }
        }

        // Обновляем биндинги DataGrid и TotalSum

        // Кнопка «назад»
        private void Button_Click_1(object sender, RoutedEventArgs e)
        {
            NavigationService.GoBack();
        }

        private void Button_Click(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new Payment());
        }


        private void ApplyPromoCode_Click(object sender, RoutedEventArgs e)
        {
            string code = PromoCodeTextBox.Text?.Trim();
            if (string.IsNullOrEmpty(code))
            {
                MessageBox.Show("Введите промокод");
                return;
            }

            var promo = GetPromotionByCode(code);
            if (promo == null)
            {
                MessageBox.Show("Промокод не найден или недействителен");
                return;
            }

            // Проверяем сроки действия и активность
            var now = DateTime.Now;
            if (!promo.Active || promo.ValidFrom > now || promo.ValidTo < now)
            {
                MessageBox.Show("Промокод неактивен или истёк");
                return;
            }

            // Проверяем минимальную сумму
            if (TotalSum < promo.MinOrderAmount)
            {
                MessageBox.Show($"Минимальная сумма заказа для этого промокода: {promo.MinOrderAmount}");
                return;
            }

            _appliedPromotion = promo;
            MessageBox.Show($"Промокод {code} применён!");

            OnPropertyChanged(nameof(TotalSum)); // Пересчитать итоговую сумму
        }

        // Метод получения промокода из БД
        private Promotion GetPromotionByCode(string promoCode)
        {
            const string connString =
                "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";

            using var conn = new NpgsqlConnection(connString);
            conn.Open();

            // вызываем функцию как stored procedure
            using var cmd = new NpgsqlCommand("get_promotion_by_code", conn)
            {
                CommandType = CommandType.StoredProcedure
            };

            cmd.Parameters.AddWithValue("p_code", promoCode);

            using var reader = cmd.ExecuteReader();
            if (!reader.Read())
                return null;

            return new Promotion
            {
                Id = reader.GetInt32(0),
                PromoCode = reader.GetString(1),
                Description = reader.GetString(2),
                DiscountType = reader.GetString(3),
                DiscountValue = reader.GetDecimal(4),
                SpecialApplication = reader.IsDBNull(5) ? null : reader.GetString(5),
                ValidFrom = reader.GetDateTime(6),
                ValidTo = reader.GetDateTime(7),
                UsageLimit = reader.GetInt32(8),
                MinOrderAmount = reader.GetDecimal(9),
                Active = reader.GetBoolean(10)
            };
        }

        // Переопределяем TotalSum, учитывая скидку
        public decimal TotalSum
        {
            get
            {
                decimal baseSum = CartSession.Instance.GetTotal();

                if (_appliedPromotion == null)
                    return baseSum;

                switch (_appliedPromotion.DiscountType)
                {
                    case "percentage":
                        return baseSum - baseSum * (_appliedPromotion.DiscountValue / 100m);

                    case "fixed_amount":
                        decimal discounted = baseSum - _appliedPromotion.DiscountValue;
                        return discounted > 0 ? discounted : 0;

                    case "special_offer":
                        // Для спецпредложения оставим без скидки в цене,
                        // можно добавить логику вручную, если надо
                        return baseSum;

                    default:
                        return baseSum;
                }
            }
        }

        // При изменении корзины — сбрасываем промокод (опционально)
        private void RefreshBindings()
        {
            CartDataGrid.Items.Refresh();
            OnPropertyChanged(nameof(TotalSum));
            // Можно сбросить промокод, если корзина изменилась
            // _appliedPromotion = null;
            // PromoCodeTextBox.Text = "";
        }

    }
}