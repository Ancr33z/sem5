// Data/IUnitOfWork.cs
using System;
using System.Threading.Tasks;

namespace lab4_5.Models
{
	public interface IUnitOfWork : IDisposable
	{
		IUserRepository Users { get; }
		Task<int> CompleteAsync();
	}
}

