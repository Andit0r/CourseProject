using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;
using TypeMaster.Api.Models;

namespace TypeMaster.Api.Controllers;

// Намеренно без [ApiController]: его автоматический 400 отдаёт ProblemDetails, а контракт требует ответ вида { message }.
// Эндпоинт публичный; если передан валидный Bearer-токен, дополнительно возвращается блок "me".
[Route("api/leaderboard")]
[AllowAnonymous]
public class LeaderboardController(AppDbContext db) : ControllerBase
{
    private const int DefaultTake = 50;
    private const int MaxTake = 100;
    private const int MinDurationSec = 15;
    private const decimal MinSpeedAccuracy = 90;
    private const int MinAccuracyWpm = 20;

    [HttpGet]
    public async Task<ActionResult<LeaderboardResponse>> Get(CancellationToken ct)
    {
        // Параметры читаются из строки запроса: пустое значение (period=) должно давать 400, а не значение по умолчанию.
        var period = Request.Query.TryGetValue("period", out var periodValues) ? periodValues.ToString() : "week";
        var metric = Request.Query.TryGetValue("metric", out var metricValues) ? metricValues.ToString() : "speed";
        var take = DefaultTake;

        if (period is not ("day" or "week" or "all"))
        {
            return BadRequest(new { message = "period: допустимо только \"day\", \"week\" или \"all\"." });
        }

        if (metric is not ("speed" or "accuracy"))
        {
            return BadRequest(new { message = "metric: допустимо только \"speed\" или \"accuracy\"." });
        }

        if (Request.Query.TryGetValue("take", out var takeValues)
            && (!int.TryParse(takeValues.ToString(), NumberStyles.Integer, CultureInfo.InvariantCulture, out take)
                || take is < 1 or > MaxTake))
        {
            return BadRequest(new { message = $"take должен быть целым числом от 1 до {MaxTake}." });
        }

        var meUserId = await GetOptionalUserIdAsync();
        var isSpeed = metric == "speed";

        // Фильтры периода и метрики, а также блокировка и исключения. Пул не переназначается:
        // на него ссылаются подзапросы NOT EXISTS, и они должны видеть один и тот же набор условий.
        var pool = BuildPool(period, isSpeed);

        // Лучший результат на пользователя: строка лучшая, если нет другой строки того же пользователя,
        // строго выше в полном порядке (метрика, затем тай-брейки, в конце Id). Тогда победитель один.
        var best = isSpeed
            ? pool.Where(r => !pool.Any(o => o.UserId == r.UserId && (
                o.Wpm > r.Wpm
                || (o.Wpm == r.Wpm && (o.Accuracy > r.Accuracy
                    || (o.Accuracy == r.Accuracy && (o.CreatedAt < r.CreatedAt
                        || (o.CreatedAt == r.CreatedAt && o.Id < r.Id))))))))
            : pool.Where(r => !pool.Any(o => o.UserId == r.UserId && (
                o.Accuracy > r.Accuracy
                || (o.Accuracy == r.Accuracy && (o.Wpm > r.Wpm
                    || (o.Wpm == r.Wpm && (o.CreatedAt < r.CreatedAt
                        || (o.CreatedAt == r.CreatedAt && o.Id < r.Id))))))));

        var ordered = isSpeed
            ? best.OrderByDescending(r => r.Wpm).ThenByDescending(r => r.Accuracy).ThenBy(r => r.CreatedAt).ThenBy(r => r.Id)
            : best.OrderByDescending(r => r.Accuracy).ThenByDescending(r => r.Wpm).ThenBy(r => r.CreatedAt).ThenBy(r => r.Id);

        var topRows = await ordered
            .Take(take)
            .Join(db.Users.AsNoTracking(), r => r.UserId, u => u.Id,
                (r, u) => new { r.Id, u.Username, r.Wpm, r.Accuracy, r.Mode, r.Language, r.DurationSec, r.CreatedAt })
            .ToListAsync(ct);

        // Порядок выборки совпадает с ORDER BY выше, поэтому ранг равен позиции в списке.
        var entries = topRows
            .Select((row, i) => ToEntry(row.Username, row.Wpm, row.Accuracy, row.Mode, row.Language, row.DurationSec, row.CreatedAt, i + 1))
            .ToList();

        LeaderboardEntryResponse? me = null;
        if (meUserId is int userId)
        {
            var mine = await best
                .Where(r => r.UserId == userId)
                .Join(db.Users.AsNoTracking(), r => r.UserId, u => u.Id,
                    (r, u) => new { r.Id, u.Username, r.Wpm, r.Accuracy, r.Mode, r.Language, r.DurationSec, r.CreatedAt })
                .FirstOrDefaultAsync(ct);

            if (mine is not null)
            {
                // Ранг = 1 + число пользователей с лучшей записью строго выше моей в том же полном порядке.
                var myId = mine.Id;
                var wpm = mine.Wpm;
                var accuracy = mine.Accuracy;
                var createdAt = mine.CreatedAt;

                var ahead = isSpeed
                    ? await best.CountAsync(o =>
                        o.Wpm > wpm
                        || (o.Wpm == wpm && (o.Accuracy > accuracy
                            || (o.Accuracy == accuracy && (o.CreatedAt < createdAt
                                || (o.CreatedAt == createdAt && o.Id < myId))))), ct)
                    : await best.CountAsync(o =>
                        o.Accuracy > accuracy
                        || (o.Accuracy == accuracy && (o.Wpm > wpm
                            || (o.Wpm == wpm && (o.CreatedAt < createdAt
                                || (o.CreatedAt == createdAt && o.Id < myId))))), ct);

                me = ToEntry(mine.Username, mine.Wpm, mine.Accuracy, mine.Mode, mine.Language, mine.DurationSec, mine.CreatedAt, ahead + 1);
            }
        }

        return Ok(new LeaderboardResponse { Entries = entries, Me = me });
    }

    // Общий фильтр для списка и для ранга. Блокировка проверяется подзапросом к Users в той же SQL-выборке.
    private IQueryable<TypingResult> BuildPool(string period, bool isSpeed)
    {
        var now = DateTime.UtcNow;
        var sinceUtc = period switch
        {
            "day" => (DateTime?)now.AddDays(-1),
            "week" => now.AddDays(-7),
            _ => null,
        };

        var pool = db.TypingResults.AsNoTracking()
            .Where(r => (r.Mode == "time" || r.Mode == "words" || r.Mode == "quotes")
                && !r.ExcludedFromLeaderboard
                && r.DurationSec >= MinDurationSec
                && db.Users.Any(u => u.Id == r.UserId && !u.IsBlocked));

        if (sinceUtc is not null)
        {
            pool = pool.Where(r => r.CreatedAt >= sinceUtc.Value);
        }

        return isSpeed
            ? pool.Where(r => r.Accuracy >= MinSpeedAccuracy)
            : pool.Where(r => r.Wpm >= MinAccuracyWpm);
    }

    private static LeaderboardEntryResponse ToEntry(string username, int wpm, decimal accuracy, string mode, string language, int durationSec, DateTime createdAt, int rank) =>
        new()
        {
            Rank = rank,
            Username = username,
            Wpm = wpm,
            Accuracy = accuracy,
            Mode = mode,
            Language = language,
            DurationSec = durationSec,
            // SQL Server отдаёт datetime2 без признака UTC; помечаем явно, чтобы в JSON была зона.
            CreatedAt = DateTime.SpecifyKind(createdAt, DateTimeKind.Utc),
        };

    // Публичный эндпоинт: токен читаем вручную. Невалидный или отсутствующий токен означает гостя, а не ошибку.
    private async Task<int?> GetOptionalUserIdAsync()
    {
        var result = await HttpContext.AuthenticateAsync(JwtBearerDefaults.AuthenticationScheme);
        if (!result.Succeeded || result.Principal is null)
        {
            return null;
        }

        return int.TryParse(result.Principal.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
    }
}
