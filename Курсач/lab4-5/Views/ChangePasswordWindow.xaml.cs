using Npgsql;
using System.Windows;

namespace lab4_5.Views
{
    public partial class ChangePasswordWindow : Window
    {
        private readonly int _userId;
        private const string ConnString =
            "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";

        public ChangePasswordWindow(int userId)
        {
            InitializeComponent();
            _userId = userId;
        }

        private async void Save_Click(object sender, RoutedEventArgs e)
        {
            var p1 = NewPasswordBox.Password;
            var p2 = ConfirmBox.Password;

            if (string.IsNullOrEmpty(p1) || p1 != p2)
            {
                MessageBox.Show("Пароли не совпадают или пустые", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            if (!IsValidPassword(p1))
            {
                MessageBox.Show("Пароль должен содержать минимум одну букву и одну цифру", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            // Обновляем в БД
            await using var conn = new NpgsqlConnection(ConnString);
            await conn.OpenAsync();
            await using var cmd = new NpgsqlCommand(@"
        UPDATE users
           SET password = @pwd
         WHERE id = @id;
    ", conn);
            cmd.Parameters.AddWithValue("pwd", p1);
            cmd.Parameters.AddWithValue("id", _userId);
            await cmd.ExecuteNonQueryAsync();

            MessageBox.Show("Пароль успешно установлен", "Готово", MessageBoxButton.OK, MessageBoxImage.Information);
            DialogResult = true;
        }

        private bool IsValidPassword(string password)
        {
            bool hasLetter = false;
            bool hasDigit = false;

            foreach (char c in password)
            {
                if (char.IsLetter(c)) hasLetter = true;
                else if (char.IsDigit(c)) hasDigit = true;

                if (hasLetter && hasDigit) return true;
            }

            return false;
        }


        private void Cancel_Click(object sender, RoutedEventArgs e)
        {
            DialogResult = false;
        }
    }
}
