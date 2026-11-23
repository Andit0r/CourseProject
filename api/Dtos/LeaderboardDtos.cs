namespace TypeMaster.Api.Dtos;

public class LeaderboardEntryResponse
{
    /// <summary>Место с 1.</summary>
    public int Rank { get; set; }

    public string Username { get; set; } = string.Empty;

    public int Wpm { get; set; }

    public decimal Accuracy { get; set; }

    public string Mode { get; set; } = string.Empty;

    public string Language { get; set; } = string.Empty;

    public int DurationSec { get; set; }

    /// <summary>Время создания результата, UTC.</summary>
    public DateTime CreatedAt { get; set; }
}

public class LeaderboardResponse
{
    public List<LeaderboardEntryResponse> Entries { get; set; } = [];

    /// <summary>Лучший результат текущего пользователя с реальным местом; null для гостя или без подходящих результатов.</summary>
    public LeaderboardEntryResponse? Me { get; set; }
}
