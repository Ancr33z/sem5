using lab4_5.Models;
using Npgsql;
using System;
using System.Collections.ObjectModel;
using System.Data;
using System.Windows.Controls;

namespace lab4_5.Views
{
    public partial class PromotionsPage : Page
    {
        private ObservableCollection<Promotion> _promotions = new ObservableCollection<Promotion>();
        private const string ConnectionString = "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";

        public PromotionsPage()
        {
            InitializeComponent();
            PromotionsDataGrid.ItemsSource = _promotions;
            Loaded += PromotionsPage_Loaded;
        }

        private void PromotionsPage_Loaded(object sender, System.Windows.RoutedEventArgs e)
        {
            LoadPromotions();
        }

        private void LoadPromotions()
        {
            _promotions.Clear();

            using var conn = new NpgsqlConnection(ConnectionString);
            conn.Open();

            using var cmd = new NpgsqlCommand("get_promotions", conn);
            cmd.CommandType = CommandType.StoredProcedure;   // вызываем функцию как SP

            using var reader = cmd.ExecuteReader();

            while (reader.Read())
            {
                var promo = new Promotion
                {
                    Id = reader.GetInt32(0),
                    PromoCode = reader.GetString(1),
                    Description = reader.GetString(2),
                    DiscountType = reader.GetString(3),
                    DiscountValue = reader.GetDecimal(4),
                    SpecialApplication = reader.IsDBNull(5) ? null : reader.GetString(5),
                    ValidFrom = reader.GetDateTime(6),
                    ValidTo = reader.GetDateTime(7),
                    UsageLimit = reader.IsDBNull(8) ? 0 : reader.GetInt32(8),
                    MinOrderAmount = reader.GetDecimal(9),
                    Active = reader.GetBoolean(10)
                };

                _promotions.Add(promo);
            }
        }


        private void EditPromotion_Click(object sender, System.Windows.RoutedEventArgs e)
        {
            if (sender is Button btn && btn.Tag is Promotion promo)
            {
                var editWindow = new EditPromotionWindow(promo);
                if (editWindow.ShowDialog() == true)
                {
                    // Обновляем список после редактирования
                    LoadPromotions();
                }
            }
        }

        private void Button_Click(object sender, System.Windows.RoutedEventArgs e)
        {
            NavigationService.GoBack();
        }
    }
}
