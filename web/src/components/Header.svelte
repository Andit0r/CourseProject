<script lang="ts">
  import { rise } from '../lib/motion'
  import { auth, logout as signOut, openAuth } from '../lib/auth.svelte'
  import { hashFor, type Page } from '../lib/route'

  let { page, onnavigate }: { page: Page; onnavigate: (p: Page) => void } = $props()

  // Основная навигация. «Кабинет» здесь нет: он в меню пользователя.
  // «Админ» — только администратору.
  const links: { id: Page | null; label: string; href: string }[] = $derived([
    { id: 'train', label: 'Тренировка', href: '#/' },
    { id: 'leaderboard', label: 'Рейтинг', href: '#/leaderboard' },
    { id: 'theme', label: 'Тема', href: '#/theme' },
    ...(auth.user?.role === 'Admin' ? [{ id: 'admin' as Page, label: 'Админ', href: hashFor('admin') }] : []),
  ])

  function openCabinet(e: MouseEvent) {
    e.preventDefault()
    closeMenu(false)
    onnavigate('cabinet')
  }

  function onLogo(e: MouseEvent) {
    e.preventDefault()
    onnavigate('train')
  }

  // ---- меню пользователя ----
  let menuOpen = $state(false)
  let menuRoot: HTMLDivElement | undefined = $state()
  let menuButton: HTMLButtonElement | undefined = $state()

  function closeMenu(returnFocus = true) {
    menuOpen = false
    if (returnFocus) menuButton?.focus()
  }
  function onWindowPointer(e: PointerEvent) {
    if (menuOpen && menuRoot && !menuRoot.contains(e.target as Node)) closeMenu(false)
  }
  function onWindowKey(e: KeyboardEvent) {
    if (menuOpen && e.key === 'Escape') {
      e.stopImmediatePropagation()
      e.preventDefault()
      closeMenu()
    }
  }
  function logout() {
    closeMenu(false)
    signOut()
  }

  const initial = $derived(auth.user ? auth.user.username.slice(0, 1).toUpperCase() : '')
</script>

<svelte:window onpointerdown={onWindowPointer} onkeydowncapture={onWindowKey} />

<header class="hdr flex h-14 shrink-0 items-center gap-10 px-8">
  <a
    href="#/"
    class="logo flex items-center gap-1 rounded-md text-ui font-bold tracking-tight text-ink"
    onclick={onLogo}
  >
    Мастер печати<span class="h-[1.1em] w-[2px] bg-accent" aria-hidden="true"></span>
  </a>

  <nav aria-label="Разделы" class="flex items-center gap-6">
    {#each links as l (l.label)}
      {#if l.id}
        <a
          href={l.href}
          class="nav text-meta"
          class:active={page === l.id}
          aria-current={page === l.id ? 'page' : undefined}
          onclick={(e) => {
            e.preventDefault()
            onnavigate(l.id as Page)
          }}>{l.label}</a
        >
      {:else}
        <span class="nav disabled text-meta" aria-disabled="true" title="Скоро">{l.label}</span>
      {/if}
    {/each}
  </nav>

  <div class="ml-auto flex items-center gap-2">
    {#if auth.user}
      <div class="relative" bind:this={menuRoot}>
        <button
          bind:this={menuButton}
          type="button"
          class="user text-meta font-medium"
          class:on={menuOpen}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls="user-menu"
          onclick={() => (menuOpen = !menuOpen)}
        >
          <span class="avatar" aria-hidden="true">{initial}</span>
          <span class="uname">{auth.user.username}</span>
          <svg class="chev" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        {#if menuOpen}
          <div id="user-menu" class="menu"
            in:rise={{ y: -6, scale: 0.97, duration: 220 }}
            out:rise={{ y: -4, scale: 0.97, duration: 150 }} role="menu" aria-label="Меню пользователя">
            <a
              href={hashFor('cabinet')}
              class="item text-meta"
              class:current={page === 'cabinet'}
              role="menuitem"
              aria-current={page === 'cabinet' ? 'page' : undefined}
              onclick={openCabinet}>Кабинет</a
            >
            <button type="button" class="item text-meta" role="menuitem" onclick={logout}>Выйти</button>
          </div>
        {/if}
      </div>
    {:else}
      <button type="button" class="btn-ghost text-meta font-medium" aria-haspopup="dialog" onclick={() => openAuth('login')}>Войти</button>
      <button type="button" class="btn-dark text-meta font-semibold" aria-haspopup="dialog" onclick={() => openAuth('register')}>
        Создать аккаунт
      </button>
    {/if}
  </div>
</header>

<style>
  /* Навигация — тихая: без плашек, активный пункт отмечен синей точкой. */
  .nav {
    position: relative;
    padding: 6px 0;
    color: var(--color-muted);
    border-radius: 4px;
  }
  .nav:hover {
    color: var(--color-ink);
  }
  .nav.active {
    color: var(--color-ink);
  }
  .nav::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: -3px;
    width: 4px;
    height: 4px;
    margin-left: -2px;
    border-radius: 50%;
    background: var(--color-accent);
    opacity: 0;
    transform: scale(0);
    transition:
      transform 160ms ease,
      opacity 160ms ease;
  }
  .nav.active::after {
    opacity: 1;
    transform: scale(1);
  }
  .nav.disabled,
  .nav.disabled:hover {
    color: var(--color-faint);
    cursor: not-allowed;
  }
  .logo:hover {
    color: var(--color-accent);
  }

  .btn-ghost,
  .btn-dark {
    padding: 8px 14px;
    border-radius: 8px;
    transition:
      transform 100ms ease,
      opacity 120ms ease;
  }
  .btn-ghost {
    color: var(--color-muted);
  }
  .btn-ghost:hover {
    color: var(--color-ink);
    background: var(--color-sunken);
  }
  .btn-dark {
    background: var(--color-ink);
    color: #fff;
  }
  .btn-dark:hover {
    opacity: 0.88;
  }
  .btn-ghost:active,
  .btn-dark:active {
    transform: scale(0.97);
  }

  .user {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px 4px 4px;
    border-radius: 999px;
    color: var(--color-ink);
    transition: transform 100ms ease;
  }
  .user:hover,
  .user.on {
    background: var(--color-sunken);
  }
  .user:active {
    transform: scale(0.97);
  }
  .avatar {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--color-ink);
    color: #fff;
    font-weight: 700;
  }
  .chev {
    color: var(--color-muted);
    transition: transform 160ms ease;
  }
  .user.on .chev {
    transform: rotate(180deg);
  }

  .menu {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    z-index: 30;
    min-width: 160px;
    padding: 6px;
    border-radius: 12px;
    background: var(--color-surface);
    /* плавающий слой — лёгкая тень, как у панели настроек */
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.14);
    display: flex;
    flex-direction: column;
    transform-origin: top right;
  }
  .item {
    display: block;
    width: 100%;
    padding: 8px 10px;
    border-radius: 8px;
    text-align: left;
    color: var(--color-ink);
    transition: transform 100ms ease;
  }
  button.item:hover,
  a.item:hover {
    background: var(--color-bg);
  }
  button.item:active,
  a.item:active {
    transform: scale(0.98);
  }
  a.item.current {
    color: var(--color-accent);
  }

  /* Узкий экран: шапка в две строки — логотип и кнопки справа, навигация ниже; ник скрыт, остаётся аватар. */
  @media (max-width: 760px) {
    .hdr {
      flex-wrap: wrap;
      height: auto;
      min-height: 56px;
      gap: 8px 12px;
      padding: 10px 16px;
    }
    .logo {
      font-size: 0.875rem;
    }
    nav {
      order: 3;
      width: 100%;
      gap: 20px;
    }
    .btn-ghost,
    .btn-dark {
      padding: 7px 10px;
      white-space: nowrap;
    }
    .uname {
      display: none;
    }
  }
</style>
