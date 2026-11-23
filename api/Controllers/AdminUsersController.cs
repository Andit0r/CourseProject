using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Auth;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;

namespace TypeMaster.Api.Controllers;

[Route("api/admin/users")]
public class AdminUsersController(AppDbContext db) : AdminControllerBase
{
    private const int MaxQueryLength = 254;

    [HttpGet]
    public async Task<ActionResult<AdminPage<AdminUserItem>>> List(CancellationToken ct)
    {
        if (!TryReadInt("page", 1, 1, MaxPage, out var page, out var error)
            || !TryReadInt("pageSize", 20, 1, 100, out var pageSize, out error))
        {
            return error!;
        }

        var q = ReadFilter("q");
        if (q is not null && q.Length > MaxQueryLength)
        {
            return Fail($"q должен быть не длиннее {MaxQueryLength} символов.");
        }

        var users = db.Users.AsNoTracking();
        if (q is not null)
        {
            // Явный LOWER(): поиск без учёта регистра не зависит от collation базы. Спецсимволы LIKE EF экранирует сам.
            var pattern = q.ToLowerInvariant();
            users = users.Where(u => u.Username.ToLower().Contains(pattern) || u.Email.ToLower().Contains(pattern));
        }

        var total = await users.CountAsync(ct);

        // Счётчики результатов считаются подзапросами только для строк текущей страницы.
        var rows = await users
            .OrderByDescending(u => u.CreatedAt)
            .ThenByDescending(u => u.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(u => new
            {
                u.Id,
                u.Username,
                u.Email,
                u.Role,
                u.IsBlocked,
                u.CreatedAt,
                ResultsCount = db.TypingResults.Count(r => r.UserId == u.Id),
                BestWpm = db.TypingResults.Where(r => r.UserId == u.Id).Max(r => (int?)r.Wpm) ?? 0,
            })
            .ToListAsync(ct);

        return new AdminPage<AdminUserItem>
        {
            Total = total,
            Items = rows.Select(r => new AdminUserItem
            {
                Id = r.Id,
                Username = r.Username,
                Email = r.Email,
                Role = r.Role,
                IsBlocked = r.IsBlocked,
                CreatedAt = Utc(r.CreatedAt),
                ResultsCount = r.ResultsCount,
                BestWpm = r.BestWpm,
            }).ToList(),
        };
    }

    [HttpPost("{id:int}/block")]
    public Task<ActionResult> Block(int id, CancellationToken ct) => SetBlockedAsync(id, true, ct);

    [HttpPost("{id:int}/unblock")]
    public Task<ActionResult> Unblock(int id, CancellationToken ct) => SetBlockedAsync(id, false, ct);

    [HttpPut("{id:int}/role")]
    public async Task<ActionResult> SetRole(int id, [FromBody] AdminRoleRequest? request, CancellationToken ct)
    {
        if (request is null || !ModelState.IsValid)
        {
            return Fail("Пустое или некорректное тело запроса.");
        }

        if (request.Role is not ("User" or "Admin"))
        {
            return Fail("role: допустимо только \"User\" или \"Admin\".");
        }

        // Транзакция + блокировка: два параллельных изменения администраторов не должны оставить систему без админа.
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var denied = await EnterAdminCriticalSectionAsync(db, ct);
        if (denied is not null)
        {
            return denied;
        }

        var target = await db.Users.AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => new { u.Role, u.IsBlocked })
            .FirstOrDefaultAsync(ct);
        if (target is null)
        {
            return NotFound(new { message = "Пользователь не найден." });
        }

        if (id == CurrentAdminId)
        {
            return Fail("Нельзя менять роль самому себе.");
        }

        if (request.Role == "User" && target.Role == AdminOnlyAttribute.AdminRole && !target.IsBlocked
            && !await HasOtherActiveAdminAsync(id, ct))
        {
            return Fail("Нельзя разжаловать последнего администратора.");
        }

        var role = request.Role;
        await db.Users.Where(u => u.Id == id).ExecuteUpdateAsync(s => s.SetProperty(u => u.Role, role), ct);
        await tx.CommitAsync(ct);

        return Ok(new { id, role });
    }

    [HttpGet("{id:int}/results")]
    public async Task<ActionResult<List<AdminResultItem>>> Results(int id, CancellationToken ct)
    {
        if (!TryReadInt("take", 50, 1, 100, out var take, out var error))
        {
            return error!;
        }

        if (!await db.Users.AnyAsync(u => u.Id == id, ct))
        {
            return NotFound(new { message = "Пользователь не найден." });
        }

        var rows = await db.TypingResults.AsNoTracking()
            .Where(r => r.UserId == id)
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.Id)
            .Take(take)
            .Select(r => new
            {
                r.Id, r.Mode, r.Language, r.DurationSec, r.Wpm, r.Accuracy, r.Errors, r.Consistency, r.Score,
                r.CreatedAt, r.ExcludedFromLeaderboard, r.Reviewed,
            })
            .ToListAsync(ct);

        return rows.Select(r => new AdminResultItem
        {
            Id = r.Id,
            Mode = r.Mode,
            Language = r.Language,
            DurationSec = r.DurationSec,
            Wpm = r.Wpm,
            Accuracy = r.Accuracy,
            Errors = r.Errors,
            Consistency = r.Consistency,
            Score = r.Score,
            CreatedAt = Utc(r.CreatedAt),
            ExcludedFromLeaderboard = r.ExcludedFromLeaderboard,
            Reviewed = r.Reviewed,
        }).ToList();
    }

    private async Task<ActionResult> SetBlockedAsync(int id, bool blocked, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var denied = await EnterAdminCriticalSectionAsync(db, ct);
        if (denied is not null)
        {
            return denied;
        }

        var target = await db.Users.AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => new { u.Role, u.IsBlocked })
            .FirstOrDefaultAsync(ct);
        if (target is null)
        {
            return NotFound(new { message = "Пользователь не найден." });
        }

        if (blocked)
        {
            if (id == CurrentAdminId)
            {
                return Fail("Нельзя заблокировать самого себя.");
            }

            if (target.Role == AdminOnlyAttribute.AdminRole && !target.IsBlocked && !await HasOtherActiveAdminAsync(id, ct))
            {
                return Fail("Нельзя заблокировать последнего администратора.");
            }
        }

        // Блокировка ничего не удаляет: данные и результаты пользователя остаются.
        await db.Users.Where(u => u.Id == id).ExecuteUpdateAsync(s => s.SetProperty(u => u.IsBlocked, blocked), ct);
        await tx.CommitAsync(ct);

        return Ok(new { id, isBlocked = blocked });
    }

    private Task<bool> HasOtherActiveAdminAsync(int excludeId, CancellationToken ct) =>
        db.Users.AnyAsync(u => u.Id != excludeId && u.Role == AdminOnlyAttribute.AdminRole && !u.IsBlocked, ct);
}
