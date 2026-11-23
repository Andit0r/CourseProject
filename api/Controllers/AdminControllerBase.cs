using System.Globalization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Auth;
using TypeMaster.Api.Data;

namespace TypeMaster.Api.Controllers;

// Общая основа всех /api/admin/*: [Authorize] даёт 401 без валидного JWT, [AdminOnly] проверяет роль и блокировку по БД.
// Намеренно без [ApiController]: его автоматический 400 отдаёт ProblemDetails, а контракт требует { message }.
[Authorize]
[AdminOnly]
public abstract class AdminControllerBase : ControllerBase
{
    protected const int MaxPage = 1_000_000;

    /// <summary>Id администратора, прошедшего проверку в AdminOnlyAttribute.</summary>
    protected int CurrentAdminId => (int)HttpContext.Items[AdminOnlyAttribute.UserIdItemKey]!;

    protected BadRequestObjectResult Fail(string message) => BadRequest(new { message });

    // SQL Server отдаёт datetime2 без признака UTC; помечаем явно, чтобы в JSON была зона.
    protected static DateTime Utc(DateTime value) => DateTime.SpecifyKind(value, DateTimeKind.Utc);

    /// <summary>
    /// Целочисленный параметр строки запроса: нет параметра — значение по умолчанию, мусор или пустое значение — 400.
    /// </summary>
    protected bool TryReadInt(string name, int defaultValue, int min, int max, out int value, out ActionResult? error)
    {
        value = defaultValue;
        error = null;
        if (!Request.Query.TryGetValue(name, out var raw))
        {
            return true;
        }

        if (!int.TryParse(raw.ToString(), NumberStyles.Integer, CultureInfo.InvariantCulture, out value)
            || value < min || value > max)
        {
            error = Fail($"{name} должен быть целым числом от {min} до {max}.");
            return false;
        }

        return true;
    }

    /// <summary>Необязательный фильтр: нет параметра или пустое значение — null (фильтр не применяется).</summary>
    protected string? ReadFilter(string name)
    {
        if (!Request.Query.TryGetValue(name, out var raw))
        {
            return null;
        }

        var text = raw.ToString().Trim();
        return text.Length == 0 ? null : text;
    }

    protected static bool IsUniqueViolation(DbUpdateException ex) =>
        ex.InnerException is SqlException { Number: 2601 or 2627 };

    /// <summary>
    /// Входит в критическую секцию изменений администраторов (блокировка/роль). Вызывать внутри транзакции:
    /// блокировка снимается при её завершении. Заодно повторно проверяет, что сам исполнитель всё ещё
    /// разблокированный администратор (его могли разжаловать между фильтром и этим местом).
    /// </summary>
    protected async Task<ActionResult?> EnterAdminCriticalSectionAsync(AppDbContext db, CancellationToken ct)
    {
        await db.Database.ExecuteSqlRawAsync(
            "DECLARE @r int; EXEC @r = sp_getapplock @Resource = N'TypeMaster.AdminChanges', @LockMode = N'Exclusive', "
            + "@LockOwner = N'Transaction', @LockTimeout = 10000; IF @r < 0 THROW 51000, N'lock', 1;",
            ct);

        var adminId = CurrentAdminId;
        var stillAdmin = await db.Users.AnyAsync(
            u => u.Id == adminId && u.Role == AdminOnlyAttribute.AdminRole && !u.IsBlocked, ct);

        return stillAdmin
            ? null
            : StatusCode(StatusCodes.Status403Forbidden, new { message = "Нужны права администратора." });
    }
}
