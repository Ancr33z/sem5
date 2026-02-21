using lab4_5.Helpers;
using lab4_5.Models;
using Newtonsoft.Json;
using System.Collections.ObjectModel;
using System.ComponentModel;
using System.IO;
using System.Runtime.CompilerServices;
using System.Windows.Input;

namespace lab4_5.ViewModels
{
    public class MainViewModel : INotifyPropertyChanged
    {
        private MenuItemm _selectedMenuItem;
        private string _searchText;

        public ObservableCollection<MenuItemm> MenuItems { get; set; }

        public MenuItemm SelectedMenuItem
        {
            get => _selectedMenuItem;
            set
            {
                _selectedMenuItem = value;
                OnPropertyChanged();
            }
        }

        public string SearchText
        {
            get => _searchText;
            set
            {
                _searchText = value;
                OnPropertyChanged();
                // Здесь можно реализовать логику фильтра, если нужно
            }
        }

        // Команды
        public ICommand AddMenuItemCommand { get; }
        public ICommand EditMenuItemCommand { get; }
        public ICommand DeleteMenuItemCommand { get; }

        public MainViewModel()
        {
            // Загрузка блюд из JSON
            MenuItems = new ObservableCollection<MenuItemm>(LoadMenuItems("menuitems.json"));

            // Инициализация команд
            //AddMenuItemCommand = new RelayCommand(_ => OpenAddItemWindow());
            EditMenuItemCommand = new RelayCommand(_ => OpenEditItemWindow(), _ => SelectedMenuItem != null);
            DeleteMenuItemCommand = new RelayCommand(_ => DeleteSelectedItem(), _ => SelectedMenuItem != null);
        }

        private void OpenEditItemWindow()
        {
            if (SelectedMenuItem == null) return;

            //var window = new Views.EditMenuItemWindow(SelectedMenuItem);s
            //if (window.ShowDialog() == true)
            //{
            //    // После редактирования сохраняем
            //    SaveMenuItems(new List<MenuItemm>(MenuItems), "menuitems.json");
            //}
        }

        private void DeleteSelectedItem()
        {
            if (SelectedMenuItem != null)
            {
                MenuItems.Remove(SelectedMenuItem);
                SaveMenuItems(new List<MenuItemm>(MenuItems), "menuitems.json");
            }
        }

        // Методы для JSON
        private List<MenuItemm> LoadMenuItems(string filePath)
        {
            if (!File.Exists(filePath))
                return new List<MenuItemm>();

            var json = File.ReadAllText(filePath);
            return JsonConvert.DeserializeObject<List<MenuItemm>>(json);
        }

        private void SaveMenuItems(List<MenuItemm> items, string filePath)
        {
            var json = JsonConvert.SerializeObject(items, Formatting.Indented);
            File.WriteAllText(filePath, json);
        }

        // INotifyPropertyChanged
        public event PropertyChangedEventHandler PropertyChanged;
        protected void OnPropertyChanged([CallerMemberName] string propertyName = null)
        {
            PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(propertyName));
        }
    }
}
