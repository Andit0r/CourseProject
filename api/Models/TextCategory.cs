namespace TypeMaster.Api.Models;

public class TextCategory
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    /// <summary>"words" | "quotes" | "code".</summary>
    public string Kind { get; set; } = "words";

    /// <summary>"ru" | "en" | "cs" | "js" | "sql" | "py".</summary>
    public string Language { get; set; } = "ru";
}
