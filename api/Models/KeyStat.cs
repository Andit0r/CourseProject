namespace TypeMaster.Api.Models;

public class KeyStat
{
    public int Id { get; set; }

    public int UserId { get; set; }

    /// <summary>Символ клавиши (1-3 символа).</summary>
    public string Key { get; set; } = string.Empty;

    public int Hits { get; set; }

    public int Misses { get; set; }
}
