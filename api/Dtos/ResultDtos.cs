namespace TypeMaster.Api.Dtos;

// Поля обязательных чисел сделаны nullable, чтобы отсутствие поля давало 400, а не значение по умолчанию.
// Проверка диапазонов и значений делается вручную в ResultsController.Validate.
public class SaveResultRequest
{
    /// <summary>"time" | "words" | "quotes" | "code" | "errors" | "survival".</summary>
    public string? Mode { get; set; }

    /// <summary>"ru" | "en" | "cs" | "js" | "sql" | "py"; для "survival" только "ru" или "en".</summary>
    public string? Language { get; set; }

    /// <summary>Целое 1..3600.</summary>
    public int? DurationSec { get; set; }

    /// <summary>0..400.</summary>
    public double? Wpm { get; set; }

    /// <summary>0..2000.</summary>
    public double? Cpm { get; set; }

    /// <summary>0..100.</summary>
    public double? Accuracy { get; set; }

    /// <summary>Целое &gt;= 0.</summary>
    public int? Errors { get; set; }

    /// <summary>0..100.</summary>
    public double? Consistency { get; set; }

    /// <summary>Только для "survival": число спасённых слов, 0..100000. Для других режимов игнорируется. По умолчанию 0.</summary>
    public int? Score { get; set; }

    /// <summary>До 100 элементов.</summary>
    public List<KeyStatInput>? KeyStats { get; set; }
}

public class KeyStatInput
{
    /// <summary>Клавиша, 1-3 символа.</summary>
    public string? Key { get; set; }

    public int? Hits { get; set; }

    public int? Misses { get; set; }
}

public class ResultIdResponse
{
    public int Id { get; set; }
}

public class ResultListItem
{
    public int Id { get; set; }

    public string Mode { get; set; } = string.Empty;

    public string Language { get; set; } = string.Empty;

    public int DurationSec { get; set; }

    public int Wpm { get; set; }

    public int Cpm { get; set; }

    public decimal Accuracy { get; set; }

    public int Errors { get; set; }

    public decimal Consistency { get; set; }

    /// <summary>Спасённые слова в режиме survival; для остальных режимов 0.</summary>
    public int Score { get; set; }

    public DateTime CreatedAt { get; set; }
}

public class WeakKeyResponse
{
    public string Key { get; set; } = string.Empty;

    public int Hits { get; set; }

    public int Misses { get; set; }

    /// <summary>misses / (hits + misses), 0..1.</summary>
    public double MissRate { get; set; }
}

public class ResultStatsResponse
{
    /// <summary>Все результаты пользователя, все режимы.</summary>
    public int Total { get; set; }

    /// <summary>Максимум Wpm по всем результатам; 0, если результатов нет.</summary>
    public int BestWpm { get; set; }

    /// <summary>Средний Wpm за последние 30 суток, 1 знак; 0, если нет результатов.</summary>
    public double AvgWpm { get; set; }

    /// <summary>Средняя точность за последние 30 суток, 1 знак; 0, если нет результатов.</summary>
    public double AvgAccuracy { get; set; }

    /// <summary>Максимум Score среди результатов режима survival; 0, если их нет.</summary>
    public int BestSurvival { get; set; }

    /// <summary>Сумма DurationSec за всё время.</summary>
    public int PracticeSeconds { get; set; }

    /// <summary>Время первого результата, UTC; null, если результатов нет.</summary>
    public DateTime? FirstResultAt { get; set; }

    /// <summary>Только дни с результатами за последние 14 локальных дней, по возрастанию даты.</summary>
    public List<DailyStatResponse> Daily { get; set; } = [];
}

public class DailyStatResponse
{
    /// <summary>Локальная дата в формате yyyy-MM-dd.</summary>
    public string Date { get; set; } = string.Empty;

    /// <summary>Средний Wpm за день, 1 знак.</summary>
    public double AvgWpm { get; set; }

    /// <summary>Количество результатов за день, все режимы.</summary>
    public int Count { get; set; }
}
