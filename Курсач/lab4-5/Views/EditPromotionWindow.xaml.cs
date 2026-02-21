using lab4_5.Models;
using Npgsql;
using System;
using System.Windows;
using System.Windows.Controls;

namespace lab4_5.Views
{
    public partial class EditPromotionWindow : Window
    {
        private Promotion _promotion;
        private const string ConnectionString = "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";

        public EditPromotionWindow(Promotion promotion)
        {
            InitializeComponent();
            _promotion = promotion;
            LoadPromotionData();
        }

        private void LoadPromotionData()
        {
            PromoCodeTextBox.Text = _promotion.PromoCode;
            DescriptionTextBox.Text = _promotion.Description;
            DiscountTypeComboBox.SelectedIndex = DiscountTypeComboBox.Items.IndexOf(
                DiscountTypeComboBox.Items.Cast<ComboBoxItem>().FirstOrDefault(i => i.Content.ToString() == _promotion.DiscountType));
            DiscountValueTextBox.Text = _promotion.DiscountValue.ToString();
            SpecialApplicationTextBox.Text = _promotion.SpecialApplication;
            ValidFromDatePicker.SelectedDate = _promotion.ValidFrom;
            ValidToDatePicker.SelectedDate = _promotion.ValidTo;
            UsageLimitTextBox.Text = _promotion.UsageLimit.ToString();
            MinOrderAmountTextBox.Text = _promotion.MinOrderAmount.ToString();
            ActiveCheckBox.IsChecked = _promotion.Active;
        }
        private void SaveButton_Click(object sender, RoutedEventArgs e)
        {
            // Валидация полей
            var errors = new List<string>();

            // Описание — обязательное, не пустое
            if (string.IsNullOrWhiteSpace(DescriptionTextBox.Text))
                errors.Add("Описание не может быть пустым.");

            // Тип скидки — обязательно выбран
            if (DiscountTypeComboBox.SelectedItem == null)
                errors.Add("Выберите тип скидки.");

            // Значение скидки — обязательно, должно быть число >= 0
            if (!decimal.TryParse(DiscountValueTextBox.Text, out decimal discountValue) || discountValue < 0)
                errors.Add("Значение скидки должно быть неотрицательным числом.");

            // Специальное предложение — необязательно, но если есть, не пустое
            // (Можно убрать эту проверку, если спецпредложение может быть пустым)
            // if (!string.IsNullOrEmpty(SpecialApplicationTextBox.Text) && SpecialApplicationTextBox.Text.Trim().Length == 0)
            //     errors.Add("Специальное предложение не может быть пустым.");

            // Даты — ValidFrom и ValidTo обязательны, ValidTo >= ValidFrom
            if (!ValidFromDatePicker.SelectedDate.HasValue)
                errors.Add("Укажите дату начала действия акции.");
            if (!ValidToDatePicker.SelectedDate.HasValue)
                errors.Add("Укажите дату окончания действия акции.");
            if (ValidFromDatePicker.SelectedDate.HasValue && ValidToDatePicker.SelectedDate.HasValue)
            {
                if (ValidToDatePicker.SelectedDate < ValidFromDatePicker.SelectedDate)
                    errors.Add("Дата окончания не может быть раньше даты начала.");
            }

            // Лимит использований — обязательно, целое число >= 0
            if (!int.TryParse(UsageLimitTextBox.Text, out int usageLimit) || usageLimit < 0)
                errors.Add("Лимит использований должен быть неотрицательным целым числом.");

            // Мин. сумма заказа — обязательно, число >= 0
            if (!decimal.TryParse(MinOrderAmountTextBox.Text, out decimal minOrderAmount) || minOrderAmount < 0)
                errors.Add("Минимальная сумма заказа должна быть неотрицательным числом.");

            // Если есть ошибки — показываем и выходим
            if (errors.Count > 0)
            {
                MessageBox.Show(string.Join("\n", errors), "Ошибка валидации", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            // Если валидация успешна — сохраняем данные
            try
            {
                _promotion.Description = DescriptionTextBox.Text.Trim();
                _promotion.DiscountType = ((ComboBoxItem)DiscountTypeComboBox.SelectedItem).Content.ToString();
                _promotion.DiscountValue = discountValue;
                _promotion.SpecialApplication = string.IsNullOrWhiteSpace(SpecialApplicationTextBox.Text) ? null : SpecialApplicationTextBox.Text.Trim();
                _promotion.ValidFrom = ValidFromDatePicker.SelectedDate.Value;
                _promotion.ValidTo = ValidToDatePicker.SelectedDate.Value;
                _promotion.UsageLimit = usageLimit;
                _promotion.MinOrderAmount = minOrderAmount;
                _promotion.Active = ActiveCheckBox.IsChecked ?? false;

                UpdatePromotionInDatabase(_promotion);

                MessageBox.Show("Акция успешно обновлена!");
                this.DialogResult = true;
                this.Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Ошибка при сохранении: {ex.Message}");
            }
        }

        private void UpdatePromotionInDatabase(Promotion promo)
        {
            using var conn = new NpgsqlConnection(ConnectionString);
            conn.Open();

            string query = @"
                UPDATE promotions
                   SET description = @description,
                       discount_type = @discount_type,
                       discount_value = @discount_value,
                       special_application = @special_application,
                       valid_from = @valid_from,
                       valid_to = @valid_to,
                       usage_limit = @usage_limit,
                       min_order_amount = @min_order_amount,
                       active = @active
                 WHERE id = @id";

            using var cmd = new NpgsqlCommand(query, conn);
            cmd.Parameters.AddWithValue("description", promo.Description);
            cmd.Parameters.AddWithValue("discount_type", promo.DiscountType);
            cmd.Parameters.AddWithValue("discount_value", promo.DiscountValue);
            if (string.IsNullOrEmpty(promo.SpecialApplication))
                cmd.Parameters.AddWithValue("special_application", DBNull.Value);
            else
                cmd.Parameters.AddWithValue("special_application", promo.SpecialApplication);
            cmd.Parameters.AddWithValue("valid_from", promo.ValidFrom);
            cmd.Parameters.AddWithValue("valid_to", promo.ValidTo);
            cmd.Parameters.AddWithValue("usage_limit", promo.UsageLimit);
            cmd.Parameters.AddWithValue("min_order_amount", promo.MinOrderAmount);
            cmd.Parameters.AddWithValue("active", promo.Active);
            cmd.Parameters.AddWithValue("id", promo.Id);

            cmd.ExecuteNonQuery();
        }

        private void CancelButton_Click(object sender, RoutedEventArgs e)
        {
            this.DialogResult = false;
            this.Close();
        }
    }
}
