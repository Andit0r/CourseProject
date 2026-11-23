using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Auth;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;
using TypeMaster.Api.Models;

namespace TypeMaster.Api.Controllers;

// Намеренно без [ApiController]: его автоматический 400 отдаёт ProblemDetails, а контракт требует ответ вида { message }.
[Route("api/me/password")]
[Authorize]
public class MePasswordController(AppDbContext db, IPasswordHasher<User> passwordHasher) : ControllerBase
{
    private const string EmptyBodyMessage = "Пустое или некорректное тело запроса.";
    private const string WrongCurrentPasswordMessage = "Неверный текущий пароль.";
    private const string SamePasswordMessage = "Новый пароль должен отличаться от текущего.";

    [HttpPut]
    public async Task<IActionResult> Change([FromBody] ChangePasswordRequest? request, CancellationToken ct)
    {
        if (request is null || string.IsNullOrEmpty(request.CurrentPassword) || string.IsNullOrEmpty(request.NewPassword))
        {
            return BadRequest(new { message = EmptyBodyMessage });
        }

        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return Unauthorized();
        }

        // Данные берём из БД: блокировка действует сразу, даже при ещё не истёкшем токене.
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null)
        {
            return Unauthorized();
        }

        if (user.IsBlocked)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Аккаунт заблокирован." });
        }

        var verified = passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword);
        if (verified == PasswordVerificationResult.Failed)
        {
            return BadRequest(new { message = WrongCurrentPasswordMessage });
        }

        var passwordError = AuthInput.ValidatePassword(request.NewPassword);
        if (passwordError is not null)
        {
            return BadRequest(new { message = passwordError });
        }

        if (request.NewPassword == request.CurrentPassword)
        {
            return BadRequest(new { message = SamePasswordMessage });
        }

        user.PasswordHash = passwordHasher.HashPassword(user, request.NewPassword);
        await db.SaveChangesAsync(ct);

        return NoContent();
    }
}
