<script lang="ts">
  import { auth } from '../lib/auth.svelte'
  import { rise } from '../lib/motion'
  import { appearance, setTheme, startCustomFrom } from '../lib/theme.svelte'
  import { deriveTokens, PRESETS, tokensFor, type ThemeId } from '../lib/themeColors'
  import { radioKeydown } from '../lib/themeRadio'
  import ThemeSwatch from './ThemeSwatch.svelte'
  import CustomThemeEditor from './CustomThemeEditor.svelte'
  import KeySoundPanel from './KeySoundPanel.svelte'

  const customOn = $derived(appearance.theme === 'custom')
  const ids: ThemeId[] = [...PRESETS.map((p) => p.id), 'custom']

  function choose(id: ThemeId) {
    if (id === 'custom') startCustomFrom(appearance.theme)
    setTheme(id)
  }
</script>

<div class="page h-full overflow-y-auto">
  <section class="mx-auto w-full max-w-[1080px] px-8 pb-10" aria-labelledby="theme-title">
    <div class="intro">
      <h1 id="theme-title" class="text-num font-bold">Тема</h1>
      <p class="mt-1.5 text-meta text-muted">
        Цвета сайта и звук клавиш.
        {auth.user ? 'Настройки сохраняются в аккаунте и работают на всех устройствах.' : 'Настройки сохраняются в этом браузере, после входа — в аккаунте.'}
      </p>
    </div>

    <div class="cols">
      <div class="min-w-0">
        <h2 id="colors-title" class="text-ui font-semibold">Цветовая тема</h2>
        <div
          class="cards"
          role="radiogroup"
          aria-labelledby="colors-title"
          tabindex="-1"
          onkeydown={(e) => radioKeydown(e, ids, appearance.theme, choose)}
        >
          {#each PRESETS as p (p.id)}
            {@const on = appearance.theme === p.id}
            <button
              type="button"
              role="radio"
              aria-checked={on}
              tabindex={on ? 0 : -1}
              class="card"
              class:on
              onclick={() => choose(p.id)}
            >
              <ThemeSwatch tokens={tokensFor(p.id, p.base)} selected={on} />
              <span class="name text-meta font-semibold">{p.name}</span>
              <span class="note text-meta text-muted">{p.note}</span>
            </button>
          {/each}

          <button
            type="button"
            role="radio"
            aria-checked={customOn}
            aria-controls="custom-editor"
            tabindex={customOn ? 0 : -1}
            class="card custom"
            class:on={customOn}
            onclick={() => choose('custom')}
          >
            <span class="custom-swatch">
              <ThemeSwatch tokens={deriveTokens(appearance.custom)} selected={customOn} compact />
            </span>
            <span class="flex min-w-0 flex-col">
              <span class="name text-meta font-semibold">Кастомная</span>
              <span class="note text-meta text-muted">Свои цвета: фон, текст, акцент и ошибка. Контраст проверяется автоматически.</span>
            </span>
          </button>
        </div>

        {#if appearance.theme === 'custom'}
          <div id="custom-editor" in:rise={{ y: -6, duration: 240 }}>
            <CustomThemeEditor />
          </div>
        {/if}
      </div>

      <div class="min-w-0">
        <KeySoundPanel />
      </div>
    </div>
  </section>
</div>

<style>
  .page {
    scrollbar-gutter: stable;
  }
  .intro {
    padding-top: clamp(16px, 4.5vh, 44px);
  }
  .cols {
    display: grid;
    gap: 36px;
    margin-top: clamp(16px, 3.5vh, 32px);
  }
  @media (min-width: 960px) {
    .cols {
      grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
      gap: 48px;
    }
  }

  .cards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin-top: 12px;
  }
  .cards:focus {
    outline: none;
  }
  @media (max-width: 560px) {
    .cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .card {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 2px;
    padding: 6px 6px 10px;
    border-radius: 12px;
    border: 2px solid transparent;
    background: var(--color-surface);
    text-align: left;
    color: var(--color-ink);
    transition: transform var(--dur-press) var(--ease-out);
  }
  .card:hover {
    border-color: var(--color-sunken);
  }
  .card:active {
    transform: scale(0.98);
  }
  .card.on {
    border-color: var(--color-accent);
  }
  .card .name {
    margin-top: 6px;
    padding: 0 4px;
  }
  .card .note {
    padding: 0 4px;
  }

  .card.custom {
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    gap: 12px;
    padding: 6px 12px 6px 6px;
  }
  .card.custom .name {
    margin-top: 0;
  }
  .custom-swatch {
    flex: 0 0 auto;
    width: 132px;
  }
</style>
