using System.Collections.ObjectModel;

namespace lab4_5.Models
{
    public class MenuItemm
    {
        public int Id { get; set; } // ID блюда
        public string Name { get; set; }
        public string Description { get; set; }
        public string Price { get; set; }
        public string ImagePath { get; set; }
        public string FullDescription { get; set; } // Полное описание блюда
        public string Category { get; set; } // Категория блюда (например, "Бургеры", "Десерты" и т.д.)
    }

    public class MenuSession
    {
        private static MenuSession _instance;
        public ObservableCollection<MenuItemm> MenuItems { get; private set; } = new ObservableCollection<MenuItemm>();

        private MenuSession() { }

        public static MenuSession Instance
        {
            get
            {
                if (_instance == null)
                    _instance = new MenuSession();
                return _instance;
            }
        }

        public void SetMenu(List<MenuItemm> menuItems)
        {
            MenuItems.Clear();
            foreach (var item in menuItems)
            {
                MenuItems.Add(item);
            }
        }

        public void ClearMenu()
        {
            MenuItems.Clear();
        }
    }
}
