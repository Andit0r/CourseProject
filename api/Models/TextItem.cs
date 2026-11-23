namespace TypeMaster.Api.Models;

public class TextItem
{
    public int Id { get; set; }

    public int CategoryId { get; set; }

    public string Content { get; set; } = string.Empty;

    /// <summary>Автор или источник цитаты (до 200 символов); необязателен.</summary>
    public string? Source { get; set; }

    public bool IsPublished { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
