using System.Text.Json;

namespace TypeMaster.Api.Dtos;

public class UserSettingsRequest
{
    /// <summary>JSON-объект настроек (темы, звук и т.п.). Не массив, не строка, не null.</summary>
    public JsonElement? Settings { get; set; }
}

public class UserSettingsResponse
{
    /// <summary>JSON-объект настроек или null, если пользователь их ещё не сохранял.</summary>
    public JsonElement? Settings { get; set; }
}
