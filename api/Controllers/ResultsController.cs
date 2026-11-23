using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;
using TypeMaster.Api.Models;

namespace TypeMaster.Api.Controllers;

// Намеренно без [ApiController]: его автоматический 400 отдаёт ProblemDetails,
// а контракт требует ответ вида { message }. Поэтому валидация выполняется вручную.
[Route("api/results")]
[Authorize]
public class ResultsController(AppDbContext db) : ControllerBase
{
    private const int MaxKeyStats = 100;
    private const int DefaultTake = 20;
    private const int DefaultWeakKeysTake = 5;
    private const int MaxTake = 100;
    private const int MinWeakKeyAttempts = 10;
    private const int MaxTzOffset = 840;
    private const int StatsWindowDays = 30;
    private const int DailyWindowDays = 14;

    [HttpPost]
    public async Task<ActionResult<ResultIdResponse>> Create([FromBody] SaveResultRequest? request, CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        var blocked = await CheckActiveUserAsync(userId, ct);
        if (blocked is not null)
        {
            return blocked;
        }

        if (request is null)
        {
            return BadRequest(new { message = "Пустое или некорректное тело запроса." });
        }

        var error = Validate(request);
        if (error is not null)
        {
            return BadRequest(new { message = error });
        }

        var result = new TypingResult
        {
            UserId = userId,
            Mode = request.Mode!,
            Language = request.Language!,
            DurationSec = request.DurationSec!.Value,
            Wpm = (int)Math.Round(request.Wpm!.Value),
            Cpm = (int)Math.Round(request.Cpm!.Value),
            Accuracy = Math.Round((decimal)request.Accuracy!.Value, 2),
            Errors = request.Errors!.Value,
            Consistency = Math.Round((decimal)request.Consistency!.Value, 2),
            // Score имеет смысл только для survival; для остальных режимов поле игнорируется и сохраняется 0.
            Score = request.Mode == "survival" ? request.Score ?? 0 : 0,
            CreatedAt = DateTime.UtcNow,
        };
        db.TypingResults.Add(result);

        // Ключи нормализуем в нижний регистр и суммируем дубли внутри запроса,
        // иначе две записи одной клавиши дали бы нарушение уникального индекса.
        var merged = request.KeyStats!
            .GroupBy(k => k.Key!.ToLowerInvariant())
            .Select(g => new
            {
                Key = g.Key,
                Hits = g.Sum(k => k.Hits!.Value),
                Misses = g.Sum(k => k.Misses!.Value),
            })
            .ToList();

        var keys = merged.Select(m => m.Key).ToList();
        var existing = await db.KeyStats
            .Where(k => k.UserId == userId && keys.Contains(k.Key))
            .ToDictionaryAsync(k => k.Key, ct);

        foreach (var m in merged)
        {
            if (existing.TryGetValue(m.Key, out var stat))
            {
                stat.Hits += m.Hits;
                stat.Misses += m.Misses;
            }
            else
            {
                db.KeyStats.Add(new KeyStat
                {
                    UserId = userId,
                    Key = m.Key,
                    Hits = m.Hits,
                    Misses = m.Misses,
                });
            }
        }

        try
        {
            // Один SaveChanges: результат и все изменения KeyStat сохраняются в одной транзакции.
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Гонка двух запросов, создающих одну и ту же клавишу, нарушает уникальный индекс.
            return Conflict(new { message = "Не удалось сохранить результат, повторите попытку." });
        }

        return StatusCode(StatusCodes.Status201Created, new ResultIdResponse { Id = result.Id });
    }

    [HttpGet("me")]
    public async Task<ActionResult<List<ResultListItem>>> GetMine([FromQuery] int? take, CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        var blocked = await CheckActiveUserAsync(userId, ct);
        if (blocked is not null)
        {
            return blocked;
        }

        if (!ModelState.IsValid || !IsValidTake(take, DefaultTake))
        {
            return BadRequest(new { message = $"take должен быть целым числом от 1 до {MaxTake}." });
        }

        var rows = await db.TypingResults.AsNoTracking()
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.Id)
            .Take(take ?? DefaultTake)
            .Select(r => new ResultListItem
            {
                Id = r.Id,
                Mode = r.Mode,
                Language = r.Language,
                DurationSec = r.DurationSec,
                Wpm = r.Wpm,
                Cpm = r.Cpm,
                Accuracy = r.Accuracy,
                Errors = r.Errors,
                Consistency = r.Consistency,
                Score = r.Score,
                CreatedAt = r.CreatedAt,
            })
            .ToListAsync(ct);

        // SQL Server отдаёт datetime2 без признака UTC; помечаем явно, чтобы в JSON была зона.
        foreach (var row in rows)
        {
            row.CreatedAt = DateTime.SpecifyKind(row.CreatedAt, DateTimeKind.Utc);
        }

        return Ok(rows);
    }

    [HttpGet("me/weak-keys")]
    public async Task<ActionResult<List<WeakKeyResponse>>> GetWeakKeys([FromQuery] int? take, CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        var blocked = await CheckActiveUserAsync(userId, ct);
        if (blocked is not null)
        {
            return blocked;
        }

        if (!ModelState.IsValid || !IsValidTake(take, DefaultWeakKeysTake))
        {
            return BadRequest(new { message = $"take должен быть целым числом от 1 до {MaxTake}." });
        }

        // Клавиш на пользователя немного, поэтому сортировку по доле промахов делаем в памяти.
        var stats = await db.KeyStats.AsNoTracking()
            .Where(k => k.UserId == userId && k.Hits + k.Misses >= MinWeakKeyAttempts)
            .Select(k => new { k.Key, k.Hits, k.Misses })
            .ToListAsync(ct);

        var weak = stats
            .Select(s => new WeakKeyResponse
            {
                Key = s.Key,
                Hits = s.Hits,
                Misses = s.Misses,
                MissRate = (double)s.Misses / (s.Hits + s.Misses),
            })
            .OrderByDescending(w => w.MissRate)
            .ThenByDescending(w => w.Misses)
            .Take(take ?? DefaultWeakKeysTake)
            .ToList();

        return Ok(weak);
    }

    [HttpGet("me/stats")]
    public async Task<ActionResult<ResultStatsResponse>> GetStats([FromQuery] int? tzOffset, CancellationToken ct)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        var blocked = await CheckActiveUserAsync(userId, ct);
        if (blocked is not null)
        {
            return blocked;
        }

        // tzOffset как у JS Date.getTimezoneOffset(): локальное время = UTC − tzOffset.
        if (!ModelState.IsValid || (tzOffset ?? 0) is < -MaxTzOffset or > MaxTzOffset)
        {
            return BadRequest(new { message = $"tzOffset: целое число минут от -{MaxTzOffset} до {MaxTzOffset}." });
        }

        var offset = tzOffset ?? 0;
        var nowUtc = DateTime.UtcNow;
        var mine = db.TypingResults.AsNoTracking().Where(r => r.UserId == userId);
        var recent = mine.Where(r => r.CreatedAt >= nowUtc.AddDays(-StatsWindowDays));

        var total = await mine.CountAsync(ct);
        var bestWpm = await mine.MaxAsync(r => (int?)r.Wpm, ct) ?? 0;
        var bestSurvival = await mine.Where(r => r.Mode == "survival").MaxAsync(r => (int?)r.Score, ct) ?? 0;
        var practiceSeconds = await mine.SumAsync(r => (long)r.DurationSec, ct);
        var firstAt = await mine.MinAsync(r => (DateTime?)r.CreatedAt, ct);
        var avgWpm = await recent.AverageAsync(r => (double?)r.Wpm, ct);
        var avgAccuracy = await recent.AverageAsync(r => (double?)r.Accuracy, ct);

        // Окно daily: последние 14 локальных дат, включая сегодня. Локальная полночь переводится в UTC через +offset.
        var localToday = nowUtc.AddMinutes(-offset).Date;
        var windowStartUtc = localToday.AddDays(-(DailyWindowDays - 1)).AddMinutes(offset);

        var daily = await mine
            .Where(r => r.CreatedAt >= windowStartUtc)
            .GroupBy(r => r.CreatedAt.AddMinutes(-offset).Date)
            .Select(g => new
            {
                Day = g.Key,
                Count = g.Count(),
                AvgWpm = g.Average(r => (double)r.Wpm),
            })
            .OrderBy(d => d.Day)
            .ToListAsync(ct);

        return Ok(new ResultStatsResponse
        {
            Total = total,
            BestWpm = bestWpm,
            AvgWpm = RoundOneDecimal(avgWpm),
            AvgAccuracy = RoundOneDecimal(avgAccuracy),
            BestSurvival = bestSurvival,
            PracticeSeconds = (int)practiceSeconds,
            // SQL Server отдаёт datetime2 без признака UTC; помечаем явно, чтобы в JSON была зона.
            FirstResultAt = firstAt is null ? null : DateTime.SpecifyKind(firstAt.Value, DateTimeKind.Utc),
            Daily = daily
                .Select(d => new DailyStatResponse
                {
                    Date = d.Day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    AvgWpm = RoundOneDecimal(d.AvgWpm),
                    Count = d.Count,
                })
                .ToList(),
        });
    }

    private static double RoundOneDecimal(double? value) =>
        Math.Round(value ?? 0, 1, MidpointRounding.AwayFromZero);

    private bool TryGetUserId(out int userId) =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    // Блокировка и существование проверяются в БД на каждом запросе, как в MeController.
    private async Task<ActionResult?> CheckActiveUserAsync(int userId, CancellationToken ct)
    {
        var user = await db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.IsBlocked })
            .FirstOrDefaultAsync(ct);

        if (user is null)
        {
            return Unauthorized();
        }

        if (user.IsBlocked)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Аккаунт заблокирован." });
        }

        return null;
    }

    private static bool IsValidTake(int? take, int defaultValue) =>
        (take ?? defaultValue) is >= 1 and <= MaxTake;

    // NaN не проходит сравнения, null тоже, поэтому оба случая отсекаются.
    private static bool InRange(double? value, double min, double max) =>
        value is not null && value >= min && value <= max;

    /// <summary>Возвращает текст первой найденной ошибки или null, если тело корректно.</summary>
    private static string? Validate(SaveResultRequest r)
    {
        if (r.Mode is not ("time" or "words" or "quotes" or "code" or "errors" or "survival"))
        {
            return "mode: допустимо только \"time\", \"words\", \"quotes\", \"code\", \"errors\" или \"survival\".";
        }

        if (r.Language is not ("ru" or "en" or "cs" or "js" or "sql" or "py"))
        {
            return "language: допустимо только \"ru\", \"en\", \"cs\", \"js\", \"sql\" или \"py\".";
        }

        if (r.Mode == "survival" && r.Language is not ("ru" or "en"))
        {
            return "language: для режима \"survival\" допустимо только \"ru\" или \"en\".";
        }

        if (r.DurationSec is not (>= 1 and <= 3600))
        {
            return "durationSec: целое число от 1 до 3600.";
        }

        if (!InRange(r.Wpm, 0, 400))
        {
            return "wpm: число от 0 до 400.";
        }

        if (!InRange(r.Cpm, 0, 2000))
        {
            return "cpm: число от 0 до 2000.";
        }

        if (!InRange(r.Accuracy, 0, 100))
        {
            return "accuracy: число от 0 до 100.";
        }

        if (r.Errors is not >= 0)
        {
            return "errors: целое число не меньше 0.";
        }

        if (!InRange(r.Consistency, 0, 100))
        {
            return "consistency: число от 0 до 100.";
        }

        if (r.Score is not null && r.Score is not (>= 0 and <= 100000))
        {
            return "score: целое число от 0 до 100000.";
        }

        if (r.KeyStats is null)
        {
            return "keyStats: обязательный массив.";
        }

        if (r.KeyStats.Count > MaxKeyStats)
        {
            return $"keyStats: не более {MaxKeyStats} элементов.";
        }

        foreach (var k in r.KeyStats)
        {
            if (k is null || string.IsNullOrWhiteSpace(k.Key) || k.Key.Length > 3)
            {
                return "keyStats.key: строка от 1 до 3 символов.";
            }

            if (k.Hits is not >= 0)
            {
                return "keyStats.hits: целое число не меньше 0.";
            }

            if (k.Misses is not >= 0)
            {
                return "keyStats.misses: целое число не меньше 0.";
            }
        }

        return null;
    }
}
