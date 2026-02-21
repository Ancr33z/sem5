using lab4_5.ViewModels;
using lab4_5.Views;
using Npgsql;
using System;
using System.Data;
using System.Text.RegularExpressions;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Navigation;

namespace lab4_5
{
    public partial class SignPage : Page
    {
        private readonly SolidColorBrush _placeholderBrush =
            new SolidColorBrush(Color.FromRgb(107, 114, 128)); // #FF6B7280

        public SignPage()
        {
            InitializeComponent();

            // PasswordBox: события
            password1.PasswordChanged += Password1_PasswordChanged;
            passwordConfirm.PasswordChanged += PasswordConfirm_PasswordChanged;
            password1.GotFocus += PasswordBox_GotFocus;
            password1.LostFocus += PasswordBox_LostFocus;
            passwordConfirm.GotFocus += PasswordBox_GotFocus;
            passwordConfirm.LostFocus += PasswordBox_LostFocus;

            // Изначально показываем плейсхолдеры, если пусто
            UpdatePlaceholderVisibility(password1, password1Placeholder);
            UpdatePlaceholderVisibility(passwordConfirm, passwordConfirmPlaceholder);
        }

        private void TextBox_TextChanged(object sender, TextChangedEventArgs e)
        {
        }

        private void Button_Click_1()
        {
        }

        private void Button_Click_2(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new LoginPage());
        }

        // РЕГИСТРАЦИЯ

private void register_link(object sender, RoutedEventArgs e)
    {
        string emailInput = email.Text.Trim();
        string passwordInput = password1.Password;
        string passwordConfirmInput = passwordConfirm.Password;
        string fullName = full_name.Text.Trim();
        string phoneNumber = phone_number.Text.Trim();
        string accountType = "user";

        // === валидация как у тебя ===

        // Email validation
        if (string.IsNullOrWhiteSpace(emailInput) || !Regex.IsMatch(emailInput,
            @"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.IgnoreCase))
        {
            MessageBox.Show("Please enter a valid email address.", "Error", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        // Password validation: min 1 letter and 1 digit, length >= 6
        if (string.IsNullOrEmpty(passwordInput) || passwordInput.Length < 6
            || !Regex.IsMatch(passwordInput, @"[A-Za-z]")
            || !Regex.IsMatch(passwordInput, @"\d"))
        {
            MessageBox.Show("Password must be at least 6 characters long and include at least one letter and one number.", "Error", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        // Passwords match
        if (passwordInput != passwordConfirmInput)
        {
            MessageBox.Show("Passwords do not match.", "Error", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        // Full name validation
        if (string.IsNullOrWhiteSpace(fullName) ||
            !Regex.IsMatch(fullName, @"^[A-Za-zА-Яа-яЁё]+ [A-Za-zА-Яа-яЁё]+$"))
        {
            MessageBox.Show("Please enter your full name (first and last name) without digits or special characters.", "Error", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        // Phone number validation
        if (!Regex.IsMatch(phoneNumber, @"^\+\d{10,15}$"))
        {
            MessageBox.Show("Please enter a valid phone number in the format +1234567890 (10-15 digits, no spaces or symbols).", "Error", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        try
        {
            using (var connection = new NpgsqlConnection("Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;"))
            {
                connection.Open();

                // 1. Проверка: существует ли пользователь (функция is_user_exists)
                using (var checkCmd = new NpgsqlCommand("is_user_exists", connection))
                {
                    checkCmd.CommandType = CommandType.StoredProcedure;

                    checkCmd.Parameters.AddWithValue("p_email", emailInput);
                    checkCmd.Parameters.AddWithValue("p_phone", phoneNumber);

                    var result = checkCmd.ExecuteScalar();
                    bool exists = result != null && result != DBNull.Value && (bool)result;

                    if (exists)
                    {
                        MessageBox.Show("A user with this email or phone number already exists.", "Error",
                            MessageBoxButton.OK, MessageBoxImage.Warning);
                        return;
                    }
                }

                // 2. Регистрация пользователя (процедура register_user)
                using (var insertCmd = new NpgsqlCommand(
                           "CALL public.register_user(@p_full_name, @p_phone, @p_account_type, @p_email, @p_password);",
                           connection))
                {
                    insertCmd.Parameters.AddWithValue("p_full_name", fullName);
                    insertCmd.Parameters.AddWithValue("p_phone", phoneNumber);
                    insertCmd.Parameters.AddWithValue("p_account_type", accountType);
                    insertCmd.Parameters.AddWithValue("p_email", emailInput);
                    insertCmd.Parameters.AddWithValue("p_password", passwordInput);

                    insertCmd.ExecuteNonQuery();
                }
            }

            // Навигация при успехе
            NavigationService.Navigate(new HomePage());
        }
        catch (Exception ex)
        {
            MessageBox.Show("Registration error: " + ex.Message, "Error", MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }


    // ===== TextBox placeholder’ы =====

    private void TextBox_GotFocus(object sender, RoutedEventArgs e)
        {
            if (sender is TextBox tb)
            {
                // Если сейчас в textbox плейсхолдер – очищаем
                if (tb.Text == "Email" ||
                    tb.Text == "Password" ||
                    tb.Text == "Confirm password" ||
                    tb.Text == "Your name" ||
                    tb.Text == "Username" ||
                    tb.Text == "Phone")
                {
                    tb.Text = string.Empty;
                    tb.Foreground = new SolidColorBrush(Colors.Black);
                }
            }
        }

        private void TextBox_LostFocus(object sender, RoutedEventArgs e)
        {
            if (sender is TextBox tb && string.IsNullOrWhiteSpace(tb.Text))
            {
                // Возвращаем плейсхолдер в зависимости от поля
                switch (tb.Name)
                {
                    case "email":
                        tb.Text = "Email";
                        break;
                    case "full_name":
                        tb.Text = "Your name";
                        break;
                    case "phone_number":
                        tb.Text = "Phone";
                        break;
                }

                tb.Foreground = _placeholderBrush;
            }
        }

        // ===== PasswordBox placeholder’ы =====

        private void Password1_PasswordChanged(object sender, RoutedEventArgs e)
        {
            UpdatePlaceholderVisibility(password1, password1Placeholder);
        }

        private void PasswordConfirm_PasswordChanged(object sender, RoutedEventArgs e)
        {
            UpdatePlaceholderVisibility(passwordConfirm, passwordConfirmPlaceholder);
        }

        private void PasswordBox_GotFocus(object sender, RoutedEventArgs e)
        {
            if (sender == password1)
                password1Placeholder.Visibility = Visibility.Hidden;
            else if (sender == passwordConfirm)
                passwordConfirmPlaceholder.Visibility = Visibility.Hidden;
        }

        private void PasswordBox_LostFocus(object sender, RoutedEventArgs e)
        {
            if (sender == password1)
                UpdatePlaceholderVisibility(password1, password1Placeholder);
            else if (sender == passwordConfirm)
                UpdatePlaceholderVisibility(passwordConfirm, passwordConfirmPlaceholder);
        }

        private void UpdatePlaceholderVisibility(PasswordBox box, TextBlock placeholder)
        {
            placeholder.Visibility = string.IsNullOrEmpty(box.Password)
                ? Visibility.Visible
                : Visibility.Hidden;
        }
    }
}
