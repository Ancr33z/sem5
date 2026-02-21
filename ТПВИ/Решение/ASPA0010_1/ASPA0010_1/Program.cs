using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

// Используйте реальные namespace для ApplicationUser/DbContext

var builder = WebApplication.CreateBuilder(args);


// --- КОНФИГУРАЦИЯ ЗАДАНИЯ 1 ---
builder.Services.AddTransient<ResultsCollection.IResultsService, ResultsCollection.ResultsService>();
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// --- КОНФИГУРАЦИЯ ЗАДАНИЯ 2: IDENTITY и АУТЕНТИФИКАЦИЯ ---

// 1. Настройка БД (In-Memory)
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseInMemoryDatabase("IdentityDb"));

// 2. Настройка Identity Framework (ApplicationUser и IdentityRole)
builder.Services.AddIdentity<ApplicationUser, IdentityRole>(options =>
{
    // Упрощаем требования к паролю для лаб.работы
    options.SignIn.RequireConfirmedAccount = false;
    options.Password.RequiredLength = 4;
    options.Password.RequireDigit = false;
    options.Password.RequireLowercase = false;
    options.Password.RequireUppercase = false;
    options.Password.RequireNonAlphanumeric = false;
})
    .AddEntityFrameworkStores<ApplicationDbContext>()
    .AddDefaultTokenProviders();

// 3. Включение Cookie-аутентификации
builder.Services
    .AddAuthentication(opts =>
    {
        opts.DefaultScheme = CookieAuthenticationDefaults.AuthenticationScheme;
        opts.DefaultAuthenticateScheme = CookieAuthenticationDefaults.AuthenticationScheme;
        opts.DefaultChallengeScheme = CookieAuthenticationDefaults.AuthenticationScheme;
    })
    .AddCookie(o =>
    {
        o.Cookie.Name = ".ASPA0010.Auth";
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Lax;        // если фронт не кросс-доменный
        o.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;

        // Ключевое: не редиректить на /Account/Login и т.п.
        o.Events.OnRedirectToLogin = ctx =>
        {
            ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        o.Events.OnRedirectToAccessDenied = ctx =>
        {
            ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });


builder.Services.AddControllersWithViews();
builder.Services.AddAuthorization();
builder.Services.AddHttpContextAccessor(); // Необходим для SignInManager
builder.Services.AddScoped<ResultsAuthenticate.IAuthenticateService, ResultsAuthenticate.AuthenticateService<ApplicationUser>>();
// --- КОНЕЦ КОНФИГУРАЦИИ ЗАДАНИЯ 2 ---


var app = builder.Build();

// Настройка middleware для Swagger UI
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Стандартный пайплайн
app.UseHttpsRedirection();
app.UseStaticFiles(); 

app.UseRouting(); 
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

// 5. Инициализация пользователей и ролей (READER/WRITER)
async Task InitializeData(IServiceProvider serviceProvider)
{
    var roleManager = serviceProvider.GetRequiredService<RoleManager<IdentityRole>>();
    var userManager = serviceProvider.GetRequiredService<UserManager<ApplicationUser>>();

    string[] roleNames = { "READER", "WRITER" };
    foreach (var roleName in roleNames)
    {
        if (await roleManager.FindByNameAsync(roleName) == null)
            await roleManager.CreateAsync(new IdentityRole(roleName));
    }

    async Task EnsureUser(string login, string password, string role)
    {
        if (await userManager.FindByNameAsync(login) == null)
        {
            var user = new ApplicationUser { UserName = login, Email = $"{login}@test.com" };
            var result = await userManager.CreateAsync(user, password);
            if (result.Succeeded)
                await userManager.AddToRoleAsync(user, role);
        }
    }

    // Тестовые пользователи:
    await EnsureUser("ReaderUser", "Reader123", "READER");
    await EnsureUser("WriterUser", "Writer123", "WRITER");
    {
        "login": "ReaderUser",
    "password": "Reader123"
}
}

// Вызываем инициализацию данных
using (var scope = app.Services.CreateScope())
{
    await InitializeData(scope.ServiceProvider);
}

app.Run();