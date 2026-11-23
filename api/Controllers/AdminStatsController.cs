using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;

namespace TypeMaster.Api.Controllers;

[Route("api/admin/stats")]
public class AdminStatsController(AppDbContext db) : AdminControllerBase
{
    [HttpGet]
    public async Task<ActionResult<AdminStatsResponse>> Get(CancellationToken ct)
    {
        var since = DateTime.UtcNow.AddHours(-24);

        // Контекст не потокобезопасен, поэтому счётчики считаются последовательно (каждый — один COUNT в SQL).
        var response = new AdminStatsResponse
        {
            Users = await db.Users.CountAsync(ct),
            BlockedUsers = await db.Users.CountAsync(u => u.IsBlocked, ct),
            Admins = await db.Users.CountAsync(u => u.Role == "Admin", ct),
            Results = await db.TypingResults.CountAsync(ct),
            ResultsToday = await db.TypingResults.CountAsync(r => r.CreatedAt >= since, ct),
            Texts = await db.TextItems.CountAsync(ct),
            PublishedTexts = await db.TextItems.CountAsync(t => t.IsPublished, ct),
            FlaggedResults = await db.TypingResults.CountAsync(SuspiciousResultRules.IsFlagged, ct),
        };

        return response;
    }
}
