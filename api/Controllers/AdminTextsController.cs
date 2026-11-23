using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Auth;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;
using TypeMaster.Api.Models;

namespace TypeMaster.Api.Controllers;

[Route("api/admin/texts")]
public class AdminTextsController(AppDbContext db) : AdminControllerBase
{
    private const int MaxQueryLength = 200;
    private const int MaxBulkItems = 500;
    private const string BadBodyMessage = "Пустое или некорректное тело запроса.";
    private const string CategoryNotFoundMessage = "Категория не найдена.";

    [HttpGet]
    public async Task<ActionResult<AdminPage<AdminTextItem>>> List(CancellationToken ct)
    {
        if (!TryReadInt("page", 1, 1, MaxPage, out var page, out var error)
            || !TryReadInt("pageSize", 20, 1, 100, out var pageSize, out error))
        {
            return error!;
        }

        var q = ReadFilter("q");
        if (q is not null && q.Length > MaxQueryLength)
        {
            return Fail($"q должен быть не длиннее {MaxQueryLength} символов.");
        }

        int? categoryId = null;
        if (ReadFilter("categoryId") is not null)
        {
            if (!TryReadInt("categoryId", 0, 1, int.MaxValue, out var parsedCategory, out error))
            {
                return error!;
            }

            categoryId = parsedCategory;
        }

        var kind = ReadFilter("kind");
        if (kind is not null && !TextRules.IsKind(kind))
        {
            return Fail("kind: допустимо только \"words\", \"quotes\" или \"code\".");
        }

        var language = ReadFilter("language");
        if (language is not null && !TextRules.IsLanguage(language))
        {
            return Fail("language: допустимо только \"ru\", \"en\", \"cs\", \"js\", \"sql\" или \"py\".");
        }

        var status = ReadFilter("status");
        if (status is not null and not ("published" or "draft"))
        {
            return Fail("status: допустимо только \"published\" или \"draft\".");
        }

        var query = db.TextItems.AsNoTracking()
            .Join(db.TextCategories, t => t.CategoryId, c => c.Id, (t, c) => new
            {
                t.Id,
                t.CategoryId,
                CategoryName = c.Name,
                c.Kind,
                c.Language,
                t.Content,
                t.Source,
                t.IsPublished,
                t.CreatedAt,
            });

        if (categoryId is int cid)
        {
            query = query.Where(x => x.CategoryId == cid);
        }

        if (kind is not null)
        {
            query = query.Where(x => x.Kind == kind);
        }

        if (language is not null)
        {
            query = query.Where(x => x.Language == language);
        }

        if (status is not null)
        {
            var published = status == "published";
            query = query.Where(x => x.IsPublished == published);
        }

        if (q is not null)
        {
            var pattern = q.ToLowerInvariant();
            query = query.Where(x => x.Content.ToLower().Contains(pattern)
                || (x.Source != null && x.Source.ToLower().Contains(pattern)));
        }

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderByDescending(x => x.CreatedAt)
            .ThenBy(x => x.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new AdminPage<AdminTextItem>
        {
            Total = total,
            Items = rows.Select(x => new AdminTextItem
            {
                Id = x.Id,
                CategoryId = x.CategoryId,
                CategoryName = x.CategoryName,
                Kind = x.Kind,
                Language = x.Language,
                Content = x.Content,
                Source = x.Source,
                IsPublished = x.IsPublished,
                Length = x.Content.Length,
                CreatedAt = Utc(x.CreatedAt),
            }).ToList(),
        };
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] AdminTextRequest? request, CancellationToken ct)
    {
        var parsed = await ParseAsync(request, ct);
        if (parsed.Error is not null)
        {
            return parsed.Error;
        }

        var item = new TextItem
        {
            CategoryId = parsed.Category!.Id,
            Content = parsed.Content!,
            Source = parsed.Source,
            IsPublished = request!.IsPublished!.Value,
        };
        db.TextItems.Add(item);
        await db.SaveChangesAsync(ct);

        return StatusCode(StatusCodes.Status201Created, new { id = item.Id });
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult> Update(int id, [FromBody] AdminTextRequest? request, CancellationToken ct)
    {
        var parsed = await ParseAsync(request, ct);
        if (parsed.Error is not null)
        {
            return parsed.Error;
        }

        var item = await db.TextItems.FirstOrDefaultAsync(t => t.Id == id, ct);
        if (item is null)
        {
            return NotFound(new { message = "Текст не найден." });
        }

        item.CategoryId = parsed.Category!.Id;
        item.Content = parsed.Content!;
        item.Source = parsed.Source;
        item.IsPublished = request!.IsPublished!.Value;
        await db.SaveChangesAsync(ct);

        return Ok(new { id });
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> Delete(int id, CancellationToken ct)
    {
        var deleted = await db.TextItems.Where(t => t.Id == id).ExecuteDeleteAsync(ct);
        return deleted == 0 ? NotFound(new { message = "Текст не найден." }) : NoContent();
    }

    [HttpPost("bulk")]
    [RequestSizeLimit(3_000_000)]
    public async Task<ActionResult> Bulk([FromBody] AdminBulkTextRequest? request, CancellationToken ct)
    {
        if (request is null || !ModelState.IsValid)
        {
            return Fail(BadBodyMessage);
        }

        if (request.CategoryId is not int categoryId || request.IsPublished is not bool isPublished)
        {
            return Fail("Нужны поля categoryId и isPublished.");
        }

        if (request.Items is null || request.Items.Count is < 1 or > MaxBulkItems)
        {
            return Fail($"items: от 1 до {MaxBulkItems} элементов.");
        }

        var category = await db.TextCategories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == categoryId, ct);
        if (category is null)
        {
            return Fail(CategoryNotFoundMessage);
        }

        // Для кода регистр значим, для слов и цитат дубликатами считаются и тексты, отличающиеся только регистром.
        var comparer = category.Kind == "code" ? StringComparer.Ordinal : StringComparer.OrdinalIgnoreCase;
        var skipped = 0;
        string? firstError = null;
        var valid = new List<TextItem>();
        var seen = new HashSet<string>(comparer);

        foreach (var entry in request.Items)
        {
            var error = TextRules.ValidateContent(category.Kind, entry?.Content, out var content);
            string? source = null;
            if (error is null)
            {
                error = TextRules.ValidateSource(entry?.Source, out source);
            }

            if (error is not null)
            {
                skipped++;
                firstError ??= error;
                continue;
            }

            if (!seen.Add(content))
            {
                skipped++;
                continue;
            }

            valid.Add(new TextItem
            {
                CategoryId = categoryId,
                Content = content,
                Source = source,
                IsPublished = isPublished,
            });
        }

        if (valid.Count == 0 && firstError is not null && skipped == request.Items.Count)
        {
            return Fail($"Ни один элемент не прошёл проверку. {firstError}");
        }

        if (valid.Count > 0)
        {
            // Дубликаты среди уже сохранённых: кандидаты ищутся одним запросом в SQL, точное сравнение — в памяти.
            var contents = valid.Select(v => v.Content).ToList();
            var candidates = await db.TextItems.AsNoTracking()
                .Where(t => t.CategoryId == categoryId && contents.Contains(t.Content))
                .Select(t => t.Content)
                .ToListAsync(ct);
            var existing = new HashSet<string>(candidates, comparer);

            var before = valid.Count;
            valid.RemoveAll(v => existing.Contains(v.Content));
            skipped += before - valid.Count;
        }

        if (valid.Count > 0)
        {
            db.TextItems.AddRange(valid);
            await db.SaveChangesAsync(ct);
        }

        return StatusCode(StatusCodes.Status201Created, new { created = valid.Count, skipped });
    }

    private sealed record Parsed(ActionResult? Error, TextCategory? Category, string? Content, string? Source);

    private async Task<Parsed> ParseAsync(AdminTextRequest? request, CancellationToken ct)
    {
        if (request is null || !ModelState.IsValid)
        {
            return new Parsed(Fail(BadBodyMessage), null, null, null);
        }

        if (request.CategoryId is not int categoryId || request.IsPublished is null)
        {
            return new Parsed(Fail("Нужны поля categoryId и isPublished."), null, null, null);
        }

        var category = await db.TextCategories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == categoryId, ct);
        if (category is null)
        {
            return new Parsed(Fail(CategoryNotFoundMessage), null, null, null);
        }

        var contentError = TextRules.ValidateContent(category.Kind, request.Content, out var content);
        if (contentError is not null)
        {
            return new Parsed(Fail(contentError), null, null, null);
        }

        var sourceError = TextRules.ValidateSource(request.Source, out var normalizedSource);
        return sourceError is not null
            ? new Parsed(Fail(sourceError), null, null, null)
            : new Parsed(null, category, content, normalizedSource);
    }
}
