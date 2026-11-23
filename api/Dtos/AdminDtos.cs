namespace TypeMaster.Api.Dtos;

// Тела запросов админ-панели: валидация вручную в контроллерах, ответ об ошибке вида { message }.
public class AdminRoleRequest
{
    /// <summary>"User" | "Admin".</summary>
    public string? Role { get; set; }
}

public class AdminCategoryRequest
{
    /// <summary>1..80 символов.</summary>
    public string? Name { get; set; }

    /// <summary>"words" | "quotes" | "code".</summary>
    public string? Kind { get; set; }

    /// <summary>"ru" | "en" | "cs" | "js" | "sql" | "py".</summary>
    public string? Language { get; set; }
}

public class AdminTextRequest
{
    public int? CategoryId { get; set; }

    public string? Content { get; set; }

    public string? Source { get; set; }

    public bool? IsPublished { get; set; }
}

public class AdminBulkTextRequest
{
    public int? CategoryId { get; set; }

    public bool? IsPublished { get; set; }

    /// <summary>1..500 элементов.</summary>
    public List<AdminBulkTextItem?>? Items { get; set; }
}

public class AdminBulkTextItem
{
    public string? Content { get; set; }

    public string? Source { get; set; }
}

public class AdminStatsResponse
{
    public int Users { get; set; }

    public int BlockedUsers { get; set; }

    public int Admins { get; set; }

    public int Results { get; set; }

    /// <summary>Результаты за последние 24 часа.</summary>
    public int ResultsToday { get; set; }

    public int Texts { get; set; }

    public int PublishedTexts { get; set; }

    /// <summary>Подозрительные результаты, ещё не просмотренные.</summary>
    public int FlaggedResults { get; set; }
}

public class AdminUserItem
{
    public int Id { get; set; }

    public string Username { get; set; } = string.Empty;

    public string Email { get; set; } = string.Empty;

    public string Role { get; set; } = string.Empty;

    public bool IsBlocked { get; set; }

    public DateTime CreatedAt { get; set; }

    public int ResultsCount { get; set; }

    public int BestWpm { get; set; }
}

public class AdminResultItem
{
    public int Id { get; set; }

    public string Mode { get; set; } = string.Empty;

    public string Language { get; set; } = string.Empty;

    public int DurationSec { get; set; }

    public int Wpm { get; set; }

    public decimal Accuracy { get; set; }

    public int Errors { get; set; }

    public decimal Consistency { get; set; }

    public int Score { get; set; }

    public DateTime CreatedAt { get; set; }

    public bool ExcludedFromLeaderboard { get; set; }

    public bool Reviewed { get; set; }
}

public class AdminSuspiciousItem
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public string Username { get; set; } = string.Empty;

    public string Mode { get; set; } = string.Empty;

    public string Language { get; set; } = string.Empty;

    public int DurationSec { get; set; }

    public int Wpm { get; set; }

    public decimal Accuracy { get; set; }

    public decimal Consistency { get; set; }

    public DateTime CreatedAt { get; set; }

    public bool ExcludedFromLeaderboard { get; set; }

    public string Reason { get; set; } = string.Empty;
}

public class AdminCategoryItem
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Kind { get; set; } = string.Empty;

    public string Language { get; set; } = string.Empty;

    public int TextCount { get; set; }

    public int PublishedCount { get; set; }
}

public class AdminTextItem
{
    public int Id { get; set; }

    public int CategoryId { get; set; }

    public string CategoryName { get; set; } = string.Empty;

    public string Kind { get; set; } = string.Empty;

    public string Language { get; set; } = string.Empty;

    public string Content { get; set; } = string.Empty;

    public string? Source { get; set; }

    public bool IsPublished { get; set; }

    public int Length { get; set; }

    public DateTime CreatedAt { get; set; }
}

public class AdminPage<T>
{
    public List<T> Items { get; set; } = [];

    public int Total { get; set; }
}
