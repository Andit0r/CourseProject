using System.Net.Mail;

namespace TypeMaster.Api.Auth;

/// <summary>Проверка и нормализация входных данных регистрации. Возвращает текст ошибки на русском или null.</summary>
public static class AuthInput
{
    public const int EmailMaxLength = 254;

    public static string? ValidateUsername(string? username)
    {
        var value = username?.Trim() ?? string.Empty;
        return value.Length is >= 3 and <= 24 ? null : "Логин должен быть от 3 до 24 символов.";
    }

    public static string? ValidatePassword(string? password)
    {
        if (string.IsNullOrEmpty(password) || password.Length < 8)
        {
            return "Пароль должен быть не короче 8 символов.";
        }

        return password.Length > 128 ? "Пароль должен быть не длиннее 128 символов." : null;
    }

    /// <summary>Trim + нижний регистр. Возвращает null, если формат некорректный.</summary>
    public static string? NormalizeEmail(string? email)
    {
        var value = email?.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(value) || value.Length > EmailMaxLength || value.Any(char.IsWhiteSpace))
        {
            return null;
        }

        var at = value.IndexOf('@');
        if (at <= 0 || at != value.LastIndexOf('@') || at == value.Length - 1)
        {
            return null;
        }

        var domain = value[(at + 1)..];
        if (!domain.Contains('.') || domain.StartsWith('.') || domain.EndsWith('.'))
        {
            return null;
        }

        try
        {
            // MailAddress отбрасывает комментарии и «Имя <адрес>»; совпадение строки гарантирует, что введён чистый адрес.
            var parsed = new MailAddress(value);
            return parsed.Address == value ? value : null;
        }
        catch (FormatException)
        {
            return null;
        }
    }
}
