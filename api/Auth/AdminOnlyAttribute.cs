using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Data;

namespace TypeMaster.Api.Auth;

/// <summary>
/// Пускает к действию только администратора. Роль и блокировка проверяются по БД на каждом запросе,
/// а не по claim в токене: разжалованный или заблокированный админ теряет доступ сразу, не дожидаясь конца токена.
/// Дополняет [Authorize] (оно отдаёт 401 для запросов без валидного JWT) и сам тоже не пропускает анонимов.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, Inherited = true)]
public sealed class AdminOnlyAttribute : Attribute, IAsyncActionFilter
{
    /// <summary>Ключ в HttpContext.Items: Id администратора, прошедшего проверку.</summary>
    public const string UserIdItemKey = "TypeMaster.AdminUserId";

    public const string AdminRole = "Admin";

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var http = context.HttpContext;

        if (http.User.Identity?.IsAuthenticated != true
            || !int.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            context.Result = new UnauthorizedObjectResult(new { message = "Требуется вход в аккаунт." });
            return;
        }

        var db = http.RequestServices.GetRequiredService<AppDbContext>();
        var user = await db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.Role, u.IsBlocked })
            .FirstOrDefaultAsync(http.RequestAborted);

        if (user is null)
        {
            context.Result = new UnauthorizedObjectResult(new { message = "Требуется вход в аккаунт." });
            return;
        }

        if (user.IsBlocked)
        {
            context.Result = new ObjectResult(new { message = "Аккаунт заблокирован." })
            {
                StatusCode = StatusCodes.Status403Forbidden,
            };
            return;
        }

        if (!string.Equals(user.Role, AdminRole, StringComparison.Ordinal))
        {
            context.Result = new ObjectResult(new { message = "Нужны права администратора." })
            {
                StatusCode = StatusCodes.Status403Forbidden,
            };
            return;
        }

        http.Items[UserIdItemKey] = userId;
        await next();
    }
}
