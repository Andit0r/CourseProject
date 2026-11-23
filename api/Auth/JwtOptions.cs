namespace TypeMaster.Api.Auth;

public class JwtOptions
{
    public const string SectionName = "Jwt";

    /// <summary>Ключ подписи HS256, минимум 32 символа (байта).</summary>
    public string Key { get; set; } = string.Empty;

    public string Issuer { get; set; } = string.Empty;

    public string Audience { get; set; } = string.Empty;

    public int ExpiresMinutes { get; set; } = 1440;
}
