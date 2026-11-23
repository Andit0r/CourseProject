namespace TypeMaster.Api.Dtos;

public class ContentItemResponse
{
    /// <summary>Текст как есть (для кода сохраняются переносы строк).</summary>
    public string T { get; set; } = string.Empty;

    /// <summary>Автор или источник; null, если не указан.</summary>
    public string? S { get; set; }
}

public class ContentResponse
{
    public List<ContentItemResponse> Items { get; set; } = [];
}
