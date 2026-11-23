using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Auth;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;
using TypeMaster.Api.Models;

namespace TypeMaster.Api.Controllers;

// Намеренно без [ApiController]: его автоматический 400 отдаёт ProblemDetails, а контракт требует { message }.
[Route("api/auth")]
public class AuthController(
    AppDbContext db,
    IPasswordHasher<User> passwordHasher,
    TokenService tokenService) : ControllerBase
{
    private const string UsernameTakenMessage = "Этот логин уже занят.";
    private const string EmailTakenMessage = "Эта почта уже используется.";
    private const string InvalidCredentialsMessage = "Неверный логин или пароль.";

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register([FromBody] RegisterRequest? request, CancellationToken ct)
    {
        if (request is null)
        {
            return BadRequest(new { message = "Пустое или некорректное тело запроса." });
        }

        var usernameError = AuthInput.ValidateUsername(request.Username);
        if (usernameError is not null)
        {
            return BadRequest(new { message = usernameError });
        }

        var email = AuthInput.NormalizeEmail(request.Email);
        if (email is null)
        {
            return BadRequest(new { message = "Введите корректный email." });
        }

        var passwordError = AuthInput.ValidatePassword(request.Password);
        if (passwordError is not null)
        {
            return BadRequest(new { message = passwordError });
        }

        var username = request.Username!.Trim();

        if (await db.Users.AnyAsync(u => u.Username == username, ct))
        {
            return Conflict(new { message = UsernameTakenMessage });
        }

        if (await db.Users.AnyAsync(u => u.Email == email, ct))
        {
            return Conflict(new { message = EmailTakenMessage });
        }

        var user = new User { Username = username, Email = email, Role = "User" };
        user.PasswordHash = passwordHasher.HashPassword(user, request.Password!);

        db.Users.Add(user);
        try
        {
            // Уникальные индексы защищают от гонки двух одинаковых регистраций.
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex, "IX_Users_Username"))
        {
            return Conflict(new { message = UsernameTakenMessage });
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex, "IX_Users_Email"))
        {
            return Conflict(new { message = EmailTakenMessage });
        }

        return Ok(new AuthResponse(tokenService.CreateToken(user), user.Username, user.Role));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest? request, CancellationToken ct)
    {
        if (request is null || string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrEmpty(request.Password))
        {
            return BadRequest(new { message = "Введите логин и пароль." });
        }

        var user = await db.Users.FirstOrDefaultAsync(u => u.Username == request.Username.Trim(), ct);
        if (user is null)
        {
            return Unauthorized(new { message = InvalidCredentialsMessage });
        }

        var result = passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
        if (result == PasswordVerificationResult.Failed)
        {
            return Unauthorized(new { message = InvalidCredentialsMessage });
        }

        // Блокировка проверяется только после успешного пароля, чтобы не раскрывать статус чужого аккаунта.
        if (user.IsBlocked)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Аккаунт заблокирован." });
        }

        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = passwordHasher.HashPassword(user, request.Password);
            await db.SaveChangesAsync(ct);
        }

        return Ok(new AuthResponse(tokenService.CreateToken(user), user.Username, user.Role));
    }

    private static bool IsUniqueViolation(DbUpdateException ex, string indexName) =>
        ex.InnerException?.Message.Contains(indexName, StringComparison.OrdinalIgnoreCase) == true;
}
