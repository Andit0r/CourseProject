-- TypeMaster: полная база данных (схема и данные).
-- Пароль всех учётных записей: TypeMaster2026
-- Учётные записи: login (администратор) и demo_* (обычные пользователи).
-- Запуск: sqlcmd -S .\SQLEXPRESS -E -C -i db/typemaster.sql
-- Если база TypeMaster уже существует, сначала удалите её.

IF DB_ID(N'TypeMaster') IS NULL CREATE DATABASE [TypeMaster];
GO
USE [TypeMaster];
GO

CREATE TABLE [TextCategories] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(100) NOT NULL,
    [Kind] nvarchar(10) NOT NULL,
    [Language] nvarchar(3) NOT NULL,
    CONSTRAINT [PK_TextCategories] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_TextCategories_Kind] CHECK ([Kind] IN ('words', 'quotes', 'code')),
    CONSTRAINT [CK_TextCategories_Language] CHECK ([Language] IN ('ru', 'en', 'cs', 'js', 'sql', 'py'))
);
GO


CREATE TABLE [Users] (
    [Id] int NOT NULL IDENTITY,
    [Username] nvarchar(24) NOT NULL,
    [Email] nvarchar(254) NOT NULL,
    [PasswordHash] nvarchar(255) NOT NULL,
    [Role] nvarchar(10) NOT NULL,
    [IsBlocked] bit NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_Users] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_Users_Role] CHECK ([Role] IN ('User', 'Admin'))
);
GO


CREATE TABLE [TextItems] (
    [Id] int NOT NULL IDENTITY,
    [CategoryId] int NOT NULL,
    [Content] nvarchar(max) NOT NULL,
    [Source] nvarchar(200) NULL,
    [IsPublished] bit NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_TextItems] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_TextItems_TextCategories_CategoryId] FOREIGN KEY ([CategoryId]) REFERENCES [TextCategories] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [KeyStats] (
    [Id] int NOT NULL IDENTITY,
    [UserId] int NOT NULL,
    [Key] nvarchar(3) NOT NULL,
    [Hits] int NOT NULL,
    [Misses] int NOT NULL,
    CONSTRAINT [PK_KeyStats] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_KeyStats_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [TypingResults] (
    [Id] int NOT NULL IDENTITY,
    [UserId] int NOT NULL,
    [Mode] nvarchar(20) NOT NULL,
    [Language] nvarchar(3) NOT NULL,
    [DurationSec] int NOT NULL,
    [Wpm] int NOT NULL,
    [Cpm] int NOT NULL,
    [Accuracy] decimal(5,2) NOT NULL,
    [Errors] int NOT NULL,
    [Score] int NOT NULL DEFAULT 0,
    [Consistency] decimal(5,2) NOT NULL,
    [ExcludedFromLeaderboard] bit NOT NULL,
    [Reviewed] bit NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_TypingResults] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_TypingResults_Language] CHECK ([Language] IN ('ru', 'en', 'cs', 'js', 'sql', 'py')),
    CONSTRAINT [FK_TypingResults_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [UserSettings] (
    [UserId] int NOT NULL,
    [Json] nvarchar(max) NOT NULL,
    CONSTRAINT [PK_UserSettings] PRIMARY KEY ([UserId]),
    CONSTRAINT [FK_UserSettings_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE CASCADE
);
GO


CREATE UNIQUE INDEX [IX_KeyStats_UserId_Key] ON [KeyStats] ([UserId], [Key]);
GO


CREATE UNIQUE INDEX [IX_TextCategories_Kind_Language_Name] ON [TextCategories] ([Kind], [Language], [Name]);
GO


CREATE INDEX [IX_TextItems_CategoryId_IsPublished] ON [TextItems] ([CategoryId], [IsPublished]);
GO


CREATE INDEX [IX_TypingResults_ExcludedFromLeaderboard_Language_Mode_Wpm] ON [TypingResults] ([ExcludedFromLeaderboard], [Language], [Mode], [Wpm]);
GO


CREATE INDEX [IX_TypingResults_Reviewed_ExcludedFromLeaderboard_Wpm] ON [TypingResults] ([Reviewed], [ExcludedFromLeaderboard], [Wpm]);
GO


CREATE INDEX [IX_TypingResults_UserId_CreatedAt] ON [TypingResults] ([UserId], [CreatedAt]);
GO


CREATE UNIQUE INDEX [IX_Users_Email] ON [Users] ([Email]);
GO


CREATE UNIQUE INDEX [IX_Users_Username] ON [Users] ([Username]);
GO
GO

SET IDENTITY_INSERT [Users] ON;
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (6,N'login',N'name@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'Admin',0,'2026-10-21T17:43:02.9352425');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (20,N'demo_pechatnik',N'demo01@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:40.8037947');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (21,N'demo_kotolog',N'demo02@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:40.8805404');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (22,N'demo_veter_v_pole',N'demo03@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:40.9572030');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (23,N'demo_zhuk_77',N'demo04@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.0287383');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (24,N'demo_sinica',N'demo05@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.0863213');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (25,N'demo_mariya_k',N'demo06@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.1558788');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (26,N'demo_nord',N'demo07@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.2228612');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (27,N'demo_lisa_fox',N'demo08@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.3044403');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (28,N'demo_tikhiy_don',N'demo09@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.3649894');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (29,N'demo_ctrl_alt_del',N'demo10@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.4548236');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (30,N'demo_bukvoed',N'demo11@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.5093574');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (31,N'demo_raketa',N'demo12@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.5729119');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (32,N'demo_oleg_2000',N'demo13@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.6284116');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (33,N'demo_yuliya_s',N'demo14@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.6819981');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (34,N'demo_keycap_fan',N'demo15@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.7434184');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (35,N'demo_ivan_petrov',N'demo16@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.8006235');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (36,N'demo_snegirek',N'demo17@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.8653880');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (37,N'demo_dvoinoy_klik',N'demo18@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.9359193');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (38,N'demo_andrey_m',N'demo19@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:41.9993961');
INSERT INTO [Users] ([Id],[Username],[Email],[PasswordHash],[Role],[IsBlocked],[CreatedAt]) VALUES (39,N'demo_kofe_s_molokom',N'demo20@example.com',N'AQAAAAIAAYagAAAAEG1PGjF5MvbFJU0c2UM+TFUv4Wm/6/UXG2h2lGs+DnvOJU/IUn0mQXGbpv/NIBpwHQ==',N'User',0,'2026-10-22T15:00:42.0545522');
GO
SET IDENTITY_INSERT [Users] OFF;
GO
SET IDENTITY_INSERT [TypingResults] ON;
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (28,6,N'time',N'ru',15,91,456,98.28,2,87.13,0,'2026-10-21T18:54:41.8665508',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (29,6,N'code',N'cs',36,46,228,95.17,7,73.13,0,'2026-10-21T18:57:40.5714871',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (30,6,N'errors',N'en',9,71,353,96.43,2,83.22,0,'2026-10-21T18:58:04.5470899',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (31,6,N'errors',N'en',9,74,371,98.21,1,81.63,0,'2026-10-21T18:58:19.6812859',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (32,6,N'errors',N'en',14,51,253,90.63,6,71.55,0,'2026-10-21T18:58:51.4794883',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (61,6,N'words',N'ru',12,67,337,87.50,10,76.43,0,'2026-10-22T14:55:51.5247581',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (62,6,N'errors',N'ru',14,62,311,86.59,11,42.71,0,'2026-10-22T14:56:20.8250906',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (63,20,N'time',N'ru',15,146,730,92.80,13,71.50,0,'2026-10-05T07:46:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (64,20,N'quotes',N'ru',35,142,710,93.37,27,76.44,0,'2026-09-22T20:21:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (65,21,N'words',N'en',42,127,635,96.81,14,76.77,0,'2026-10-21T21:25:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (66,21,N'words',N'ru',38,130,650,96.08,16,75.35,0,'2026-10-22T08:55:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (67,21,N'time',N'en',15,138,690,99.46,1,89.34,0,'2026-10-22T01:18:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (68,22,N'time',N'en',30,137,685,91.99,27,75.61,0,'2026-10-20T22:33:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (69,22,N'time',N'ru',60,124,620,98.04,12,80.23,0,'2026-10-17T13:01:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (70,22,N'time',N'ru',15,134,670,92.96,12,76.72,0,'2026-10-21T04:00:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (71,22,N'quotes',N'en',55,128,640,96.86,18,81.26,0,'2026-10-21T00:59:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (72,23,N'time',N'ru',15,124,620,92.33,12,88.72,0,'2026-09-01T04:03:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (73,23,N'words',N'en',28,122,610,97.72,6,81.36,0,'2026-08-29T00:57:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (74,23,N'quotes',N'en',58,125,625,91.12,54,90.31,0,'2026-08-24T22:53:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (75,24,N'words',N'ru',64,122,610,95.27,31,78.71,0,'2026-10-22T08:38:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (76,24,N'words',N'ru',64,125,625,94.24,38,93.62,0,'2026-10-21T22:00:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (77,24,N'time',N'ru',15,120,600,97.46,4,71.56,0,'2026-10-22T00:50:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (78,25,N'time',N'ru',15,111,555,91.45,12,75.84,0,'2026-10-20T02:55:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (79,25,N'words',N'ru',52,124,620,95.75,23,87.09,0,'2026-10-18T03:06:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (80,25,N'quotes',N'ru',28,117,585,97.19,8,80.09,0,'2026-10-18T11:20:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (81,25,N'time',N'ru',30,111,555,91.93,22,70.10,0,'2026-10-21T06:19:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (82,26,N'quotes',N'ru',32,114,570,91.14,27,83.91,0,'2026-09-30T13:07:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (83,26,N'quotes',N'ru',34,109,545,95.01,15,81.05,0,'2026-10-08T04:51:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (84,26,N'time',N'ru',30,114,570,95.33,13,79.98,0,'2026-08-27T12:51:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (85,26,N'time',N'en',15,107,535,99.46,1,72.62,0,'2026-09-16T02:41:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (86,26,N'quotes',N'ru',21,119,595,93.08,14,89.39,0,'2026-09-10T22:39:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (87,27,N'time',N'ru',30,103,515,97.18,7,94.42,0,'2026-10-21T21:40:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (88,27,N'time',N'en',15,111,555,95.78,6,82.26,0,'2026-10-22T13:39:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (89,27,N'time',N'ru',60,111,555,94.07,33,88.05,0,'2026-10-22T10:39:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (90,28,N'time',N'en',30,102,510,91.80,21,94.38,0,'2026-10-17T23:28:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (91,28,N'time',N'en',60,100,500,96.57,17,84.00,0,'2026-10-21T23:58:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (92,28,N'time',N'ru',15,110,550,97.97,3,84.26,0,'2026-10-20T03:27:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (93,28,N'quotes',N'en',59,111,555,96.37,20,86.23,0,'2026-10-22T09:42:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (94,28,N'words',N'en',18,109,545,92.22,13,84.97,0,'2026-10-17T02:14:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (95,29,N'time',N'ru',15,95,475,97.83,3,83.33,0,'2026-08-27T02:05:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (96,29,N'words',N'ru',29,102,510,93.29,17,90.94,0,'2026-08-29T05:08:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (97,29,N'quotes',N'en',48,94,470,93.95,23,82.13,0,'2026-08-29T16:52:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (98,30,N'time',N'ru',30,100,500,91.37,22,86.00,0,'2026-10-22T04:47:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (99,30,N'time',N'ru',15,102,510,95.66,6,72.58,0,'2026-10-22T14:51:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (100,30,N'time',N'en',60,93,465,94.55,25,89.78,0,'2026-10-21T21:10:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (101,30,N'time',N'ru',30,102,510,98.23,5,69.31,0,'2026-10-22T12:11:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (102,31,N'time',N'ru',30,100,500,91.65,21,94.17,0,'2026-10-20T11:32:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (103,31,N'time',N'ru',15,99,495,94.69,7,74.50,0,'2026-10-22T09:41:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (104,31,N'time',N'en',15,86,430,93.39,7,87.65,0,'2026-10-21T13:10:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (105,32,N'words',N'ru',39,83,415,93.88,17,77.94,0,'2026-09-03T15:23:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (106,32,N'time',N'en',15,81,405,93.34,7,72.57,0,'2026-08-30T14:11:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (107,33,N'words',N'ru',67,87,435,96.85,15,91.40,0,'2026-10-22T04:00:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (108,33,N'time',N'ru',30,82,410,93.30,14,93.22,0,'2026-10-22T14:56:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (109,33,N'quotes',N'ru',65,90,450,96.73,16,68.79,0,'2026-10-21T19:21:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (110,33,N'time',N'ru',60,86,430,94.87,22,75.25,0,'2026-10-22T09:14:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (111,33,N'time',N'en',30,77,385,91.28,17,85.04,0,'2026-10-22T01:19:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (112,34,N'words',N'ru',31,81,405,97.86,4,75.79,0,'2026-10-21T17:04:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (113,34,N'quotes',N'en',58,76,380,98.49,6,73.94,0,'2026-10-21T21:13:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (114,34,N'time',N'ru',15,74,370,94.25,5,91.79,0,'2026-10-17T23:19:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (115,35,N'time',N'en',60,73,365,91.37,31,69.53,0,'2026-09-15T18:43:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (116,35,N'time',N'ru',15,81,405,93.34,7,86.63,0,'2026-10-13T18:43:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (117,35,N'time',N'ru',60,69,345,92.68,25,79.14,0,'2026-09-28T02:39:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (118,35,N'words',N'en',54,73,365,95.29,15,88.88,0,'2026-10-12T19:26:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (119,36,N'words',N'ru',54,64,320,94.04,17,88.59,0,'2026-10-22T09:26:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (120,36,N'quotes',N'ru',23,75,375,95.52,6,93.56,0,'2026-10-22T14:25:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (121,36,N'time',N'ru',60,65,325,93.34,22,70.32,0,'2026-10-22T02:58:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (122,36,N'time',N'ru',15,77,385,98.26,2,90.80,0,'2026-10-22T00:48:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (123,36,N'time',N'en',15,73,365,94.59,5,80.38,0,'2026-10-21T22:46:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (124,37,N'time',N'ru',30,60,300,95.75,6,88.03,0,'2026-10-19T02:59:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (125,37,N'time',N'en',15,65,325,96.08,3,75.97,0,'2026-10-19T07:37:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (126,37,N'time',N'ru',15,62,310,99.23,1,89.81,0,'2026-10-19T11:42:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (127,38,N'words',N'en',62,65,325,94.48,19,87.80,0,'2026-09-02T20:46:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (128,38,N'words',N'en',65,65,325,98.50,5,88.44,0,'2026-08-24T04:16:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (129,38,N'quotes',N'ru',23,59,295,97.38,3,81.86,0,'2026-09-30T03:06:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (130,39,N'time',N'ru',60,66,330,97.61,8,88.06,0,'2026-10-22T07:00:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (131,39,N'time',N'ru',15,58,290,96.87,2,83.17,0,'2026-10-22T07:14:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (132,39,N'words',N'en',39,66,330,98.72,3,75.63,0,'2026-10-22T07:14:49.8604934',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (154,6,N'survival',N'ru',70,48,238,96.08,2,88.50,0,'2026-10-22T17:01:09.7545084',0,49);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (155,6,N'time',N'ru',15,103,516,100.00,0,89.30,0,'2026-10-22T17:01:33.9646253',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (156,6,N'time',N'ru',15,86,428,100.00,0,83.83,0,'2026-10-22T17:16:31.6275301',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (157,6,N'time',N'ru',15,34,172,76.79,13,39.49,0,'2026-10-22T17:16:58.0332323',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (158,6,N'time',N'ru',15,86,428,99.08,1,75.43,0,'2026-10-22T17:41:01.3505832',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (159,6,N'time',N'ru',15,78,392,98.00,2,82.01,0,'2026-10-22T17:42:01.8989882',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (160,6,N'words',N'ru',10,74,369,91.43,6,71.84,0,'2026-10-22T17:43:07.8877060',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (161,6,N'words',N'ru',10,83,415,98.55,1,80.13,0,'2026-10-22T17:43:41.4062172',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (162,6,N'words',N'ru',10,76,382,100.00,0,75.93,0,'2026-10-22T17:45:31.1468408',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (163,6,N'survival',N'ru',78,51,257,100.00,0,79.38,0,'2026-10-22T17:48:27.8542198',0,60);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (164,6,N'time',N'ru',15,66,328,95.45,4,59.29,0,'2026-10-22T17:49:17.6850627',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (165,6,N'time',N'ru',15,78,388,96.04,4,85.60,0,'2026-10-22T19:01:54.0452303',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (166,6,N'words',N'ru',9,71,356,93.22,4,63.25,0,'2026-10-22T19:47:51.8266872',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (167,6,N'words',N'ru',9,76,379,95.16,3,79.48,0,'2026-10-22T19:48:21.3774529',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (172,6,N'words',N'ru',9,85,423,95.31,3,78.29,0,'2026-10-22T20:09:29.2734064',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (173,6,N'words',N'ru',9,89,447,100.00,0,85.65,0,'2026-10-22T20:17:13.8467493',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (174,6,N'words',N'ru',10,86,429,97.14,2,82.77,0,'2026-10-22T20:17:29.9614482',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (175,6,N'survival',N'ru',6,0,0,100.00,0,100.00,0,'2026-10-22T20:17:41.9958517',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (176,6,N'time',N'ru',15,6,32,100.00,0,0.00,0,'2026-10-22T20:18:06.6923675',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (177,6,N'time',N'ru',15,84,420,97.22,3,82.24,0,'2026-10-23T17:49:30.2921336',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (178,6,N'survival',N'ru',5,0,0,0.00,2,100.00,0,'2026-10-23T17:50:02.4947946',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (179,6,N'survival',N'ru',87,49,246,95.52,3,85.01,0,'2026-10-23T17:51:33.1906310',0,64);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (180,6,N'words',N'ru',7,94,471,100.00,0,81.08,0,'2026-10-23T17:55:57.2241916',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (181,6,N'time',N'ru',15,236,1180,100.00,0,0.00,1,'2026-10-23T17:56:57.2455282',1,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (182,6,N'time',N'ru',15,81,404,99.02,1,85.62,0,'2026-10-23T20:42:35.2632193',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (183,6,N'survival',N'ru',19,34,170,90.91,1,100.00,0,'2026-10-23T20:44:41.0417162',0,10);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (184,6,N'time',N'ru',15,81,404,100.00,0,74.49,0,'2026-10-24T15:18:18.7158563',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (185,6,N'words',N'ru',7,39,193,30.56,50,52.74,0,'2026-10-24T15:18:33.9829940',0,0);
INSERT INTO [TypingResults] ([Id],[UserId],[Mode],[Language],[DurationSec],[Wpm],[Cpm],[Accuracy],[Errors],[Consistency],[ExcludedFromLeaderboard],[CreatedAt],[Reviewed],[Score]) VALUES (186,6,N'survival',N'ru',12,28,139,83.33,1,100.00,0,'2026-10-24T15:19:12.9464851',0,5);
GO
SET IDENTITY_INSERT [TypingResults] OFF;
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'о',161,11);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'е',127,11);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'т',164,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'а',160,9);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'и',88,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'н',91,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'р',118,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'к',73,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'ь',98,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'в',56,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'й',55,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'л',68,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'п',61,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'с',97,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'б',35,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'я',31,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'г',26,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'з',25,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'м',55,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'ы',46,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'д',53,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'у',46,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'х',11,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'ш',15,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'ё',4,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'e',27,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'l',16,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'n',21,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N't',29,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'r',24,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'u',15,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N')',4,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'a',21,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'i',9,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'(',4,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N';',4,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'f',6,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'<',2,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'b',4,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'c',6,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'm',5,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'o',11,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'p',8,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'y',8,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'=',2,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'>',2,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'%',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'+',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'1',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'[',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N']',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'd',4,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'q',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'{',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'}',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'h',7,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'g',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'v',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'w',2,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N's',6,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'ч',23,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'щ',3,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'ч',86,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'л',33,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'в',13,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'б',47,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'щ',49,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'т',30,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'э',48,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'я',27,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'з',40,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'а',52,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (20,N'ц',24,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'm',111,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'a',28,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'b',42,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N't',54,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'e',12,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'д',39,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'м',55,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'в',52,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'а',24,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'ф',53,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'w',39,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'y',150,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (21,N'h',18,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N't',33,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'l',25,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'u',29,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'f',75,11);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'r',29,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N's',47,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'ы',84,12);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'о',46,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'т',32,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'ц',57,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'в',90,12);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'у',58,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'к',45,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'ь',60,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'х',48,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'ш',37,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'c',110,9);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'y',37,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'v',28,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (22,N'd',23,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'д',38,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'ф',30,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'ж',51,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'к',55,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'е',16,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'м',33,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'o',51,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'a',37,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'u',31,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'z',79,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'i',27,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'c',57,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'y',21,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N't',26,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'd',13,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (23,N'r',33,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'и',41,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'в',12,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'ы',110,20);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'у',13,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'а',51,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'д',57,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'щ',31,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'о',43,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'м',98,19);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'р',42,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'к',57,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'ш',56,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (24,N'ю',21,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'я',89,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'ш',46,12);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'р',51,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'ч',160,19);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'з',71,18);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'е',59,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'л',26,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'ю',33,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'к',32,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'г',56,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'ж',24,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'э',56,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'ы',56,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'б',48,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'щ',17,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (25,N'н',35,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'т',25,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'ь',41,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'у',57,9);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'с',52,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'п',24,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'о',82,11);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'щ',71,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'ы',30,14);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'р',47,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'ч',56,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'е',57,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'ш',51,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'н',73,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'я',57,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'd',55,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'r',24,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'n',38,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'h',23,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N's',23,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'ж',23,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'д',32,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (26,N'б',29,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'р',45,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'з',25,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'а',73,11);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'ю',26,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'д',39,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'u',15,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'g',30,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'o',47,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'y',58,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'h',36,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'l',49,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'м',83,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'ь',22,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'п',16,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (27,N'ч',37,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'f',142,17);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'h',66,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'l',32,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N't',94,13);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'v',29,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'x',22,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'y',91,9);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'w',122,12);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'j',74,9);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N's',12,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'c',23,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'ю',96,9);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'и',41,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'р',58,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'з',35,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'э',43,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'b',41,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'm',53,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'd',38,9);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (28,N'n',20,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'ы',51,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'п',97,17);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'х',42,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'н',100,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'ю',23,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'р',43,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'д',49,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'ж',34,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'с',56,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'p',36,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'j',33,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'f',45,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'l',41,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'c',19,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (29,N'n',17,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'ц',130,14);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'б',15,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'г',26,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'и',52,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'м',15,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'к',85,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'э',12,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'т',57,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'ж',37,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N's',14,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'm',47,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'v',30,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'n',28,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'r',40,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'a',51,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'ю',38,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'а',87,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'у',14,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (30,N'е',39,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'в',54,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'р',80,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'щ',44,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'с',47,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'ж',33,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'е',14,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'к',49,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'м',18,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'н',12,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'ш',56,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'з',22,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'c',43,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'l',56,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N't',53,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'w',56,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'j',50,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (31,N'h',58,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (32,N'х',42,14);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (32,N'г',56,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (32,N'з',13,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (32,N'ц',16,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (32,N'о',15,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (32,N'v',56,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (32,N'x',40,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (32,N'j',53,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (32,N'z',24,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (32,N'c',21,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'л',27,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'ы',50,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'б',91,13);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'в',43,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'е',45,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'о',18,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'щ',16,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'у',44,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'э',36,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'м',42,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'ц',29,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'к',51,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'п',97,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'д',21,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'н',56,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'и',51,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'т',28,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'х',20,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'я',57,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'ж',16,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'а',29,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'q',51,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N't',56,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'i',31,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'f',20,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'c',18,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (33,N'u',20,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'с',35,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'д',52,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'ю',85,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'г',16,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'ш',104,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'ф',26,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'y',53,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N't',41,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'q',52,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'g',109,11);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'x',48,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'х',74,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'е',48,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (34,N'л',40,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'h',21,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'a',29,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'x',46,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'd',49,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'g',52,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'q',44,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'з',14,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'л',21,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'х',30,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'в',12,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'р',25,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'а',58,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'п',43,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'д',48,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'к',34,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'у',20,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'б',51,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'c',13,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'w',48,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'b',32,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'o',60,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (35,N'e',43,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'а',37,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'ы',41,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'м',76,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'п',65,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'т',65,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'х',105,17);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'г',33,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'л',62,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'ю',59,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'ч',43,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'щ',39,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'ь',22,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'ж',39,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'ш',60,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'к',45,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'с',37,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'я',90,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'e',36,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'n',57,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'o',39,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'r',59,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'x',27,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (36,N'q',19,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'р',35,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'д',49,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'п',44,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'ы',54,10);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'я',16,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'c',56,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'i',55,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'j',38,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'v',49,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'p',55,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'o',33,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'к',34,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'и',77,13);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'а',26,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (37,N'ж',20,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'w',26,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'n',98,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'e',55,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'k',33,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'a',29,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'l',14,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'm',51,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'd',40,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N't',37,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'x',20,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'b',51,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'г',37,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'э',44,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'а',58,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'в',36,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (38,N'ш',18,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'ч',28,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'с',33,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'ь',40,4);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'б',71,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'ф',67,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'п',22,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'и',34,2);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'я',25,8);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'э',32,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'р',31,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'a',50,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'f',27,6);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'k',19,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'm',35,3);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N'o',54,7);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (39,N's',52,5);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'ц',9,1);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'ж',18,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'э',1,0);
INSERT INTO [KeyStats] ([UserId],[Key],[Hits],[Misses]) VALUES (6,N'ф',2,1);
GO

SET IDENTITY_INSERT [TextCategories] ON;
INSERT INTO [TextCategories] ([Id],[Name],[Kind],[Language]) VALUES (1,N'Основной словарь',N'words',N'ru');
INSERT INTO [TextCategories] ([Id],[Name],[Kind],[Language]) VALUES (2,N'Основной словарь',N'words',N'en');
INSERT INTO [TextCategories] ([Id],[Name],[Kind],[Language]) VALUES (3,N'Цитаты TypeMaster',N'quotes',N'ru');
INSERT INTO [TextCategories] ([Id],[Name],[Kind],[Language]) VALUES (4,N'Цитаты TypeMaster',N'quotes',N'en');
INSERT INTO [TextCategories] ([Id],[Name],[Kind],[Language]) VALUES (5,N'Сниппеты TypeMaster',N'code',N'cs');
INSERT INTO [TextCategories] ([Id],[Name],[Kind],[Language]) VALUES (6,N'Сниппеты TypeMaster',N'code',N'js');
INSERT INTO [TextCategories] ([Id],[Name],[Kind],[Language]) VALUES (7,N'Сниппеты TypeMaster',N'code',N'sql');
INSERT INTO [TextCategories] ([Id],[Name],[Kind],[Language]) VALUES (8,N'Сниппеты TypeMaster',N'code',N'py');
SET IDENTITY_INSERT [TextCategories] OFF;
INSERT INTO [TextItems] ([CategoryId],[Content],[IsPublished],[CreatedAt],[Source]) VALUES
(1,N'дом',1,'2026-10-21T12:00:00',NULL),
(1,N'год',1,'2026-10-21T12:00:00',NULL),
(1,N'время',1,'2026-10-21T12:00:00',NULL),
(1,N'день',1,'2026-10-21T12:00:00',NULL),
(1,N'рука',1,'2026-10-21T12:00:00',NULL),
(1,N'слово',1,'2026-10-21T12:00:00',NULL),
(1,N'город',1,'2026-10-21T12:00:00',NULL),
(1,N'вода',1,'2026-10-21T12:00:00',NULL),
(1,N'место',1,'2026-10-21T12:00:00',NULL),
(1,N'часть',1,'2026-10-21T12:00:00',NULL),
(1,N'глаз',1,'2026-10-21T12:00:00',NULL),
(1,N'голос',1,'2026-10-21T12:00:00',NULL),
(1,N'лес',1,'2026-10-21T12:00:00',NULL),
(1,N'берег',1,'2026-10-21T12:00:00',NULL),
(1,N'ветер',1,'2026-10-21T12:00:00',NULL),
(1,N'окно',1,'2026-10-21T12:00:00',NULL),
(1,N'дорога',1,'2026-10-21T12:00:00',NULL),
(1,N'книга',1,'2026-10-21T12:00:00',NULL),
(1,N'школа',1,'2026-10-21T12:00:00',NULL),
(1,N'улица',1,'2026-10-21T12:00:00',NULL),
(1,N'песня',1,'2026-10-21T12:00:00',NULL),
(1,N'шаг',1,'2026-10-21T12:00:00',NULL),
(1,N'путь',1,'2026-10-21T12:00:00',NULL),
(1,N'жизнь',1,'2026-10-21T12:00:00',NULL),
(1,N'работа',1,'2026-10-21T12:00:00',NULL),
(1,N'мысль',1,'2026-10-21T12:00:00',NULL),
(1,N'тень',1,'2026-10-21T12:00:00',NULL),
(1,N'свет',1,'2026-10-21T12:00:00',NULL),
(1,N'огонь',1,'2026-10-21T12:00:00',NULL),
(1,N'камень',1,'2026-10-21T12:00:00',NULL),
(1,N'молоко',1,'2026-10-21T12:00:00',NULL),
(1,N'хлеб',1,'2026-10-21T12:00:00',NULL),
(1,N'чай',1,'2026-10-21T12:00:00',NULL),
(1,N'сад',1,'2026-10-21T12:00:00',NULL),
(1,N'поле',1,'2026-10-21T12:00:00',NULL),
(1,N'небо',1,'2026-10-21T12:00:00',NULL),
(1,N'туман',1,'2026-10-21T12:00:00',NULL),
(1,N'птица',1,'2026-10-21T12:00:00',NULL),
(1,N'рыба',1,'2026-10-21T12:00:00',NULL),
(1,N'кошка',1,'2026-10-21T12:00:00',NULL),
(1,N'собака',1,'2026-10-21T12:00:00',NULL),
(1,N'конь',1,'2026-10-21T12:00:00',NULL),
(1,N'мост',1,'2026-10-21T12:00:00',NULL),
(1,N'ночь',1,'2026-10-21T12:00:00',NULL),
(1,N'утро',1,'2026-10-21T12:00:00',NULL),
(1,N'вечер',1,'2026-10-21T12:00:00',NULL),
(1,N'зима',1,'2026-10-21T12:00:00',NULL),
(1,N'весна',1,'2026-10-21T12:00:00',NULL),
(1,N'лето',1,'2026-10-21T12:00:00',NULL),
(1,N'осень',1,'2026-10-21T12:00:00',NULL),
(1,N'снег',1,'2026-10-21T12:00:00',NULL),
(1,N'дождь',1,'2026-10-21T12:00:00',NULL),
(1,N'трава',1,'2026-10-21T12:00:00',NULL),
(1,N'цветок',1,'2026-10-21T12:00:00',NULL),
(1,N'листок',1,'2026-10-21T12:00:00',NULL),
(1,N'ключ',1,'2026-10-21T12:00:00',NULL),
(1,N'замок',1,'2026-10-21T12:00:00',NULL),
(1,N'стол',1,'2026-10-21T12:00:00',NULL),
(1,N'стул',1,'2026-10-21T12:00:00',NULL),
(1,N'дверь',1,'2026-10-21T12:00:00',NULL),
(1,N'пол',1,'2026-10-21T12:00:00',NULL),
(1,N'стена',1,'2026-10-21T12:00:00',NULL),
(1,N'крыша',1,'2026-10-21T12:00:00',NULL),
(1,N'комната',1,'2026-10-21T12:00:00',NULL),
(1,N'кухня',1,'2026-10-21T12:00:00',NULL),
(1,N'чашка',1,'2026-10-21T12:00:00',NULL),
(1,N'ложка',1,'2026-10-21T12:00:00',NULL),
(1,N'нож',1,'2026-10-21T12:00:00',NULL),
(1,N'сумка',1,'2026-10-21T12:00:00',NULL),
(1,N'шапка',1,'2026-10-21T12:00:00',NULL),
(1,N'платье',1,'2026-10-21T12:00:00',NULL),
(1,N'рубашка',1,'2026-10-21T12:00:00',NULL),
(1,N'ботинок',1,'2026-10-21T12:00:00',NULL),
(1,N'перчатка',1,'2026-10-21T12:00:00',NULL),
(1,N'зонт',1,'2026-10-21T12:00:00',NULL),
(1,N'деньги',1,'2026-10-21T12:00:00',NULL),
(1,N'рынок',1,'2026-10-21T12:00:00',NULL),
(1,N'магазин',1,'2026-10-21T12:00:00',NULL),
(1,N'вокзал',1,'2026-10-21T12:00:00',NULL),
(1,N'поезд',1,'2026-10-21T12:00:00',NULL),
(1,N'машина',1,'2026-10-21T12:00:00',NULL),
(1,N'колесо',1,'2026-10-21T12:00:00',NULL),
(1,N'корабль',1,'2026-10-21T12:00:00',NULL),
(1,N'лодка',1,'2026-10-21T12:00:00',NULL),
(1,N'парус',1,'2026-10-21T12:00:00',NULL),
(1,N'море',1,'2026-10-21T12:00:00',NULL),
(1,N'остров',1,'2026-10-21T12:00:00',NULL),
(1,N'гора',1,'2026-10-21T12:00:00',NULL),
(1,N'долина',1,'2026-10-21T12:00:00',NULL),
(1,N'холм',1,'2026-10-21T12:00:00',NULL),
(1,N'пещера',1,'2026-10-21T12:00:00',NULL),
(1,N'друг',1,'2026-10-21T12:00:00',NULL),
(1,N'человек',1,'2026-10-21T12:00:00',NULL),
(1,N'мама',1,'2026-10-21T12:00:00',NULL),
(1,N'папа',1,'2026-10-21T12:00:00',NULL),
(1,N'брат',1,'2026-10-21T12:00:00',NULL),
(1,N'сестра',1,'2026-10-21T12:00:00',NULL),
(1,N'сын',1,'2026-10-21T12:00:00',NULL),
(1,N'дочь',1,'2026-10-21T12:00:00',NULL),
(1,N'семья',1,'2026-10-21T12:00:00',NULL),
(1,N'народ',1,'2026-10-21T12:00:00',NULL),
(1,N'страна',1,'2026-10-21T12:00:00',NULL),
(1,N'мир',1,'2026-10-21T12:00:00',NULL),
(1,N'история',1,'2026-10-21T12:00:00',NULL),
(1,N'ответ',1,'2026-10-21T12:00:00',NULL),
(1,N'вопрос',1,'2026-10-21T12:00:00',NULL),
(1,N'причина',1,'2026-10-21T12:00:00',NULL),
(1,N'результат',1,'2026-10-21T12:00:00',NULL),
(1,N'случай',1,'2026-10-21T12:00:00',NULL),
(1,N'пример',1,'2026-10-21T12:00:00',NULL),
(1,N'час',1,'2026-10-21T12:00:00',NULL),
(1,N'минута',1,'2026-10-21T12:00:00',NULL),
(1,N'неделя',1,'2026-10-21T12:00:00',NULL),
(1,N'месяц',1,'2026-10-21T12:00:00',NULL),
(1,N'сказка',1,'2026-10-21T12:00:00',NULL),
(1,N'игра',1,'2026-10-21T12:00:00',NULL),
(1,N'письмо',1,'2026-10-21T12:00:00',NULL),
(1,N'газета',1,'2026-10-21T12:00:00',NULL),
(1,N'карта',1,'2026-10-21T12:00:00',NULL),
(1,N'план',1,'2026-10-21T12:00:00',NULL),
(1,N'проект',1,'2026-10-21T12:00:00',NULL),
(1,N'задача',1,'2026-10-21T12:00:00',NULL),
(1,N'пауза',1,'2026-10-21T12:00:00',NULL),
(1,N'звук',1,'2026-10-21T12:00:00',NULL),
(1,N'запах',1,'2026-10-21T12:00:00',NULL),
(1,N'вкус',1,'2026-10-21T12:00:00',NULL),
(1,N'цвет',1,'2026-10-21T12:00:00',NULL),
(1,N'форма',1,'2026-10-21T12:00:00',NULL),
(1,N'размер',1,'2026-10-21T12:00:00',NULL),
(1,N'вес',1,'2026-10-21T12:00:00',NULL),
(1,N'сила',1,'2026-10-21T12:00:00',NULL),
(1,N'воздух',1,'2026-10-21T12:00:00',NULL),
(1,N'тепло',1,'2026-10-21T12:00:00',NULL),
(1,N'холод',1,'2026-10-21T12:00:00',NULL),
(1,N'радость',1,'2026-10-21T12:00:00',NULL),
(1,N'страх',1,'2026-10-21T12:00:00',NULL),
(1,N'надежда',1,'2026-10-21T12:00:00',NULL),
(1,N'память',1,'2026-10-21T12:00:00',NULL),
(1,N'сон',1,'2026-10-21T12:00:00',NULL),
(1,N'идти',1,'2026-10-21T12:00:00',NULL),
(1,N'говорить',1,'2026-10-21T12:00:00',NULL),
(1,N'думать',1,'2026-10-21T12:00:00',NULL),
(1,N'смотреть',1,'2026-10-21T12:00:00',NULL),
(1,N'слушать',1,'2026-10-21T12:00:00',NULL),
(1,N'читать',1,'2026-10-21T12:00:00',NULL),
(1,N'писать',1,'2026-10-21T12:00:00',NULL),
(1,N'видеть',1,'2026-10-21T12:00:00',NULL),
(1,N'знать',1,'2026-10-21T12:00:00',NULL),
(1,N'держать',1,'2026-10-21T12:00:00',NULL),
(1,N'менять',1,'2026-10-21T12:00:00',NULL),
(1,N'искать',1,'2026-10-21T12:00:00',NULL),
(1,N'находить',1,'2026-10-21T12:00:00',NULL),
(1,N'строить',1,'2026-10-21T12:00:00',NULL),
(1,N'помнить',1,'2026-10-21T12:00:00',NULL),
(1,N'любить',1,'2026-10-21T12:00:00',NULL),
(1,N'нести',1,'2026-10-21T12:00:00',NULL),
(1,N'решать',1,'2026-10-21T12:00:00',NULL),
(1,N'учить',1,'2026-10-21T12:00:00',NULL),
(1,N'играть',1,'2026-10-21T12:00:00',NULL),
(1,N'жить',1,'2026-10-21T12:00:00',NULL),
(1,N'ждать',1,'2026-10-21T12:00:00',NULL),
(1,N'начать',1,'2026-10-21T12:00:00',NULL),
(1,N'бежать',1,'2026-10-21T12:00:00',NULL),
(1,N'прыгать',1,'2026-10-21T12:00:00',NULL),
(1,N'петь',1,'2026-10-21T12:00:00',NULL),
(1,N'смеяться',1,'2026-10-21T12:00:00',NULL),
(1,N'молчать',1,'2026-10-21T12:00:00',NULL),
(1,N'лететь',1,'2026-10-21T12:00:00',NULL),
(1,N'плыть',1,'2026-10-21T12:00:00',NULL),
(1,N'падать',1,'2026-10-21T12:00:00',NULL),
(1,N'расти',1,'2026-10-21T12:00:00',NULL),
(1,N'спать',1,'2026-10-21T12:00:00',NULL),
(1,N'пить',1,'2026-10-21T12:00:00',NULL),
(1,N'гулять',1,'2026-10-21T12:00:00',NULL),
(1,N'рисовать',1,'2026-10-21T12:00:00',NULL),
(1,N'считать',1,'2026-10-21T12:00:00',NULL),
(1,N'терять',1,'2026-10-21T12:00:00',NULL),
(1,N'делать',1,'2026-10-21T12:00:00',NULL),
(1,N'давать',1,'2026-10-21T12:00:00',NULL),
(1,N'брать',1,'2026-10-21T12:00:00',NULL),
(1,N'открывать',1,'2026-10-21T12:00:00',NULL),
(1,N'закрывать',1,'2026-10-21T12:00:00',NULL),
(1,N'входить',1,'2026-10-21T12:00:00',NULL),
(1,N'выходить',1,'2026-10-21T12:00:00',NULL),
(1,N'стоять',1,'2026-10-21T12:00:00',NULL),
(1,N'сидеть',1,'2026-10-21T12:00:00',NULL),
(1,N'лежать',1,'2026-10-21T12:00:00',NULL),
(1,N'тянуть',1,'2026-10-21T12:00:00',NULL),
(1,N'толкать',1,'2026-10-21T12:00:00',NULL),
(1,N'бросать',1,'2026-10-21T12:00:00',NULL),
(1,N'ловить',1,'2026-10-21T12:00:00',NULL),
(1,N'мыть',1,'2026-10-21T12:00:00',NULL),
(1,N'варить',1,'2026-10-21T12:00:00',NULL),
(1,N'резать',1,'2026-10-21T12:00:00',NULL),
(1,N'собирать',1,'2026-10-21T12:00:00',NULL),
(1,N'хранить',1,'2026-10-21T12:00:00',NULL),
(1,N'беречь',1,'2026-10-21T12:00:00',NULL),
(1,N'купить',1,'2026-10-21T12:00:00',NULL),
(1,N'продать',1,'2026-10-21T12:00:00',NULL),
(1,N'узнать',1,'2026-10-21T12:00:00',NULL),
(1,N'понять',1,'2026-10-21T12:00:00',NULL),
(1,N'забыть',1,'2026-10-21T12:00:00',NULL),
(1,N'вспомнить',1,'2026-10-21T12:00:00',NULL),
(1,N'объяснить',1,'2026-10-21T12:00:00',NULL),
(1,N'ответить',1,'2026-10-21T12:00:00',NULL),
(1,N'спросить',1,'2026-10-21T12:00:00',NULL),
(1,N'позвать',1,'2026-10-21T12:00:00',NULL),
(1,N'дойти',1,'2026-10-21T12:00:00',NULL),
(1,N'прийти',1,'2026-10-21T12:00:00',NULL),
(1,N'уйти',1,'2026-10-21T12:00:00',NULL),
(1,N'тихий',1,'2026-10-21T12:00:00',NULL),
(1,N'быстрый',1,'2026-10-21T12:00:00',NULL),
(1,N'большой',1,'2026-10-21T12:00:00',NULL),
(1,N'малый',1,'2026-10-21T12:00:00',NULL),
(1,N'новый',1,'2026-10-21T12:00:00',NULL),
(1,N'старый',1,'2026-10-21T12:00:00',NULL),
(1,N'яркий',1,'2026-10-21T12:00:00',NULL),
(1,N'мягкий',1,'2026-10-21T12:00:00',NULL),
(1,N'тёплый',1,'2026-10-21T12:00:00',NULL),
(1,N'холодный',1,'2026-10-21T12:00:00',NULL),
(1,N'длинный',1,'2026-10-21T12:00:00',NULL),
(1,N'короткий',1,'2026-10-21T12:00:00',NULL),
(1,N'густой',1,'2026-10-21T12:00:00',NULL),
(1,N'чистый',1,'2026-10-21T12:00:00',NULL),
(1,N'тёмный',1,'2026-10-21T12:00:00',NULL),
(1,N'светлый',1,'2026-10-21T12:00:00',NULL),
(1,N'добрый',1,'2026-10-21T12:00:00',NULL),
(1,N'острый',1,'2026-10-21T12:00:00',NULL),
(1,N'гладкий',1,'2026-10-21T12:00:00',NULL),
(1,N'круглый',1,'2026-10-21T12:00:00',NULL),
(1,N'честный',1,'2026-10-21T12:00:00',NULL),
(1,N'смелый',1,'2026-10-21T12:00:00',NULL),
(1,N'умный',1,'2026-10-21T12:00:00',NULL),
(1,N'простой',1,'2026-10-21T12:00:00',NULL),
(1,N'сильный',1,'2026-10-21T12:00:00',NULL),
(1,N'слабый',1,'2026-10-21T12:00:00',NULL),
(1,N'высокий',1,'2026-10-21T12:00:00',NULL),
(1,N'низкий',1,'2026-10-21T12:00:00',NULL),
(1,N'широкий',1,'2026-10-21T12:00:00',NULL),
(1,N'узкий',1,'2026-10-21T12:00:00',NULL),
(1,N'далёкий',1,'2026-10-21T12:00:00',NULL),
(1,N'близкий',1,'2026-10-21T12:00:00',NULL),
(1,N'весёлый',1,'2026-10-21T12:00:00',NULL),
(1,N'грустный',1,'2026-10-21T12:00:00',NULL),
(1,N'пустой',1,'2026-10-21T12:00:00',NULL),
(1,N'полный',1,'2026-10-21T12:00:00',NULL),
(1,N'цветной',1,'2026-10-21T12:00:00',NULL),
(1,N'сладкий',1,'2026-10-21T12:00:00',NULL),
(1,N'солёный',1,'2026-10-21T12:00:00',NULL),
(1,N'кислый',1,'2026-10-21T12:00:00',NULL),
(1,N'горячий',1,'2026-10-21T12:00:00',NULL),
(1,N'свежий',1,'2026-10-21T12:00:00',NULL),
(1,N'ровный',1,'2026-10-21T12:00:00',NULL),
(1,N'точный',1,'2026-10-21T12:00:00',NULL),
(1,N'резкий',1,'2026-10-21T12:00:00',NULL),
(1,N'плавный',1,'2026-10-21T12:00:00',NULL),
(1,N'живой',1,'2026-10-21T12:00:00',NULL),
(1,N'верный',1,'2026-10-21T12:00:00',NULL),
(1,N'летний',1,'2026-10-21T12:00:00',NULL),
(1,N'зимний',1,'2026-10-21T12:00:00',NULL),
(1,N'утренний',1,'2026-10-21T12:00:00',NULL),
(1,N'вечерний',1,'2026-10-21T12:00:00',NULL),
(1,N'красивый',1,'2026-10-21T12:00:00',NULL),
(1,N'важный',1,'2026-10-21T12:00:00',NULL),
(1,N'нужный',1,'2026-10-21T12:00:00',NULL),
(1,N'лёгкий',1,'2026-10-21T12:00:00',NULL),
(1,N'трудный',1,'2026-10-21T12:00:00',NULL),
(1,N'медленный',1,'2026-10-21T12:00:00',NULL),
(1,N'пушистый',1,'2026-10-21T12:00:00',NULL),
(1,N'ветка',1,'2026-10-21T12:00:00',NULL),
(1,N'корень',1,'2026-10-21T12:00:00',NULL),
(1,N'кора',1,'2026-10-21T12:00:00',NULL),
(1,N'пыль',1,'2026-10-21T12:00:00',NULL),
(1,N'грязь',1,'2026-10-21T12:00:00',NULL),
(1,N'лужа',1,'2026-10-21T12:00:00',NULL),
(1,N'озеро',1,'2026-10-21T12:00:00',NULL),
(1,N'река',1,'2026-10-21T12:00:00',NULL),
(1,N'ручей',1,'2026-10-21T12:00:00',NULL),
(1,N'водопад',1,'2026-10-21T12:00:00',NULL),
(1,N'болото',1,'2026-10-21T12:00:00',NULL),
(1,N'степь',1,'2026-10-21T12:00:00',NULL),
(1,N'скала',1,'2026-10-21T12:00:00',NULL),
(1,N'ущелье',1,'2026-10-21T12:00:00',NULL),
(1,N'облако',1,'2026-10-21T12:00:00',NULL),
(1,N'радуга',1,'2026-10-21T12:00:00',NULL),
(1,N'молния',1,'2026-10-21T12:00:00',NULL),
(1,N'гром',1,'2026-10-21T12:00:00',NULL),
(1,N'иней',1,'2026-10-21T12:00:00',NULL),
(1,N'роса',1,'2026-10-21T12:00:00',NULL),
(1,N'буря',1,'2026-10-21T12:00:00',NULL),
(1,N'солнце',1,'2026-10-21T12:00:00',NULL),
(1,N'луна',1,'2026-10-21T12:00:00',NULL),
(1,N'звезда',1,'2026-10-21T12:00:00',NULL),
(1,N'планета',1,'2026-10-21T12:00:00',NULL),
(1,N'космос',1,'2026-10-21T12:00:00',NULL),
(1,N'ракета',1,'2026-10-21T12:00:00',NULL),
(1,N'самолёт',1,'2026-10-21T12:00:00',NULL),
(1,N'велосипед',1,'2026-10-21T12:00:00',NULL),
(1,N'телефон',1,'2026-10-21T12:00:00',NULL),
(1,N'экран',1,'2026-10-21T12:00:00',NULL),
(1,N'клавиша',1,'2026-10-21T12:00:00',NULL),
(1,N'палец',1,'2026-10-21T12:00:00',NULL),
(1,N'ладонь',1,'2026-10-21T12:00:00',NULL),
(1,N'локоть',1,'2026-10-21T12:00:00',NULL),
(1,N'плечо',1,'2026-10-21T12:00:00',NULL),
(1,N'спина',1,'2026-10-21T12:00:00',NULL),
(1,N'голова',1,'2026-10-21T12:00:00',NULL),
(1,N'сердце',1,'2026-10-21T12:00:00',NULL),
(1,N'лицо',1,'2026-10-21T12:00:00',NULL),
(1,N'нос',1,'2026-10-21T12:00:00',NULL),
(1,N'рот',1,'2026-10-21T12:00:00',NULL),
(1,N'губа',1,'2026-10-21T12:00:00',NULL),
(1,N'зуб',1,'2026-10-21T12:00:00',NULL),
(1,N'волос',1,'2026-10-21T12:00:00',NULL),
(1,N'шея',1,'2026-10-21T12:00:00',NULL),
(1,N'нога',1,'2026-10-21T12:00:00',NULL),
(1,N'колено',1,'2026-10-21T12:00:00',NULL),
(1,N'кость',1,'2026-10-21T12:00:00',NULL),
(1,N'ошибка',1,'2026-10-21T12:00:00',NULL),
(1,N'скорость',1,'2026-10-21T12:00:00',NULL),
(1,N'точность',1,'2026-10-21T12:00:00',NULL),
(1,N'тренировка',1,'2026-10-21T12:00:00',NULL),
(1,N'ритм',1,'2026-10-21T12:00:00',NULL),
(1,N'темп',1,'2026-10-21T12:00:00',NULL),
(1,N'привычка',1,'2026-10-21T12:00:00',NULL),
(1,N'терпение',1,'2026-10-21T12:00:00',NULL),
(1,N'внимание',1,'2026-10-21T12:00:00',NULL);
INSERT INTO [TextItems] ([CategoryId],[Content],[IsPublished],[CreatedAt],[Source]) VALUES
(2,N'about',1,'2026-10-21T12:00:00',NULL),
(2,N'after',1,'2026-10-21T12:00:00',NULL),
(2,N'again',1,'2026-10-21T12:00:00',NULL),
(2,N'air',1,'2026-10-21T12:00:00',NULL),
(2,N'all',1,'2026-10-21T12:00:00',NULL),
(2,N'almost',1,'2026-10-21T12:00:00',NULL),
(2,N'also',1,'2026-10-21T12:00:00',NULL),
(2,N'always',1,'2026-10-21T12:00:00',NULL),
(2,N'among',1,'2026-10-21T12:00:00',NULL),
(2,N'another',1,'2026-10-21T12:00:00',NULL),
(2,N'answer',1,'2026-10-21T12:00:00',NULL),
(2,N'any',1,'2026-10-21T12:00:00',NULL),
(2,N'anyone',1,'2026-10-21T12:00:00',NULL),
(2,N'area',1,'2026-10-21T12:00:00',NULL),
(2,N'around',1,'2026-10-21T12:00:00',NULL),
(2,N'away',1,'2026-10-21T12:00:00',NULL),
(2,N'back',1,'2026-10-21T12:00:00',NULL),
(2,N'bad',1,'2026-10-21T12:00:00',NULL),
(2,N'bag',1,'2026-10-21T12:00:00',NULL),
(2,N'ball',1,'2026-10-21T12:00:00',NULL),
(2,N'band',1,'2026-10-21T12:00:00',NULL),
(2,N'bank',1,'2026-10-21T12:00:00',NULL),
(2,N'bar',1,'2026-10-21T12:00:00',NULL),
(2,N'base',1,'2026-10-21T12:00:00',NULL),
(2,N'basic',1,'2026-10-21T12:00:00',NULL),
(2,N'bath',1,'2026-10-21T12:00:00',NULL),
(2,N'bear',1,'2026-10-21T12:00:00',NULL),
(2,N'beat',1,'2026-10-21T12:00:00',NULL),
(2,N'beauty',1,'2026-10-21T12:00:00',NULL),
(2,N'bed',1,'2026-10-21T12:00:00',NULL),
(2,N'beer',1,'2026-10-21T12:00:00',NULL),
(2,N'before',1,'2026-10-21T12:00:00',NULL),
(2,N'began',1,'2026-10-21T12:00:00',NULL),
(2,N'begin',1,'2026-10-21T12:00:00',NULL),
(2,N'behind',1,'2026-10-21T12:00:00',NULL),
(2,N'being',1,'2026-10-21T12:00:00',NULL),
(2,N'believe',1,'2026-10-21T12:00:00',NULL),
(2,N'below',1,'2026-10-21T12:00:00',NULL),
(2,N'best',1,'2026-10-21T12:00:00',NULL),
(2,N'better',1,'2026-10-21T12:00:00',NULL),
(2,N'between',1,'2026-10-21T12:00:00',NULL),
(2,N'big',1,'2026-10-21T12:00:00',NULL),
(2,N'bird',1,'2026-10-21T12:00:00',NULL),
(2,N'birth',1,'2026-10-21T12:00:00',NULL),
(2,N'bit',1,'2026-10-21T12:00:00',NULL),
(2,N'black',1,'2026-10-21T12:00:00',NULL),
(2,N'blank',1,'2026-10-21T12:00:00',NULL),
(2,N'blind',1,'2026-10-21T12:00:00',NULL),
(2,N'block',1,'2026-10-21T12:00:00',NULL),
(2,N'blood',1,'2026-10-21T12:00:00',NULL),
(2,N'blow',1,'2026-10-21T12:00:00',NULL),
(2,N'blue',1,'2026-10-21T12:00:00',NULL),
(2,N'board',1,'2026-10-21T12:00:00',NULL),
(2,N'boat',1,'2026-10-21T12:00:00',NULL),
(2,N'body',1,'2026-10-21T12:00:00',NULL),
(2,N'bone',1,'2026-10-21T12:00:00',NULL),
(2,N'book',1,'2026-10-21T12:00:00',NULL),
(2,N'born',1,'2026-10-21T12:00:00',NULL),
(2,N'both',1,'2026-10-21T12:00:00',NULL),
(2,N'bottom',1,'2026-10-21T12:00:00',NULL),
(2,N'bound',1,'2026-10-21T12:00:00',NULL),
(2,N'box',1,'2026-10-21T12:00:00',NULL),
(2,N'boy',1,'2026-10-21T12:00:00',NULL),
(2,N'brain',1,'2026-10-21T12:00:00',NULL),
(2,N'branch',1,'2026-10-21T12:00:00',NULL),
(2,N'bread',1,'2026-10-21T12:00:00',NULL),
(2,N'break',1,'2026-10-21T12:00:00',NULL),
(2,N'breath',1,'2026-10-21T12:00:00',NULL),
(2,N'bridge',1,'2026-10-21T12:00:00',NULL),
(2,N'bright',1,'2026-10-21T12:00:00',NULL),
(2,N'bring',1,'2026-10-21T12:00:00',NULL),
(2,N'broad',1,'2026-10-21T12:00:00',NULL),
(2,N'broken',1,'2026-10-21T12:00:00',NULL),
(2,N'brother',1,'2026-10-21T12:00:00',NULL),
(2,N'brown',1,'2026-10-21T12:00:00',NULL),
(2,N'brush',1,'2026-10-21T12:00:00',NULL),
(2,N'build',1,'2026-10-21T12:00:00',NULL),
(2,N'burn',1,'2026-10-21T12:00:00',NULL),
(2,N'business',1,'2026-10-21T12:00:00',NULL),
(2,N'busy',1,'2026-10-21T12:00:00',NULL),
(2,N'buy',1,'2026-10-21T12:00:00',NULL),
(2,N'cake',1,'2026-10-21T12:00:00',NULL),
(2,N'call',1,'2026-10-21T12:00:00',NULL),
(2,N'calm',1,'2026-10-21T12:00:00',NULL),
(2,N'camp',1,'2026-10-21T12:00:00',NULL),
(2,N'can',1,'2026-10-21T12:00:00',NULL),
(2,N'candle',1,'2026-10-21T12:00:00',NULL),
(2,N'cap',1,'2026-10-21T12:00:00',NULL),
(2,N'car',1,'2026-10-21T12:00:00',NULL),
(2,N'card',1,'2026-10-21T12:00:00',NULL),
(2,N'care',1,'2026-10-21T12:00:00',NULL),
(2,N'carry',1,'2026-10-21T12:00:00',NULL),
(2,N'case',1,'2026-10-21T12:00:00',NULL),
(2,N'cash',1,'2026-10-21T12:00:00',NULL),
(2,N'cat',1,'2026-10-21T12:00:00',NULL),
(2,N'catch',1,'2026-10-21T12:00:00',NULL),
(2,N'cause',1,'2026-10-21T12:00:00',NULL),
(2,N'cell',1,'2026-10-21T12:00:00',NULL),
(2,N'chair',1,'2026-10-21T12:00:00',NULL),
(2,N'chance',1,'2026-10-21T12:00:00',NULL),
(2,N'change',1,'2026-10-21T12:00:00',NULL),
(2,N'charge',1,'2026-10-21T12:00:00',NULL),
(2,N'check',1,'2026-10-21T12:00:00',NULL),
(2,N'chest',1,'2026-10-21T12:00:00',NULL),
(2,N'chief',1,'2026-10-21T12:00:00',NULL),
(2,N'child',1,'2026-10-21T12:00:00',NULL),
(2,N'choice',1,'2026-10-21T12:00:00',NULL),
(2,N'choose',1,'2026-10-21T12:00:00',NULL),
(2,N'circle',1,'2026-10-21T12:00:00',NULL),
(2,N'city',1,'2026-10-21T12:00:00',NULL),
(2,N'claim',1,'2026-10-21T12:00:00',NULL),
(2,N'class',1,'2026-10-21T12:00:00',NULL),
(2,N'clean',1,'2026-10-21T12:00:00',NULL),
(2,N'clear',1,'2026-10-21T12:00:00',NULL),
(2,N'clever',1,'2026-10-21T12:00:00',NULL),
(2,N'climb',1,'2026-10-21T12:00:00',NULL),
(2,N'clock',1,'2026-10-21T12:00:00',NULL),
(2,N'close',1,'2026-10-21T12:00:00',NULL),
(2,N'cloud',1,'2026-10-21T12:00:00',NULL),
(2,N'coat',1,'2026-10-21T12:00:00',NULL),
(2,N'coast',1,'2026-10-21T12:00:00',NULL),
(2,N'cold',1,'2026-10-21T12:00:00',NULL),
(2,N'collect',1,'2026-10-21T12:00:00',NULL),
(2,N'color',1,'2026-10-21T12:00:00',NULL),
(2,N'come',1,'2026-10-21T12:00:00',NULL),
(2,N'common',1,'2026-10-21T12:00:00',NULL),
(2,N'copy',1,'2026-10-21T12:00:00',NULL),
(2,N'corn',1,'2026-10-21T12:00:00',NULL),
(2,N'corner',1,'2026-10-21T12:00:00',NULL),
(2,N'correct',1,'2026-10-21T12:00:00',NULL),
(2,N'cost',1,'2026-10-21T12:00:00',NULL),
(2,N'cotton',1,'2026-10-21T12:00:00',NULL),
(2,N'could',1,'2026-10-21T12:00:00',NULL),
(2,N'count',1,'2026-10-21T12:00:00',NULL),
(2,N'country',1,'2026-10-21T12:00:00',NULL),
(2,N'couple',1,'2026-10-21T12:00:00',NULL),
(2,N'course',1,'2026-10-21T12:00:00',NULL),
(2,N'cover',1,'2026-10-21T12:00:00',NULL),
(2,N'cow',1,'2026-10-21T12:00:00',NULL),
(2,N'crack',1,'2026-10-21T12:00:00',NULL),
(2,N'craft',1,'2026-10-21T12:00:00',NULL),
(2,N'crash',1,'2026-10-21T12:00:00',NULL),
(2,N'cream',1,'2026-10-21T12:00:00',NULL),
(2,N'create',1,'2026-10-21T12:00:00',NULL),
(2,N'crew',1,'2026-10-21T12:00:00',NULL),
(2,N'cross',1,'2026-10-21T12:00:00',NULL),
(2,N'crowd',1,'2026-10-21T12:00:00',NULL),
(2,N'crown',1,'2026-10-21T12:00:00',NULL),
(2,N'cry',1,'2026-10-21T12:00:00',NULL),
(2,N'cup',1,'2026-10-21T12:00:00',NULL),
(2,N'cut',1,'2026-10-21T12:00:00',NULL),
(2,N'dance',1,'2026-10-21T12:00:00',NULL),
(2,N'dark',1,'2026-10-21T12:00:00',NULL),
(2,N'data',1,'2026-10-21T12:00:00',NULL),
(2,N'date',1,'2026-10-21T12:00:00',NULL),
(2,N'dawn',1,'2026-10-21T12:00:00',NULL),
(2,N'day',1,'2026-10-21T12:00:00',NULL),
(2,N'deal',1,'2026-10-21T12:00:00',NULL),
(2,N'dear',1,'2026-10-21T12:00:00',NULL),
(2,N'debt',1,'2026-10-21T12:00:00',NULL),
(2,N'deep',1,'2026-10-21T12:00:00',NULL),
(2,N'desk',1,'2026-10-21T12:00:00',NULL),
(2,N'detail',1,'2026-10-21T12:00:00',NULL),
(2,N'dig',1,'2026-10-21T12:00:00',NULL),
(2,N'dinner',1,'2026-10-21T12:00:00',NULL),
(2,N'dirt',1,'2026-10-21T12:00:00',NULL),
(2,N'dish',1,'2026-10-21T12:00:00',NULL),
(2,N'dog',1,'2026-10-21T12:00:00',NULL),
(2,N'door',1,'2026-10-21T12:00:00',NULL),
(2,N'double',1,'2026-10-21T12:00:00',NULL),
(2,N'doubt',1,'2026-10-21T12:00:00',NULL),
(2,N'down',1,'2026-10-21T12:00:00',NULL),
(2,N'draw',1,'2026-10-21T12:00:00',NULL),
(2,N'dream',1,'2026-10-21T12:00:00',NULL),
(2,N'dress',1,'2026-10-21T12:00:00',NULL),
(2,N'drink',1,'2026-10-21T12:00:00',NULL),
(2,N'drive',1,'2026-10-21T12:00:00',NULL),
(2,N'drop',1,'2026-10-21T12:00:00',NULL),
(2,N'drum',1,'2026-10-21T12:00:00',NULL),
(2,N'dry',1,'2026-10-21T12:00:00',NULL),
(2,N'duck',1,'2026-10-21T12:00:00',NULL),
(2,N'dust',1,'2026-10-21T12:00:00',NULL),
(2,N'duty',1,'2026-10-21T12:00:00',NULL),
(2,N'each',1,'2026-10-21T12:00:00',NULL),
(2,N'ear',1,'2026-10-21T12:00:00',NULL),
(2,N'earth',1,'2026-10-21T12:00:00',NULL),
(2,N'east',1,'2026-10-21T12:00:00',NULL),
(2,N'easy',1,'2026-10-21T12:00:00',NULL),
(2,N'eat',1,'2026-10-21T12:00:00',NULL),
(2,N'edge',1,'2026-10-21T12:00:00',NULL),
(2,N'egg',1,'2026-10-21T12:00:00',NULL),
(2,N'eight',1,'2026-10-21T12:00:00',NULL),
(2,N'either',1,'2026-10-21T12:00:00',NULL),
(2,N'elbow',1,'2026-10-21T12:00:00',NULL),
(2,N'empty',1,'2026-10-21T12:00:00',NULL),
(2,N'end',1,'2026-10-21T12:00:00',NULL),
(2,N'enemy',1,'2026-10-21T12:00:00',NULL),
(2,N'energy',1,'2026-10-21T12:00:00',NULL),
(2,N'engine',1,'2026-10-21T12:00:00',NULL),
(2,N'enjoy',1,'2026-10-21T12:00:00',NULL),
(2,N'enough',1,'2026-10-21T12:00:00',NULL),
(2,N'enter',1,'2026-10-21T12:00:00',NULL),
(2,N'equal',1,'2026-10-21T12:00:00',NULL),
(2,N'error',1,'2026-10-21T12:00:00',NULL),
(2,N'even',1,'2026-10-21T12:00:00',NULL),
(2,N'evening',1,'2026-10-21T12:00:00',NULL),
(2,N'event',1,'2026-10-21T12:00:00',NULL),
(2,N'ever',1,'2026-10-21T12:00:00',NULL),
(2,N'every',1,'2026-10-21T12:00:00',NULL),
(2,N'exact',1,'2026-10-21T12:00:00',NULL),
(2,N'exam',1,'2026-10-21T12:00:00',NULL),
(2,N'example',1,'2026-10-21T12:00:00',NULL),
(2,N'excuse',1,'2026-10-21T12:00:00',NULL),
(2,N'exit',1,'2026-10-21T12:00:00',NULL),
(2,N'expect',1,'2026-10-21T12:00:00',NULL),
(2,N'eye',1,'2026-10-21T12:00:00',NULL),
(2,N'face',1,'2026-10-21T12:00:00',NULL),
(2,N'fact',1,'2026-10-21T12:00:00',NULL),
(2,N'fail',1,'2026-10-21T12:00:00',NULL),
(2,N'fair',1,'2026-10-21T12:00:00',NULL),
(2,N'fall',1,'2026-10-21T12:00:00',NULL),
(2,N'false',1,'2026-10-21T12:00:00',NULL),
(2,N'family',1,'2026-10-21T12:00:00',NULL),
(2,N'famous',1,'2026-10-21T12:00:00',NULL),
(2,N'far',1,'2026-10-21T12:00:00',NULL),
(2,N'farm',1,'2026-10-21T12:00:00',NULL),
(2,N'fast',1,'2026-10-21T12:00:00',NULL),
(2,N'fat',1,'2026-10-21T12:00:00',NULL),
(2,N'father',1,'2026-10-21T12:00:00',NULL),
(2,N'fault',1,'2026-10-21T12:00:00',NULL),
(2,N'fear',1,'2026-10-21T12:00:00',NULL),
(2,N'feed',1,'2026-10-21T12:00:00',NULL),
(2,N'feel',1,'2026-10-21T12:00:00',NULL),
(2,N'fence',1,'2026-10-21T12:00:00',NULL),
(2,N'few',1,'2026-10-21T12:00:00',NULL),
(2,N'field',1,'2026-10-21T12:00:00',NULL),
(2,N'fight',1,'2026-10-21T12:00:00',NULL),
(2,N'figure',1,'2026-10-21T12:00:00',NULL),
(2,N'fill',1,'2026-10-21T12:00:00',NULL),
(2,N'film',1,'2026-10-21T12:00:00',NULL),
(2,N'final',1,'2026-10-21T12:00:00',NULL),
(2,N'find',1,'2026-10-21T12:00:00',NULL),
(2,N'fine',1,'2026-10-21T12:00:00',NULL),
(2,N'finger',1,'2026-10-21T12:00:00',NULL),
(2,N'finish',1,'2026-10-21T12:00:00',NULL),
(2,N'fire',1,'2026-10-21T12:00:00',NULL),
(2,N'firm',1,'2026-10-21T12:00:00',NULL),
(2,N'fish',1,'2026-10-21T12:00:00',NULL),
(2,N'fit',1,'2026-10-21T12:00:00',NULL),
(2,N'five',1,'2026-10-21T12:00:00',NULL),
(2,N'flag',1,'2026-10-21T12:00:00',NULL),
(2,N'flat',1,'2026-10-21T12:00:00',NULL),
(2,N'flash',1,'2026-10-21T12:00:00',NULL),
(2,N'flesh',1,'2026-10-21T12:00:00',NULL),
(2,N'float',1,'2026-10-21T12:00:00',NULL),
(2,N'flood',1,'2026-10-21T12:00:00',NULL),
(2,N'floor',1,'2026-10-21T12:00:00',NULL),
(2,N'flour',1,'2026-10-21T12:00:00',NULL),
(2,N'flow',1,'2026-10-21T12:00:00',NULL),
(2,N'flower',1,'2026-10-21T12:00:00',NULL),
(2,N'fly',1,'2026-10-21T12:00:00',NULL),
(2,N'focus',1,'2026-10-21T12:00:00',NULL),
(2,N'fold',1,'2026-10-21T12:00:00',NULL),
(2,N'follow',1,'2026-10-21T12:00:00',NULL),
(2,N'food',1,'2026-10-21T12:00:00',NULL),
(2,N'foot',1,'2026-10-21T12:00:00',NULL),
(2,N'force',1,'2026-10-21T12:00:00',NULL),
(2,N'forest',1,'2026-10-21T12:00:00',NULL),
(2,N'forget',1,'2026-10-21T12:00:00',NULL),
(2,N'fork',1,'2026-10-21T12:00:00',NULL),
(2,N'form',1,'2026-10-21T12:00:00',NULL),
(2,N'fort',1,'2026-10-21T12:00:00',NULL),
(2,N'found',1,'2026-10-21T12:00:00',NULL),
(2,N'four',1,'2026-10-21T12:00:00',NULL),
(2,N'frame',1,'2026-10-21T12:00:00',NULL),
(2,N'free',1,'2026-10-21T12:00:00',NULL),
(2,N'fresh',1,'2026-10-21T12:00:00',NULL),
(2,N'friend',1,'2026-10-21T12:00:00',NULL),
(2,N'front',1,'2026-10-21T12:00:00',NULL),
(2,N'fruit',1,'2026-10-21T12:00:00',NULL),
(2,N'fuel',1,'2026-10-21T12:00:00',NULL),
(2,N'full',1,'2026-10-21T12:00:00',NULL),
(2,N'fun',1,'2026-10-21T12:00:00',NULL),
(2,N'funny',1,'2026-10-21T12:00:00',NULL),
(2,N'fur',1,'2026-10-21T12:00:00',NULL),
(2,N'gain',1,'2026-10-21T12:00:00',NULL),
(2,N'game',1,'2026-10-21T12:00:00',NULL),
(2,N'garden',1,'2026-10-21T12:00:00',NULL),
(2,N'gas',1,'2026-10-21T12:00:00',NULL),
(2,N'gate',1,'2026-10-21T12:00:00',NULL),
(2,N'gather',1,'2026-10-21T12:00:00',NULL),
(2,N'gave',1,'2026-10-21T12:00:00',NULL),
(2,N'gear',1,'2026-10-21T12:00:00',NULL),
(2,N'gift',1,'2026-10-21T12:00:00',NULL),
(2,N'girl',1,'2026-10-21T12:00:00',NULL),
(2,N'give',1,'2026-10-21T12:00:00',NULL),
(2,N'glad',1,'2026-10-21T12:00:00',NULL),
(2,N'glass',1,'2026-10-21T12:00:00',NULL),
(2,N'glove',1,'2026-10-21T12:00:00',NULL),
(2,N'goal',1,'2026-10-21T12:00:00',NULL),
(2,N'gold',1,'2026-10-21T12:00:00',NULL),
(2,N'good',1,'2026-10-21T12:00:00',NULL),
(2,N'grab',1,'2026-10-21T12:00:00',NULL),
(2,N'grade',1,'2026-10-21T12:00:00',NULL),
(2,N'grain',1,'2026-10-21T12:00:00',NULL),
(2,N'grand',1,'2026-10-21T12:00:00',NULL),
(2,N'grass',1,'2026-10-21T12:00:00',NULL),
(2,N'grave',1,'2026-10-21T12:00:00',NULL),
(2,N'gray',1,'2026-10-21T12:00:00',NULL),
(2,N'great',1,'2026-10-21T12:00:00',NULL),
(2,N'green',1,'2026-10-21T12:00:00',NULL),
(2,N'grew',1,'2026-10-21T12:00:00',NULL),
(2,N'grip',1,'2026-10-21T12:00:00',NULL),
(2,N'ground',1,'2026-10-21T12:00:00',NULL),
(2,N'group',1,'2026-10-21T12:00:00',NULL),
(2,N'grow',1,'2026-10-21T12:00:00',NULL),
(2,N'guard',1,'2026-10-21T12:00:00',NULL),
(2,N'guess',1,'2026-10-21T12:00:00',NULL),
(2,N'guest',1,'2026-10-21T12:00:00',NULL),
(2,N'guide',1,'2026-10-21T12:00:00',NULL),
(2,N'habit',1,'2026-10-21T12:00:00',NULL),
(2,N'hair',1,'2026-10-21T12:00:00',NULL),
(2,N'half',1,'2026-10-21T12:00:00',NULL),
(2,N'hall',1,'2026-10-21T12:00:00',NULL),
(2,N'hand',1,'2026-10-21T12:00:00',NULL),
(2,N'happy',1,'2026-10-21T12:00:00',NULL),
(2,N'hard',1,'2026-10-21T12:00:00',NULL),
(2,N'hat',1,'2026-10-21T12:00:00',NULL),
(2,N'have',1,'2026-10-21T12:00:00',NULL),
(2,N'head',1,'2026-10-21T12:00:00',NULL),
(2,N'heal',1,'2026-10-21T12:00:00',NULL),
(2,N'heap',1,'2026-10-21T12:00:00',NULL),
(2,N'hear',1,'2026-10-21T12:00:00',NULL),
(2,N'heart',1,'2026-10-21T12:00:00',NULL),
(2,N'heat',1,'2026-10-21T12:00:00',NULL),
(2,N'heavy',1,'2026-10-21T12:00:00',NULL),
(2,N'help',1,'2026-10-21T12:00:00',NULL),
(2,N'hero',1,'2026-10-21T12:00:00',NULL),
(2,N'hide',1,'2026-10-21T12:00:00',NULL),
(2,N'high',1,'2026-10-21T12:00:00',NULL),
(2,N'hill',1,'2026-10-21T12:00:00',NULL),
(2,N'hip',1,'2026-10-21T12:00:00',NULL),
(2,N'hire',1,'2026-10-21T12:00:00',NULL),
(2,N'hold',1,'2026-10-21T12:00:00',NULL),
(2,N'hole',1,'2026-10-21T12:00:00',NULL),
(2,N'holy',1,'2026-10-21T12:00:00',NULL),
(2,N'home',1,'2026-10-21T12:00:00',NULL),
(2,N'honey',1,'2026-10-21T12:00:00',NULL),
(2,N'hook',1,'2026-10-21T12:00:00',NULL),
(2,N'hope',1,'2026-10-21T12:00:00',NULL),
(2,N'horn',1,'2026-10-21T12:00:00',NULL),
(2,N'horse',1,'2026-10-21T12:00:00',NULL),
(2,N'hot',1,'2026-10-21T12:00:00',NULL),
(2,N'hour',1,'2026-10-21T12:00:00',NULL),
(2,N'house',1,'2026-10-21T12:00:00',NULL),
(2,N'huge',1,'2026-10-21T12:00:00',NULL),
(2,N'human',1,'2026-10-21T12:00:00',NULL),
(2,N'hunt',1,'2026-10-21T12:00:00',NULL),
(2,N'hurry',1,'2026-10-21T12:00:00',NULL),
(2,N'husband',1,'2026-10-21T12:00:00',NULL),
(2,N'ice',1,'2026-10-21T12:00:00',NULL),
(2,N'idea',1,'2026-10-21T12:00:00',NULL),
(2,N'idle',1,'2026-10-21T12:00:00',NULL),
(2,N'inch',1,'2026-10-21T12:00:00',NULL),
(2,N'inner',1,'2026-10-21T12:00:00',NULL),
(2,N'iron',1,'2026-10-21T12:00:00',NULL),
(2,N'island',1,'2026-10-21T12:00:00',NULL),
(2,N'item',1,'2026-10-21T12:00:00',NULL),
(2,N'jacket',1,'2026-10-21T12:00:00',NULL),
(2,N'jar',1,'2026-10-21T12:00:00',NULL),
(2,N'jeans',1,'2026-10-21T12:00:00',NULL),
(2,N'jewel',1,'2026-10-21T12:00:00',NULL),
(2,N'join',1,'2026-10-21T12:00:00',NULL),
(2,N'joke',1,'2026-10-21T12:00:00',NULL),
(2,N'juice',1,'2026-10-21T12:00:00',NULL),
(2,N'jump',1,'2026-10-21T12:00:00',NULL),
(2,N'jury',1,'2026-10-21T12:00:00',NULL),
(2,N'just',1,'2026-10-21T12:00:00',NULL),
(2,N'keep',1,'2026-10-21T12:00:00',NULL),
(2,N'key',1,'2026-10-21T12:00:00',NULL),
(2,N'kick',1,'2026-10-21T12:00:00',NULL),
(2,N'kid',1,'2026-10-21T12:00:00',NULL),
(2,N'kind',1,'2026-10-21T12:00:00',NULL),
(2,N'king',1,'2026-10-21T12:00:00',NULL),
(2,N'kiss',1,'2026-10-21T12:00:00',NULL),
(2,N'kit',1,'2026-10-21T12:00:00',NULL),
(2,N'kite',1,'2026-10-21T12:00:00',NULL),
(2,N'knee',1,'2026-10-21T12:00:00',NULL),
(2,N'knife',1,'2026-10-21T12:00:00',NULL),
(2,N'knock',1,'2026-10-21T12:00:00',NULL),
(2,N'know',1,'2026-10-21T12:00:00',NULL),
(2,N'lab',1,'2026-10-21T12:00:00',NULL),
(2,N'lady',1,'2026-10-21T12:00:00',NULL),
(2,N'lake',1,'2026-10-21T12:00:00',NULL),
(2,N'lamp',1,'2026-10-21T12:00:00',NULL),
(2,N'land',1,'2026-10-21T12:00:00',NULL),
(2,N'lap',1,'2026-10-21T12:00:00',NULL),
(2,N'large',1,'2026-10-21T12:00:00',NULL),
(2,N'last',1,'2026-10-21T12:00:00',NULL),
(2,N'late',1,'2026-10-21T12:00:00',NULL),
(2,N'laugh',1,'2026-10-21T12:00:00',NULL),
(2,N'lawn',1,'2026-10-21T12:00:00',NULL),
(2,N'lay',1,'2026-10-21T12:00:00',NULL),
(2,N'lead',1,'2026-10-21T12:00:00',NULL),
(2,N'leaf',1,'2026-10-21T12:00:00',NULL),
(2,N'lean',1,'2026-10-21T12:00:00',NULL),
(2,N'learn',1,'2026-10-21T12:00:00',NULL),
(2,N'leave',1,'2026-10-21T12:00:00',NULL),
(2,N'left',1,'2026-10-21T12:00:00',NULL),
(2,N'leg',1,'2026-10-21T12:00:00',NULL),
(2,N'lend',1,'2026-10-21T12:00:00',NULL),
(2,N'less',1,'2026-10-21T12:00:00',NULL),
(2,N'lesson',1,'2026-10-21T12:00:00',NULL),
(2,N'letter',1,'2026-10-21T12:00:00',NULL),
(2,N'level',1,'2026-10-21T12:00:00',NULL),
(2,N'lie',1,'2026-10-21T12:00:00',NULL),
(2,N'life',1,'2026-10-21T12:00:00',NULL),
(2,N'lift',1,'2026-10-21T12:00:00',NULL),
(2,N'light',1,'2026-10-21T12:00:00',NULL),
(2,N'like',1,'2026-10-21T12:00:00',NULL),
(2,N'lime',1,'2026-10-21T12:00:00',NULL),
(2,N'line',1,'2026-10-21T12:00:00',NULL),
(2,N'lion',1,'2026-10-21T12:00:00',NULL),
(2,N'lip',1,'2026-10-21T12:00:00',NULL),
(2,N'list',1,'2026-10-21T12:00:00',NULL),
(2,N'listen',1,'2026-10-21T12:00:00',NULL),
(2,N'little',1,'2026-10-21T12:00:00',NULL),
(2,N'live',1,'2026-10-21T12:00:00',NULL),
(2,N'load',1,'2026-10-21T12:00:00',NULL),
(2,N'loan',1,'2026-10-21T12:00:00',NULL),
(2,N'local',1,'2026-10-21T12:00:00',NULL),
(2,N'lock',1,'2026-10-21T12:00:00',NULL),
(2,N'long',1,'2026-10-21T12:00:00',NULL),
(2,N'look',1,'2026-10-21T12:00:00',NULL),
(2,N'loop',1,'2026-10-21T12:00:00',NULL),
(2,N'loose',1,'2026-10-21T12:00:00',NULL),
(2,N'lord',1,'2026-10-21T12:00:00',NULL),
(2,N'lose',1,'2026-10-21T12:00:00',NULL),
(2,N'loud',1,'2026-10-21T12:00:00',NULL),
(2,N'love',1,'2026-10-21T12:00:00',NULL),
(2,N'low',1,'2026-10-21T12:00:00',NULL),
(2,N'luck',1,'2026-10-21T12:00:00',NULL),
(2,N'lump',1,'2026-10-21T12:00:00',NULL),
(2,N'lunch',1,'2026-10-21T12:00:00',NULL),
(2,N'lung',1,'2026-10-21T12:00:00',NULL),
(2,N'machine',1,'2026-10-21T12:00:00',NULL),
(2,N'mad',1,'2026-10-21T12:00:00',NULL),
(2,N'magic',1,'2026-10-21T12:00:00',NULL),
(2,N'mail',1,'2026-10-21T12:00:00',NULL),
(2,N'main',1,'2026-10-21T12:00:00',NULL),
(2,N'make',1,'2026-10-21T12:00:00',NULL),
(2,N'male',1,'2026-10-21T12:00:00',NULL),
(2,N'mall',1,'2026-10-21T12:00:00',NULL),
(2,N'many',1,'2026-10-21T12:00:00',NULL),
(2,N'map',1,'2026-10-21T12:00:00',NULL),
(2,N'march',1,'2026-10-21T12:00:00',NULL),
(2,N'mark',1,'2026-10-21T12:00:00',NULL),
(2,N'market',1,'2026-10-21T12:00:00',NULL),
(2,N'mask',1,'2026-10-21T12:00:00',NULL),
(2,N'mass',1,'2026-10-21T12:00:00',NULL),
(2,N'master',1,'2026-10-21T12:00:00',NULL),
(2,N'match',1,'2026-10-21T12:00:00',NULL),
(2,N'mate',1,'2026-10-21T12:00:00',NULL),
(2,N'math',1,'2026-10-21T12:00:00',NULL),
(2,N'meal',1,'2026-10-21T12:00:00',NULL),
(2,N'meat',1,'2026-10-21T12:00:00',NULL),
(2,N'medal',1,'2026-10-21T12:00:00',NULL),
(2,N'meet',1,'2026-10-21T12:00:00',NULL),
(2,N'melt',1,'2026-10-21T12:00:00',NULL),
(2,N'member',1,'2026-10-21T12:00:00',NULL),
(2,N'memory',1,'2026-10-21T12:00:00',NULL),
(2,N'mental',1,'2026-10-21T12:00:00',NULL),
(2,N'menu',1,'2026-10-21T12:00:00',NULL),
(2,N'metal',1,'2026-10-21T12:00:00',NULL),
(2,N'method',1,'2026-10-21T12:00:00',NULL),
(2,N'middle',1,'2026-10-21T12:00:00',NULL),
(2,N'milk',1,'2026-10-21T12:00:00',NULL),
(2,N'mind',1,'2026-10-21T12:00:00',NULL),
(2,N'mine',1,'2026-10-21T12:00:00',NULL),
(2,N'mint',1,'2026-10-21T12:00:00',NULL),
(2,N'minute',1,'2026-10-21T12:00:00',NULL),
(2,N'mirror',1,'2026-10-21T12:00:00',NULL),
(2,N'miss',1,'2026-10-21T12:00:00',NULL),
(2,N'mix',1,'2026-10-21T12:00:00',NULL),
(2,N'model',1,'2026-10-21T12:00:00',NULL),
(2,N'modern',1,'2026-10-21T12:00:00',NULL),
(2,N'moment',1,'2026-10-21T12:00:00',NULL),
(2,N'money',1,'2026-10-21T12:00:00',NULL),
(2,N'monkey',1,'2026-10-21T12:00:00',NULL),
(2,N'month',1,'2026-10-21T12:00:00',NULL),
(2,N'mood',1,'2026-10-21T12:00:00',NULL),
(2,N'moon',1,'2026-10-21T12:00:00',NULL),
(2,N'moral',1,'2026-10-21T12:00:00',NULL),
(2,N'more',1,'2026-10-21T12:00:00',NULL),
(2,N'morning',1,'2026-10-21T12:00:00',NULL),
(2,N'most',1,'2026-10-21T12:00:00',NULL),
(2,N'mother',1,'2026-10-21T12:00:00',NULL),
(2,N'motor',1,'2026-10-21T12:00:00',NULL),
(2,N'mountain',1,'2026-10-21T12:00:00',NULL),
(2,N'mouse',1,'2026-10-21T12:00:00',NULL);
INSERT INTO [TextItems] ([CategoryId],[Content],[IsPublished],[CreatedAt],[Source]) VALUES
(2,N'mouth',1,'2026-10-21T12:00:00',NULL),
(2,N'move',1,'2026-10-21T12:00:00',NULL),
(2,N'movie',1,'2026-10-21T12:00:00',NULL),
(2,N'much',1,'2026-10-21T12:00:00',NULL),
(2,N'mud',1,'2026-10-21T12:00:00',NULL),
(2,N'music',1,'2026-10-21T12:00:00',NULL),
(2,N'must',1,'2026-10-21T12:00:00',NULL),
(2,N'nail',1,'2026-10-21T12:00:00',NULL),
(2,N'name',1,'2026-10-21T12:00:00',NULL),
(2,N'narrow',1,'2026-10-21T12:00:00',NULL),
(2,N'nation',1,'2026-10-21T12:00:00',NULL),
(2,N'natural',1,'2026-10-21T12:00:00',NULL),
(2,N'near',1,'2026-10-21T12:00:00',NULL),
(2,N'neck',1,'2026-10-21T12:00:00',NULL),
(2,N'need',1,'2026-10-21T12:00:00',NULL),
(2,N'needle',1,'2026-10-21T12:00:00',NULL),
(2,N'nerve',1,'2026-10-21T12:00:00',NULL),
(2,N'nest',1,'2026-10-21T12:00:00',NULL),
(2,N'net',1,'2026-10-21T12:00:00',NULL),
(2,N'never',1,'2026-10-21T12:00:00',NULL),
(2,N'news',1,'2026-10-21T12:00:00',NULL),
(2,N'next',1,'2026-10-21T12:00:00',NULL),
(2,N'nice',1,'2026-10-21T12:00:00',NULL),
(2,N'night',1,'2026-10-21T12:00:00',NULL),
(2,N'nine',1,'2026-10-21T12:00:00',NULL),
(2,N'noble',1,'2026-10-21T12:00:00',NULL),
(2,N'noise',1,'2026-10-21T12:00:00',NULL),
(2,N'none',1,'2026-10-21T12:00:00',NULL),
(2,N'noon',1,'2026-10-21T12:00:00',NULL),
(2,N'nose',1,'2026-10-21T12:00:00',NULL),
(2,N'note',1,'2026-10-21T12:00:00',NULL),
(2,N'nothing',1,'2026-10-21T12:00:00',NULL),
(2,N'notice',1,'2026-10-21T12:00:00',NULL),
(2,N'novel',1,'2026-10-21T12:00:00',NULL),
(2,N'number',1,'2026-10-21T12:00:00',NULL),
(2,N'nurse',1,'2026-10-21T12:00:00',NULL),
(2,N'nut',1,'2026-10-21T12:00:00',NULL),
(2,N'oak',1,'2026-10-21T12:00:00',NULL),
(2,N'oat',1,'2026-10-21T12:00:00',NULL),
(2,N'ocean',1,'2026-10-21T12:00:00',NULL),
(2,N'offer',1,'2026-10-21T12:00:00',NULL),
(2,N'office',1,'2026-10-21T12:00:00',NULL),
(2,N'often',1,'2026-10-21T12:00:00',NULL),
(2,N'oil',1,'2026-10-21T12:00:00',NULL),
(2,N'old',1,'2026-10-21T12:00:00',NULL),
(2,N'olive',1,'2026-10-21T12:00:00',NULL),
(2,N'once',1,'2026-10-21T12:00:00',NULL),
(2,N'one',1,'2026-10-21T12:00:00',NULL),
(2,N'onion',1,'2026-10-21T12:00:00',NULL),
(2,N'open',1,'2026-10-21T12:00:00',NULL),
(2,N'order',1,'2026-10-21T12:00:00',NULL),
(2,N'other',1,'2026-10-21T12:00:00',NULL),
(2,N'ounce',1,'2026-10-21T12:00:00',NULL),
(2,N'outer',1,'2026-10-21T12:00:00',NULL),
(2,N'oven',1,'2026-10-21T12:00:00',NULL),
(2,N'over',1,'2026-10-21T12:00:00',NULL),
(2,N'owl',1,'2026-10-21T12:00:00',NULL),
(2,N'own',1,'2026-10-21T12:00:00',NULL),
(2,N'pace',1,'2026-10-21T12:00:00',NULL),
(2,N'pack',1,'2026-10-21T12:00:00',NULL),
(2,N'page',1,'2026-10-21T12:00:00',NULL),
(2,N'pain',1,'2026-10-21T12:00:00',NULL),
(2,N'paint',1,'2026-10-21T12:00:00',NULL),
(2,N'pair',1,'2026-10-21T12:00:00',NULL),
(2,N'pale',1,'2026-10-21T12:00:00',NULL),
(2,N'palm',1,'2026-10-21T12:00:00',NULL),
(2,N'pan',1,'2026-10-21T12:00:00',NULL),
(2,N'paper',1,'2026-10-21T12:00:00',NULL),
(2,N'parent',1,'2026-10-21T12:00:00',NULL),
(2,N'park',1,'2026-10-21T12:00:00',NULL),
(2,N'part',1,'2026-10-21T12:00:00',NULL),
(2,N'party',1,'2026-10-21T12:00:00',NULL),
(2,N'pass',1,'2026-10-21T12:00:00',NULL),
(2,N'past',1,'2026-10-21T12:00:00',NULL),
(2,N'paste',1,'2026-10-21T12:00:00',NULL),
(2,N'path',1,'2026-10-21T12:00:00',NULL),
(2,N'pause',1,'2026-10-21T12:00:00',NULL),
(2,N'pay',1,'2026-10-21T12:00:00',NULL),
(2,N'peace',1,'2026-10-21T12:00:00',NULL),
(2,N'peach',1,'2026-10-21T12:00:00',NULL),
(2,N'pear',1,'2026-10-21T12:00:00',NULL),
(2,N'pen',1,'2026-10-21T12:00:00',NULL),
(2,N'people',1,'2026-10-21T12:00:00',NULL),
(2,N'pepper',1,'2026-10-21T12:00:00',NULL),
(2,N'period',1,'2026-10-21T12:00:00',NULL),
(2,N'permit',1,'2026-10-21T12:00:00',NULL),
(2,N'person',1,'2026-10-21T12:00:00',NULL),
(2,N'phone',1,'2026-10-21T12:00:00',NULL),
(2,N'photo',1,'2026-10-21T12:00:00',NULL),
(2,N'pick',1,'2026-10-21T12:00:00',NULL),
(2,N'piece',1,'2026-10-21T12:00:00',NULL),
(2,N'pig',1,'2026-10-21T12:00:00',NULL),
(2,N'pile',1,'2026-10-21T12:00:00',NULL),
(2,N'pill',1,'2026-10-21T12:00:00',NULL),
(2,N'pilot',1,'2026-10-21T12:00:00',NULL),
(2,N'pin',1,'2026-10-21T12:00:00',NULL),
(2,N'pink',1,'2026-10-21T12:00:00',NULL),
(2,N'pipe',1,'2026-10-21T12:00:00',NULL),
(2,N'pit',1,'2026-10-21T12:00:00',NULL),
(2,N'place',1,'2026-10-21T12:00:00',NULL),
(2,N'plain',1,'2026-10-21T12:00:00',NULL),
(2,N'plan',1,'2026-10-21T12:00:00',NULL),
(2,N'plant',1,'2026-10-21T12:00:00',NULL),
(2,N'plate',1,'2026-10-21T12:00:00',NULL),
(2,N'play',1,'2026-10-21T12:00:00',NULL),
(2,N'plenty',1,'2026-10-21T12:00:00',NULL),
(2,N'plot',1,'2026-10-21T12:00:00',NULL),
(2,N'plus',1,'2026-10-21T12:00:00',NULL),
(2,N'pocket',1,'2026-10-21T12:00:00',NULL),
(2,N'poem',1,'2026-10-21T12:00:00',NULL),
(2,N'point',1,'2026-10-21T12:00:00',NULL),
(2,N'pole',1,'2026-10-21T12:00:00',NULL),
(2,N'police',1,'2026-10-21T12:00:00',NULL),
(2,N'pond',1,'2026-10-21T12:00:00',NULL),
(2,N'pool',1,'2026-10-21T12:00:00',NULL),
(2,N'poor',1,'2026-10-21T12:00:00',NULL),
(2,N'pop',1,'2026-10-21T12:00:00',NULL),
(2,N'port',1,'2026-10-21T12:00:00',NULL),
(2,N'pose',1,'2026-10-21T12:00:00',NULL),
(2,N'post',1,'2026-10-21T12:00:00',NULL),
(2,N'pot',1,'2026-10-21T12:00:00',NULL),
(2,N'pour',1,'2026-10-21T12:00:00',NULL),
(2,N'power',1,'2026-10-21T12:00:00',NULL),
(2,N'press',1,'2026-10-21T12:00:00',NULL),
(2,N'price',1,'2026-10-21T12:00:00',NULL),
(2,N'pride',1,'2026-10-21T12:00:00',NULL),
(2,N'prince',1,'2026-10-21T12:00:00',NULL),
(2,N'print',1,'2026-10-21T12:00:00',NULL),
(2,N'prize',1,'2026-10-21T12:00:00',NULL),
(2,N'proof',1,'2026-10-21T12:00:00',NULL),
(2,N'proud',1,'2026-10-21T12:00:00',NULL),
(2,N'prove',1,'2026-10-21T12:00:00',NULL),
(2,N'pull',1,'2026-10-21T12:00:00',NULL),
(2,N'pump',1,'2026-10-21T12:00:00',NULL),
(2,N'punch',1,'2026-10-21T12:00:00',NULL),
(2,N'pupil',1,'2026-10-21T12:00:00',NULL),
(2,N'pure',1,'2026-10-21T12:00:00',NULL),
(2,N'push',1,'2026-10-21T12:00:00',NULL),
(2,N'quick',1,'2026-10-21T12:00:00',NULL),
(2,N'quiet',1,'2026-10-21T12:00:00',NULL),
(2,N'quilt',1,'2026-10-21T12:00:00',NULL),
(2,N'quit',1,'2026-10-21T12:00:00',NULL),
(2,N'quite',1,'2026-10-21T12:00:00',NULL),
(2,N'race',1,'2026-10-21T12:00:00',NULL),
(2,N'rail',1,'2026-10-21T12:00:00',NULL),
(2,N'rain',1,'2026-10-21T12:00:00',NULL),
(2,N'raise',1,'2026-10-21T12:00:00',NULL),
(2,N'range',1,'2026-10-21T12:00:00',NULL),
(2,N'rapid',1,'2026-10-21T12:00:00',NULL),
(2,N'rare',1,'2026-10-21T12:00:00',NULL),
(2,N'rate',1,'2026-10-21T12:00:00',NULL),
(2,N'raw',1,'2026-10-21T12:00:00',NULL),
(2,N'reach',1,'2026-10-21T12:00:00',NULL),
(2,N'read',1,'2026-10-21T12:00:00',NULL),
(2,N'ready',1,'2026-10-21T12:00:00',NULL),
(2,N'real',1,'2026-10-21T12:00:00',NULL),
(2,N'record',1,'2026-10-21T12:00:00',NULL),
(2,N'red',1,'2026-10-21T12:00:00',NULL),
(2,N'reed',1,'2026-10-21T12:00:00',NULL),
(2,N'rest',1,'2026-10-21T12:00:00',NULL),
(2,N'rice',1,'2026-10-21T12:00:00',NULL),
(2,N'rich',1,'2026-10-21T12:00:00',NULL),
(2,N'ride',1,'2026-10-21T12:00:00',NULL),
(2,N'ring',1,'2026-10-21T12:00:00',NULL),
(2,N'rise',1,'2026-10-21T12:00:00',NULL),
(2,N'risk',1,'2026-10-21T12:00:00',NULL),
(2,N'river',1,'2026-10-21T12:00:00',NULL),
(2,N'road',1,'2026-10-21T12:00:00',NULL),
(2,N'rock',1,'2026-10-21T12:00:00',NULL),
(2,N'rod',1,'2026-10-21T12:00:00',NULL),
(2,N'roll',1,'2026-10-21T12:00:00',NULL),
(2,N'roof',1,'2026-10-21T12:00:00',NULL),
(2,N'room',1,'2026-10-21T12:00:00',NULL),
(2,N'root',1,'2026-10-21T12:00:00',NULL),
(2,N'rope',1,'2026-10-21T12:00:00',NULL),
(2,N'rose',1,'2026-10-21T12:00:00',NULL),
(2,N'rough',1,'2026-10-21T12:00:00',NULL),
(2,N'round',1,'2026-10-21T12:00:00',NULL),
(2,N'route',1,'2026-10-21T12:00:00',NULL),
(2,N'row',1,'2026-10-21T12:00:00',NULL),
(2,N'royal',1,'2026-10-21T12:00:00',NULL),
(2,N'rub',1,'2026-10-21T12:00:00',NULL),
(2,N'rude',1,'2026-10-21T12:00:00',NULL),
(2,N'rule',1,'2026-10-21T12:00:00',NULL),
(2,N'run',1,'2026-10-21T12:00:00',NULL),
(2,N'rush',1,'2026-10-21T12:00:00',NULL),
(2,N'rust',1,'2026-10-21T12:00:00',NULL),
(2,N'sack',1,'2026-10-21T12:00:00',NULL),
(2,N'safe',1,'2026-10-21T12:00:00',NULL),
(2,N'sail',1,'2026-10-21T12:00:00',NULL),
(2,N'salad',1,'2026-10-21T12:00:00',NULL),
(2,N'salt',1,'2026-10-21T12:00:00',NULL),
(2,N'same',1,'2026-10-21T12:00:00',NULL),
(2,N'sand',1,'2026-10-21T12:00:00',NULL),
(2,N'save',1,'2026-10-21T12:00:00',NULL),
(2,N'say',1,'2026-10-21T12:00:00',NULL),
(2,N'scale',1,'2026-10-21T12:00:00',NULL),
(2,N'scene',1,'2026-10-21T12:00:00',NULL),
(2,N'school',1,'2026-10-21T12:00:00',NULL),
(2,N'score',1,'2026-10-21T12:00:00',NULL),
(2,N'sea',1,'2026-10-21T12:00:00',NULL),
(2,N'seat',1,'2026-10-21T12:00:00',NULL),
(2,N'second',1,'2026-10-21T12:00:00',NULL),
(2,N'secret',1,'2026-10-21T12:00:00',NULL),
(2,N'seed',1,'2026-10-21T12:00:00',NULL),
(2,N'seem',1,'2026-10-21T12:00:00',NULL),
(2,N'sell',1,'2026-10-21T12:00:00',NULL),
(2,N'send',1,'2026-10-21T12:00:00',NULL),
(2,N'sense',1,'2026-10-21T12:00:00',NULL),
(2,N'serve',1,'2026-10-21T12:00:00',NULL),
(2,N'set',1,'2026-10-21T12:00:00',NULL),
(2,N'seven',1,'2026-10-21T12:00:00',NULL),
(2,N'shade',1,'2026-10-21T12:00:00',NULL),
(2,N'shadow',1,'2026-10-21T12:00:00',NULL),
(2,N'shake',1,'2026-10-21T12:00:00',NULL),
(2,N'shape',1,'2026-10-21T12:00:00',NULL),
(2,N'share',1,'2026-10-21T12:00:00',NULL),
(2,N'sharp',1,'2026-10-21T12:00:00',NULL),
(2,N'shed',1,'2026-10-21T12:00:00',NULL),
(2,N'sheep',1,'2026-10-21T12:00:00',NULL),
(2,N'sheet',1,'2026-10-21T12:00:00',NULL),
(2,N'shelf',1,'2026-10-21T12:00:00',NULL),
(2,N'shell',1,'2026-10-21T12:00:00',NULL),
(2,N'shield',1,'2026-10-21T12:00:00',NULL),
(2,N'shift',1,'2026-10-21T12:00:00',NULL),
(2,N'shine',1,'2026-10-21T12:00:00',NULL),
(2,N'ship',1,'2026-10-21T12:00:00',NULL),
(2,N'shirt',1,'2026-10-21T12:00:00',NULL),
(2,N'shock',1,'2026-10-21T12:00:00',NULL),
(2,N'shoe',1,'2026-10-21T12:00:00',NULL),
(2,N'shoot',1,'2026-10-21T12:00:00',NULL),
(2,N'shop',1,'2026-10-21T12:00:00',NULL),
(2,N'shore',1,'2026-10-21T12:00:00',NULL),
(2,N'short',1,'2026-10-21T12:00:00',NULL),
(2,N'shot',1,'2026-10-21T12:00:00',NULL),
(2,N'shout',1,'2026-10-21T12:00:00',NULL),
(2,N'show',1,'2026-10-21T12:00:00',NULL),
(2,N'shut',1,'2026-10-21T12:00:00',NULL),
(2,N'sick',1,'2026-10-21T12:00:00',NULL),
(2,N'side',1,'2026-10-21T12:00:00',NULL),
(2,N'sight',1,'2026-10-21T12:00:00',NULL),
(2,N'sign',1,'2026-10-21T12:00:00',NULL),
(2,N'silk',1,'2026-10-21T12:00:00',NULL),
(2,N'silver',1,'2026-10-21T12:00:00',NULL),
(2,N'simple',1,'2026-10-21T12:00:00',NULL),
(2,N'sing',1,'2026-10-21T12:00:00',NULL),
(2,N'sink',1,'2026-10-21T12:00:00',NULL),
(2,N'sir',1,'2026-10-21T12:00:00',NULL),
(2,N'sister',1,'2026-10-21T12:00:00',NULL),
(2,N'sit',1,'2026-10-21T12:00:00',NULL),
(2,N'six',1,'2026-10-21T12:00:00',NULL),
(2,N'size',1,'2026-10-21T12:00:00',NULL),
(2,N'skin',1,'2026-10-21T12:00:00',NULL),
(2,N'skip',1,'2026-10-21T12:00:00',NULL),
(2,N'sky',1,'2026-10-21T12:00:00',NULL),
(2,N'slab',1,'2026-10-21T12:00:00',NULL),
(2,N'sleep',1,'2026-10-21T12:00:00',NULL),
(2,N'slice',1,'2026-10-21T12:00:00',NULL),
(2,N'slide',1,'2026-10-21T12:00:00',NULL),
(2,N'slip',1,'2026-10-21T12:00:00',NULL),
(2,N'slow',1,'2026-10-21T12:00:00',NULL),
(2,N'small',1,'2026-10-21T12:00:00',NULL),
(2,N'smart',1,'2026-10-21T12:00:00',NULL),
(2,N'smell',1,'2026-10-21T12:00:00',NULL),
(2,N'smile',1,'2026-10-21T12:00:00',NULL),
(2,N'smoke',1,'2026-10-21T12:00:00',NULL),
(2,N'snake',1,'2026-10-21T12:00:00',NULL),
(2,N'snow',1,'2026-10-21T12:00:00',NULL),
(2,N'soap',1,'2026-10-21T12:00:00',NULL),
(2,N'social',1,'2026-10-21T12:00:00',NULL),
(2,N'sock',1,'2026-10-21T12:00:00',NULL),
(2,N'soft',1,'2026-10-21T12:00:00',NULL),
(2,N'soil',1,'2026-10-21T12:00:00',NULL),
(2,N'soldier',1,'2026-10-21T12:00:00',NULL),
(2,N'some',1,'2026-10-21T12:00:00',NULL),
(2,N'son',1,'2026-10-21T12:00:00',NULL),
(2,N'song',1,'2026-10-21T12:00:00',NULL),
(2,N'soon',1,'2026-10-21T12:00:00',NULL),
(2,N'sort',1,'2026-10-21T12:00:00',NULL),
(2,N'soul',1,'2026-10-21T12:00:00',NULL),
(2,N'sound',1,'2026-10-21T12:00:00',NULL),
(2,N'soup',1,'2026-10-21T12:00:00',NULL),
(2,N'south',1,'2026-10-21T12:00:00',NULL),
(2,N'space',1,'2026-10-21T12:00:00',NULL),
(2,N'spare',1,'2026-10-21T12:00:00',NULL),
(2,N'speak',1,'2026-10-21T12:00:00',NULL),
(2,N'spear',1,'2026-10-21T12:00:00',NULL),
(2,N'speed',1,'2026-10-21T12:00:00',NULL),
(2,N'spell',1,'2026-10-21T12:00:00',NULL),
(2,N'spend',1,'2026-10-21T12:00:00',NULL),
(2,N'spill',1,'2026-10-21T12:00:00',NULL),
(2,N'spin',1,'2026-10-21T12:00:00',NULL),
(2,N'spirit',1,'2026-10-21T12:00:00',NULL),
(2,N'split',1,'2026-10-21T12:00:00',NULL),
(2,N'spoil',1,'2026-10-21T12:00:00',NULL),
(2,N'spoon',1,'2026-10-21T12:00:00',NULL),
(2,N'sport',1,'2026-10-21T12:00:00',NULL),
(2,N'spot',1,'2026-10-21T12:00:00',NULL),
(2,N'spray',1,'2026-10-21T12:00:00',NULL),
(2,N'spread',1,'2026-10-21T12:00:00',NULL),
(2,N'spring',1,'2026-10-21T12:00:00',NULL),
(2,N'square',1,'2026-10-21T12:00:00',NULL),
(2,N'stab',1,'2026-10-21T12:00:00',NULL),
(2,N'stack',1,'2026-10-21T12:00:00',NULL),
(2,N'staff',1,'2026-10-21T12:00:00',NULL),
(2,N'stage',1,'2026-10-21T12:00:00',NULL),
(2,N'stair',1,'2026-10-21T12:00:00',NULL),
(2,N'stamp',1,'2026-10-21T12:00:00',NULL),
(2,N'stand',1,'2026-10-21T12:00:00',NULL),
(2,N'star',1,'2026-10-21T12:00:00',NULL),
(2,N'stare',1,'2026-10-21T12:00:00',NULL),
(2,N'start',1,'2026-10-21T12:00:00',NULL),
(2,N'state',1,'2026-10-21T12:00:00',NULL),
(2,N'stay',1,'2026-10-21T12:00:00',NULL),
(2,N'steak',1,'2026-10-21T12:00:00',NULL),
(2,N'steal',1,'2026-10-21T12:00:00',NULL),
(2,N'steam',1,'2026-10-21T12:00:00',NULL),
(2,N'steel',1,'2026-10-21T12:00:00',NULL),
(2,N'step',1,'2026-10-21T12:00:00',NULL),
(2,N'stick',1,'2026-10-21T12:00:00',NULL),
(2,N'still',1,'2026-10-21T12:00:00',NULL),
(2,N'stock',1,'2026-10-21T12:00:00',NULL),
(2,N'stone',1,'2026-10-21T12:00:00',NULL),
(2,N'stool',1,'2026-10-21T12:00:00',NULL),
(2,N'stop',1,'2026-10-21T12:00:00',NULL),
(2,N'store',1,'2026-10-21T12:00:00',NULL),
(2,N'storm',1,'2026-10-21T12:00:00',NULL),
(2,N'story',1,'2026-10-21T12:00:00',NULL),
(2,N'stove',1,'2026-10-21T12:00:00',NULL),
(2,N'straight',1,'2026-10-21T12:00:00',NULL),
(2,N'strange',1,'2026-10-21T12:00:00',NULL),
(2,N'straw',1,'2026-10-21T12:00:00',NULL),
(2,N'stream',1,'2026-10-21T12:00:00',NULL),
(2,N'street',1,'2026-10-21T12:00:00',NULL),
(2,N'stress',1,'2026-10-21T12:00:00',NULL),
(2,N'stretch',1,'2026-10-21T12:00:00',NULL),
(2,N'strike',1,'2026-10-21T12:00:00',NULL),
(2,N'string',1,'2026-10-21T12:00:00',NULL),
(2,N'strip',1,'2026-10-21T12:00:00',NULL),
(2,N'stroke',1,'2026-10-21T12:00:00',NULL),
(2,N'strong',1,'2026-10-21T12:00:00',NULL),
(2,N'study',1,'2026-10-21T12:00:00',NULL),
(2,N'stuff',1,'2026-10-21T12:00:00',NULL),
(2,N'style',1,'2026-10-21T12:00:00',NULL),
(2,N'sugar',1,'2026-10-21T12:00:00',NULL),
(2,N'suit',1,'2026-10-21T12:00:00',NULL),
(2,N'summer',1,'2026-10-21T12:00:00',NULL),
(2,N'sun',1,'2026-10-21T12:00:00',NULL),
(2,N'super',1,'2026-10-21T12:00:00',NULL),
(2,N'sure',1,'2026-10-21T12:00:00',NULL),
(2,N'surf',1,'2026-10-21T12:00:00',NULL),
(2,N'swallow',1,'2026-10-21T12:00:00',NULL),
(2,N'swamp',1,'2026-10-21T12:00:00',NULL),
(2,N'swear',1,'2026-10-21T12:00:00',NULL),
(2,N'sweat',1,'2026-10-21T12:00:00',NULL),
(2,N'sweep',1,'2026-10-21T12:00:00',NULL),
(2,N'sweet',1,'2026-10-21T12:00:00',NULL),
(2,N'swim',1,'2026-10-21T12:00:00',NULL),
(2,N'swing',1,'2026-10-21T12:00:00',NULL),
(2,N'switch',1,'2026-10-21T12:00:00',NULL),
(2,N'sword',1,'2026-10-21T12:00:00',NULL),
(2,N'table',1,'2026-10-21T12:00:00',NULL),
(2,N'tail',1,'2026-10-21T12:00:00',NULL),
(2,N'take',1,'2026-10-21T12:00:00',NULL),
(2,N'tale',1,'2026-10-21T12:00:00',NULL),
(2,N'talk',1,'2026-10-21T12:00:00',NULL),
(2,N'tall',1,'2026-10-21T12:00:00',NULL),
(2,N'tank',1,'2026-10-21T12:00:00',NULL),
(2,N'tap',1,'2026-10-21T12:00:00',NULL),
(2,N'tape',1,'2026-10-21T12:00:00',NULL),
(2,N'target',1,'2026-10-21T12:00:00',NULL),
(2,N'task',1,'2026-10-21T12:00:00',NULL),
(2,N'taste',1,'2026-10-21T12:00:00',NULL),
(2,N'tea',1,'2026-10-21T12:00:00',NULL),
(2,N'teach',1,'2026-10-21T12:00:00',NULL),
(2,N'team',1,'2026-10-21T12:00:00',NULL),
(2,N'tear',1,'2026-10-21T12:00:00',NULL),
(2,N'tell',1,'2026-10-21T12:00:00',NULL),
(2,N'ten',1,'2026-10-21T12:00:00',NULL),
(2,N'tent',1,'2026-10-21T12:00:00',NULL),
(2,N'term',1,'2026-10-21T12:00:00',NULL),
(2,N'test',1,'2026-10-21T12:00:00',NULL),
(2,N'text',1,'2026-10-21T12:00:00',NULL),
(2,N'than',1,'2026-10-21T12:00:00',NULL),
(2,N'thank',1,'2026-10-21T12:00:00',NULL),
(2,N'that',1,'2026-10-21T12:00:00',NULL),
(2,N'thick',1,'2026-10-21T12:00:00',NULL),
(2,N'thin',1,'2026-10-21T12:00:00',NULL),
(2,N'thing',1,'2026-10-21T12:00:00',NULL),
(2,N'think',1,'2026-10-21T12:00:00',NULL),
(2,N'third',1,'2026-10-21T12:00:00',NULL),
(2,N'thirty',1,'2026-10-21T12:00:00',NULL),
(2,N'this',1,'2026-10-21T12:00:00',NULL),
(2,N'thorn',1,'2026-10-21T12:00:00',NULL),
(2,N'those',1,'2026-10-21T12:00:00',NULL),
(2,N'three',1,'2026-10-21T12:00:00',NULL),
(2,N'throat',1,'2026-10-21T12:00:00',NULL),
(2,N'throw',1,'2026-10-21T12:00:00',NULL),
(2,N'thumb',1,'2026-10-21T12:00:00',NULL),
(2,N'tide',1,'2026-10-21T12:00:00',NULL),
(2,N'tie',1,'2026-10-21T12:00:00',NULL),
(2,N'tiger',1,'2026-10-21T12:00:00',NULL),
(2,N'tight',1,'2026-10-21T12:00:00',NULL),
(2,N'tile',1,'2026-10-21T12:00:00',NULL),
(2,N'till',1,'2026-10-21T12:00:00',NULL),
(2,N'timber',1,'2026-10-21T12:00:00',NULL),
(2,N'tin',1,'2026-10-21T12:00:00',NULL),
(2,N'tiny',1,'2026-10-21T12:00:00',NULL),
(2,N'tip',1,'2026-10-21T12:00:00',NULL),
(2,N'tire',1,'2026-10-21T12:00:00',NULL),
(2,N'title',1,'2026-10-21T12:00:00',NULL),
(2,N'toast',1,'2026-10-21T12:00:00',NULL),
(2,N'today',1,'2026-10-21T12:00:00',NULL),
(2,N'toe',1,'2026-10-21T12:00:00',NULL),
(2,N'together',1,'2026-10-21T12:00:00',NULL),
(2,N'toilet',1,'2026-10-21T12:00:00',NULL),
(2,N'told',1,'2026-10-21T12:00:00',NULL),
(2,N'tomb',1,'2026-10-21T12:00:00',NULL),
(2,N'tone',1,'2026-10-21T12:00:00',NULL),
(2,N'tongue',1,'2026-10-21T12:00:00',NULL),
(2,N'tool',1,'2026-10-21T12:00:00',NULL),
(2,N'tooth',1,'2026-10-21T12:00:00',NULL),
(2,N'top',1,'2026-10-21T12:00:00',NULL),
(2,N'torch',1,'2026-10-21T12:00:00',NULL),
(2,N'total',1,'2026-10-21T12:00:00',NULL),
(2,N'touch',1,'2026-10-21T12:00:00',NULL),
(2,N'tough',1,'2026-10-21T12:00:00',NULL),
(2,N'tour',1,'2026-10-21T12:00:00',NULL),
(2,N'towel',1,'2026-10-21T12:00:00',NULL),
(2,N'tower',1,'2026-10-21T12:00:00',NULL),
(2,N'town',1,'2026-10-21T12:00:00',NULL),
(2,N'toy',1,'2026-10-21T12:00:00',NULL),
(2,N'trace',1,'2026-10-21T12:00:00',NULL),
(2,N'track',1,'2026-10-21T12:00:00',NULL),
(2,N'trade',1,'2026-10-21T12:00:00',NULL),
(2,N'trail',1,'2026-10-21T12:00:00',NULL),
(2,N'train',1,'2026-10-21T12:00:00',NULL),
(2,N'trap',1,'2026-10-21T12:00:00',NULL),
(2,N'travel',1,'2026-10-21T12:00:00',NULL),
(2,N'tray',1,'2026-10-21T12:00:00',NULL),
(2,N'tree',1,'2026-10-21T12:00:00',NULL),
(2,N'trend',1,'2026-10-21T12:00:00',NULL),
(2,N'trial',1,'2026-10-21T12:00:00',NULL),
(2,N'trick',1,'2026-10-21T12:00:00',NULL),
(2,N'trip',1,'2026-10-21T12:00:00',NULL),
(2,N'trout',1,'2026-10-21T12:00:00',NULL),
(2,N'truck',1,'2026-10-21T12:00:00',NULL),
(2,N'true',1,'2026-10-21T12:00:00',NULL),
(2,N'trunk',1,'2026-10-21T12:00:00',NULL),
(2,N'trust',1,'2026-10-21T12:00:00',NULL),
(2,N'truth',1,'2026-10-21T12:00:00',NULL),
(2,N'try',1,'2026-10-21T12:00:00',NULL),
(2,N'tube',1,'2026-10-21T12:00:00',NULL),
(2,N'tune',1,'2026-10-21T12:00:00',NULL),
(2,N'turn',1,'2026-10-21T12:00:00',NULL),
(2,N'twelve',1,'2026-10-21T12:00:00',NULL),
(2,N'twenty',1,'2026-10-21T12:00:00',NULL),
(2,N'twice',1,'2026-10-21T12:00:00',NULL),
(2,N'twin',1,'2026-10-21T12:00:00',NULL),
(2,N'twist',1,'2026-10-21T12:00:00',NULL),
(2,N'type',1,'2026-10-21T12:00:00',NULL),
(2,N'ugly',1,'2026-10-21T12:00:00',NULL),
(2,N'uncle',1,'2026-10-21T12:00:00',NULL),
(2,N'under',1,'2026-10-21T12:00:00',NULL),
(2,N'union',1,'2026-10-21T12:00:00',NULL),
(2,N'unit',1,'2026-10-21T12:00:00',NULL),
(2,N'upper',1,'2026-10-21T12:00:00',NULL),
(2,N'upset',1,'2026-10-21T12:00:00',NULL),
(2,N'urban',1,'2026-10-21T12:00:00',NULL),
(2,N'usual',1,'2026-10-21T12:00:00',NULL),
(2,N'valley',1,'2026-10-21T12:00:00',NULL),
(2,N'value',1,'2026-10-21T12:00:00',NULL),
(2,N'van',1,'2026-10-21T12:00:00',NULL),
(2,N'vast',1,'2026-10-21T12:00:00',NULL),
(2,N'vein',1,'2026-10-21T12:00:00',NULL),
(2,N'venue',1,'2026-10-21T12:00:00',NULL),
(2,N'verb',1,'2026-10-21T12:00:00',NULL),
(2,N'verse',1,'2026-10-21T12:00:00',NULL),
(2,N'very',1,'2026-10-21T12:00:00',NULL),
(2,N'vessel',1,'2026-10-21T12:00:00',NULL),
(2,N'vest',1,'2026-10-21T12:00:00',NULL),
(2,N'vet',1,'2026-10-21T12:00:00',NULL),
(2,N'video',1,'2026-10-21T12:00:00',NULL),
(2,N'view',1,'2026-10-21T12:00:00',NULL),
(2,N'village',1,'2026-10-21T12:00:00',NULL),
(2,N'vine',1,'2026-10-21T12:00:00',NULL),
(2,N'visit',1,'2026-10-21T12:00:00',NULL),
(2,N'voice',1,'2026-10-21T12:00:00',NULL),
(2,N'vote',1,'2026-10-21T12:00:00',NULL),
(2,N'wage',1,'2026-10-21T12:00:00',NULL),
(2,N'wait',1,'2026-10-21T12:00:00',NULL),
(2,N'wake',1,'2026-10-21T12:00:00',NULL),
(2,N'walk',1,'2026-10-21T12:00:00',NULL),
(2,N'wall',1,'2026-10-21T12:00:00',NULL),
(2,N'want',1,'2026-10-21T12:00:00',NULL),
(2,N'warm',1,'2026-10-21T12:00:00',NULL),
(2,N'warn',1,'2026-10-21T12:00:00',NULL),
(2,N'wash',1,'2026-10-21T12:00:00',NULL),
(2,N'waste',1,'2026-10-21T12:00:00',NULL),
(2,N'watch',1,'2026-10-21T12:00:00',NULL);
INSERT INTO [TextItems] ([CategoryId],[Content],[IsPublished],[CreatedAt],[Source]) VALUES
(2,N'water',1,'2026-10-21T12:00:00',NULL),
(2,N'wave',1,'2026-10-21T12:00:00',NULL),
(2,N'way',1,'2026-10-21T12:00:00',NULL),
(2,N'weak',1,'2026-10-21T12:00:00',NULL),
(2,N'wealth',1,'2026-10-21T12:00:00',NULL),
(2,N'wear',1,'2026-10-21T12:00:00',NULL),
(2,N'weather',1,'2026-10-21T12:00:00',NULL),
(2,N'web',1,'2026-10-21T12:00:00',NULL),
(2,N'wedding',1,'2026-10-21T12:00:00',NULL),
(2,N'weed',1,'2026-10-21T12:00:00',NULL),
(2,N'week',1,'2026-10-21T12:00:00',NULL),
(2,N'weight',1,'2026-10-21T12:00:00',NULL),
(2,N'weird',1,'2026-10-21T12:00:00',NULL),
(2,N'welcome',1,'2026-10-21T12:00:00',NULL),
(2,N'well',1,'2026-10-21T12:00:00',NULL),
(2,N'west',1,'2026-10-21T12:00:00',NULL),
(2,N'wet',1,'2026-10-21T12:00:00',NULL),
(2,N'whale',1,'2026-10-21T12:00:00',NULL),
(2,N'wheat',1,'2026-10-21T12:00:00',NULL),
(2,N'wheel',1,'2026-10-21T12:00:00',NULL),
(2,N'whip',1,'2026-10-21T12:00:00',NULL),
(2,N'while',1,'2026-10-21T12:00:00',NULL),
(2,N'whisper',1,'2026-10-21T12:00:00',NULL),
(2,N'white',1,'2026-10-21T12:00:00',NULL),
(2,N'whole',1,'2026-10-21T12:00:00',NULL),
(2,N'wide',1,'2026-10-21T12:00:00',NULL),
(2,N'wife',1,'2026-10-21T12:00:00',NULL),
(2,N'wild',1,'2026-10-21T12:00:00',NULL),
(2,N'will',1,'2026-10-21T12:00:00',NULL),
(2,N'win',1,'2026-10-21T12:00:00',NULL),
(2,N'wind',1,'2026-10-21T12:00:00',NULL),
(2,N'window',1,'2026-10-21T12:00:00',NULL),
(2,N'wine',1,'2026-10-21T12:00:00',NULL),
(2,N'wing',1,'2026-10-21T12:00:00',NULL),
(2,N'winter',1,'2026-10-21T12:00:00',NULL),
(2,N'wire',1,'2026-10-21T12:00:00',NULL),
(2,N'wise',1,'2026-10-21T12:00:00',NULL),
(2,N'wish',1,'2026-10-21T12:00:00',NULL),
(2,N'witch',1,'2026-10-21T12:00:00',NULL),
(2,N'with',1,'2026-10-21T12:00:00',NULL),
(2,N'wolf',1,'2026-10-21T12:00:00',NULL),
(2,N'woman',1,'2026-10-21T12:00:00',NULL),
(2,N'wonder',1,'2026-10-21T12:00:00',NULL),
(2,N'wood',1,'2026-10-21T12:00:00',NULL),
(2,N'wool',1,'2026-10-21T12:00:00',NULL),
(2,N'word',1,'2026-10-21T12:00:00',NULL),
(2,N'work',1,'2026-10-21T12:00:00',NULL),
(2,N'world',1,'2026-10-21T12:00:00',NULL),
(2,N'worm',1,'2026-10-21T12:00:00',NULL),
(2,N'worry',1,'2026-10-21T12:00:00',NULL),
(2,N'worse',1,'2026-10-21T12:00:00',NULL),
(2,N'worst',1,'2026-10-21T12:00:00',NULL),
(2,N'worth',1,'2026-10-21T12:00:00',NULL),
(2,N'wrap',1,'2026-10-21T12:00:00',NULL),
(2,N'wrist',1,'2026-10-21T12:00:00',NULL),
(2,N'write',1,'2026-10-21T12:00:00',NULL),
(2,N'wrong',1,'2026-10-21T12:00:00',NULL),
(2,N'yard',1,'2026-10-21T12:00:00',NULL),
(2,N'year',1,'2026-10-21T12:00:00',NULL),
(2,N'yell',1,'2026-10-21T12:00:00',NULL),
(2,N'yellow',1,'2026-10-21T12:00:00',NULL),
(2,N'yes',1,'2026-10-21T12:00:00',NULL),
(2,N'yet',1,'2026-10-21T12:00:00',NULL),
(2,N'yield',1,'2026-10-21T12:00:00',NULL),
(2,N'young',1,'2026-10-21T12:00:00',NULL),
(2,N'youth',1,'2026-10-21T12:00:00',NULL),
(2,N'zone',1,'2026-10-21T12:00:00',NULL);
INSERT INTO [TextItems] ([CategoryId],[Content],[IsPublished],[CreatedAt],[Source]) VALUES
(3,N'Хорошая привычка начинается с маленького шага, который можно повторить завтра.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Скорость печати растёт не от спешки, а от спокойного ритма и ровных пауз между словами.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Пальцы запоминают расположение клавиш быстрее, чем кажется, если не подглядывать на клавиатуру.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Утром на реке стоял туман, и лодки казались плывущими прямо по облакам.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Чтобы научиться печатать вслепую, достаточно пятнадцати минут практики каждый день.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Ошибка не повод останавливаться: исправь её и продолжай печатать в том же темпе.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Город просыпался медленно, сначала зажигались окна, потом на улицах появлялись первые прохожие.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Лучший способ проверить идею — написать маленькую программу и посмотреть, как она работает.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Снег падал всю ночь, и к утру двор стал тихим и совершенно белым.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Точность важнее скорости: сначала научись печатать без ошибок, а темп придёт сам.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'В библиотеке пахло старой бумагой, и каждый шаг по деревянному полу звучал громче, чем хотелось.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Хороший код читается как рассказ: понятные названия, короткие функции и никаких лишних секретов.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Осенью сад наполняется запахом яблок, а дорожки покрываются мягким жёлтым ковром.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Усталость приходит незаметно, поэтому делай короткие перерывы и разминай запястья.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Каждый новый день даёт возможность сделать чуть лучше то, что вчера не получилось.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Маленькая кофейня на углу работала допоздна, и в её окнах всегда горел тёплый свет.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Терпение — это умение спокойно ждать результата, продолжая делать своё дело.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Поезд тронулся плавно, и за окном поплыли поля, перелески и редкие деревни.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Чтобы писать быстро, держи запястья ровно, а плечи расслабленными.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Хорошая шутка не требует объяснений, а плохую не спасёт никакое пояснение.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Весной ручьи звенят под снегом, и даже воздух кажется немного быстрее обычного.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Любая сложная задача состоит из простых шагов, и достаточно сделать первый.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Он долго смотрел на звёзды, пытаясь сосчитать их, и каждый раз сбивался на середине.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Тишина в доме была такой плотной, что тиканье часов слышалось из другой комнаты.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Книга на столе лежала раскрытой, будто хозяин вышел на минуту и вот-вот вернётся.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Важно не то, сколько слов ты напечатал за минуту, а сколько из них напечатано верно.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Море накатывало на берег ровными волнами, оставляя на песке блестящие следы пены.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Хороший вопрос иногда ценнее готового ответа, потому что направляет мысль в нужную сторону.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Старый мост через реку скрипел под ногами, но держался крепко уже сотню лет.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Когда привыкаешь к слепой печати, мысли начинают появляться на экране почти без задержки.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Дождь стучал по подоконнику, и казалось, что кто-то неторопливо печатает письмо на старой машинке.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Если задача кажется слишком большой, раздели её на части и займись самой маленькой.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Самолёт набрал высоту, и облака внизу превратились в бесконечное белое поле.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Практика важнее таланта: тот, кто занимается регулярно, всегда обгонит того, кто ждёт вдохновения.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'В горах воздух прозрачный, и далёкие вершины кажутся совсем близкими.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Не бойся делать ошибки на тренировке, ведь именно для этого она и нужна.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Утренняя пробежка бодрит лучше кофе, особенно когда на улице ещё свежо и пусто.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Любознательность — лучший учитель, она заставляет задавать вопросы и искать ответы самому.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Расписание на неделю выглядело плотным, но он всё равно нашёл время для прогулки в парке.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Друзья собрались у костра, и разговор тянулся допоздна, пока не догорели последние угли.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Чтобы запомнить расположение букв, печатай осмысленные тексты, а не случайные наборы символов.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Хороший инструмент делает работу приятной, а привычный инструмент делает её быстрой.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Лес после дождя пахнет мхом и мокрой хвоей, и каждый шаг отзывается мягким хрустом.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Простое решение почти всегда лучше хитрого: его легче понять, проверить и поддерживать.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Пока чайник закипал, она открыла окно и впустила в комнату прохладный вечерний воздух.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Настоящий прогресс заметен не в один день, а на длинной дистанции в несколько недель.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Старая карта лежала на столе, и палец медленно двигался от одной отметки к другой.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Каждый раз, когда ты возвращаешься к тренировке, пальцы работают чуть увереннее.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Ровный темп важнее рывков: лучше печатать немного медленнее, но без остановок.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Закат окрасил небо в оранжевый цвет, и тени от деревьев вытянулись через всю поляну.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Хороший день начинается с чашки чая, короткого плана и тихой музыки в наушниках.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Хорошая привычка начинается с маленького шага, который можно повторить завтра. Лучший способ проверить идею — написать маленькую программу и посмотреть, как она работает.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Пальцы запоминают расположение клавиш быстрее, чем кажется, если не подглядывать на клавиатуру. Точность важнее скорости: сначала научись печатать без ошибок, а темп придёт сам.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Чтобы научиться печатать вслепую, достаточно пятнадцати минут практики каждый день. Хороший код читается как рассказ: понятные названия, короткие функции и никаких лишних секретов.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Город просыпался медленно, сначала зажигались окна, потом на улицах появлялись первые прохожие. Усталость приходит незаметно, поэтому делай короткие перерывы и разминай запястья.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Снег падал всю ночь, и к утру двор стал тихим и совершенно белым. Маленькая кофейня на углу работала допоздна, и в её окнах всегда горел тёплый свет.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'В библиотеке пахло старой бумагой, и каждый шаг по деревянному полу звучал громче, чем хотелось. Поезд тронулся плавно, и за окном поплыли поля, перелески и редкие деревни.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Осенью сад наполняется запахом яблок, а дорожки покрываются мягким жёлтым ковром. Хорошая шутка не требует объяснений, а плохую не спасёт никакое пояснение.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Каждый новый день даёт возможность сделать чуть лучше то, что вчера не получилось. Любая сложная задача состоит из простых шагов, и достаточно сделать первый.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Терпение — это умение спокойно ждать результата, продолжая делать своё дело. Тишина в доме была такой плотной, что тиканье часов слышалось из другой комнаты.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Чтобы писать быстро, держи запястья ровно, а плечи расслабленными. Важно не то, сколько слов ты напечатал за минуту, а сколько из них напечатано верно.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Весной ручьи звенят под снегом, и даже воздух кажется немного быстрее обычного. Хороший вопрос иногда ценнее готового ответа, потому что направляет мысль в нужную сторону.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Он долго смотрел на звёзды, пытаясь сосчитать их, и каждый раз сбивался на середине. Когда привыкаешь к слепой печати, мысли начинают появляться на экране почти без задержки.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Книга на столе лежала раскрытой, будто хозяин вышел на минуту и вот-вот вернётся. Если задача кажется слишком большой, раздели её на части и займись самой маленькой.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Море накатывало на берег ровными волнами, оставляя на песке блестящие следы пены. Практика важнее таланта: тот, кто занимается регулярно, всегда обгонит того, кто ждёт вдохновения.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Старый мост через реку скрипел под ногами, но держался крепко уже сотню лет. Не бойся делать ошибки на тренировке, ведь именно для этого она и нужна.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Дождь стучал по подоконнику, и казалось, что кто-то неторопливо печатает письмо на старой машинке. Любознательность — лучший учитель, она заставляет задавать вопросы и искать ответы самому.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Самолёт набрал высоту, и облака внизу превратились в бесконечное белое поле. Друзья собрались у костра, и разговор тянулся допоздна, пока не догорели последние угли.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'В горах воздух прозрачный, и далёкие вершины кажутся совсем близкими. Хороший инструмент делает работу приятной, а привычный инструмент делает её быстрой.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Утренняя пробежка бодрит лучше кофе, особенно когда на улице ещё свежо и пусто. Простое решение почти всегда лучше хитрого: его легче понять, проверить и поддерживать.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Расписание на неделю выглядело плотным, но он всё равно нашёл время для прогулки в парке. Настоящий прогресс заметен не в один день, а на длинной дистанции в несколько недель.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Чтобы запомнить расположение букв, печатай осмысленные тексты, а не случайные наборы символов. Каждый раз, когда ты возвращаешься к тренировке, пальцы работают чуть увереннее.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Лес после дождя пахнет мхом и мокрой хвоей, и каждый шаг отзывается мягким хрустом. Закат окрасил небо в оранжевый цвет, и тени от деревьев вытянулись через всю поляну.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Пока чайник закипал, она открыла окно и впустила в комнату прохладный вечерний воздух. Хорошая привычка начинается с маленького шага, который можно повторить завтра.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Старая карта лежала на столе, и палец медленно двигался от одной отметки к другой. Пальцы запоминают расположение клавиш быстрее, чем кажется, если не подглядывать на клавиатуру.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Ровный темп важнее рывков: лучше печатать немного медленнее, но без остановок. Чтобы научиться печатать вслепую, достаточно пятнадцати минут практики каждый день.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Хорошая привычка начинается с маленького шага, который можно повторить завтра. Ошибка не повод останавливаться: исправь её и продолжай печатать в том же темпе. В библиотеке пахло старой бумагой, и каждый шаг по деревянному полу звучал громче, чем хотелось. Маленькая кофейня на углу работала допоздна, и в её окнах всегда горел тёплый свет. Весной ручьи звенят под снегом, и даже воздух кажется немного быстрее обычного.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Чтобы научиться печатать вслепую, достаточно пятнадцати минут практики каждый день. Точность важнее скорости: сначала научись печатать без ошибок, а темп придёт сам. Каждый новый день даёт возможность сделать чуть лучше то, что вчера не получилось. Хорошая шутка не требует объяснений, а плохую не спасёт никакое пояснение. Книга на столе лежала раскрытой, будто хозяин вышел на минуту и вот-вот вернётся.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Снег падал всю ночь, и к утру двор стал тихим и совершенно белым. Усталость приходит незаметно, поэтому делай короткие перерывы и разминай запястья. Чтобы писать быстро, держи запястья ровно, а плечи расслабленными. Тишина в доме была такой плотной, что тиканье часов слышалось из другой комнаты. Старый мост через реку скрипел под ногами, но держался крепко уже сотню лет.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Осенью сад наполняется запахом яблок, а дорожки покрываются мягким жёлтым ковром. Поезд тронулся плавно, и за окном поплыли поля, перелески и редкие деревни. Он долго смотрел на звёзды, пытаясь сосчитать их, и каждый раз сбивался на середине. Хороший вопрос иногда ценнее готового ответа, потому что направляет мысль в нужную сторону. Самолёт набрал высоту, и облака внизу превратились в бесконечное белое поле.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Терпение — это умение спокойно ждать результата, продолжая делать своё дело. Любая сложная задача состоит из простых шагов, и достаточно сделать первый. Море накатывало на берег ровными волнами, оставляя на песке блестящие следы пены. Если задача кажется слишком большой, раздели её на части и займись самой маленькой. Утренняя пробежка бодрит лучше кофе, особенно когда на улице ещё свежо и пусто.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Весной ручьи звенят под снегом, и даже воздух кажется немного быстрее обычного. Важно не то, сколько слов ты напечатал за минуту, а сколько из них напечатано верно. Дождь стучал по подоконнику, и казалось, что кто-то неторопливо печатает письмо на старой машинке. Не бойся делать ошибки на тренировке, ведь именно для этого она и нужна. Чтобы запомнить расположение букв, печатай осмысленные тексты, а не случайные наборы символов.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Книга на столе лежала раскрытой, будто хозяин вышел на минуту и вот-вот вернётся. Когда привыкаешь к слепой печати, мысли начинают появляться на экране почти без задержки. В горах воздух прозрачный, и далёкие вершины кажутся совсем близкими. Друзья собрались у костра, и разговор тянулся допоздна, пока не догорели последние угли. Пока чайник закипал, она открыла окно и впустила в комнату прохладный вечерний воздух.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Старый мост через реку скрипел под ногами, но держался крепко уже сотню лет. Практика важнее таланта: тот, кто занимается регулярно, всегда обгонит того, кто ждёт вдохновения. Расписание на неделю выглядело плотным, но он всё равно нашёл время для прогулки в парке. Простое решение почти всегда лучше хитрого: его легче понять, проверить и поддерживать. Ровный темп важнее рывков: лучше печатать немного медленнее, но без остановок.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Самолёт набрал высоту, и облака внизу превратились в бесконечное белое поле. Любознательность — лучший учитель, она заставляет задавать вопросы и искать ответы самому. Лес после дождя пахнет мхом и мокрой хвоей, и каждый шаг отзывается мягким хрустом. Каждый раз, когда ты возвращаешься к тренировке, пальцы работают чуть увереннее. Скорость печати растёт не от спешки, а от спокойного ритма и ровных пауз между словами.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Утренняя пробежка бодрит лучше кофе, особенно когда на улице ещё свежо и пусто. Хороший инструмент делает работу приятной, а привычный инструмент делает её быстрой. Старая карта лежала на столе, и палец медленно двигался от одной отметки к другой. Хорошая привычка начинается с маленького шага, который можно повторить завтра. Ошибка не повод останавливаться: исправь её и продолжай печатать в том же темпе.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Чтобы запомнить расположение букв, печатай осмысленные тексты, а не случайные наборы символов. Настоящий прогресс заметен не в один день, а на длинной дистанции в несколько недель. Хороший день начинается с чашки чая, короткого плана и тихой музыки в наушниках. Чтобы научиться печатать вслепую, достаточно пятнадцати минут практики каждый день. Точность важнее скорости: сначала научись печатать без ошибок, а темп придёт сам.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Пока чайник закипал, она открыла окно и впустила в комнату прохладный вечерний воздух. Закат окрасил небо в оранжевый цвет, и тени от деревьев вытянулись через всю поляну. Утром на реке стоял туман, и лодки казались плывущими прямо по облакам. Снег падал всю ночь, и к утру двор стал тихим и совершенно белым. Усталость приходит незаметно, поэтому делай короткие перерывы и разминай запястья.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(3,N'Ровный темп важнее рывков: лучше печатать немного медленнее, но без остановок. Пальцы запоминают расположение клавиш быстрее, чем кажется, если не подглядывать на клавиатуру. Лучший способ проверить идею — написать маленькую программу и посмотреть, как она работает. Осенью сад наполняется запахом яблок, а дорожки покрываются мягким жёлтым ковром. Поезд тронулся плавно, и за окном поплыли поля, перелески и редкие деревни.',1,'2026-10-21T12:00:00',N'TypeMaster');
INSERT INTO [TextItems] ([CategoryId],[Content],[IsPublished],[CreatedAt],[Source]) VALUES
(4,N'A good habit begins with a small step that you can repeat again tomorrow.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Typing speed grows not from rushing but from a calm rhythm and even pauses between words.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Your fingers learn the keys faster than you expect, as long as you do not peek at the keyboard.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Morning fog lay over the river, and the boats looked as if they were floating through clouds.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Fifteen minutes of practice every day is enough to learn how to type without looking.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A mistake is no reason to stop, so fix it and keep typing at the same pace.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The city woke up slowly, first the windows lit up and then the first people appeared on the streets.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The best way to test an idea is to write a small program and watch how it behaves.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Snow fell all night, and by morning the yard was quiet and completely white.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Accuracy matters more than speed, so learn to type without errors first and the pace will follow.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The library smelled of old paper, and every step on the wooden floor sounded louder than anyone wanted.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Good code reads like a story with clear names, short functions and no unnecessary secrets.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'In autumn the garden fills with the smell of apples and the paths are covered with a soft yellow carpet.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Fatigue arrives unnoticed, so take short breaks and stretch your wrists now and then.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Every new day gives you a chance to improve something that did not work out yesterday.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The little coffee shop on the corner stayed open late and its windows always glowed with warm light.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Patience is the ability to wait calmly for a result while you keep doing your work.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The train pulled away smoothly, and fields, groves and quiet villages drifted past the window.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'To type quickly, keep your wrists level and your shoulders relaxed.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A good joke needs no explanation, and no explanation can rescue a bad one.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'In spring the streams ring under the snow, and even the air feels a little quicker than usual.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Any hard task is made of simple steps, and it is enough to take the first one.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'He looked at the stars for a long time, trying to count them, and lost count somewhere in the middle.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The silence in the house was so thick that the ticking of the clock could be heard from another room.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The book lay open on the table as if its owner had stepped out for a minute and would be right back.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'What matters is not how many words you type in a minute but how many of them are typed correctly.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The sea rolled onto the shore in even waves and left shining traces of foam on the sand.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A good question is sometimes worth more than a ready answer because it points thought in the right direction.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The old bridge creaked underfoot but had held firm for a hundred years.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Once touch typing becomes a habit, your thoughts appear on the screen almost without delay.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Rain tapped on the windowsill as if someone were slowly typing a letter on an old typewriter.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'If a task seems too big, split it into parts and start with the smallest one.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The plane climbed, and the clouds below turned into an endless white field.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Practice beats talent, and whoever trains regularly will always outrun someone waiting for inspiration.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The mountain air is so clear that distant peaks seem very close.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Do not be afraid of mistakes during practice, because that is exactly what practice is for.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A morning run wakes you up better than coffee, especially when the street is still fresh and empty.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Curiosity is the best teacher since it makes you ask questions and look for answers yourself.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The weekly schedule looked packed, but he still found time for a walk in the park.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Friends gathered around the fire, and the talk lasted late until the last embers burned out.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'To remember where the letters are, type meaningful texts rather than random strings of symbols.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A good tool makes work pleasant, and a familiar tool makes it fast.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The forest smells of moss and wet needles after rain, and each step answers with a soft crunch.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A simple solution is almost always better than a clever one because it is easier to understand and maintain.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'While the kettle was boiling, she opened the window and let the cool evening air into the room.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Real progress is not visible in a single day but over a long stretch of several weeks.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The old map lay on the table, and a finger slowly moved from one mark to the next.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Each time you return to practice, your fingers work with a little more confidence.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A steady pace matters more than bursts, so it is better to type slightly slower without stopping.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The sunset painted the sky orange, and the shadows of the trees stretched across the whole clearing.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A good day starts with a cup of tea, a short plan and quiet music in your headphones.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A good habit begins with a small step that you can repeat again tomorrow. The best way to test an idea is to write a small program and watch how it behaves.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Your fingers learn the keys faster than you expect, as long as you do not peek at the keyboard. Accuracy matters more than speed, so learn to type without errors first and the pace will follow.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Fifteen minutes of practice every day is enough to learn how to type without looking. Good code reads like a story with clear names, short functions and no unnecessary secrets.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The city woke up slowly, first the windows lit up and then the first people appeared on the streets. Fatigue arrives unnoticed, so take short breaks and stretch your wrists now and then.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Snow fell all night, and by morning the yard was quiet and completely white. The little coffee shop on the corner stayed open late and its windows always glowed with warm light.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The library smelled of old paper, and every step on the wooden floor sounded louder than anyone wanted. The train pulled away smoothly, and fields, groves and quiet villages drifted past the window.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'In autumn the garden fills with the smell of apples and the paths are covered with a soft yellow carpet. A good joke needs no explanation, and no explanation can rescue a bad one.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Every new day gives you a chance to improve something that did not work out yesterday. Any hard task is made of simple steps, and it is enough to take the first one.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Patience is the ability to wait calmly for a result while you keep doing your work. The silence in the house was so thick that the ticking of the clock could be heard from another room.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'To type quickly, keep your wrists level and your shoulders relaxed. What matters is not how many words you type in a minute but how many of them are typed correctly.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'In spring the streams ring under the snow, and even the air feels a little quicker than usual. A good question is sometimes worth more than a ready answer because it points thought in the right direction.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'He looked at the stars for a long time, trying to count them, and lost count somewhere in the middle. Once touch typing becomes a habit, your thoughts appear on the screen almost without delay.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The book lay open on the table as if its owner had stepped out for a minute and would be right back. If a task seems too big, split it into parts and start with the smallest one.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The sea rolled onto the shore in even waves and left shining traces of foam on the sand. Practice beats talent, and whoever trains regularly will always outrun someone waiting for inspiration.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The old bridge creaked underfoot but had held firm for a hundred years. Do not be afraid of mistakes during practice, because that is exactly what practice is for.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Rain tapped on the windowsill as if someone were slowly typing a letter on an old typewriter. Curiosity is the best teacher since it makes you ask questions and look for answers yourself.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The plane climbed, and the clouds below turned into an endless white field. Friends gathered around the fire, and the talk lasted late until the last embers burned out.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The mountain air is so clear that distant peaks seem very close. A good tool makes work pleasant, and a familiar tool makes it fast.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A morning run wakes you up better than coffee, especially when the street is still fresh and empty. A simple solution is almost always better than a clever one because it is easier to understand and maintain.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The weekly schedule looked packed, but he still found time for a walk in the park. Real progress is not visible in a single day but over a long stretch of several weeks.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'To remember where the letters are, type meaningful texts rather than random strings of symbols. Each time you return to practice, your fingers work with a little more confidence.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The forest smells of moss and wet needles after rain, and each step answers with a soft crunch. The sunset painted the sky orange, and the shadows of the trees stretched across the whole clearing.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'While the kettle was boiling, she opened the window and let the cool evening air into the room. A good habit begins with a small step that you can repeat again tomorrow.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The old map lay on the table, and a finger slowly moved from one mark to the next. Your fingers learn the keys faster than you expect, as long as you do not peek at the keyboard.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A steady pace matters more than bursts, so it is better to type slightly slower without stopping. Fifteen minutes of practice every day is enough to learn how to type without looking.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A good habit begins with a small step that you can repeat again tomorrow. A mistake is no reason to stop, so fix it and keep typing at the same pace. The library smelled of old paper, and every step on the wooden floor sounded louder than anyone wanted. The little coffee shop on the corner stayed open late and its windows always glowed with warm light. In spring the streams ring under the snow, and even the air feels a little quicker than usual.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Fifteen minutes of practice every day is enough to learn how to type without looking. Accuracy matters more than speed, so learn to type without errors first and the pace will follow. Every new day gives you a chance to improve something that did not work out yesterday. A good joke needs no explanation, and no explanation can rescue a bad one. The book lay open on the table as if its owner had stepped out for a minute and would be right back.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Snow fell all night, and by morning the yard was quiet and completely white. Fatigue arrives unnoticed, so take short breaks and stretch your wrists now and then. To type quickly, keep your wrists level and your shoulders relaxed. The silence in the house was so thick that the ticking of the clock could be heard from another room. The old bridge creaked underfoot but had held firm for a hundred years.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'In autumn the garden fills with the smell of apples and the paths are covered with a soft yellow carpet. The train pulled away smoothly, and fields, groves and quiet villages drifted past the window. He looked at the stars for a long time, trying to count them, and lost count somewhere in the middle. A good question is sometimes worth more than a ready answer because it points thought in the right direction. The plane climbed, and the clouds below turned into an endless white field.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'Patience is the ability to wait calmly for a result while you keep doing your work. Any hard task is made of simple steps, and it is enough to take the first one. The sea rolled onto the shore in even waves and left shining traces of foam on the sand. If a task seems too big, split it into parts and start with the smallest one. A morning run wakes you up better than coffee, especially when the street is still fresh and empty.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'In spring the streams ring under the snow, and even the air feels a little quicker than usual. What matters is not how many words you type in a minute but how many of them are typed correctly. Rain tapped on the windowsill as if someone were slowly typing a letter on an old typewriter. Do not be afraid of mistakes during practice, because that is exactly what practice is for. To remember where the letters are, type meaningful texts rather than random strings of symbols.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The book lay open on the table as if its owner had stepped out for a minute and would be right back. Once touch typing becomes a habit, your thoughts appear on the screen almost without delay. The mountain air is so clear that distant peaks seem very close. Friends gathered around the fire, and the talk lasted late until the last embers burned out. While the kettle was boiling, she opened the window and let the cool evening air into the room.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The old bridge creaked underfoot but had held firm for a hundred years. Practice beats talent, and whoever trains regularly will always outrun someone waiting for inspiration. The weekly schedule looked packed, but he still found time for a walk in the park. A simple solution is almost always better than a clever one because it is easier to understand and maintain. A steady pace matters more than bursts, so it is better to type slightly slower without stopping.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'The plane climbed, and the clouds below turned into an endless white field. Curiosity is the best teacher since it makes you ask questions and look for answers yourself. The forest smells of moss and wet needles after rain, and each step answers with a soft crunch. Each time you return to practice, your fingers work with a little more confidence. Typing speed grows not from rushing but from a calm rhythm and even pauses between words.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A morning run wakes you up better than coffee, especially when the street is still fresh and empty. A good tool makes work pleasant, and a familiar tool makes it fast. The old map lay on the table, and a finger slowly moved from one mark to the next. A good habit begins with a small step that you can repeat again tomorrow. A mistake is no reason to stop, so fix it and keep typing at the same pace.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'To remember where the letters are, type meaningful texts rather than random strings of symbols. Real progress is not visible in a single day but over a long stretch of several weeks. A good day starts with a cup of tea, a short plan and quiet music in your headphones. Fifteen minutes of practice every day is enough to learn how to type without looking. Accuracy matters more than speed, so learn to type without errors first and the pace will follow.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'While the kettle was boiling, she opened the window and let the cool evening air into the room. The sunset painted the sky orange, and the shadows of the trees stretched across the whole clearing. Morning fog lay over the river, and the boats looked as if they were floating through clouds. Snow fell all night, and by morning the yard was quiet and completely white. Fatigue arrives unnoticed, so take short breaks and stretch your wrists now and then.',1,'2026-10-21T12:00:00',N'TypeMaster'),
(4,N'A steady pace matters more than bursts, so it is better to type slightly slower without stopping. Your fingers learn the keys faster than you expect, as long as you do not peek at the keyboard. The best way to test an idea is to write a small program and watch how it behaves. In autumn the garden fills with the smell of apples and the paths are covered with a soft yellow carpet. The train pulled away smoothly, and fields, groves and quiet villages drifted past the window.',1,'2026-10-21T12:00:00',N'TypeMaster');
INSERT INTO [TextItems] ([CategoryId],[Content],[IsPublished],[CreatedAt],[Source]) VALUES
(5,N'int sum = 0;
foreach (var n in numbers)
{
  sum += n;
}
Console.WriteLine(sum);',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'public static int Factorial(int n)
{
  if (n <= 1)
  {
    return 1;
  }
  return n * Factorial(n - 1);
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'var names = users
  .Where(u => u.IsActive)
  .OrderBy(u => u.Name)
  .Select(u => u.Name)
  .ToList();',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'public class Point
{
  public int X { get; set; }
  public int Y { get; set; }

  public double DistanceTo(Point other)
  {
    var dx = X - other.X;
    var dy = Y - other.Y;
    return Math.Sqrt(dx * dx + dy * dy);
  }
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'static bool IsPalindrome(string s)
{
  for (int i = 0, j = s.Length - 1; i < j; i++, j--)
  {
    if (s[i] != s[j])
    {
      return false;
    }
  }
  return true;
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'var counts = new Dictionary<string, int>();
foreach (var word in words)
{
  counts[word] = counts.GetValueOrDefault(word) + 1;
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'try
{
  var text = File.ReadAllText(path);
  Console.WriteLine(text.Length);
}
catch (FileNotFoundException)
{
  Console.WriteLine("File not found");
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'public async Task<string> LoadAsync(HttpClient client, string url)
{
  var response = await client.GetAsync(url);
  response.EnsureSuccessStatusCode();
  return await response.Content.ReadAsStringAsync();
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'static int[] Reverse(int[] items)
{
  var result = new int[items.Length];
  for (int i = 0; i < items.Length; i++)
  {
    result[i] = items[items.Length - 1 - i];
  }
  return result;
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'public interface IShape
{
  double Area();
}

public record Circle(double Radius) : IShape
{
  public double Area() => Math.PI * Radius * Radius;
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'static int Max(int[] values)
{
  int max = values[0];
  foreach (var v in values)
  {
    if (v > max) max = v;
  }
  return max;
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(5,N'string title = "Typing trainer";
int length = title.Length;
Console.WriteLine($"{title} has {length} letters");',1,'2026-10-21T12:00:00',N'TypeMaster');
INSERT INTO [TextItems] ([CategoryId],[Content],[IsPublished],[CreatedAt],[Source]) VALUES
(6,N'const sum = (items) => items.reduce((total, n) => total + n, 0);
console.log(sum([1, 2, 3, 4]));',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'const users = [
  { name: ''Anna'', age: 31 },
  { name: ''Boris'', age: 24 },
];
const names = users.filter((u) => u.age > 25).map((u) => u.name);',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'async function loadJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(''Request failed'');
  }
  return response.json();
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'function isPalindrome(s) {
  const clean = s.toLowerCase().replace(/[^a-z0-9]/g, '''');
  return clean === [...clean].reverse().join('''');
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'const counts = {};
for (const word of words) {
  counts[word] = (counts[word] || 0) + 1;
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'class Counter {
  constructor() {
    this.value = 0;
  }

  increment() {
    this.value += 1;
    return this.value;
  }
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'function fibonacci(n) {
  if (n < 2) return n;
  let a = 0;
  let b = 1;
  for (let i = 2; i <= n; i++) {
    [a, b] = [b, a + b];
  }
  return b;
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'const unique = [...new Set(items)];
const sorted = unique.sort((a, b) => a - b);
console.log(sorted);',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'function chunk(array, size) {
  const result = [];
  for (let i = 0; i < array.length; i += size) {
    result.push(array.slice(i, i + size));
  }
  return result;
}',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'document.querySelector(''#button'').addEventListener(''click'', () => {
  const input = document.querySelector(''#name'');
  console.log(input.value.trim());
});',1,'2026-10-21T12:00:00',N'TypeMaster'),
(6,N'const max = Math.max(...numbers);
const min = Math.min(...numbers);
console.log(max - min);',1,'2026-10-21T12:00:00',N'TypeMaster');
INSERT INTO [TextItems] ([CategoryId],[Content],[IsPublished],[CreatedAt],[Source]) VALUES
(7,N'SELECT name, email FROM users WHERE is_active = 1 ORDER BY name;',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'SELECT department, COUNT(*) AS total FROM employees GROUP BY department;',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'SELECT o.id, c.name FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.total > 100;',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'INSERT INTO users (name, email) VALUES (''Anna'', ''anna@example.com'');',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'UPDATE products SET price = price * 1.1 WHERE category = ''books'';',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'DELETE FROM sessions WHERE expires_at < CURRENT_TIMESTAMP;',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'CREATE TABLE notes (
  id INT PRIMARY KEY,
  title VARCHAR(100) NOT NULL,
  created_at DATETIME NOT NULL
);',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'SELECT TOP 10 name, score FROM results ORDER BY score DESC;',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'SELECT category, AVG(price) AS avg_price FROM products GROUP BY category HAVING AVG(price) > 50;',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'SELECT u.name FROM users u WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id);',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'ALTER TABLE users ADD last_login DATETIME NULL;',1,'2026-10-21T12:00:00',N'TypeMaster'),
(7,N'SELECT COUNT(DISTINCT user_id) AS visitors FROM visits WHERE visit_date >= ''2026-01-01'';',1,'2026-10-21T12:00:00',N'TypeMaster');
INSERT INTO [TextItems] ([CategoryId],[Content],[IsPublished],[CreatedAt],[Source]) VALUES
(8,N'def factorial(n):
  if n <= 1:
    return 1
  return n * factorial(n - 1)',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'numbers = [3, 1, 4, 1, 5, 9]
squares = [n * n for n in numbers if n % 2 == 1]
print(squares)',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'def is_palindrome(s):
  clean = ''''.join(c.lower() for c in s if c.isalnum())
  return clean == clean[::-1]',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'counts = {}
for word in words:
  counts[word] = counts.get(word, 0) + 1
print(counts)',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'class Point:
  def __init__(self, x, y):
    self.x = x
    self.y = y

  def distance_to(self, other):
    return ((self.x - other.x) ** 2 + (self.y - other.y) ** 2) ** 0.5',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'def fibonacci(n):
  a, b = 0, 1
  for _ in range(n):
    a, b = b, a + b
  return a',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'with open(''notes.txt'') as file:
  lines = file.read().splitlines()
print(len(lines))',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'def chunk(items, size):
  for i in range(0, len(items), size):
    yield items[i:i + size]',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'try:
  value = int(text)
except ValueError:
  value = 0
print(value)',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'def binary_search(items, target):
  low, high = 0, len(items) - 1
  while low <= high:
    mid = (low + high) // 2
    if items[mid] == target:
      return mid
    if items[mid] < target:
      low = mid + 1
    else:
      high = mid - 1
  return -1',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'names = [''anna'', ''boris'', ''clara'']
print('', ''.join(name.title() for name in names))',1,'2026-10-21T12:00:00',N'TypeMaster'),
(8,N'import random

words = [''cat'', ''dog'', ''bird'']
print(random.choice(words))',1,'2026-10-21T12:00:00',N'TypeMaster');
GO
