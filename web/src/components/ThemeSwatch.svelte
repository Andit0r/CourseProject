<script lang="ts">
  import type { ThemeTokens } from '../lib/themeColors'

  // Мини-предпросмотр темы плоскими цветами: строка текста (набрано, ошибка, курсор, осталось)
  // и три «клавиши», одна подсвечена акцентом.
  let { tokens, selected = false, compact = false }: { tokens: ThemeTokens; selected?: boolean; compact?: boolean } = $props()
</script>

<span class="sw" class:compact style:background={tokens.bg} aria-hidden="true">
  <span class="line">
    <span class="bar" style:background={tokens.ink} style:width="30%"></span>
    <span class="bar" style:background={tokens.error} style:width="11%"></span>
    <span class="caret" style:background={tokens.accent}></span>
    <span class="bar" style:background={tokens.faint} style:width="34%"></span>
  </span>
  <span class="keys">
    <span class="key" style:background={tokens.surface}></span>
    <span class="key" style:background={tokens.accent}></span>
    <span class="key" style:background={tokens.surface}></span>
    <span class="key wide" style:background={tokens['accent-soft']}></span>
  </span>
  <span class="check" class:shown={selected}>
    <svg width="10" height="10" viewBox="0 0 12 12"
      ><path d="M2.5 6.2 5 8.5 9.5 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg
    >
  </span>
</span>

<style>
  .sw {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 7px;
    height: 54px;
    padding: 0 12px;
    border-radius: 8px;
    /* тонкая граница только у образца цвета: светлый образец на светлом фоне иначе теряется */
    outline: 1px solid color-mix(in oklab, var(--color-ink) 8%, transparent);
    outline-offset: -1px;
    overflow: hidden;
  }
  .sw.compact {
    height: 46px;
    gap: 6px;
  }
  .line,
  .keys {
    display: flex;
    align-items: center;
    gap: 3px;
  }
  .bar {
    height: 5px;
    border-radius: 3px;
  }
  .caret {
    width: 2px;
    height: 11px;
    border-radius: 1px;
  }
  .key {
    width: 12px;
    height: 9px;
    border-radius: 2px;
  }
  .key.wide {
    width: 22px;
  }
  .check {
    position: absolute;
    top: 6px;
    right: 6px;
    display: grid;
    place-items: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--color-accent);
    color: var(--color-on-accent);
    opacity: 0;
    transform: scale(0.6);
    transition:
      opacity var(--dur-fast) var(--ease-out),
      transform var(--dur) var(--ease-out);
  }
  .check.shown {
    opacity: 1;
    transform: none;
  }
</style>
