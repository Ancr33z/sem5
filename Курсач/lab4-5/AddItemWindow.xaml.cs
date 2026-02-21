using System;
using System.IO;
using System.Windows;
using System.Windows.Media.Imaging;
using Npgsql;

namespace YourApp
{
    public partial class AddItemWindow : Window
    {
        private string _imageFilePath;

        public AddItemWindow()
        {
            InitializeComponent();
            LoadCategories();
        }

        private void LoadCategories()
        {
            // Можно жестко прописать, или взять из БД
            CategoryComboBox.Items.Add("Классика");
            CategoryComboBox.Items.Add("Чизбургеры");
            CategoryComboBox.Items.Add("Веган");
            CategoryComboBox.SelectedIndex = 0;
        }

        private void ImageBorder_DragEnter(object sender, DragEventArgs e)
        {
            if (e.Data.GetDataPresent(DataFormats.FileDrop))
                e.Effects = DragDropEffects.Copy;
            else
                e.Effects = DragDropEffects.None;
        }

        private void ImageBorder_Drop(object sender, DragEventArgs e)
        {
            var files = (string[])e.Data.GetData(DataFormats.FileDrop);
            if (files.Length == 0) return;

            var file = files[0];
            var ext = Path.GetExtension(file).ToLower();
            if (ext != ".jpg" && ext != ".png" && ext != ".jpeg")
            {
                MessageBox.Show("Поддерживаются только JPG и PNG.", "Ошибка", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            // Копируем файл прямо в корневую папку приложения
            var rootDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
            var fileName = Path.GetFileName(file);
            var destPath = Path.Combine(rootDir, fileName);

            // Если нужно перезаписать старую картинку с тем же именем
            File.Copy(file, destPath, overwrite: true);

            _imageFilePath = destPath;

            // Превью
            var bmp = new BitmapImage();
            bmp.BeginInit();
            bmp.UriSource = new Uri(destPath);
            bmp.CacheOption = BitmapCacheOption.OnLoad;
            bmp.EndInit();

            PreviewImage.Source = bmp;
            PreviewImage.Visibility = Visibility.Visible;
            HintText.Visibility = Visibility.Collapsed;
        }

        private void AddButton_Click(object sender, RoutedEventArgs e)
        {
            var name = NameTextBox.Text.Trim();
            var desc = DescriptionTextBox.Text.Trim();
            var cat = CategoryComboBox.SelectedItem?.ToString() ?? "";
            var priceText = PriceTextBox.Text.Trim();

            try
            {
                var connString = "Server=localhost;Port=5432;Database=forcouseprog;User Id=postgres;Password=2552;";
                using var conn = new NpgsqlConnection(connString);
                conn.Open();

                using var cmd = new NpgsqlCommand("public.addmenuitemprocedure", conn);
                cmd.CommandType = System.Data.CommandType.StoredProcedure;

                cmd.Parameters.AddWithValue("p_name", name);
                cmd.Parameters.AddWithValue("p_description", desc);
                cmd.Parameters.AddWithValue("p_price", decimal.Parse(priceText));
                cmd.Parameters.AddWithValue("p_imagepath", _imageFilePath);
                cmd.Parameters.AddWithValue("p_fulldescription", desc);
                cmd.Parameters.AddWithValue("p_category", cat);

                // Выполняем вызов процедуры
                cmd.ExecuteNonQuery();

                MessageBox.Show("Burger added successfully!", "Success", MessageBoxButton.OK, MessageBoxImage.Information);
                Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Error adding burger:\n{ex.Message}", "Error", MessageBoxButton.OK, MessageBoxImage.Error);
            }
        }




    }
}
