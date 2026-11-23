using Microsoft.EntityFrameworkCore;
using TypeMaster.Api.Models;

namespace TypeMaster.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<TypingResult> TypingResults => Set<TypingResult>();
    public DbSet<KeyStat> KeyStats => Set<KeyStat>();
    public DbSet<TextCategory> TextCategories => Set<TextCategory>();
    public DbSet<TextItem> TextItems => Set<TextItem>();
    public DbSet<UserSettings> UserSettings => Set<UserSettings>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(e =>
        {
            e.Property(x => x.Username).HasMaxLength(24).IsRequired();
            e.Property(x => x.Email).HasMaxLength(254).IsRequired();
            e.Property(x => x.PasswordHash).HasMaxLength(255).IsRequired();
            e.Property(x => x.Role).HasMaxLength(10).IsRequired();
            e.HasIndex(x => x.Username).IsUnique();
            e.HasIndex(x => x.Email).IsUnique();
            e.ToTable(t => t.HasCheckConstraint("CK_Users_Role", "[Role] IN ('User', 'Admin')"));
        });

        modelBuilder.Entity<TypingResult>(e =>
        {
            e.Property(x => x.Mode).HasMaxLength(20).IsRequired();
            e.Property(x => x.Language).HasMaxLength(3).IsRequired();
            e.Property(x => x.Accuracy).HasPrecision(5, 2);
            e.Property(x => x.Consistency).HasPrecision(5, 2);
            e.Property(x => x.Score).HasDefaultValue(0);
            e.HasIndex(x => new { x.UserId, x.CreatedAt });
            e.HasIndex(x => new { x.ExcludedFromLeaderboard, x.Language, x.Mode, x.Wpm });
            e.HasIndex(x => new { x.Reviewed, x.ExcludedFromLeaderboard, x.Wpm });
            e.HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.ToTable(t => t.HasCheckConstraint("CK_TypingResults_Language", "[Language] IN ('ru', 'en', 'cs', 'js', 'sql', 'py')"));
        });

        modelBuilder.Entity<KeyStat>(e =>
        {
            e.Property(x => x.Key).HasMaxLength(3).IsRequired();
            e.HasIndex(x => new { x.UserId, x.Key }).IsUnique();
            e.HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TextCategory>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(100).IsRequired();
            e.Property(x => x.Kind).HasMaxLength(10).IsRequired();
            e.Property(x => x.Language).HasMaxLength(3).IsRequired();
            e.HasIndex(x => new { x.Kind, x.Language, x.Name }).IsUnique();
            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_TextCategories_Kind", "[Kind] IN ('words', 'quotes', 'code')");
                t.HasCheckConstraint("CK_TextCategories_Language", "[Language] IN ('ru', 'en', 'cs', 'js', 'sql', 'py')");
            });
        });

        modelBuilder.Entity<TextItem>(e =>
        {
            e.Property(x => x.Content).IsRequired();
            e.Property(x => x.Source).HasMaxLength(200);
            e.HasIndex(x => new { x.CategoryId, x.IsPublished });
            e.HasOne<TextCategory>().WithMany().HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<UserSettings>(e =>
        {
            e.HasKey(x => x.UserId);
            e.Property(x => x.UserId).ValueGeneratedNever();
            e.Property(x => x.Json).HasColumnType("nvarchar(max)").IsRequired();
            e.HasOne<User>().WithOne().HasForeignKey<UserSettings>(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
