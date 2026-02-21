using lab4_5.Models;
using lab4_5.Views;
using Npgsql;
using NpgsqlTypes;
using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Data;
using System.Globalization;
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
using YourApp;

namespace lab4_5
{


    public partial class Menu : Page
    {
        private List<MenuItemm> allItems;
        private List<MenuItemm> filteredItems;



        private string currentSearchText = "";
        private int priceSortDirection = 0; // 0 = нет сортировки, 1 = по возрастанию, -1 = по убыванию

        public bool IsAdmin
        {
            get => UserSession.Instance.CurrentUser.AccountType == "admin";
            // или: get => CurrentUser.Role == "Admin";
        }

        public Menu()
        {
            InitializeComponent();

            if (UserSession.Instance.CurrentUser.AccountType == "user")
            {
            AddItemButton.Visibility = Visibility.Collapsed;
            //DeleteItemButton.Visibility = Visibility.Collapsed;
            }

            LoadMenu();
            LoadPage();
        }

        private void LoadPage()
        {
            if (MenuItemsControl != null)
            {
                MenuItemsControl.ItemsSource = filteredItems;
            }
            else
            {
                MessageBox.Show("MenuItemsControl is null", "Error", MessageBoxButton.OK, MessageBoxImage.Error);
            }
        }




        private void DetailsButton_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.CommandParameter is MenuItemm item)
            {
                var wnd = new MenuItemDetailsWindow(item)
                {
                    Owner = Window.GetWindow(this)  // чтобы центрировать относительно текущего окна
                };
                wnd.ShowDialog();
            }
        }


        private void LoadMenu()
        {
            allItems = GetMenuItemsFromDatabase(null) ?? new List<MenuItemm>();
            filteredItems = new List<MenuItemm>(allItems);

            MenuSession.Instance.SetMenu(allItems);
            LoadPage();
        }





        public List<MenuItemm> GetMenuItemsFromDatabase(string searchText = null)
        {
            var menuItems = new List<MenuItemm>();

            using (var connection = new NpgsqlConnection(
                       "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;"))
            {
                connection.Open();

                using (var command = new NpgsqlCommand("search_menuitems", connection))
                {
                    command.CommandType = CommandType.StoredProcedure;

                    var p = command.Parameters.Add("p_search_text", NpgsqlDbType.Text);
                    if (string.IsNullOrWhiteSpace(searchText))
                        p.Value = DBNull.Value;
                    else
                        p.Value = searchText;

                    using (var reader = command.ExecuteReader())
                    {
                        int idIndex = reader.GetOrdinal("id");
                        int nameIndex = reader.GetOrdinal("name");
                        int descIndex = reader.GetOrdinal("description");
                        int priceIndex = reader.GetOrdinal("price");
                        int imagePathIndex = reader.GetOrdinal("imagepath");
                        int fullDescIndex = reader.GetOrdinal("fulldescription");
                        int categoryIndex = reader.GetOrdinal("category");
                        // highlight, rank можно прочитать при желании

                        while (reader.Read())
                        {
                            menuItems.Add(new MenuItemm
                            {
                                Id = reader.GetInt32(idIndex),
                                Name = reader.IsDBNull(nameIndex) ? "" : reader.GetString(nameIndex),
                                Description = reader.IsDBNull(descIndex) ? "" : reader.GetString(descIndex),
                                Price = reader.GetDecimal(priceIndex).ToString("F2"),
                                ImagePath = "D:\\education\\2025\\Poit_4sem\\OOP\\lab4-5\\lab4-5"
                                                  + reader.GetString(imagePathIndex),
                                FullDescription = reader.IsDBNull(fullDescIndex) ? "" : reader.GetString(fullDescIndex),
                                Category = reader.IsDBNull(categoryIndex) ? "" : reader.GetString(categoryIndex)
                            });
                        }
                    }
                }
            }

            return menuItems;
        }


        private void AddToCart_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.CommandParameter is MenuItemm item)
            {
                CartSession.Instance.AddItem(item);
                // Обновляем UI (перебиндинг конвертера)
                MenuItemsControl.Items.Refresh();
            }
        }

        private void DeleteButton_Click(object sender, RoutedEventArgs e)
        {
            var item = (sender as Button)?.CommandParameter as MenuItemm;
            if (item == null) return;


            var newList = GetMenuItemsFromDatabase();
            MenuSession.Instance.SetMenu(newList);
            MenuItemsControl.Items.Refresh();

            RefreshMenuItems();
        }

        public void RefreshMenuItems()
        {
            allItems = GetMenuItemsFromDatabase(currentSearchText) ?? new List<MenuItemm>();
            ApplyFilterAndSort();
        }


        private void RemoveFromCart_Click(object sender, RoutedEventArgs e)
        {
            if (sender is Button btn && btn.CommandParameter is MenuItemm item)
            {
                CartSession.Instance.RemoveItem(item);
                // Обновляем интерфейс карточек, чтобы скрыть кнопку и обновить счётчик
                MenuItemsControl.Items.Refresh();
            }
        }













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


        private void Button_Click_3(object sender, RoutedEventArgs e)
        {
        }

        private void Button_Click_4(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new AccountPage());
        }

        private void AddItem_Click(object sender, RoutedEventArgs e)
        {
            var addWindow = new AddItemWindow();

            // Показываем как диалог. После закрытия диалога можно обновить список
            bool? result = addWindow.ShowDialog();

            // Если вы внутри AddItemWindow вызываете Close() без установки DialogResult,
            // result будет null; поэтому просто всегда обновляем
            RefreshMenuItems();

        }

        private void Button_Click_5(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new Basket());
        }



        private void ApplyFilterAndSort()
        {
            if (allItems == null)
                return;

            // начинаем с полного списка из БД
            filteredItems = new List<MenuItemm>(allItems);

            // Сортировка по цене
            if (priceSortDirection == 1)
            {
                filteredItems = filteredItems.OrderBy(item =>
                {
                    if (decimal.TryParse(item.Price.Replace("$", "").Trim(),
                            NumberStyles.Any, CultureInfo.InvariantCulture, out var price))
                        return price;
                    return decimal.MaxValue;
                }).ToList();
            }
            else if (priceSortDirection == -1)
            {
                filteredItems = filteredItems.OrderByDescending(item =>
                {
                    if (decimal.TryParse(item.Price.Replace("$", "").Trim(),
                            NumberStyles.Any, CultureInfo.InvariantCulture, out var price))
                        return price;
                    return decimal.MinValue;
                }).ToList();
            }
            else
            {
                // по умолчанию сортируем по имени
                filteredItems = filteredItems.OrderBy(item => item.Name).ToList();
            }

            LoadPage();
        }

        private void SortPriceAsc_Click(object sender, RoutedEventArgs e)
        {
            priceSortDirection = 1;
            ApplyFilterAndSort();
        }

        private void SortPriceDesc_Click(object sender, RoutedEventArgs e)
        {
            priceSortDirection = -1;
            ApplyFilterAndSort();
        }

        private void TextBox_TextChanged(object sender, TextChangedEventArgs e)
        {
            if (sender is TextBox tb)
            {
                currentSearchText = tb.Text.Trim();
                priceSortDirection = 0; // сброс сортировки при новом поиске

                // тянем данные из БД с полнотекстовым поиском
                allItems = GetMenuItemsFromDatabase(currentSearchText) ?? new List<MenuItemm>();

                ApplyFilterAndSort();
            }
        }




    }

}
