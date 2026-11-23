namespace TypeMaster.Api.Dtos;

// Валидация выполняется вручную в контроллере: ответ об ошибке должен быть вида { message }.
public class RegisterRequest
{
    public string? Username { get; set; }

    public string? Email { get; set; }

    public string? Password { get; set; }
}

public class LoginRequest
{
    public string? Username { get; set; }

    public string? Password { get; set; }
}

public record AuthResponse(string Token, string Username, string Role);

public record MeResponse(string Username, string Role);

public class ChangePasswordRequest
{
    public string? CurrentPassword { get; set; }

    public string? NewPassword { get; set; }
}
