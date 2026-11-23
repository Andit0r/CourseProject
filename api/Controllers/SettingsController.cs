using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;
using TypeMaster.Api.Models;

namespace TypeMaster.Api.Controllers;

// Намеренно без [ApiController]: его автоматический 400 отдаёт ProblemDetails, а контракт требует ответ вида { message }.
[Route("api/me/settings")]
[Authorize]
public class SettingsController(AppDbContext db) : ControllerBase
{
    private const int MaxSettingsBytes = 8192;

    [HttpGet]
    public async Task<ActionResult<UserSettingsResponse>> Get(CancellationToken ct)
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

        var json = await db.UserSettings.AsNoTracking()
            .Where(s => s.UserId == userId)
            .Select(s => s.Json)
            .FirstOrDefaultAsync(ct);

        return Ok(new UserSettingsResponse
        {
            Settings = json is null ? null : JsonSerializer.Deserialize<JsonElement>(json),
        });
    }

    [HttpPut]
    public async Task<ActionResult<UserSettingsResponse>> Put([FromBody] UserSettingsRequest? request, CancellationToken ct)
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

        if (request.Settings is not { ValueKind: JsonValueKind.Object } settings)
        {
            return BadRequest(new { message = "settings: обязателен JSON-объект." });
        }

        // Храним компактную запись: она же и мерится по размеру, поэтому пробелы клиента на лимит не влияют.
        var json = JsonSerializer.Serialize(settings);
        if (Encoding.UTF8.GetByteCount(json) > MaxSettingsBytes)
        {
            return BadRequest(new { message = $"settings: не более {MaxSettingsBytes} байт в сериализованном виде." });
        }

        var existing = await db.UserSettings.FirstOrDefaultAsync(s => s.UserId == userId, ct);
        if (existing is null)
        {
            db.UserSettings.Add(new UserSettings { UserId = userId, Json = json });
        }
        else
        {
            existing.Json = json;
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Гонка двух первых PUT от одного пользователя нарушает первичный ключ UserId.
            return Conflict(new { message = "Не удалось сохранить настройки, повторите попытку." });
        }

        return Ok(new UserSettingsResponse
        {
            Settings = JsonSerializer.Deserialize<JsonElement>(json),
        });
    }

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
}
