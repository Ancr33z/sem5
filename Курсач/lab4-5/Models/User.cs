// Models/User.cs
using System;

namespace lab4_5.Models
{
	public class User
	{
		public int Id { get; set; }
		public string FullName { get; set; }
		public string PhoneNumber { get; set; }
		public string AccountType { get; set; }
		public DateTime CreatedAt { get; set; }
		public string Email { get; set; }
		public string Password { get; set; }
		public string ImagePath { get; set; }  // Путь к изображению
		public bool Banned { get; set; }
	}
}
