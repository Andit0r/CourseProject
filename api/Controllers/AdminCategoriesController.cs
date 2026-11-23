using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Auth;
using TypeMaster.Api.Data;
using TypeMaster.Api.Dtos;
using TypeMaster.Api.Models;

namespace TypeMaster.Api.Controllers;

[Route("api/admin/categories")]
public class AdminCategoriesController(AppDbContext db) : AdminControllerBase
{
    private const string DuplicateMessage = "Такая категория уже существует.";
    private const string NotEmptyMessage = "В категории есть тексты: сначала удалите или перенесите их.";

    [HttpGet]
    public async Task<ActionResult<List<AdminCategoryItem>>> List(CancellationToken ct)
    {
        // Счётчики считаются подзапросами в одном SQL, без загрузки текстов.
        return await db.TextCategories.AsNoTracking()
            .OrderBy(c => c.Kind).ThenBy(c => c.Language).ThenBy(c => c.Name).ThenBy(c => c.Id)
            .Select(c => new AdminCategoryItem
            {
                Id = c.Id,
                Name = c.Name,
                Kind = c.Kind,
                Language = c.Language,
                TextCount = db.TextItems.Count(t => t.CategoryId == c.Id),
                PublishedCount = db.TextItems.Count(t => t.CategoryId == c.Id && t.IsPublished),
            })
            .ToListAsync(ct);
    }

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] AdminCategoryRequest? request, CancellationToken ct)
    {
        var error = Validate(request, out var name);
        if (error is not null)
        {
            return Fail(error);
        }

        var kind = request!.Kind!;
        var language = request.Language!;
        if (await db.TextCategories.AnyAsync(c => c.Kind == kind && c.Language == language && c.Name == name, ct))
        {
            return Conflict(new { message = DuplicateMessage });
        }

        var category = new TextCategory { Name = name, Kind = kind, Language = language };
        db.TextCategories.Add(category);
        try
        {
            // Уникальный индекс (Kind, Language, Name) защищает от гонки двух одинаковых запросов.
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            return Conflict(new { message = DuplicateMessage });
        }

        return StatusCode(StatusCodes.Status201Created, new { id = category.Id });
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult> Update(int id, [FromBody] AdminCategoryRequest? request, CancellationToken ct)
    {
        var error = Validate(request, out var name);
        if (error is not null)
        {
            return Fail(error);
        }

        var category = await db.TextCategories.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (category is null)
        {
            return NotFound(new { message = "Категория не найдена." });
        }

        var kind = request!.Kind!;
        var language = request.Language!;

        // Тип определяет правила проверки текстов: смена типа у непустой категории сделала бы контент невалидным.
        if (kind != category.Kind && await db.TextItems.AnyAsync(t => t.CategoryId == id, ct))
        {
            return Conflict(new { message = "Нельзя менять тип категории, в которой есть тексты." });
        }

        if (await db.TextCategories.AnyAsync(
                c => c.Id != id && c.Kind == kind && c.Language == language && c.Name == name, ct))
        {
            return Conflict(new { message = DuplicateMessage });
        }

        category.Name = name;
        category.Kind = kind;
        category.Language = language;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            return Conflict(new { message = DuplicateMessage });
        }

        return Ok(new { id });
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> Delete(int id, CancellationToken ct)
    {
        if (!await db.TextCategories.AnyAsync(c => c.Id == id, ct))
        {
            return NotFound(new { message = "Категория не найдена." });
        }

        // Одно условное удаление: связь с текстами каскадная, поэтому пустота проверяется в том же SQL-выражении,
        // чтобы не удалить тексты вместе с категорией.
        var deleted = await db.TextCategories
            .Where(c => c.Id == id && !db.TextItems.Any(t => t.CategoryId == id))
            .ExecuteDeleteAsync(ct);

        if (deleted == 0)
        {
            return await db.TextCategories.AnyAsync(c => c.Id == id, ct)
                ? Conflict(new { message = NotEmptyMessage })
                : NotFound(new { message = "Категория не найдена." });
        }

        return NoContent();
    }

    private static string? Validate(AdminCategoryRequest? request, out string name)
    {
        name = string.Empty;
        if (request is null)
        {
            return "Пустое или некорректное тело запроса.";
        }

        var nameError = TextRules.ValidateCategoryName(request.Name, out name);
        if (nameError is not null)
        {
            return nameError;
        }

        if (!TextRules.IsKind(request.Kind))
        {
            return "kind: допустимо только \"words\", \"quotes\" или \"code\".";
        }

        return TextRules.IsLanguage(request.Language)
            ? null
            : "language: допустимо только \"ru\", \"en\", \"cs\", \"js\", \"sql\" или \"py\".";
    }
}
