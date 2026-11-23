<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { authDialog, closeAuth, login, register } from '../lib/auth.svelte'
  import { ApiError } from '../lib/api'
  import { validateAuth, hasErrors, conflictField, type AuthErrors, type AuthFields, type AuthTab } from '../lib/authForm'
  import { rise, fadeOnly } from '../lib/motion'
  import AuthField from './AuthField.svelte'

  /** Куда вернуть фокус, если элемент, открывший окно, исчез (например, кнопка «Войти» после входа). */
  let { onfallbackfocus }: { onfallbackfocus?: () => void } = $props()

  const tabs: { id: AuthTab; label: string }[] = [
    { id: 'login', label: 'Вход' },
    { id: 'register', label: 'Регистрация' },
  ]

  // Логин общий для обеих вкладок, пароли — свои.
  let username = $state('')
  let email = $state('')
  let loginPassword = $state('')
  let regPassword = $state('')
  let confirm = $state('')

  let submitted = $state<Record<AuthTab, boolean>>({ login: false, register: false })
  let serverError = $state<Record<AuthTab, string | null>>({ login: null, register: null })
  /** Ошибка сервера, относящаяся к полю (409: логин занят / почта занята). Держится, пока значение не изменили. */
  let fieldConflict = $state<{ field: 'username' | 'email'; value: string; message: string } | null>(null)
  let loading = $state(false)

  let panel: HTMLDivElement | undefined = $state()
  let tabButtons: HTMLButtonElement[] = $state([])
  let loginFirst: HTMLInputElement | undefined = $state()
  let regFirst: HTMLInputElement | undefined = $state()

  const tab = $derived(authDialog.tab)
  const closing = $derived(!authDialog.open)

  // Высота области вкладок = высота активной вкладки; меняется плавно (CSS transition на height).
  let loginH = $state(0)
  let regH = $state(0)
  // Пока высота не измерена — auto (из auto переход не анимируется, первое появление без рывка).
  const viewsH = $derived(tab === 'login' ? loginH : regH)

  const loginFields: AuthFields = $derived({ username, email: '', password: loginPassword, confirm: '' })
  const regFields: AuthFields = $derived({ username, email, password: regPassword, confirm })

  // Ошибки полей показываем после первой попытки отправить, дальше — по мере ввода.
  const loginErrors: AuthErrors = $derived(submitted.login ? validateAuth('login', loginFields) : {})
  const regErrors: AuthErrors = $derived.by(() => {
    const e: AuthErrors = submitted.register ? validateAuth('register', regFields) : {}
    const c = fieldConflict
    if (c && !e[c.field] && (c.field === 'username' ? username.trim() : email.trim()) === c.value) e[c.field] = c.message
    return e
  })

  let returnTo: HTMLElement | null = null

  onMount(() => {
    returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    ;(tab === 'login' ? loginFirst : regFirst)?.focus()
    return () => {
      if (returnTo && returnTo.isConnected && returnTo !== document.body) returnTo.focus({ preventScroll: true })
      else onfallbackfocus?.()
    }
  })

  async function selectTab(id: AuthTab, focus: 'tab' | 'field' | null = null) {
    if (id === tab || loading) return
    authDialog.tab = id
    await tick()
    if (focus === 'tab') tabButtons[tabs.findIndex((t) => t.id === id)]?.focus()
    else if (focus === 'field') (id === 'login' ? loginFirst : regFirst)?.focus({ preventScroll: true })
  }

  function onTabKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const i = tabs.findIndex((t) => t.id === tab)
    const next =
      e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
    void selectTab(tabs[next].id, 'tab')
  }

  function close() {
    if (loading) return
    closeAuth()
  }

  async function submit(which: AuthTab, e: SubmitEvent) {
    e.preventDefault()
    if (loading) return
    submitted[which] = true
    serverError[which] = null
    const errs = validateAuth(which, which === 'login' ? loginFields : regFields)
    if (hasErrors(errs)) {
      await tick()
      ;(e.currentTarget as HTMLFormElement | null)?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
      return
    }
    loading = true
    try {
      const name = username.trim()
      if (which === 'login') await login(name, loginPassword)
      else await register(name, email.trim(), regPassword)
      loading = false
      closeAuth()
    } catch (err) {
      loading = false
      const msg = err instanceof ApiError ? err.message : 'Что-то пошло не так. Попробуйте ещё раз.'
      const field = which === 'register' && err instanceof ApiError && err.status === 409 ? conflictField(msg) : null
      if (field) {
        fieldConflict = { field, value: field === 'username' ? username.trim() : email.trim(), message: msg }
        await tick()
        panel?.querySelector<HTMLInputElement>(`#reg-${field}`)?.focus()
      } else serverError[which] = msg
    }
  }

  // Фокус-ловушка и Esc.
  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab' || !panel) return
    e.stopPropagation()
    const items = [...panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')].filter(
      (el) => !el.closest('[inert]') && el.getClientRects().length > 0,
    )
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || !items.includes(active as HTMLElement))) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && (active === last || !items.includes(active as HTMLElement))) {
      e.preventDefault()
      first.focus()
    }
  }

  // Клик мимо панели закрывает (если и нажали, и отпустили на подложке — чтобы не закрыть при выделении текста).
  let downOnBackdrop = false
  function onBackdropDown(e: PointerEvent) {
    downOnBackdrop = e.target === e.currentTarget
  }
  function onBackdropClick(e: MouseEvent) {
    if (downOnBackdrop && e.target === e.currentTarget) close()
    downOnBackdrop = false
  }
</script>

{#snippet lead(which: AuthTab, text: string)}
  <!-- Пояснение и ошибка сервера делят одно место: сообщение сменяет текст, а не раздвигает окно. -->
  <div class="lead text-meta">
    {#if serverError[which]}
      <p class="server-error" role="alert" in:rise={{ y: -4, duration: 200 }}>{serverError[which]}</p>
    {:else}
      <p class="text-muted" in:fadeOnly={{ duration: 180 }}>{text}</p>
    {/if}
  </div>
{/snippet}

{#snippet submitButton(idle: string, busy: string)}
  <button type="submit" class="submit text-ui font-semibold" class:busy={loading} disabled={loading} aria-live="polite">
    <span class="label" aria-hidden={loading}>{idle}</span>
    <span class="label alt" aria-hidden={!loading}>{busy}</span>
  </button>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div
  class="backdrop"
  class:closing
  onpointerdown={onBackdropDown}
  onclick={onBackdropClick}
  onkeydown={onKeydown}
  transition:fadeOnly|global={{ duration: 200 }}
>
  <div
    bind:this={panel}
    class="panel"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    aria-labelledby="auth-tab-{tab}"
    in:rise|global={{ y: 10, scale: 0.98, duration: 260 }}
    out:rise|global={{ y: 6, scale: 0.98, duration: 160 }}
  >
    <div class="flex items-center justify-between gap-4">
      <div class="seg" role="tablist" aria-label="Вход или регистрация">
        <span class="plate" class:right={tab === 'register'} aria-hidden="true"></span>
        {#each tabs as t, i (t.id)}
          <button
            bind:this={tabButtons[i]}
            id="auth-tab-{t.id}"
            type="button"
            role="tab"
            class="text-ui font-semibold"
            aria-selected={tab === t.id}
            aria-controls="auth-view-{t.id}"
            tabindex={tab === t.id ? 0 : -1}
            disabled={loading && tab !== t.id}
            onclick={() => selectTab(t.id)}
            onkeydown={onTabKey}>{t.label}</button
          >
        {/each}
      </div>
      <button type="button" class="close" aria-label="Закрыть" onclick={close}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path d="M3 3 11 11 M11 3 3 11" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
        </svg>
      </button>
    </div>

    <!-- Обе вкладки лежат в одной ячейке сетки; высота области — по активной вкладке и плавно меняется при переключении. -->
    <div class="views" style:height={viewsH > 0 ? `${viewsH}px` : null}>
      <div id="auth-view-login" class="view left" class:active={tab === 'login'} role="tabpanel" aria-labelledby="auth-tab-login" inert={tab !== 'login'} bind:offsetHeight={loginH}>
        <form class="form" novalidate onsubmit={(e) => submit('login', e)} aria-busy={loading}>
          {@render lead('login', 'Войдите, чтобы сохранять результаты и видеть статистику.')}
          <AuthField
            id="login-username"
            label="Логин"
            autocomplete="username"
            bind:value={username}
            bind:input={loginFirst}
            error={loginErrors.username}
            readonly={loading}
          />
          <AuthField
            id="login-password"
            label="Пароль"
            type="password"
            autocomplete="current-password"
            bind:value={loginPassword}
            error={loginErrors.password}
            readonly={loading}
          />
          {@render submitButton('Войти', 'Входим…')}
          <p class="switch text-meta text-muted">
            Нет аккаунта? <button type="button" class="link text-meta font-medium" onclick={() => selectTab('register', 'field')}
              >Зарегистрироваться</button
            >
          </p>
        </form>
      </div>

      <div id="auth-view-register" class="view right" class:active={tab === 'register'} role="tabpanel" aria-labelledby="auth-tab-register" inert={tab !== 'register'} bind:offsetHeight={regH}>
        <form class="form" novalidate onsubmit={(e) => submit('register', e)} aria-busy={loading}>
          {@render lead('register', 'Аккаунт нужен, чтобы сохранять результаты и попасть в рейтинг.')}
          <AuthField
            id="reg-username"
            label="Логин"
            autocomplete="username"
            bind:value={username}
            bind:input={regFirst}
            error={regErrors.username}
            hint="От 3 до 24 символов."
            readonly={loading}
          />
          <AuthField
            id="reg-email"
            label="Email"
            type="email"
            inputmode="email"
            autocomplete="email"
            bind:value={email}
            error={regErrors.email}
            readonly={loading}
          />
          <AuthField
            id="reg-password"
            label="Пароль"
            type="password"
            autocomplete="new-password"
            bind:value={regPassword}
            error={regErrors.password}
            hint="Не короче 8 символов."
            readonly={loading}
          />
          <AuthField
            id="reg-confirm"
            label="Повторите пароль"
            type="password"
            autocomplete="new-password"
            bind:value={confirm}
            error={regErrors.confirm}
            readonly={loading}
          />
          {@render submitButton('Создать аккаунт', 'Создаём аккаунт…')}
          <p class="switch text-meta text-muted">
            Уже есть аккаунт? <button type="button" class="link text-meta font-medium" onclick={() => selectTab('login', 'field')}>Войти</button>
          </p>
        </form>
      </div>
    </div>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    padding: 16px;
    overflow-y: auto;
    background: rgb(0 0 0 / 0.4);
  }
  .backdrop.closing {
    pointer-events: none;
  }
  .panel {
    width: 100%;
    max-width: 380px;
    max-height: calc(100dvh - 32px);
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 20px;
    border-radius: 14px;
    background: var(--color-surface);
    /* плавающий слой поверх затемнения — та же лёгкая тень, что у панели настроек */
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.14);
  }
  /* клик по пустому месту панели оставляет фокус внутри окна (Esc и Tab продолжают работать) */
  .panel:focus {
    outline: none;
  }

  /* ---- вкладки: плашка едет под активной ---- */
  .seg {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2px;
    padding: 3px;
    border-radius: 10px;
    background: var(--color-sunken);
  }
  .plate {
    position: absolute;
    top: 3px;
    bottom: 3px;
    left: 3px;
    width: calc((100% - 8px) / 2);
    border-radius: 8px;
    background: var(--color-surface);
    transition: transform var(--dur) var(--ease-out);
  }
  .plate.right {
    transform: translateX(calc(100% + 2px));
  }
  .seg button {
    position: relative;
    z-index: 1;
    padding: 6px 12px;
    border-radius: 8px;
    color: var(--color-muted);
    transition: transform var(--dur-press) var(--ease-out);
  }
  .seg button:hover,
  .seg button[aria-selected='true'] {
    color: var(--color-ink);
  }
  .seg button:active {
    transform: scale(0.98);
  }
  .seg button:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  .close {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    color: var(--color-muted);
    transition: transform var(--dur-press) var(--ease-out);
  }
  .close:hover {
    color: var(--color-ink);
    background: var(--color-sunken);
  }
  .close:active {
    transform: scale(0.94);
  }

  /* ---- содержимое вкладок: кросс-фейд со сдвигом в сторону переключения ---- */
  /* Высота окна плавно подстраивается под вкладку. Поля по 6px нужны, чтобы обрезка не съедала рамки фокуса. */
  .views {
    display: grid;
    box-sizing: content-box;
    margin: 14px -6px 0;
    padding: 6px;
    overflow: hidden;
    transition: height var(--dur-slow) var(--ease-out);
  }
  .view {
    grid-area: 1 / 1;
    align-self: start;
    display: flex;
    min-width: 0;
    opacity: 0;
    visibility: hidden;
    transition:
      opacity var(--dur-fast) var(--ease-out),
      transform var(--dur) var(--ease-out),
      visibility 0s linear var(--dur);
  }
  .view.left {
    transform: translateX(-16px);
  }
  .view.right {
    transform: translateX(16px);
  }
  .view.active {
    opacity: 1;
    visibility: visible;
    transform: none;
    transition:
      opacity var(--dur) var(--ease-out) 60ms,
      transform var(--dur) var(--ease-out),
      visibility 0s;
  }
  .form {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 10px;
  }

  .lead {
    display: grid;
    min-height: 2lh;
    margin-bottom: 4px;
  }
  .lead > p {
    grid-area: 1 / 1;
  }
  .server-error {
    align-self: start;
    padding: 6px 10px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--color-error) 10%, var(--color-surface));
    color: var(--color-error);
  }

  /* ---- кнопка отправки: подписи сменяются кросс-фейдом, ширина не меняется ---- */
  .submit {
    display: grid;
    margin-top: 4px;
    padding: 11px 18px;
    border-radius: 10px;
    background: var(--color-accent);
    color: #fff;
    transition: transform var(--dur-press) var(--ease-out);
  }
  .submit:hover {
    background: var(--color-accent-hover);
  }
  .submit:active {
    transform: scale(0.98);
  }
  .submit.busy {
    cursor: progress;
  }
  .label {
    grid-area: 1 / 1;
    transition:
      opacity var(--dur-fast) var(--ease-out),
      transform var(--dur-fast) var(--ease-out);
  }
  .label.alt {
    opacity: 0;
    transform: translateY(4px);
  }
  .busy .label {
    opacity: 0;
    transform: translateY(-4px);
  }
  .busy .label.alt {
    opacity: 0.85;
    transform: none;
  }

  .switch {
    text-align: center;
  }
  .link {
    color: var(--color-accent);
    border-radius: 4px;
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 3px;
    transition: transform var(--dur-press) var(--ease-out);
  }
  .link:hover {
    color: var(--color-accent-hover);
    text-decoration-color: currentColor;
  }
  .link:active {
    transform: scale(0.98);
  }
</style>
