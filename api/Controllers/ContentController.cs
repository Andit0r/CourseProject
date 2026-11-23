using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Auth;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;

namespace TypeMaster.Api.Controllers;

// Публичное чтение опубликованных текстов для режимов тренировки.
// Намеренно без [ApiController]: его автоматический 400 отдаёт ProblemDetails, а контракт требует ответ вида { message }.
[Route("api/content")]
[AllowAnonymous]
public class ContentController(AppDbContext db) : ControllerBase
{
    private const string CacheControlValue = "public, max-age=60";

    [HttpGet]
    public async Task<ActionResult<ContentResponse>> Get(CancellationToken ct)
    {
        var kind = ReadRequired("kind");
        if (kind is null || !TextRules.IsKind(kind))
        {
            return BadRequest(new { message = "kind: обязательный параметр, допустимо только \"words\", \"quotes\" или \"code\"." });
        }

        var language = ReadRequired("language");
        if (language is null || !TextRules.IsLanguage(language))
        {
            return BadRequest(new { message = "language: обязательный параметр, допустимо только \"ru\", \"en\", \"cs\", \"js\", \"sql\" или \"py\"." });
        }

        if (!IsAllowedPair(kind, language))
        {
            return BadRequest(new { message = "Сочетание kind и language не поддерживается: для words и quotes допустимо ru или en, для code — cs, js, sql или py." });
        }

        // Только опубликованные тексты из всех категорий с нужными kind и language; порядок по Id.
        // Проекция сразу в два нужных поля, без загрузки сущностей и лишних колонок.
        var categories = db.TextCategories.AsNoTracking()
            .Where(c => c.Kind == kind && c.Language == language);

        var items = await db.TextItems.AsNoTracking()
            .Where(t => t.IsPublished)
            .Join(categories, t => t.CategoryId, c => c.Id, (t, c) => t)
            .OrderBy(t => t.Id)
            .Select(t => new ContentItemResponse { T = t.Content, S = t.Source })
            .ToListAsync(ct);

        Response.Headers["Cache-Control"] = CacheControlValue;
        return Ok(new ContentResponse { Items = items });
    }

    // Обязательный параметр строки запроса: нет параметра или пустое значение — null. Пробелы не срезаются: значение проверяется по списку строго.
    private string? ReadRequired(string name)
    {
        if (!Request.Query.TryGetValue(name, out var raw))
        {
            return null;
        }

        var text = raw.ToString();
        return text.Length == 0 ? null : text;
    }

    private static bool IsAllowedPair(string kind, string language) =>
        kind is "words" or "quotes"
            ? language is "ru" or "en"
            : language is "cs" or "js" or "sql" or "py";
}
