using lab4_5.Models;
using Npgsql;
using System.Linq;
using System.Collections.ObjectModel;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace lab4_5.Views
{
    public partial class ManageOrdersPage : Page
    {
        public ObservableCollection<OrderItem> Orders { get; } = new ObservableCollection<OrderItem>();

        private const string ConnString =
            "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";

        public ManageOrdersPage()
        {
            InitializeComponent();
            DataContext = this;
            Loaded += async (_, __) => await LoadAllOrdersAsync();
        }

        private async Task LoadAllOrdersAsync()
        {
            Orders.Clear();
            await using var conn = new NpgsqlConnection(ConnString);
            await conn.OpenAsync();

            await using var cmd = new NpgsqlCommand(@"
                SELECT id, total_amount, created_at, payment_status
                  FROM orders
              ORDER BY created_at DESC;
            ", conn);

            await using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                var raw = reader.GetString(3).Trim().ToLowerInvariant();
                Orders.Add(new OrderItem
                {
                    Id = reader.GetInt32(0),
                    TotalAmount = reader.GetDecimal(1),
                    CreatedAt = reader.GetDateTime(2),
                    PaymentStatus = raw,
                    StatusColor = raw switch
                    {
                        "pending" => Brushes.Gray,
                        "confirmed" => Brushes.Green,
                        "cancelled" => Brushes.Red,
                        _ => Brushes.Black
                    }
                });
            }
        }

        private async void Refresh_Click(object sender, RoutedEventArgs e)
            => await LoadAllOrdersAsync();

        private void Back_Click(object sender, RoutedEventArgs e)
            => NavigationService?.GoBack();

        private async void CancelOrder_Click(object sender, RoutedEventArgs e)
        {
            if (OrdersDataGrid.SelectedItem is not OrderItem order)
            {
                MessageBox.Show("Сначала выберите заказ", "Внимание", MessageBoxButton.OK, MessageBoxImage.Information);
                return;
            }

            var result = MessageBox.Show(
                $"Вы уверены, что хотите отменить заказ #{order.Id}?",
                "Подтвердите отмену",
                MessageBoxButton.YesNo,
                MessageBoxImage.Question);

            if (result != MessageBoxResult.Yes)
                return;

            // 1) Обновляем БД
            await using (var conn = new NpgsqlConnection(ConnString))
            {
                await conn.OpenAsync();
                await using var cmd = new NpgsqlCommand(
                    "UPDATE orders SET payment_status = 'cancelled' WHERE id = @id", conn);
                cmd.Parameters.AddWithValue("id", order.Id);
                await cmd.ExecuteNonQueryAsync();
            }

            // 2) Обновляем локальную модель
            order.PaymentStatus = "cancelled";
            order.StatusColor = Brushes.Red;

            // Если хотите перестроить весь список:
             await LoadAllOrdersAsync();
        }   

        private async void ConfirmOrder_Click(object sender, RoutedEventArgs e)
        {
            if (OrdersDataGrid.SelectedItem is not OrderItem order)
            {
                MessageBox.Show("Сначала выберите заказ", "Внимание",
                                MessageBoxButton.OK, MessageBoxImage.Information);
                return;
            }

            var result = MessageBox.Show(
                $"Подтвердить заказ #{order.Id}?",
                "Подтвердите действие",
                MessageBoxButton.YesNo,
                MessageBoxImage.Question);

            if (result != MessageBoxResult.Yes)
                return;

            // 1) Обновляем БД
            await using (var conn = new NpgsqlConnection(ConnString))
            {
                await conn.OpenAsync();
                await using var cmd = new NpgsqlCommand(
                    "UPDATE orders SET payment_status = 'confirmed' WHERE id = @id", conn);
                cmd.Parameters.AddWithValue("id", order.Id);
                await cmd.ExecuteNonQueryAsync();
            }

            // 2) Обновляем локальную модель и цвет
            order.PaymentStatus = "confirmed";
            order.StatusColor = Brushes.Green;

            await LoadAllOrdersAsync();
        }

    }
}
