namespace TypeMaster.Api.Models;

public class User
{
    public int Id { get; set; }

    /// <summary>Уникальный логин (3-24 символа).</summary>
    public string Username { get; set; } = string.Empty;

    /// <summary>Email в нижнем регистре, уникальный, до 254 символов.</summary>
    public string Email { get; set; } = string.Empty;

    /// <summary>Хэш пароля (PasswordHasher&lt;User&gt;).</summary>
    public string PasswordHash { get; set; } = string.Empty;

    /// <summary>"User" | "Admin".</summary>
    public string Role { get; set; } = "User";

    public bool IsBlocked { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
