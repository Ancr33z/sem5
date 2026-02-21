using Npgsql;
using System.Collections.ObjectModel;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace lab4_5.Models
{
    public class OrderSession
    {
        private static OrderSession _instance;
        public static OrderSession Instance => _instance ??= new OrderSession();
        private OrderSession() { }

        public ObservableCollection<OrderItem> Orders { get; } = new();


        public async Task LoadOrdersAsync(int userId)
        {
            Orders.Clear();
            // строка подключения
            var connString = "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";
            await using var conn = new NpgsqlConnection(connString);
            await conn.OpenAsync();

            var sql = @"
        SELECT id, total_amount, created_at, payment_status
          FROM orders
         WHERE user_id = @uid
      ORDER BY created_at DESC;
    ";
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("uid", userId);

            await using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                // читаем статус из БД
                var rawStatus = reader.GetString(3);
                // нормализуем в нижний регистр, чтобы DataTrigger Value="pending"/"confirmed" совпадали
                var status = rawStatus.Trim().ToLowerInvariant();

                // создаём OrderItem и сразу задаём цвет
                var order = new OrderItem
                {
                    Id = reader.GetInt32(0),
                    TotalAmount = reader.GetDecimal(1),
                    CreatedAt = reader.GetDateTime(2),
                    PaymentStatus = status,
                    StatusColor = status switch
                    {
                        "pending" => Brushes.Gray,
                        "confirmed" => Brushes.Green,
                        "cancelled" => Brushes.Red,
                        _ => Brushes.Black
                    }
                };

                Orders.Add(order);
            }
        }

    }
}
