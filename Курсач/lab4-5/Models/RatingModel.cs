using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace lab4_5.Models
{
    public class RatingModel
    {
        public int Id { get; set; }
        public int UserId { get; set; }
        public int MenuItemId { get; set; }
        public int Rating { get; set; } // Оценка от 1 до 5
        public string Comment { get; set; } // Комментарий пользователя
    }
}
