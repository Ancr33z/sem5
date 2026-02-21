using lab4_5.Models;
using Npgsql;
using System;
using System.Windows;

namespace lab4_5.Views
{
    public partial class UserFormWindow : Window
    {
        private readonly User _editingUser;
        private const string ConnString =
            "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";

        // Передаём null для «Add», или существующего User для «Edit»

        public UserFormWindow(User user)
        {
            InitializeComponent();
            _editingUser = user;

            if (_editingUser != null)
            {
                Title = "Edit User";
                FullNameBox.Text = _editingUser.FullName;
                EmailBox.Text = _editingUser.Email;
                PhoneBox.Text = _editingUser.PhoneNumber;
                TypeBox.Text = _editingUser.AccountType;
            }
            else
            {
                Title = "Add User";
            }
        }

        private async void Save_Click(object sender, RoutedEventArgs e)
        {
            var name = FullNameBox.Text.Trim();
            var email = EmailBox.Text.Trim();
            var phone = PhoneBox.Text.Trim();
            var type = TypeBox.Text.Trim().ToLower();

            // Проверка FullName — минимум 2 слова, только буквы и пробелы
            if (string.IsNullOrEmpty(name) ||
                !System.Text.RegularExpressions.Regex.IsMatch(name, @"^[\p{L}]+(?: [\p{L}]+)+$"))
            {
                MessageBox.Show("Full Name is required and must contain at least two words with only letters.", "Validation Error", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            // Проверка email (простая регулярка)
            if (string.IsNullOrEmpty(email) ||
                !System.Text.RegularExpressions.Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
            {
                MessageBox.Show("Please enter a valid email address.", "Validation Error", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            // Проверка телефона: формат +1234567890 (можно расширить, если нужно)
            if (string.IsNullOrEmpty(phone) ||
                !System.Text.RegularExpressions.Regex.IsMatch(phone, @"^\+\d{7,15}$"))
            {
                MessageBox.Show("Phone number is required and must be in the format +1234567890 without spaces or other characters.", "Validation Error", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            // Проверка AccountType — допустимые значения (можешь изменить список под себя)
            var allowedTypes = new[] { "admin", "user", "guest" };
            if (string.IsNullOrEmpty(type) || Array.IndexOf(allowedTypes, type) < 0)
            {
                MessageBox.Show($"Account Type is required and must be one of the following: {string.Join(", ", allowedTypes)}.", "Validation Error", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            // Если всё прошло, сохраняем
            await using var conn = new NpgsqlConnection(ConnString);
            await conn.OpenAsync();

            if (_editingUser == null)
            {
                // INSERT new user
                const string sql = @"
            INSERT INTO users(full_name, email, phone_number, account_type, created_at)
            VALUES (@name, @email, @phone, @type, NOW());
        ";
                await using var cmd = new NpgsqlCommand(sql, conn);
                cmd.Parameters.AddWithValue("name", name);
                cmd.Parameters.AddWithValue("email", email);
                cmd.Parameters.AddWithValue("phone", phone);
                cmd.Parameters.AddWithValue("type", type);
                await cmd.ExecuteNonQueryAsync();
            }
            else
            {
                // UPDATE existing
                const string sql = @"
            UPDATE users
               SET full_name    = @name,
                   email        = @email,
                   phone_number = @phone,
                   account_type = @type
             WHERE id = @id;
        ";
                await using var cmd = new NpgsqlCommand(sql, conn);
                cmd.Parameters.AddWithValue("name", name);
                cmd.Parameters.AddWithValue("email", email);
                cmd.Parameters.AddWithValue("phone", phone);
                cmd.Parameters.AddWithValue("type", type);
                cmd.Parameters.AddWithValue("id", _editingUser.Id);
                await cmd.ExecuteNonQueryAsync();

                var sessionUser = UserSession.Instance.CurrentUser;
                if (sessionUser != null && sessionUser.Id == _editingUser.Id)
                {
                    sessionUser.FullName = name;
                    sessionUser.Email = email;
                    sessionUser.PhoneNumber = phone;
                    sessionUser.AccountType = type;
                }
                UserSession.Instance.SetUser(sessionUser);
            }

            DialogResult = true;
        }


        private void Cancel_Click(object sender, RoutedEventArgs e)
            => DialogResult = false;
    }
}
