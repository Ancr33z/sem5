using Npgsql;
using System;
using System.Collections.Generic;
using System.Data;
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

namespace lab4_5.Views
{
    /// <summary>
    /// Логика взаимодействия для Page1.xaml
    /// </summary>
    public partial class AboutPage : Page
    {
        public AboutPage()
        {
            InitializeComponent();
            LoadMenuItems();
            LoadReviews(null);
            RatingComboBox.SelectedIndex = 4; // по умолчанию 5 звёзд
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

        private void Button_Click_4(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new AccountPage());
        }

        private void Button_Click_5(object sender, RoutedEventArgs e)
        {
            NavigationService.Navigate(new Basket());

        }

        // TODO: замени на свою строку подключения
        private const string ConnectionString =
            "Host=localhost;Port=5432;Database=forcouseprog;Username=postgres;Password=2552";

        // TODO: возьми из своей UserSession / авторизации
        private readonly int _currentUserId = 1;



        // ===== Вспомогательные модели =====

        private class MenuItemOption
        {
            public int Id { get; set; }
            public string Name { get; set; }
        }

        private class ReviewViewModel
        {
            public int Id { get; set; }
            public string BurgerName { get; set; }
            public string UserName { get; set; }
            public int Rating { get; set; }
            public string ReviewText { get; set; }
            public string ReviewTextHighlighted { get; set; }
            public DateTime CreatedAt { get; set; }
            public double Rank { get; set; }
        }


        // ===== Загрузка меню из функции get_menuitems() =====

        private void LoadMenuItems()
        {
            var items = new List<MenuItemOption>();

            using (var conn = new NpgsqlConnection(ConnectionString))
            {
                conn.Open();

                using (var cmd = new NpgsqlCommand("get_menuitems", conn))
                {
                    // говорим, что вызываем stored procedure (функцию)
                    cmd.CommandType = CommandType.StoredProcedure;

                    using (var reader = cmd.ExecuteReader())
                    {
                        while (reader.Read())
                        {
                            items.Add(new MenuItemOption
                            {
                                Id = reader.GetInt32(reader.GetOrdinal("id")),
                                Name = reader.GetString(reader.GetOrdinal("name"))
                            });
                        }
                    }
                }
            }

            MenuItemsComboBox.ItemsSource = items;

            if (items.Count > 0)
                MenuItemsComboBox.SelectedIndex = 0;
        }

        // ===== Загрузка отзывов через функцию get_reviews(p_search_text) =====

        private void LoadReviews(string searchText)
        {
            var reviews = new List<ReviewViewModel>();

            using (var conn = new NpgsqlConnection(ConnectionString))
            {
                conn.Open();

                using (var cmd = new NpgsqlCommand("get_reviews", conn))
                {
                    cmd.CommandType = CommandType.StoredProcedure;
                    var p = cmd.Parameters.Add("p_search_text", NpgsqlTypes.NpgsqlDbType.Text);
                    p.Value = string.IsNullOrWhiteSpace(searchText) ? (object)DBNull.Value : searchText;

                    using (var reader = cmd.ExecuteReader())
                    {
                        var idIndex = reader.GetOrdinal("id");
                        var burgerNameIndex = reader.GetOrdinal("burger_name");
                        var userNameIndex = reader.GetOrdinal("user_name");
                        var ratingIndex = reader.GetOrdinal("rating");
                        var reviewTextIndex = reader.GetOrdinal("review_text");
                        var reviewTextHighlightIndex = reader.GetOrdinal("review_text_highlight");
                        var createdAtIndex = reader.GetOrdinal("created_at");
                        var rankIndex = reader.GetOrdinal("rank");

                        while (reader.Read())
                        {
                            var reviewText = reader.GetString(reviewTextIndex);

                            reviews.Add(new ReviewViewModel
                            {
                                Id = reader.GetInt32(idIndex),
                                BurgerName = reader.GetString(burgerNameIndex),
                                UserName = reader.GetString(userNameIndex),
                                Rating = reader.GetInt32(ratingIndex),
                                ReviewText = reviewText,
                                ReviewTextHighlighted =
                                    reader.IsDBNull(reviewTextHighlightIndex)
                                        ? reviewText
                                        : reader.GetString(reviewTextHighlightIndex),
                                CreatedAt = reader.GetDateTime(createdAtIndex),
                                Rank = reader.GetDouble(rankIndex)
                            });
                        }
                    }
                }
            }

            ReviewsDataGrid.ItemsSource = reviews;
        }

        // ===== Вставка отзыва через процедуру add_review(...) =====

        private void SaveReviewButton_Click(object sender, RoutedEventArgs e)
        {
            if (MenuItemsComboBox.SelectedItem is not MenuItemOption selectedItem)
            {
                MessageBox.Show("Выберите бургер.");
                return;
            }

            if (RatingComboBox.SelectedItem is not ComboBoxItem ratingItem ||
                !int.TryParse(ratingItem.Content?.ToString(), out int rating))
            {
                MessageBox.Show("Выберите рейтинг.");
                return;
            }

            string reviewText = ReviewTextBox.Text?.Trim();
            if (string.IsNullOrWhiteSpace(reviewText))
            {
                MessageBox.Show("Введите текст отзыва.");
                return;
            }

            try
            {
                using (var conn = new NpgsqlConnection(ConnectionString))
                {
                    conn.Open();

                    // здесь уже настоящая процедура PostgreSQL (CALL)
                    using (var cmd = new NpgsqlCommand(
                               "CALL public.add_review(@p_user_id, @p_menu_item_id, @p_rating, @p_review_text);",
                               conn))
                    {
                        cmd.Parameters.AddWithValue("p_user_id", _currentUserId);
                        cmd.Parameters.AddWithValue("p_menu_item_id", selectedItem.Id);
                        cmd.Parameters.AddWithValue("p_rating", rating);
                        cmd.Parameters.AddWithValue("p_review_text", reviewText);

                        cmd.ExecuteNonQuery();
                    }
                }

                ReviewTextBox.Clear();
                LoadReviews(null);

                MessageBox.Show("Отзыв сохранён.");
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Ошибка при сохранении отзыва: {ex.Message}");
            }
        }

        // ===== Поиск / сброс =====

        private void SearchButton_Click(object sender, RoutedEventArgs e)
        {
            string text = SearchTextBox.Text?.Trim();
            LoadReviews(text);
        }

        private void ResetSearchButton_Click(object sender, RoutedEventArgs e)
        {
            SearchTextBox.Clear();
            LoadReviews(null);
        }
    }
}
