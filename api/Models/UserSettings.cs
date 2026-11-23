namespace TypeMaster.Api.Models;

public class UserSettings
{
    /// <summary>Первичный ключ и одновременно FK на User.Id.</summary>
    public int UserId { get; set; }

    /// <summary>Настройки пользователя в виде JSON (nvarchar(max)).</summary>
    public string Json { get; set; } = "{}";
}
