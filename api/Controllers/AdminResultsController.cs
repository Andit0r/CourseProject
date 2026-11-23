using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;

namespace TypeMaster.Api.Controllers;

[Route("api/admin/results")]
public class AdminResultsController(AppDbContext db) : AdminControllerBase
{
    [HttpGet("suspicious")]
    public async Task<ActionResult<List<AdminSuspiciousItem>>> Suspicious(CancellationToken ct)
    {
        if (!TryReadInt("take", 50, 1, 100, out var take, out var error))
        {
            return error!;
        }

        var rows = await db.TypingResults.AsNoTracking()
            .Where(SuspiciousResultRules.IsFlagged)
            .OrderByDescending(r => r.Wpm)
            .ThenByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.Id)
            .Take(take)
            .Join(db.Users.AsNoTracking(), r => r.UserId, u => u.Id, (r, u) => new
            {
                r.Id, r.UserId, u.Username, r.Mode, r.Language, r.DurationSec, r.Wpm, r.Accuracy,
                r.Errors, r.Consistency, r.CreatedAt, r.ExcludedFromLeaderboard,
            })
            .ToListAsync(ct);

        return rows.Select(r => new AdminSuspiciousItem
        {
            Id = r.Id,
            UserId = r.UserId,
            Username = r.Username,
            Mode = r.Mode,
            Language = r.Language,
            DurationSec = r.DurationSec,
            Wpm = r.Wpm,
            Accuracy = r.Accuracy,
            Consistency = r.Consistency,
            CreatedAt = Utc(r.CreatedAt),
            ExcludedFromLeaderboard = r.ExcludedFromLeaderboard,
            Reason = SuspiciousResultRules.Reason(r.Wpm, r.Consistency, r.Errors, r.DurationSec),
        }).ToList();
    }

    [HttpPost("{id:int}/exclude")]
    public Task<ActionResult> Exclude(int id, CancellationToken ct) => ModerateAsync(id, excluded: true, ct);

    // Оставить в рейтинге: результат лишь помечается просмотренным.
    [HttpPost("{id:int}/keep")]
    public Task<ActionResult> Keep(int id, CancellationToken ct) => ModerateAsync(id, excluded: null, ct);

    [HttpPost("{id:int}/restore")]
    public Task<ActionResult> Restore(int id, CancellationToken ct) => ModerateAsync(id, excluded: false, ct);

    private async Task<ActionResult> ModerateAsync(int id, bool? excluded, CancellationToken ct)
    {
        var result = await db.TypingResults.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (result is null)
        {
            return NotFound(new { message = "Результат не найден." });
        }

        if (excluded is bool value)
        {
            result.ExcludedFromLeaderboard = value;
        }

        result.Reviewed = true;
        await db.SaveChangesAsync(ct);

        return Ok(new { id = result.Id, excludedFromLeaderboard = result.ExcludedFromLeaderboard, reviewed = result.Reviewed });
    }
}
