using lab4_5.Models;
using Npgsql;
using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.ComponentModel;
using System.Linq;
using System.Net.NetworkInformation;
using System.Runtime.CompilerServices;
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


namespace lab4_5.Views
{
    /// <summary>
    /// Логика взаимодействия для Page1.xaml
    /// </summary>
    public partial class AccountPage : Page
    {
        private bool ImageChanged = false;
        private string _newImagePath;

        private string _initialName, _initialEmail, _initialPhone;

        public event PropertyChangedEventHandler PropertyChanged;
        protected void OnPropertyChanged([CallerMemberName] string name = null)
            => PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(name));


        public AccountPage()
        {
            InitializeComponent();
            CurrentUser = UserSession.Instance.CurrentUser;
            this.DataContext = this;
            Loaded += AccountPage_Loaded;

            if (CurrentUser.AccountType == "user")
            {
                ShowAdd_button.Visibility = Visibility.Hidden;
                ShowUsers_button.Visibility = Visibility.Hidden;
                ShowOrders_button.Visibility = Visibility.Hidden;
            }
        }

        private User _currentUser;
        public User CurrentUser
        {
            get => _currentUser;
            set
            {
                if (_currentUser == value) return;
                _currentUser = value;
                OnPropertyChanged();
            }
        }
        public ObservableCollection<OrderItem> Orders => OrderSession.Instance.Orders;

        private void Button_Click(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new HomePage());
        }

        private void Button_Click_1(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new Menu());
        }

        private void Button_Click_2(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new AboutPage());
        }

        private void Button_Click_4(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new Basket());

        }

        private async void AccountPage_Loaded(object sender, RoutedEventArgs e)
        {
            // Перечитываем пользователя из сессии
            CurrentUser = UserSession.Instance.CurrentUser;

            _initialName = CurrentUser.FullName;
            _initialEmail = CurrentUser.Email;
            _initialPhone = CurrentUser.PhoneNumber;
            // Сбрасываем поля на экране (Name.Text, Email.Text и т.п.)
            ResetFields(null, null);

            // И перезагружаем заказы
            await OrderSession.Instance.LoadOrdersAsync(CurrentUser.Id);
        }


        private void ResetFields(object sender, RoutedEventArgs e)
        {
            Name.Text = _initialName;
            Email.Text = _initialEmail;
            Phone.Text = _initialPhone;

            string imagePath = UserSession.Instance.CurrentUser.ImagePath ?? "C:/Users/nikit/OneDrive/Desktop/Уник/Курсач/lab4-5/views/account.jpg"; // Если путь не установлен, используем дефолтное изображение
            ImageBrush.ImageSource = new BitmapImage(new Uri(imagePath, UriKind.Relative));  // Обновляем ImageBrush
        
        ImageChanged = false;  // Если изображение не менялось, сбрасываем флаг
        }


        private void SaveChangesButton_Click(object sender, RoutedEventArgs e)
        {

            if (!ValidateProfileFields())
                return;


            // Пример обновления данных пользователя из полей на странице
            CurrentUser.FullName = Name.Text;
            CurrentUser.Email = Email.Text;
            CurrentUser.PhoneNumber = Phone.Text;

            if (ImageChanged && !string.IsNullOrEmpty(_newImagePath))
            {
                CurrentUser.ImagePath = _newImagePath;
            }

            UserSession.Instance.SetUser(CurrentUser);

            UpdateUserInDatabase(CurrentUser);

            if (ImageChanged)
            {
                SaveUserImage(CurrentUser.Id, CurrentUser.ImagePath);
            }

            // Отображаем успешное сообщение или выполняем другое действие
            MessageBox.Show("Changes saved successfully!");
        }


        private void UpdateUserInDatabase(User user)
        {
            using (var connection = new NpgsqlConnection("Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;"))
            {
                connection.Open();
                string query = "UPDATE users SET full_name = @FullName, phone_number = @PhoneNumber, email = @Email WHERE id = @Id";

                using (var command = new NpgsqlCommand(query, connection))
                {
                    command.Parameters.AddWithValue("@FullName", user.FullName);
                    command.Parameters.AddWithValue("@PhoneNumber", user.PhoneNumber);
                    command.Parameters.AddWithValue("@Email", user.Email);
                    command.Parameters.AddWithValue("@Id", user.Id);

                    command.ExecuteNonQuery();
                }
            }
        }

        private void SaveUserImage(int userId, string imagePath)
        {
            using (var connection = new NpgsqlConnection("Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;"))
            {
                connection.Open();
                string query = "UPDATE users SET image_path = @ImagePath WHERE id = @Id";

                using (var command = new NpgsqlCommand(query, connection))
                {
                    command.Parameters.AddWithValue("@ImagePath", imagePath);  // Путь к изображению
                    command.Parameters.AddWithValue("@Id", userId);

                    command.ExecuteNonQuery();
                }
            }
        }


        private void UploadImageButton_Click(object sender, RoutedEventArgs e)
        {
            var dlg = new Microsoft.Win32.OpenFileDialog
            {
                Filter = "Images (*.png;*.jpg;*.jpeg;*.bmp)|*.png;*.jpg;*.jpeg;*.bmp"
            };

            if (dlg.ShowDialog() == true)
            {
                _newImagePath = dlg.FileName;
                ImageChanged = true;

                try
                {
                    var bmp = new BitmapImage();
                    bmp.BeginInit();
                    bmp.UriSource = new Uri(_newImagePath, UriKind.Absolute);
                    bmp.CacheOption = BitmapCacheOption.OnLoad;
                    bmp.EndInit();

                    ImageBrush.ImageSource = bmp;
                }
                catch (Exception ex)
                {
                    MessageBox.Show($"Не удалось загрузить картинку:\n{ex.Message}");
                }
            }
        }


        private void RepeatButton_Click(object sender, RoutedEventArgs e)
        {
            if (!(sender is Button btn) || !(btn.Tag is OrderItem oi)) return;

            var connString = "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";
            using var conn = new NpgsqlConnection(connString);
            conn.Open();

            // 1) Берём все позиции из order_items для этого заказа
            var itemsCmd = new NpgsqlCommand(@"
        SELECT menu_item_id, quantity 
          FROM order_items 
         WHERE order_id = @oid", conn);
            itemsCmd.Parameters.AddWithValue("oid", oi.Id);

            using var reader = itemsCmd.ExecuteReader();
            var toAdd = new List<(int menuItemId, int quantity)>();
            while (reader.Read())
            {
                toAdd.Add((
                    menuItemId: reader.GetInt32(0),
                    quantity: reader.GetInt32(1)
                ));
            }
            reader.Close();

            // 2) Для каждой позиции достаём полные данные по блюду из MenuItems
            foreach (var (menuItemId, quantity) in toAdd)
            {
                var miCmd = new NpgsqlCommand(@"
            SELECT id, name, description, price, imagepath, fulldescription, category
              FROM menuitems
             WHERE id = @mid", conn);
                miCmd.Parameters.AddWithValue("mid", menuItemId);

                using var miReader = miCmd.ExecuteReader();
                if (miReader.Read())
                {
                    var menuItem = new MenuItemm
                    {
                        Id = miReader.GetInt32(0),
                        Name = miReader.GetString(1),
                        Description = miReader.GetString(2),
                        Price = miReader.GetDecimal(3).ToString("F2"),
                        ImagePath = miReader.GetString(4),
                        FullDescription = miReader.GetString(5),
                        Category = miReader.GetString(6)
                    };
                    miReader.Close();

                    // 3) Добавляем в корзину с учётом количества
                    CartSession.Instance.AddItem(menuItem, quantity);
                }
                else
                {
                    miReader.Close();
                }
            }

            // 4) Обновляем UI корзины, если вы её где-то показываете
            // например, если есть ItemsControl, привязанный к CartSession.Instance.CartItems:
            // CartItemsControl.Items.Refresh();

            MessageBox.Show($"Заказ #{oi.Id} повторён: {toAdd.Count} позиций добавлено в корзину.");
        }


        private void ConfirmButton_Click(object sender, RoutedEventArgs e)
        {
            if (!(sender is Button btn) || !(btn.DataContext is OrderItem order)) return;
            UpdateOrderStatus(order, "confirmed");
        }

        private void CancelButton_Click(object sender, RoutedEventArgs e)
        {
            if (!(sender is Button btn) || !(btn.DataContext is OrderItem order)) return;
            UpdateOrderStatus(order, "cancelled");
        }

        private async void UpdateOrderStatus(OrderItem order, string newStatus)
        {
            // 1) Обновляем БД
            const string connString = "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";
            //const string connString = "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";
            using var conn = new NpgsqlConnection(connString);
            conn.Open();
            using var cmd = new NpgsqlCommand(
                "UPDATE orders SET payment_status = @status WHERE id = @id", conn);
            cmd.Parameters.AddWithValue("status", newStatus);
            cmd.Parameters.AddWithValue("id", order.Id);
            cmd.ExecuteNonQuery();

            // 2) Обновляем локальный объект и цвет в UI
            order.PaymentStatus = newStatus;
            order.StatusColor = newStatus switch
            {
                "confirmed" => Brushes.Green,
                "cancelled" => Brushes.Red,
                _ => Brushes.Gray
            };

            await OrderSession.Instance.LoadOrdersAsync(CurrentUser.Id);

            MessageBox.Show($"Order #{order.Id} is now {newStatus}.");
        }

        private void ShowUsers_button_Click(object sender, RoutedEventArgs e)
        {
            // Переходим на страницу управления пользователями
            NavigationService?.Navigate(new ManageUsersPage());
        }

        private void ShowOrders_button_Click(object sender, RoutedEventArgs e)
        {
            // Переходим на страницу управления заказами
            NavigationService?.Navigate(new ManageOrdersPage());
        }

        private void ShowAdd_button_Click(object sender, RoutedEventArgs e)
        {
            NavigationService?.Navigate(new PromotionsPage());
        }

        private void LogOut(object sender, RoutedEventArgs e)
        {
            UserSession.Instance.ClearUser();
            NavigationService?.Navigate(new LoginPage());
        }


        private bool ValidateProfileFields()
        {
            // Проверка имени
            if (string.IsNullOrWhiteSpace(Name.Text))
            {
                MessageBox.Show("Введите имя пользователя.", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Error);
                return false;
            }

            // Проверка email
            if (string.IsNullOrWhiteSpace(Email.Text) || !IsValidEmail(Email.Text))
            {
                MessageBox.Show("Введите корректный email.", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Error);
                return false;
            }

            // Проверка телефона (можно сделать более строгую проверку, например через Regex)
            if (string.IsNullOrWhiteSpace(Phone.Text))
            {
                MessageBox.Show("Введите номер телефона.", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Error);
                return false;
            }

            return true;
        }

        // Вспомогательная функция для проверки email (простая)
        private bool IsValidEmail(string email)
        {
            try
            {
                var addr = new System.Net.Mail.MailAddress(email);
                return addr.Address == email;
            }
            catch
            {
                return false;
            }
        }

        private void ChangePasswordButton_Click(object sender, RoutedEventArgs e)
        {
            var userId = UserSession.Instance.CurrentUser.Id;
            var changePasswordWindow = new ChangePasswordWindow(userId)
            {
                Owner = Window.GetWindow(this)
            };
            changePasswordWindow.ShowDialog();
        }

    }
}
