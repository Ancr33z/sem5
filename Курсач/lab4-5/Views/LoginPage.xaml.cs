using lab4_5.Models;
using lab4_5.ViewModels;
using lab4_5.Views;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Navigation;
using System;
using Npgsql;


namespace lab4_5
{
    public partial class LoginPage : Page
    {
        private const string ConnectionString = "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";

        public LoginPage()
        {
            InitializeComponent();
        }


        private void Button_Click_2(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new SignPage());
        }


        private void register_link(object sender, RoutedEventArgs e)
        {
            string loginInput = email.Text.Trim();
            string passwordInput = password1.Password;

            if (string.IsNullOrWhiteSpace(loginInput))
            {
                MessageBox.Show("Введите номер телефона", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            // Подключение
            using (var connection = new NpgsqlConnection(ConnectionString))
            {
                try
                {
                    connection.Open();

                    // 1) Ищем пользователя без учёта пароля
                    const string findSql = @"
    SELECT id,
           full_name,
           phone_number,
           account_type,
           created_at,
           email,
           image_path,
           password,
           banned
      FROM users
     WHERE phone_number = @login
        OR email        = @login
     LIMIT 1;
";

                    using (var findCmd = new NpgsqlCommand(findSql, connection))
                    {
                        findCmd.Parameters.AddWithValue("login", loginInput);

                        using (var reader = findCmd.ExecuteReader())
                        {
                            if (!reader.Read())
                            {
                                MessageBox.Show("Пользователь не найден", "Ошибка авторизации", MessageBoxButton.OK, MessageBoxImage.Warning);
                                return;
                            }

                            bool isBanned = false;
                            if (!reader.IsDBNull(8))
                                isBanned = reader.GetBoolean(8);

                            if (isBanned)
                            {
                                MessageBox.Show("Ваш аккаунт заблокирован. Обратитесь в поддержку.", "Доступ запрещён", MessageBoxButton.OK, MessageBoxImage.Stop);
                                return;
                            }

                            // Остальная логика, включая считывание пароля, id и т.д.
                            string dbPassword = reader.IsDBNull(7) ? null : reader.GetString(7);
                            int id = reader.GetInt32(0);
                            string fullName = reader.GetString(1);
                            string phone = reader.GetString(2);
                            string accountType = reader.GetString(3);
                            DateTime createdAt = reader.GetDateTime(4);
                            string emailDb = reader.GetString(5);
                            string imagePath = reader.IsDBNull(6) ? null : reader.GetString(6);

                            reader.Close();



                            // 2) Если пароль ещё не задан — предлагаем его установить
                            if (string.IsNullOrEmpty(dbPassword))
                            {
                                var changePw = new ChangePasswordWindow(id)
                                {
                                    Owner = Window.GetWindow(this)
                                };
                                if (changePw.ShowDialog() == true)
                                {
                                    // После удачной смены пароля — повторим попытку логина
                                    register_link(sender, e);
                                }
                                return;
                            }

                            // 3) Иначе валидируем введённый пароль
                            if (passwordInput != dbPassword)
                            {
                                MessageBox.Show("Неверный пароль", "Ошибка авторизации", MessageBoxButton.OK, MessageBoxImage.Warning);
                                return;
                            }

                            // 4) Всё ок — создаём User и логиним
                            var user = new User
                            {
                                Id = id,
                                FullName = fullName,
                                PhoneNumber = phone,
                                AccountType = accountType,
                                CreatedAt = createdAt,
                                Email = emailDb,
                                ImagePath = imagePath,
                                Password = dbPassword
                            };

                            UserSession.Instance.SetUser(user);
                            NavigationService.Navigate(new HomePage());
                        }
                    }
                }
                catch (Exception ex)
                {
                    MessageBox.Show("Ошибка подключения к базе данных: " + ex.Message);
                }
            }
        }


        private void Email_GotFocus(object sender, RoutedEventArgs e)
        {
            if (email.Text == "Phone")
            {
                email.Text = "";
                email.Foreground = Brushes.Black; // При необходимости меняем цвет
            }
        }

        private void Email_LostFocus(object sender, RoutedEventArgs e)
        {
            if (string.IsNullOrWhiteSpace(email.Text))
            {
                email.Text = "Phone";
                email.Foreground = Brushes.Gray; // Задаем цвет для плейсхолдера
            }
        }

        private void Password1_PasswordChanged(object sender, RoutedEventArgs e)
        {
            if (string.IsNullOrEmpty(password1.Password))
                passwordPlaceholder.Visibility = Visibility.Visible;
            else
                passwordPlaceholder.Visibility = Visibility.Collapsed;
        }


    }
}
