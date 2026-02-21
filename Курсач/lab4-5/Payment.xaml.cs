using lab4_5.Models;
using lab4_5.Views;
using Npgsql;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Data;
using System.Windows.Documents;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Navigation;
using System.Windows.Shapes;

namespace lab4_5
{
    /// <summary>
    /// Логика взаимодействия для Payment.xaml
    /// </summary>
    public partial class Payment : Page
    {

        private string _selectedPaymentMethod = "CreditCard";

        public Payment()
        {
            InitializeComponent();

            // По умолчанию подсветим CreditCard
            HighlightSelectedButton(CreditCardButton);
        }


        private void Button_Click(object sender, RoutedEventArgs e)
        {
            NavigationService.GoBack();
        }



        private void HighlightSelectedButton(Button btn)
        {
            btn.BorderBrush = Brushes.Green;
        }


        private void PaymentMethod_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.Tag is string method)
            {
                _selectedPaymentMethod = method;
                // Сбросим рамки у всех трёх
                CreditCardButton.BorderBrush = Brushes.Transparent;
                // И подсветим выбранную
                HighlightSelectedButton(btn);
            }
        }

        private void ConfirmButton_Click(object sender, RoutedEventArgs e)
        {
            if (!ValidateInput())
                return;
            // 1) Получаем текущего пользователя (пример)
            int userId = UserSession.Instance.CurrentUser.Id;

            // 2) Берём корзину и сумму
            var cart = CartSession.Instance.CartItems;
            decimal total = CartSession.Instance.GetTotal();

            // 3) Открываем соединение и начинаем транзакцию
            string connString = "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";
            using var conn = new NpgsqlConnection(connString);
            conn.Open();
            using var tx = conn.BeginTransaction();

            // 4) Вставляем заказ и получаем его ID
            int orderId;
            using (var cmd = new NpgsqlCommand(
                @"INSERT INTO orders(user_id, total_amount)
          VALUES(@user,@sum)
          RETURNING id;", conn, tx))
            {
                cmd.Parameters.AddWithValue("user", userId);
                cmd.Parameters.AddWithValue("sum", total);
                orderId = (int)cmd.ExecuteScalar();
            }

            // 5) Вставляем каждую позицию
            using (var cmd = new NpgsqlCommand(
                @"INSERT INTO order_items(order_id, menu_item_id, quantity, unit_price)
          VALUES(@o,@m,@q,@p);", conn, tx))
            {
                cmd.Parameters.Add(new NpgsqlParameter("o", orderId));
                var pMenu = cmd.Parameters.Add("m", NpgsqlTypes.NpgsqlDbType.Integer);
                var pQty = cmd.Parameters.Add("q", NpgsqlTypes.NpgsqlDbType.Integer);
                var pPrice = cmd.Parameters.Add("p", NpgsqlTypes.NpgsqlDbType.Numeric);

                foreach (var ci in cart)
                {
                    pMenu.Value = ci.Item.Id;
                    pQty.Value = ci.Quantity;
                    pPrice.Value = Decimal.Parse(ci.Item.Price);
                    cmd.ExecuteNonQuery();
                }
            }

            // 6) (Опционально) Записываем деталь оплаты
            using (var cmd = new NpgsqlCommand(
                @"INSERT INTO payments(order_id, payment_method, amount)
              VALUES(@o,@m,@a);", conn, tx))
            {
                cmd.Parameters.AddWithValue("o", orderId);
                cmd.Parameters.AddWithValue("m", _selectedPaymentMethod);
                cmd.Parameters.AddWithValue("a", total);
                cmd.ExecuteNonQuery();
            }

            // 7) Фиксируем транзакцию
            tx.Commit();

            MessageBox.Show($"Order #{orderId} completed, total {total:F2}", "Success", MessageBoxButton.OK, MessageBoxImage.Information);

            // 8) Очищаем корзину и, скажем, уходим на историю
            CartSession.Instance.ClearCart();
            NavigationService.Navigate(new AccountPage());
        }

        private bool ValidateInput()
        {
            if (_selectedPaymentMethod == "CreditCard")
            {
                // Проверяем поля Credit Card
                string cardholder = CardholderNameTextBox.Text.Trim();
                string cardNumber = CardNumberTextBox.Text.Trim().Replace(" ", "");
                string expiration = ExpirationDateTextBox.Text.Trim();
                string cvv = CVVTextBox.Text.Trim();
                string postalCode = PostalCodeTextBox.Text.Trim();
                string country = CountryTextBox.Text.Trim();

                if (string.IsNullOrEmpty(cardholder))
                {
                    MessageBox.Show("Введите имя держателя карты.", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Error);
                    return false;
                }

                if (cardNumber.Length != 16 || !cardNumber.All(char.IsDigit))
                {
                    MessageBox.Show("Номер карты должен содержать 16 цифр.", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Error);
                    return false;
                }

                if (!ValidateExpirationDate(expiration))
                {
                    MessageBox.Show("Срок действия карты неверный или истёк.", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Error);
                    return false;
                }

                if (cvv.Length != 3 || !cvv.All(char.IsDigit))
                {
                    MessageBox.Show("CVV должен содержать 3 цифры.", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Error);
                    return false;
                }

                if (string.IsNullOrEmpty(postalCode))
                {
                    MessageBox.Show("Введите почтовый индекс.", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Error);
                    return false;
                }

                if (string.IsNullOrEmpty(country))
                {
                    MessageBox.Show("Введите страну.", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Error);
                    return false;
                }
            }
            else if (_selectedPaymentMethod == "PayPal")
            {
                // Можно добавить валидацию PayPal (если есть поля)
            }
            // Для Cash валидация не нужна (обычно)
            return true;
        }

        private bool ValidateExpirationDate(string exp)
        {
            // Ожидаем формат MM/YY
            if (string.IsNullOrEmpty(exp) || exp.Length != 5 || exp[2] != '/')
                return false;

            if (!int.TryParse(exp.Substring(0, 2), out int month))
                return false;
            if (!int.TryParse(exp.Substring(3, 2), out int yearShort))
                return false;

            if (month < 1 || month > 12)
                return false;

            // Преобразуем к полному году (например, 25 => 2025)
            int year = 2000 + yearShort;

            // Проверяем, что срок не истёк (последний день месяца)
            var lastDayOfMonth = new DateTime(year, month, DateTime.DaysInMonth(year, month));
            return lastDayOfMonth >= DateTime.Now.Date;
        }




    }
}
