using lab4_5.Models;
using Npgsql;
using System.Collections.ObjectModel;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;

namespace lab4_5.Views
{
    public partial class ManageUsersPage : Page
    {
        public ObservableCollection<User> Users { get; } = new ObservableCollection<User>();

        // Строка подключения вынесена в константу
        private const string ConnString =
            "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";

        public ManageUsersPage()
        {
            InitializeComponent();
            DataContext = this;
            Loaded += async (_, __) => await LoadUsersAsync();
        }

        private async Task LoadUsersAsync()
        {
            Users.Clear();
            await using var conn = new NpgsqlConnection(ConnString);
            await conn.OpenAsync();

            await using var cmd = new NpgsqlCommand(@"
    SELECT id, full_name, phone_number, email, account_type, created_at, banned
      FROM users
  ORDER BY created_at DESC;
", conn);

            await using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                Users.Add(new User
                {
                    Id = reader.GetInt32(0),
                    FullName = reader.GetString(1),
                    PhoneNumber = reader.GetString(2),
                    Email = reader.GetString(3),
                    AccountType = reader.GetString(4),
                    CreatedAt = reader.GetDateTime(5),
                    Banned = reader.GetBoolean(6) // добавляем в модель User свойство Banned типа bool
                });
            }

        }
        private async void AddUser_Click(object sender, RoutedEventArgs e)
        {
            var win = new UserFormWindow(null)
            {
                Owner = Window.GetWindow(this)
            };
            if (win.ShowDialog() == true)
                await LoadUsersAsync();

        }

        private async void EditUser_Click(object sender, RoutedEventArgs e)
        {
            if (UsersDataGrid.SelectedItem is User u)
            {
                var win = new UserFormWindow(u)
                {
                    Owner = Window.GetWindow(this)
                };
                if (win.ShowDialog() == true)
                    await LoadUsersAsync();
            }
        }


        private async void BanUser_Click(object sender, RoutedEventArgs e)
        {
            if (UsersDataGrid.SelectedItem is User u)
            {
                var res = MessageBox.Show(
                    $"Are you sure you want to ban user «{u.FullName}» (ID={u.Id})?",
                    "Confirm ban",
                    MessageBoxButton.YesNo,
                    MessageBoxImage.Warning);

                if (res == MessageBoxResult.Yes)
                {
                    await using var conn = new NpgsqlConnection(ConnString);
                    await conn.OpenAsync();
                    await using (var cmd = new NpgsqlCommand(
                        "UPDATE users SET banned = TRUE WHERE id = @id", conn))
                    {
                        cmd.Parameters.AddWithValue("id", u.Id);
                        await cmd.ExecuteNonQueryAsync();
                    }

                    // Перезагружаем список, чтобы отразить изменения
                    await LoadUsersAsync();
                }
            }
        }

        private async void UnbanUser_Click(object sender, RoutedEventArgs e)
        {
            if (UsersDataGrid.SelectedItem is User user)
            {
                var result = MessageBox.Show($"Are you sure you want to unban user «{user.FullName}» (ID={user.Id})?", "Confirm Unban", MessageBoxButton.YesNo, MessageBoxImage.Question);
                if (result == MessageBoxResult.Yes)
                {
                    await UpdateBanStatus(user, false);
                }
            }
        }

        private async Task UpdateBanStatus(User user, bool ban)
        {
            await using var conn = new NpgsqlConnection(ConnString);
            await conn.OpenAsync();

            var sql = "UPDATE users SET banned = @banned WHERE id = @id";
            await using var cmd = new NpgsqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("banned", ban);
            cmd.Parameters.AddWithValue("id", user.Id);
            await cmd.ExecuteNonQueryAsync();

            // Обновляем локальный объект
            user.Banned = ban;

            // Обновляем DataGrid
            UsersDataGrid.Items.Refresh();
        }


        private void Back_Click(object sender, RoutedEventArgs e)
            => NavigationService?.GoBack();
    }
}
