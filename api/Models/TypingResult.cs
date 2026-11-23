namespace TypeMaster.Api.Models;

public class TypingResult
{
    public int Id { get; set; }

    public int UserId { get; set; }

    /// <summary>Режим: time, words, quotes, code, survival, practice и т.д.</summary>
    public string Mode { get; set; } = string.Empty;

    /// <summary>"ru" | "en" | "cs" | "js" | "sql" | "py".</summary>
    public string Language { get; set; } = "ru";

    public int DurationSec { get; set; }

    public int Wpm { get; set; }

    public int Cpm { get; set; }

    /// <summary>Точность в процентах, 0-100.</summary>
    public decimal Accuracy { get; set; }

    public int Errors { get; set; }

    /// <summary>Для режима survival: число спасённых слов (0..100000); для остальных режимов 0.</summary>
    public int Score { get; set; }

    /// <summary>Ровность темпа, 0-100.</summary>
    public decimal Consistency { get; set; }

    public bool ExcludedFromLeaderboard { get; set; }

    /// <summary>Результат просмотрен администратором (снят с очереди подозрительных).</summary>
    public bool Reviewed { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
