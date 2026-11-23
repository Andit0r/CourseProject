using System.Globalization;

namespace TypeMaster.Api.Auth;

/// <summary>Допустимые значения и проверка текстового контента админ-панели. Ошибки возвращаются текстом на русском.</summary>
public static class TextRules
{
    public const int CategoryNameMaxLength = 80;
    public const int SourceMaxLength = 200;

    public static readonly string[] Kinds = ["words", "quotes", "code"];

    public static readonly string[] Languages = ["ru", "en", "cs", "js", "sql", "py"];

    public static bool IsKind(string? value) => value is not null && Array.IndexOf(Kinds, value) >= 0;

    public static bool IsLanguage(string? value) => value is not null && Array.IndexOf(Languages, value) >= 0;

    /// <summary>Название категории: trim, 1..80, без управляющих символов.</summary>
    public static string? ValidateCategoryName(string? raw, out string name)
    {
        name = raw?.Trim() ?? string.Empty;
        if (name.Length is < 1 or > CategoryNameMaxLength)
        {
            return $"Название категории должно быть от 1 до {CategoryNameMaxLength} символов.";
        }

        return HasBadChars(name, allowNewline: false) ? "Название содержит недопустимые символы." : null;
    }

    /// <summary>Источник: необязателен; trim, пустое -> null, до 200 символов, без управляющих символов.</summary>
    public static string? ValidateSource(string? raw, out string? source)
    {
        source = string.IsNullOrWhiteSpace(raw) ? null : raw.Trim();
        if (source is null)
        {
            return null;
        }

        if (source.Length > SourceMaxLength)
        {
            source = null;
            return $"Источник должен быть не длиннее {SourceMaxLength} символов.";
        }

        if (HasBadChars(source, allowNewline: false))
        {
            source = null;
            return "Источник содержит недопустимые символы.";
        }

        return null;
    }

    /// <summary>Проверка и нормализация текста по типу категории. Возвращает ошибку или null.</summary>
    public static string? ValidateContent(string kind, string? raw, out string content)
    {
        content = string.Empty;
        if (raw is null)
        {
            return "Текст не может быть пустым.";
        }

        // Верхняя граница до любой обработки: огромная строка не должна жечь процессор.
        if (raw.Length > 5000)
        {
            return "Текст слишком длинный.";
        }

        var isCode = kind == "code";
        var value = isCode ? raw.Replace("\r\n", "\n").TrimEnd() : raw.Trim();
        if (value.Length == 0)
        {
            return "Текст не может быть пустым.";
        }

        if (HasBadChars(value, allowNewline: isCode))
        {
            return "Текст содержит недопустимые управляющие или невидимые символы.";
        }

        switch (kind)
        {
            case "words":
                if (value.Length > 30)
                {
                    return "Слово должно быть длиной от 1 до 30 символов.";
                }

                if (value.Any(char.IsWhiteSpace))
                {
                    return "Слово не должно содержать пробелов.";
                }

                break;
            case "quotes":
                if (value.Length is < 20 or > 600)
                {
                    return "Цитата должна быть длиной от 20 до 600 символов.";
                }

                break;
            case "code":
                if (value.Length is < 15 or > 400)
                {
                    return "Фрагмент кода должен быть длиной от 15 до 400 символов.";
                }

                if (value.Any(c => c != '\n' && (c < ' ' || c > '~')))
                {
                    return "Код может содержать только символы ASCII.";
                }

                break;
            default:
                return "Неизвестный тип категории.";
        }

        content = value;
        return null;
    }

    // Управляющие (кроме разрешённого \n), форматирующие (невидимые), разделители строк/абзацев и одиночные суррогаты.
    private static bool HasBadChars(string value, bool allowNewline)
    {
        for (var i = 0; i < value.Length; i++)
        {
            var c = value[i];
            if (c == '\n' && allowNewline)
            {
                continue;
            }

            if (char.IsHighSurrogate(c) && i + 1 < value.Length && char.IsLowSurrogate(value[i + 1]))
            {
                i++;
                continue;
            }

            if (char.IsSurrogate(c))
            {
                return true;
            }

            var cat = CharUnicodeInfo.GetUnicodeCategory(c);
            if (cat is UnicodeCategory.Control or UnicodeCategory.Format
                or UnicodeCategory.LineSeparator or UnicodeCategory.ParagraphSeparator)
            {
                return true;
            }
        }

        return false;
    }
}
