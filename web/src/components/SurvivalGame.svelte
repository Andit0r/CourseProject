<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte'
  import OnScreenKeyboard from './OnScreenKeyboard.svelte'
  import SurvivalResult from './SurvivalResult.svelte'
  import { authDialog } from '../lib/auth.svelte'
  import type { ResultPayload } from '../lib/api'
  import { LAYOUTS, hintFor, wrongLayout, type LayoutId } from '../lib/layouts'
  import { pluralRu } from '../lib/metrics'
  import { buildSurvivalPayload, type SaveState } from '../lib/results'
  import { playClick } from '../lib/sound'
  import type { TextSize } from '../lib/settings.svelte'
  import {
    DIFFICULTY_LABEL,
    Survival,
    formatFlow,
    formatTime,
    keyEffect,
    lanesFor,
    type Difficulty,
    type Phase,
    type SWord,
    type SurvivalSummary,
  } from '../lib/survival'
  import { applyScore, bestKey, loadBests, saveBests } from '../lib/survivalRecord'
  import { isPrintableKey } from '../lib/typing.svelte'
  import { shouldAcceptInput, compositionStepOk, isClipboardShortcut } from '../lib/inputGuard'
  import type { Lang } from '../lib/texts'
  import { getWords } from '../lib/wordBank.svelte'

  let {
    lang,
    difficulty,
    textSize,
    showKeyboard,
    showFinger,
    sound,
    layoutId,
    save = 'none',
    onfinish,
    onrestart,
    onretry,
    onlogin,
  }: {
    lang: Lang
    difficulty: Difficulty
    textSize: TextSize
    showKeyboard: boolean
    showFinger: boolean
    sound: boolean
    layoutId: LayoutId
    save?: SaveState
    /** Игра окончена: тело результата для отправки на сервер. */
    onfinish: (payload: ResultPayload) => void
    /** Игрок просит новую игру (Tab, «Играть снова»). */
    onrestart: () => void
    onretry?: () => void
    onlogin?: () => void
  } = $props()

  const modeLabel = $derived(`Выживание · ${DIFFICULTY_LABEL[difficulty]} · ${lang === 'ru' ? 'русский' : 'английский'}`)

  // ---- движок и его отражение в реактивном состоянии ----
  let game: Survival | null = null
  let seenVersion = -1
  let gameKey = $state(0)
  let gameDiff = $state<Difficulty>('grow')
  let gameLang = $state<Lang>('ru')
  let bests = $state(loadBests())
  const best = $derived(bests[bestKey(gameDiff, gameLang)] ?? 0)

  let phase = $state<Phase>('idle')
  let words = $state.raw<SWord[]>([])
  let leaving = $state.raw<SWord[]>([])
  let input = $state('')
  let targetId = $state(0)
  let missedId = $state(0)
  let invalid = $state(false)
  let nextCh = $state<string | null>(null)
  let saved = $state(0)
  let errors = $state(0)
  let accuracy = $state(100)
  let cpm = $state(0)
  let flow = $state(1)
  let lanes = $state(4)
  let shakeN = $state(0)
  let errFlash = $state(false)
  let layoutWarning = $state<string | null>(null)
  let pressed = $state<{ id: string; ok: boolean; n: number } | null>(null)
  let announce = $state('')
  let showResult = $state(false)
  let result = $state<{ summary: SurvivalSummary; best: number; isNew: boolean } | null>(null)

  let inputEl: HTMLInputElement | undefined = $state()
  let probe: HTMLSpanElement | undefined = $state()
  let fieldW = $state(0)
  let fieldH = $state(0)

  const hint = $derived(phase === 'over' ? null : hintFor(layoutId, nextCh))

  // ---- измерение слов: шрифт берётся один раз с пробного элемента и после загрузки веб-шрифта ----
  let ctx: CanvasRenderingContext2D | null = null
  let fontWeight = '600'
  let fontFamily = 'sans-serif'
  let letterSp = 0
  let padX = 0
  /** Номинальный размер слова (--wsize) с пробного элемента. */
  let fontPx = 18
  /**
   * Масштаб слов в поле (≤ 1). Высота дорожки = высота поля / число дорожек; если поле зажато
   * (большой текст, низкое окно), слово уменьшается, чтобы целиком влезть в свою дорожку и не выйти за поле.
   */
  let wscale = $state(1)
  /** Высота строки слова в долях его размера: line-height 1.3 + вертикальные отступы 2 × 0.08em. */
  const WORD_ROW = 1.46
  const MIN_WSCALE = 0.6
  function remeasure() {
    if (!probe) return
    const cs = getComputedStyle(probe)
    fontPx = parseFloat(cs.fontSize) || 18
    fontWeight = cs.fontWeight
    fontFamily = cs.fontFamily
    letterSp = parseFloat(cs.letterSpacing) || 0
    padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)
    ctx ??= document.createElement('canvas').getContext('2d')
  }
  /** Масштаб слов под реальную высоту дорожки; true — изменился. */
  function fitScale(h: number, n: number): boolean {
    const laneH = h > 0 && n > 0 ? h / n : 0
    const k = laneH > 0 ? Math.min(1, Math.max(MIN_WSCALE, laneH / (fontPx * WORD_ROW))) : 1
    const next = Math.floor(k * 100) / 100
    if (next === wscale) return false
    wscale = next
    return true
  }
  function measure(text: string): number {
    const px = fontPx * wscale
    const pad = padX * wscale
    if (!ctx) return text.length * px * 0.62 + pad
    ctx.font = `${fontWeight} ${px}px ${fontFamily}`
    return ctx.measureText(text).width + letterSp * wscale * text.length + pad + 1
  }
  const gapPx = () => Math.max(24, fontPx * wscale * 1.6)

  let timers: ReturnType<typeof setTimeout>[] = []
  function later(fn: () => void, ms: number) {
    timers.push(setTimeout(fn, ms))
  }
  function clearTimers() {
    for (const t of timers) clearTimeout(t)
    timers = []
  }

  function newGame() {
    clearTimers()
    remeasure()
    const rowH = fontPx * 1.75
    lanes = lanesFor(fieldH, rowH)
    fitScale(fieldH, lanes)
    gameDiff = difficulty
    gameLang = lang
    game = new Survival({
      difficulty,
      words: getWords(lang),
      width: Math.max(1, fieldW),
      lanes,
      measure,
      gap: gapPx(),
    })
    gameKey++
    seenVersion = -1
    leaving = []
    showResult = false
    result = null
    layoutWarning = null
    pressed = null
    announce = ''
    errFlash = false
    sync()
  }

  /** Перенос состояния движка в реактивные поля; присваивание того же значения ничего не перерисовывает. */
  function sync() {
    const g = game
    if (!g) return
    if (g.version !== seenVersion) {
      seenVersion = g.version
      words = g.words.slice()
    }
    phase = g.phase
    input = g.input
    const t = g.phase === 'over' ? null : g.target()
    targetId = t ? t.id : 0
    invalid = g.input !== '' && !t && g.phase !== 'over'
    nextCh = t ? (g.input.length < t.text.length ? t.text[g.input.length] : ' ') : null
    saved = g.saved
    errors = g.errors
    accuracy = Math.round(g.accuracy)
    cpm = g.elapsedMs < 2000 ? 0 : Math.round(g.cpm)
    flow = Math.round(g.flow * 10) / 10
    missedId = g.missed ? g.missed.id : 0
  }

  // ---- позиции слов: прямая запись transform, без реактивности и без layout ----
  const slots = new Map<number, { el: HTMLElement; px: number }>()
  function place(w: SWord, s: { el: HTMLElement; px: number }) {
    const px = Math.round(w.x)
    if (px === s.px) return
    s.px = px
    s.el.style.transform = 'translate3d(' + px + 'px,0,0)'
  }
  function slot(node: HTMLElement, w: SWord) {
    const s = { el: node, px: Number.NaN }
    slots.set(w.id, s)
    place(w, s)
    return {
      destroy() {
        // при пересоздании игры новый элемент с тем же id уже мог занять место
        if (slots.get(w.id) === s) slots.delete(w.id)
      },
    }
  }
  function render() {
    const g = game
    if (!g) return
    for (const w of g.words) {
      const s = slots.get(w.id)
      if (s) place(w, s)
    }
    sync()
  }

  // ---- цикл анимации: крутится только пока игра идёт ----
  $effect(() => {
    if (phase !== 'running') return
    let raf = 0
    let last = performance.now()
    const frame = (ts: number) => {
      const g = game
      if (!g || g.phase !== 'running') return
      g.step(ts - last)
      last = ts
      render()
      if ((g.phase as Phase) === 'over') handleOver()
      else raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  })

  function handleOver() {
    const g = game
    if (!g) return
    sync()
    const s = g.summary()
    const r = applyScore(bests, bestKey(gameDiff, gameLang), s.saved)
    if (r.isNew) {
      bests = r.bests
      saveBests(r.bests)
    }
    result = { summary: s, best: r.best, isNew: r.isNew }
    announce = `Игра окончена. Спасено ${s.saved} ${pluralRu(s.saved, ['слово', 'слова', 'слов'])}, время ${formatTime(s.durationMs)}.${r.isNew ? ' Новый рекорд.' : ''}`
    onfinish(buildSurvivalPayload(gameLang, s))
    // слово у границы остаётся подсвеченным на секунду, потом — экран итога
    later(() => (showResult = true), 900)
  }

  // ---- размеры поля ----
  $effect(() => {
    const w = fieldW
    const h = fieldH
    if (w <= 0) return
    untrack(() => {
      if (!game) return newGame()
      remeasure()
      const n = lanesFor(h, fontPx * 1.75)
      // дорожки меняем только пока игра не началась: на ходу слова остаются на своих
      if (game.phase === 'idle' && n !== game.lanes) return newGame()
      // на ходу число дорожек не меняется (слова остаются на своих): дорожки делят текущую высоту поля
      // в процентах, а слова масштабируются под высоту дорожки — за поле ничего не выходит
      const scaled = fitScale(h, game.lanes)
      if (scaled || Math.abs(w - game.width) > 0.5) game.resize(w, gapPx())
      render()
    })
  })

  // Сложность и язык меняет App через restart(); на смену размера текста пересчитываем ширины слов.
  $effect(() => {
    void textSize
    untrack(() => {
      if (!game || !probe) return
      queueMicrotask(() => {
        remeasure()
        if (game) fitScale(fieldH, game.lanes)
        game?.resize(game.width, gapPx())
        render()
      })
    })
  })

  onMount(() => {
    remeasure()
    focusInput()
    void document.fonts?.ready.then(() => {
      remeasure()
      if (game) {
        fitScale(fieldH, game.lanes)
        game.resize(game.width, gapPx())
        render()
      }
    })
  })
  onDestroy(clearTimers)

  export function restart() {
    newGame()
    focusInput()
  }
  export function focusInput() {
    inputEl?.focus({ preventScroll: true })
  }

  // ---- управление ----
  function setPaused(p: boolean) {
    const g = game
    if (!g) return
    if (p) g.pause()
    else g.resume()
    sync()
    announce = p ? 'Пауза' : ''
  }

  function flashKey(key: string, ok: boolean) {
    const hit = LAYOUTS[layoutId].lookup.get(key)
    if (hit) pressed = { id: hit.key.id, ok, n: (pressed?.n ?? 0) + 1 }
  }

  function press(key: string, ctrl: boolean) {
    const g = game
    if (!g) return
    const eff = keyEffect(g.phase)
    if (eff === 'ignore') return
    if (eff === 'resume') {
      // клавиша, снявшая паузу, только возобновляет игру: строка ввода не меняется
      setPaused(false)
      return
    }
    const wasIdle = g.phase === 'idle'
    if (key === 'Backspace') {
      g.backspace(ctrl)
      sync()
      return
    }
    if (key === ' ' || key === 'Enter') {
      if (wasIdle) g.start()
      const res = g.submit()
      if (res.kind === 'saved') {
        const gone = { ...res.word }
        leaving = [...leaving, gone]
        later(() => (leaving = leaving.filter((w) => w.id !== gone.id)), 260)
        flashKey(' ', true)
        if (sound) playClick(false)
      } else if (res.kind === 'miss') {
        shakeN++
        errFlash = true
        later(() => (errFlash = false), 520)
        flashKey(' ', false)
        if (sound) playClick(true)
      }
      sync()
      return
    }
    // символ слова
    const expected = nextCh
    g.type(key)
    sync()
    const ok = !invalid
    if (wrongLayout(lang, expected, key)) {
      layoutWarning =
        lang === 'ru'
          ? 'Похоже, включена английская раскладка — переключите на русскую'
          : 'Похоже, включена русская раскладка — переключите на английскую'
    } else if (ok) layoutWarning = null
    flashKey(key, ok)
    if (sound) playClick(!ok)
  }

  function isTypingTarget(t: EventTarget | null): boolean {
    return t === inputEl || t === document.body || t === null || t === document.documentElement
  }

  function onKeydown(e: KeyboardEvent) {
    if (authDialog.open || !game) return
    if (e.isComposing || e.key === 'Process' || e.key === 'Unidentified' || e.key === 'Dead') return
    if (!isTypingTarget(e.target)) return

    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      onrestart()
      return
    }
    if (game.phase === 'over' || showResult) {
      if (e.key === 'Enter' && showResult) {
        e.preventDefault()
        onrestart()
      }
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      if (game.phase === 'running') setPaused(true)
      else if (game.phase === 'paused') setPaused(false)
      return
    }
    if (e.metaKey || (e.ctrlKey && e.key !== 'Backspace') || (e.altKey && !e.ctrlKey && e.key.length !== 1)) return
    if (e.key !== 'Backspace' && e.key !== 'Enter' && !isPrintableKey(e.key)) return
    e.preventDefault()
    if (document.activeElement !== inputEl) focusInput()
    press(e.key, e.ctrlKey)
  }

  // Запасной путь: мобильные клавиатуры и IME присылают текст через beforeinput.
  // Вставка, перетаскивание, автозамена и insertText длиннее одного символа отбрасываются (lib/inputGuard).
  function onBeforeInput(e: InputEvent) {
    if (e.inputType === 'insertCompositionText') return
    e.preventDefault()
    if (!game || game.phase === 'over' || showResult) return
    if (!shouldAcceptInput(e.inputType, e.data)) return
    if (e.inputType === 'deleteContentBackward') press('Backspace', false)
    else if (e.inputType === 'deleteWordBackward') press('Backspace', true)
    else if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') press('Enter', false)
    else if (e.data) press(e.data === '\n' ? 'Enter' : e.data, false)
  }
  // Composition: слово растёт по 1–2 символа; скачок (подсказка клавиатуры, вставка) портит всё слово.
  let compLast = ''
  let compTainted = false
  function onCompositionStart() {
    compLast = ''
    compTainted = false
  }
  function onCompositionUpdate(e: CompositionEvent) {
    if (!compositionStepOk(compLast, e.data)) compTainted = true
    compLast = e.data ?? ''
  }
  function onCompositionEnd(e: CompositionEvent) {
    if (inputEl) inputEl.value = input
    const ok = !compTainted && compositionStepOk(compLast, e.data)
    compLast = ''
    compTainted = false
    if (!ok || !game || game.phase === 'over' || showResult) return
    for (const ch of e.data ?? '') press(ch, false)
  }
  function onInputKeydown(e: KeyboardEvent) {
    if (isClipboardShortcut(e)) e.preventDefault()
  }
  const blockEvent = (e: Event) => e.preventDefault()

  function onBlur() {
    if (game?.phase === 'running') setPaused(true)
  }

  const hintText = $derived(
    phase === 'idle'
      ? 'Нажмите любую клавишу, чтобы начать · слово дошло до красной границы — игра окончена'
      : 'Пробел или Enter — отправить слово · Esc — пауза · Tab — начать заново',
  )
  const placeholder = $derived(phase === 'idle' ? 'Нажмите любую клавишу, чтобы начать' : phase === 'paused' ? 'Пауза' : '')
</script>

<svelte:window onkeydown={onKeydown} onblur={() => game?.phase === 'running' && setPaused(true)} />

<div class="surv wsize-{textSize}">
  <span class="sr-only" role="status" aria-live="polite">{announce}</span>

  {#if showResult && result}
    <div class="result-row">
      <SurvivalResult
        summary={result.summary}
        best={result.best}
        isNew={result.isNew}
        {modeLabel}
        {onrestart}
        {save}
        {onretry}
        {onlogin}
      />
    </div>
  {:else}
    <div class="counters-row">
      <div class="counters" aria-live="off">
        <div class="hero">
          <div class="tnum text-hero font-bold text-accent" aria-label="Слов спасено">{saved}</div>
          <div class="hero-cap text-meta text-muted">
            <span>{pluralRu(saved, ['слово спасено', 'слова спасено', 'слов спасено'])}</span>
            <span>рекорд <b class="tnum text-ink">{best}</b></span>
          </div>
        </div>
        <div class="stats" class:idle={phase === 'idle'}>
          <div class="stat">
            <span class="tnum text-num font-bold">{formatFlow(flow)}</span>
            <span class="text-meta text-muted">скорость потока</span>
          </div>
          <div class="stat">
            <span class="tnum text-num font-bold">{cpm}</span>
            <span class="text-meta text-muted">зн/мин</span>
          </div>
          <div class="stat">
            <span class="tnum text-num font-bold">{accuracy}%</span>
            <span class="text-meta text-muted">точность</span>
          </div>
          <div class="stat">
            <span class="tnum text-num font-bold">{errors}</span>
            <span class="text-meta text-muted">{pluralRu(errors, ['ошибка', 'ошибки', 'ошибок'])}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="field-row">
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="field" class:paused={phase === 'paused'} onclick={focusInput}>
        <div class="edge" role="img" aria-label="Красная граница: если слово дойдёт до неё, игра окончена">
          <span aria-hidden="true">граница</span>
        </div>
        <div
          class="lanes"
          style:--lanes={lanes}
          style:--wscale={wscale}
          bind:clientWidth={fieldW}
          bind:clientHeight={fieldH}
        >
          <span class="t probe" bind:this={probe} aria-hidden="true">Ая</span>
          {#key gameKey}
            <div
              class="words"
              aria-hidden="true"
              oncopy={blockEvent}
              oncut={blockEvent}
              oncontextmenu={blockEvent}
              onselectstart={blockEvent}
              ondragstart={blockEvent}
            >
              {#each words as w (w.id)}
                <span class="w" use:slot={w} style:--lane={w.lane}>
                  <span class="t" class:target={w.id === targetId} class:fatal={w.id === missedId}
                    >{#if w.id === targetId && input !== '' && !invalid}<b class="typed">{w.text.slice(0, input.length)}</b
                      >{w.text.slice(input.length)}{:else}{w.text}{/if}</span
                  >
                </span>
              {/each}
              {#each leaving as w (w.id)}
                <span class="w" style:--lane={w.lane} style:transform="translate3d({Math.round(w.x)}px,0,0)">
                  <span class="t gone">{w.text}</span>
                </span>
              {/each}
            </div>
          {/key}
        </div>
      </div>
    </div>

    <div class="input-row">
      <div class="line-wrap" class:err={errFlash} class:shake-a={shakeN % 2 === 1} class:shake-b={shakeN > 0 && shakeN % 2 === 0}>
        <input
          bind:this={inputEl}
          class="line text-num"
          class:invalid
          type="text"
          value={input}
          {placeholder}
          aria-label="Строка ввода слова"
          aria-invalid={invalid}
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          onkeydown={onInputKeydown}
          onpaste={blockEvent}
          oncopy={blockEvent}
          oncut={blockEvent}
          ondrop={blockEvent}
          ondragover={blockEvent}
          ondragenter={blockEvent}
          oncontextmenu={blockEvent}
          oncompositionstart={onCompositionStart}
          oncompositionupdate={onCompositionUpdate}
          onblur={onBlur}
          onbeforeinput={onBeforeInput}
          oncompositionend={onCompositionEnd}
          oninput={(e) => {
            if (!(e as unknown as InputEvent).isComposing) e.currentTarget.value = input
          }}
        />
      </div>
      <div class="hint text-meta">
        {#if layoutWarning}
          <span class="warn">{layoutWarning}</span>
        {:else if phase === 'over'}
          &nbsp;
        {:else}
          {#if phase === 'paused'}<span class="font-semibold text-ink">Пауза.</span>
            Esc или любая клавиша — продолжить · Tab — начать заново{:else}{hintText}{/if}
        {/if}
      </div>
    </div>

    {#if showKeyboard}
      <div class="kb-row">
        <OnScreenKeyboard layout={layoutId} {hint} {showFinger} {pressed} />
      </div>
    {/if}
  {/if}
</div>

<style>
  .surv {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  .wsize-s {
    --wsize: clamp(1rem, 2.4vh, 1.5rem);
  }
  .wsize-m {
    --wsize: clamp(1.125rem, 2.9vh, 1.75rem);
  }
  .wsize-l {
    --wsize: clamp(1.25rem, 3.5vh, 2.125rem);
  }

  /* Верхний отступ задаёт App (--content-top): счётчики стоят там же, где на экране печати. */
  .counters-row {
    flex: none;
  }
  .counters {
    display: flex;
    align-items: flex-end;
    gap: 2rem;
  }
  .hero {
    display: flex;
    align-items: flex-end;
    gap: 10px;
  }
  .hero-cap {
    display: flex;
    flex-direction: column;
    padding-bottom: 0.15em;
  }
  .stats {
    display: flex;
    align-items: baseline;
    gap: 1.75rem;
    padding-bottom: 0.35em;
    transition: opacity 160ms ease;
  }
  .stats.idle {
    opacity: 0.45;
  }
  .stat {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }

  .field-row {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding-top: clamp(8px, 2vh, 24px);
  }
  /*
   * Высота поля — единственный источник: ровно та, что осталась в .field-row (без min-height, иначе поле
   * вылезает из своей строки под строку ввода). Полоса и дорожки лежат внутри абсолютно и по высоте
   * совпадают с полем; всё содержимое обрезается по его скруглённому прямоугольнику.
   */
  .field {
    --edge-w: 22px;
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    overflow: hidden;
    isolation: isolate;
    border-radius: 12px;
    background: var(--color-surface);
    cursor: text;
  }
  /* Красная граница: полоса с подписью, чтобы смысл не зависел от цвета. */
  .edge {
    position: absolute;
    inset: 0 auto 0 0;
    width: var(--edge-w);
    display: grid;
    place-items: center;
    overflow: hidden;
    background: var(--color-error);
    color: var(--color-on-accent, #fff);
    font-size: var(--text-meta);
    font-weight: 700;
    letter-spacing: 0.06em;
    user-select: none;
  }
  /* Поворачивается только подпись, сама полоса не трансформируется и не создаёт отдельный слой поверх соседей. */
  .edge span {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    white-space: nowrap;
  }
  .lanes {
    position: absolute;
    inset: 0 0 0 var(--edge-w);
    overflow: hidden;
    transition: opacity 160ms ease;
    /* летящие слова — цель набора: не выделяются и не копируются */
    -webkit-user-select: none;
    user-select: none;
  }
  .paused .lanes {
    opacity: 0.35;
  }
  .words {
    position: absolute;
    inset: 0;
  }
  .w {
    position: absolute;
    left: 0;
    top: calc(var(--lane) * 100% / var(--lanes));
    height: calc(100% / var(--lanes));
    display: flex;
    align-items: center;
    white-space: nowrap;
    will-change: transform;
    pointer-events: none;
  }
  .t {
    padding: 0.08em 0.4em;
    border-radius: 8px;
    font-size: var(--wsize);
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: 0.01em;
    color: var(--color-ink);
  }
  /* Слова в поле — в масштабе дорожки (--wscale ≤ 1); пробный элемент остаётся номинального размера. */
  .w .t {
    font-size: calc(var(--wsize) * var(--wscale, 1));
  }
  .probe {
    position: absolute;
    visibility: hidden;
    pointer-events: none;
  }
  .t.target {
    background: var(--color-accent-soft);
  }
  .typed {
    color: var(--color-accent);
    font-weight: 600;
  }
  .t.fatal {
    color: var(--color-error);
    background: var(--color-error-soft, transparent);
    text-decoration: underline wavy var(--color-error);
    text-decoration-thickness: 1.5px;
    text-underline-offset: 0.2em;
  }
  .t.gone {
    animation: vanish 220ms var(--ease-out) both;
  }
  @keyframes vanish {
    to {
      opacity: 0;
      transform: translateY(-10px) scale(0.9);
    }
  }

  .input-row {
    flex: none;
    padding-top: clamp(8px, 1.6vh, 16px);
  }
  .line-wrap {
    border-bottom: 2px solid transparent;
    border-radius: 10px;
    background: var(--color-sunken);
    transition: border-color 120ms ease;
  }
  .line-wrap.err {
    border-bottom-color: var(--color-error);
  }
  .line-wrap.shake-a {
    animation: shake-a 240ms var(--ease-out);
  }
  .line-wrap.shake-b {
    animation: shake-b 240ms var(--ease-out);
  }
  @keyframes shake-a {
    20% {
      transform: translateX(-5px);
    }
    50% {
      transform: translateX(4px);
    }
    80% {
      transform: translateX(-2px);
    }
  }
  @keyframes shake-b {
    20% {
      transform: translateX(-5px);
    }
    50% {
      transform: translateX(4px);
    }
    80% {
      transform: translateX(-2px);
    }
  }
  .line {
    display: block;
    width: 100%;
    height: clamp(40px, 6vh, 52px);
    padding: 0 16px;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: var(--color-ink);
    font-weight: 600;
    caret-color: var(--color-accent);
  }
  .line::placeholder {
    color: var(--color-muted);
    font-weight: 500;
  }
  .line:focus {
    outline: none;
  }
  .line-wrap:has(.line:focus-visible) {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
  .line.invalid {
    color: var(--color-error);
    text-decoration: underline wavy var(--color-error);
    text-decoration-thickness: 1.5px;
    text-underline-offset: 0.2em;
  }
  .hint {
    margin-top: clamp(4px, 1vh, 10px);
    min-height: 1.35em;
    color: var(--color-muted);
  }
  .warn {
    color: var(--color-error);
    font-weight: 600;
  }

  .kb-row {
    flex: none;
    padding-top: clamp(6px, 2vh, 24px);
  }
  /* Итог игры: от того же верхнего края; не помещается — прокручивается внутри. */
  .result-row {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding-bottom: 12px;
    overflow-x: hidden;
    overflow-y: auto;
  }

  @media (max-width: 900px) {
    .kb-row :global(.kb-wrap) {
      --k: clamp(16px, calc((100vw - 48px) / 19), 34px);
      --gap: 3px;
    }
    .counters,
    .stats {
      flex-wrap: wrap;
      row-gap: 6px;
    }
    .counters {
      gap: 0.75rem 1.25rem;
    }
    .stats {
      gap: 0.5rem 1rem;
    }
  }
  /*
   * Низкое окно (широкое): поле начинается от общего верхнего края (как счётчики экрана печати),
   * поэтому чуть сжимаем экранную клавиатуру игры, чтобы поле в 4 дорожки и клавиатура поместились.
   */
  @media (max-height: 820px) and (min-width: 901px) {
    .surv .kb-row :global(.kb-wrap) {
      --k: clamp(24px, 4.9vh, 46px);
    }
    .surv .kb-row {
      padding-top: clamp(6px, 1.4vh, 24px);
    }
  }
</style>
