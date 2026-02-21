using lab4_5.Models;
using System.Threading.Tasks;

namespace lab4_5.Models
{
	public interface IUserRepository : IRepository<User>
	{
		Task<User> GetByEmailAsync(string email);
	}
}
