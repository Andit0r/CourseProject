using System.Linq.Expressions;
using TypeMaster.Api.Models;

namespace TypeMaster.Api.Data;

/// <summary>Правила отбора подозрительных результатов; одно условие и для списка, и для счётчика в статистике.</summary>
public static class SuspiciousResultRules
{
    /// <summary>Не просмотрен, не исключён из рейтинга и подходит под одно из условий. Транслируется в SQL.</summary>
    public static readonly Expression<Func<TypingResult, bool>> IsFlagged = r =>
        !r.Reviewed
        && !r.ExcludedFromLeaderboard
        && (r.Wpm >= 180
            || (r.Wpm >= 100 && r.Consistency >= 98)
            || (r.DurationSec >= 15 && r.Errors == 0 && r.Wpm >= 150));

    /// <summary>Короткая причина по первому сработавшему условию.</summary>
    public static string Reason(int wpm, decimal consistency, int errors, int durationSec)
    {
        if (wpm >= 180)
        {
            return $"Скорость {wpm} зн/мин ÷ 5";
        }

        if (wpm >= 100 && consistency >= 98)
        {
            return "Слишком ровный темп";
        }

        return durationSec >= 15 && errors == 0 && wpm >= 150
            ? "Нет ошибок на высокой скорости"
            : "Требует проверки";
    }
}
