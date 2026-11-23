<script lang="ts">
  // Последние результаты пользователя: убрать из рейтинга / вернуть.
  import { adminApi, type AdminUserResult, type Id } from '../../lib/adminApi'
  import { adminErrorText, formatWhen } from '../../lib/admin'
  import { formatPct, formatWpm, leaderboardModeLabel, resultModeLabel } from '../../lib/stats'
  import { rise } from '../../lib/motion'
  import ModeNotice from '../ModeNotice.svelte'
  import AdminDialog from './AdminDialog.svelte'

  let {
    user,
    guard,
    onchanged,
    onclose,
  }: {
    user: { id: Id; username: string }
    guard: (e: unknown) => boolean
    onchanged: () => void
    onclose: () => void
  } = $props()

  let items = $state<AdminUserResult[]>([])
  let status = $state<'loading' | 'ready' | 'error'>('loading')
  let errorText = $state('')
  let attempt = $state(0)

  $effect(() => {
    const id = user.id
    void attempt
    const ctrl = new AbortController()
    status = 'loading'
    adminApi
      .userResults(id, 50, ctrl.signal)
      .then((r) => {
        if (ctrl.signal.aborted) return
        items = r
        status = 'ready'
      })
      .catch((e: unknown) => {
        if (ctrl.signal.aborted || guard(e)) return
        errorText = adminErrorText(e)
        status = 'error'
      })
    return () => ctrl.abort()
  })

  let busy = $state<Record<string, boolean>>({})
  let actionError = $state<string | null>(null)

  async function toggle(r: AdminUserResult) {
    const key = String(r.id)
    if (busy[key]) return
    busy[key] = true
    actionError = null
    try {
      const res = await adminApi.moderate(r.id, r.excludedFromLeaderboard ? 'restore' : 'exclude')
      const i = items.findIndex((x) => String(x.id) === key)
      if (i >= 0) {
        items[i].excludedFromLeaderboard = !!res?.excludedFromLeaderboard
        items[i].reviewed = res?.reviewed ?? true
      }
      onchanged()
    } catch (e) {
      if (!guard(e)) actionError = adminErrorText(e)
    } finally {
      busy[key] = false
    }
  }
</script>

<AdminDialog title="Результаты: {user.username}" subtitle="Последние 50 тренировок" size="lg" {onclose}>
  {#if status === 'error'}
    <ModeNotice title="Не удалось загрузить результаты" text={errorText} action="Повторить" onaction={() => attempt++} />
  {:else if status === 'loading'}
    <ModeNotice title="Загружаем результаты" busy />
  {:else if items.length === 0}
    <ModeNotice title="Результатов пока нет" />
  {:else}
    {#if actionError}
      <p class="a-msg-error mb-2" role="alert" in:rise={{ y: -4, duration: 200 }}>{actionError}</p>
    {/if}
    <table class="a-table">
      <caption class="sr-only">Результаты пользователя {user.username}</caption>
      <thead>
        <tr>
          <th scope="col" class="w-when">Дата</th>
          <th scope="col">Режим</th>
          <th scope="col" class="num w-num">зн/мин ÷ 5</th>
          <th scope="col" class="num w-num hide-sm">Точность</th>
          <th scope="col" class="num w-num hide-md">Ровность</th>
          <th scope="col" class="num w-err hide-md">Ошибок</th>
          <th scope="col" class="act w-act"><span class="sr-only">Действие</span></th>
        </tr>
      </thead>
      <tbody>
        {#each items as r (r.id)}
          {@const key = String(r.id)}
          <tr class:off={r.excludedFromLeaderboard}>
            <td class="when text-muted">{formatWhen(r.createdAt)}</td>
            <td>
              <span class="ell hide-sm">{resultModeLabel(r.mode, r.language, r.durationSec)}</span>
              <span class="ell only-sm">{leaderboardModeLabel(r.mode, r.durationSec)}</span>
              {#if r.excludedFromLeaderboard}<span class="a-badge bad">убран</span>{/if}
            </td>
            <td class="num font-semibold">{formatWpm(r.wpm)}</td>
            <td class="num hide-sm">{formatPct(r.accuracy, 0)}</td>
            <td class="num hide-md">{formatPct(r.consistency, 0)}</td>
            <td class="num hide-md">{r.errors}</td>
            <td class="act">
              <button
                type="button"
                class="a-btn {r.excludedFromLeaderboard ? '' : 'ghost'}"
                class:busy={busy[key]}
                disabled={busy[key]}
                aria-label="{r.excludedFromLeaderboard ? 'Вернуть в рейтинг' : 'Убрать из рейтинга'}: {formatWhen(r.createdAt)}, {formatWpm(r.wpm)} зн/мин"
                onclick={() => toggle(r)}>{r.excludedFromLeaderboard ? 'Вернуть' : 'Убрать из рейтинга'}</button
              >
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
  {#snippet footer()}
    <button type="button" class="a-btn" onclick={onclose}>Готово</button>
  {/snippet}
</AdminDialog>

<style>
  .w-when {
    width: 128px;
  }
  .w-num {
    width: 92px;
  }
  .w-err {
    width: 72px;
  }
  .w-act {
    width: 168px;
  }
  td .a-badge {
    margin-top: 2px;
  }
  tr.off td {
    color: var(--color-muted);
  }
  @media (max-width: 640px) {
    .w-when {
      width: 84px;
    }
    .w-num {
      width: 56px;
    }
    .w-act {
      width: 104px;
    }
    td.when {
      white-space: normal;
    }
    td.act :global(.a-btn) {
      white-space: normal;
      text-align: center;
      padding: 6px 8px;
    }
  }
</style>
