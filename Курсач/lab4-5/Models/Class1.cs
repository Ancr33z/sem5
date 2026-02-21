using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace lab4_5.Models
{


	public class UserSession
	{
		private static UserSession _instance;
		public User CurrentUser { get; private set; }

		private UserSession() { }

		public static UserSession Instance
		{
			get
			{
				if (_instance == null)
					_instance = new UserSession();
				return _instance;
			}
		}
		public void SetUser(User user)
		{
			CurrentUser = user;
		}
		public void ClearUser()
		{
			CurrentUser = null;
		}

	}
}
