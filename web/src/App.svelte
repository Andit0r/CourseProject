<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import Header from './components/Header.svelte'
  import ModeTabs from './components/ModeTabs.svelte'
  import Counters from './components/Counters.svelte'
  import TypingArea from './components/TypingArea.svelte'
  import OnScreenKeyboard from './components/OnScreenKeyboard.svelte'
  import SettingsPopover from './components/SettingsPopover.svelte'
  import Result from './components/Result.svelte'
  import ThemePage from './components/ThemePage.svelte'
  import AuthDialog from './components/AuthDialog.svelte'
  import ModeNotice from './components/ModeNotice.svelte'
  import SpecialChars from './components/SpecialChars.svelte'
  import SurvivalGame from './components/SurvivalGame.svelte'
  import { auth, authDialog, logout, openAuth, restore } from './lib/auth.svelte'
  import { api, ApiError, type ResultLanguage, type ResultPayload } from './lib/api'
  import { buildResultPayload, type SaveState } from './lib/results'
  import { rise } from './lib/motion'
  import {
    prefs,
    savePrefs,
    isValidSeconds,
    isValidWords,
    type CodeLang,
    type ModeKind,
    type QuoteLen,
  } from './lib/settings.svelte'
  import { DIFFICULTY_LABEL, type Difficulty } from './lib/survival'
  import { TypingSession, isPrintableKey, type Mode } from './lib/typing.svelte'
  import { shouldAcceptInput, compositionStepOk, isClipboardShortcut } from './lib/inputGuard'
  import { cpm as calcCpm, pluralRu, type RunSummary } from './lib/metrics'
  import { makeWords, type Lang } from './lib/texts'
  import { getWords, refreshWords } from './lib/wordBank.svelte'
  import { peekContent } from './lib/content'
  import { LAYOUTS, hintFor, wrongLayout, type LayoutId } from './lib/layouts'
  import {
    CODE_LANG_NAME,
    QUOTE_LEN_LABEL,
    formatSource,
    loadCode,
    loadQuotes,
    pickItem,
    pickQuote,
    specialChars,
  } from './lib/quotes'
  import { makeWeakText, weakLetters } from './lib/weakWords'
  import { playClick } from './lib/sound'
  import { hashFor, pageFromHash, type Page } from './lib/route'
  import LeaderboardPage from './components/LeaderboardPage.svelte'
  import CabinetPage from './components/CabinetPage.svelte'
  import AdminPage from './components/admin/AdminPage.svelte'

  let page = $state<Page>(pageFromHash(location.hash))

  function navigate(p: Page) {
    // Уже в админке: хэш с вкладкой не сбрасываем.
    if (p === 'admin' && page === 'admin') return
    page = p
    history.replaceState(null, '', hashFor(p))
    if (p === 'train') queueMicrotask(focusInput)
  }

  // ---- забег ----
  function currentMode(): Mode {
    switch (prefs.mode) {
      case 'time':
        return { kind: 'time', seconds: prefs.seconds }
      case 'words':
        return { kind: 'words', count: prefs.words }
      case 'quotes':
        return { kind: 'quotes' }
      case 'code':
        return { kind: 'code' }
      case 'errors':
        return { kind: 'errors', count: prefs.words }
      case 'survival':
        // «Выживание» не использует TypingSession: у него свой движок (SurvivalGame).
        return { kind: 'time', seconds: prefs.seconds }
    }
  }

  /** Раскладка экранной клавиатуры и подсказок: в «Коде» — английская QWERTY с Enter. */
  const layoutId = $derived<LayoutId>(prefs.mode === 'code' ? 'code' : prefs.lang)
  /** Язык набираемого текста (для предупреждения о раскладке). */
  const textLang = $derived<Lang>(prefs.mode === 'code' ? 'en' : prefs.lang)

  const session = new TypingSession('', currentMode())
  let now = $state(performance.now())
  let summary = $state<RunSummary | null>(null)
  let layoutWarning = $state<string | null>(null)
  let pressed = $state<{ id: string; ok: boolean; n: number } | null>(null)
  let settingsOpen = $state(false)
  let focused = $state(false)
  let inputEl: HTMLInputElement | undefined = $state()
  let surv: SurvivalGame | undefined = $state()
  /** Игра «Выживание» окончена, результат ждёт отправки/показан. */
  let survOver = $state(false)

  function focusInput() {
    if (prefs.mode === 'survival') surv?.focusInput()
    else inputEl?.focus({ preventScroll: true })
  }

  let textKey = $state(0)

  // ---- подготовка текста ----
  // «Время»/«Слова» — синхронно; «Цитаты»/«Код» грузят данные лениво (отдельные чанки);
  // «Работа над ошибками» запрашивает слабые буквы пользователя.
  type TextState = 'ready' | 'loading' | 'failed' | 'guest' | 'nodata'
  let textState = $state<TextState>('ready')
  /** Пока новый текст готовится, ввод не принимается (индикатор загрузки — только если это заметно долго). */
  let preparing = $state(false)
  /** Источник текущей цитаты/сниппета. */
  let source = $state<string | null>(null)
  /** Слабые буквы, на которые собран текст «Работы над ошибками». */
  let weakShown = $state<string[]>([])
  /** Последний показанный текст по ключу «режим:язык» — чтобы не повторять его подряд. */
  const lastText = new Map<string, string>()
  let loadSeq = 0
  /** Словарь текущего забега «Время/Слова»: подмена серверным словарём его не меняет. */
  let runWords: readonly string[] | null = null

  // Серверный словарь слов подгружается в фоне при старте и смене языка; влияет только на новые тексты.
  $effect(() => {
    const l = prefs.lang
    untrack(() => void refreshWords(l))
  })

  function applyText(text: string, src: string | null = null) {
    session.reset(text, currentMode())
    source = src
    textState = 'ready'
    preparing = false
    textKey++
    now = performance.now()
  }

  function setState(s: TextState) {
    session.reset('', currentMode())
    source = null
    textState = s
    preparing = false
  }

  async function loadText(): Promise<void> {
    const seq = ++loadSeq
    const mode = prefs.mode
    const lang = prefs.lang
    if (mode === 'survival') {
      // поле и слова готовит SurvivalGame
      session.reset('', currentMode())
      source = null
      textState = 'ready'
      preparing = false
      return
    }
    if (mode === 'time' || mode === 'words') {
      runWords = getWords(lang)
      applyText(makeWords(lang, mode === 'time' ? 120 : prefs.words, Math.random, runWords))
      return
    }
    if (mode === 'errors' && !auth.user) {
      // Пока восстанавливается сессия по сохранённому токену — «загрузка», иначе — приглашение войти.
      setState(auth.token ? 'loading' : 'guest')
      return
    }

    // Контента нового языка/варианта ещё нет в кэше — сразу убираем прежний текст (не ждём таймер:
    // главный поток может быть занят разбором данных). Из кэша — без мигания состояния.
    if (mode === 'quotes' && !peekContent('quotes', lang)) setState('loading')
    else if (mode === 'code' && !peekContent('code', prefs.codeLang)) setState('loading')
    preparing = true
    // Индикатор — только если загрузка заметна; данные из кэша приходят за микротаск.
    const slow = setTimeout(() => {
      if (seq === loadSeq && preparing) setState('loading')
    }, 160)
    try {
      if (mode === 'quotes') {
        const items = await loadQuotes(lang)
        if (seq !== loadSeq) return
        const key = `quotes:${lang}`
        const q = pickQuote(items, prefs.quoteLen, lastText.get(key) ?? null)
        if (!q) return setState('failed')
        lastText.set(key, q.t)
        applyText(q.t, q.s ? formatSource(q.s) : null)
      } else if (mode === 'code') {
        const codeLang = prefs.codeLang
        const items = await loadCode(codeLang)
        if (seq !== loadSeq) return
        const key = `code:${codeLang}`
        const c = pickItem(items, lastText.get(key) ?? null)
        if (!c) return setState('failed')
        lastText.set(key, c.t)
        applyText(c.t, c.s ? formatSource(c.s) : null)
      } else {
        const keys = await api.getWeakKeys(5)
        if (seq !== loadSeq) return
        const letters = weakLetters(Array.isArray(keys) ? keys : [], lang)
        if (letters.length === 0) return setState('nodata')
        weakShown = letters.map((k) => k.key)
        applyText(makeWeakText(getWords(lang), letters, prefs.words))
      }
    } catch (e) {
      if (seq !== loadSeq) return
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        logout()
        setState('guest')
      } else setState('failed')
    } finally {
      clearTimeout(slow)
    }
  }

  function restart(newText = true) {
    summary = null
    survOver = false
    resetSave()
    layoutWarning = null
    if (prefs.mode === 'survival') {
      void loadText()
      surv?.restart()
      return
    }
    now = performance.now()
    if (newText || textState !== 'ready' || session.target === '') void loadText()
    else {
      loadSeq++
      session.reset(session.target, currentMode())
      textKey++
    }
    focusInput()
  }

  void loadText()

  function finishRun() {
    summary = session.summary()
    const language: ResultLanguage = session.mode.kind === 'code' ? prefs.codeLang : prefs.lang
    pendingPayload = buildResultPayload(session.mode, language, summary, session.keys)
    runId++
    if (auth.user) void submitResult()
    else saveState = 'guest'
  }

  function finishSurvival(payload: ResultPayload) {
    survOver = true
    pendingPayload = payload
    runId++
    if (auth.user) void submitResult()
    else saveState = 'guest'
  }

  // ---- сохранение результата ----
  let saveState = $state<SaveState>('none')
  let pendingPayload: ResultPayload | null = null
  let runId = 0

  function resetSave() {
    runId++
    pendingPayload = null
    saveState = 'none'
  }

  async function submitResult() {
    const payload = pendingPayload
    const id = runId
    // Гостю ничего не отправляем.
    if (!payload || !auth.user || saveState === 'saving') return
    saveState = 'saving'
    try {
      await api.saveResult(payload)
      if (id === runId) saveState = 'saved'
    } catch (e) {
      if (id !== runId) return
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        // токен недействителен или пользователь заблокирован
        logout()
        saveState = 'guest'
      } else saveState = 'error'
    }
  }

  // Вошли, пока открыт итог гостевого забега, — сохраняем его; вышли — показываем приглашение войти.
  $effect(() => {
    const user = auth.user
    untrack(() => {
      if ((!summary && !survOver) || !pendingPayload) return
      if (user && saveState === 'guest') void submitResult()
      else if (!user && saveState === 'error') saveState = 'guest'
    })
  })

  // «Работа над ошибками» зависит от пользователя: вошёл/вышел — пересобираем текст (если не идёт забег).
  let textUser: string | null | undefined = undefined
  $effect(() => {
    const user = auth.user?.username ?? null
    untrack(() => {
      const first = textUser === undefined
      const changed = textUser !== user
      textUser = user
      if (first || !changed || prefs.mode !== 'errors' || summary) return
      if (session.status === 'running' || session.status === 'paused') return
      restart()
    })
  })

  // Тик таймера, пока идёт забег.
  $effect(() => {
    if (session.status !== 'running') return
    const id = setInterval(() => {
      now = performance.now()
      if (session.tick(now)) finishRun()
    }, 100)
    return () => clearInterval(id)
  })

  function setMode(m: ModeKind) {
    prefs.mode = m
    savePrefs()
    restart()
  }
  function setOption(v: number) {
    if (prefs.mode === 'time') {
      if (!isValidSeconds(v)) return
      prefs.seconds = v
    } else {
      if (!isValidWords(v)) return
      prefs.words = v
    }
    savePrefs()
    restart()
  }
  function setLang(l: Lang) {
    prefs.lang = l
    savePrefs()
    restart()
  }
  function setQuoteLen(v: QuoteLen) {
    prefs.quoteLen = v
    savePrefs()
    restart()
  }
  function setDifficulty(v: Difficulty) {
    if (prefs.difficulty === v) return
    prefs.difficulty = v
    savePrefs()
    restart()
  }
  function setCodeLang(v: CodeLang) {
    prefs.codeLang = v
    savePrefs()
    restart()
  }

  // ---- клавиатура ----
  function isTypingTarget(t: EventTarget | null): boolean {
    return t === inputEl || t === document.body || t === null || t === document.documentElement
  }

  /** Можно ли сейчас печатать: текст готов, итог не показан. */
  function canType(): boolean {
    return !summary && session.status !== 'finished' && textState === 'ready' && !preparing
  }

  function onKeydown(e: KeyboardEvent) {
    if (page !== 'train' || authDialog.open || prefs.mode === 'survival') return
    if (e.isComposing || e.key === 'Process' || e.key === 'Unidentified' || e.key === 'Dead') return
    const inTyping = isTypingTarget(e.target)

    if (e.key === 'Tab' && !e.shiftKey && inTyping) {
      e.preventDefault()
      restart()
      return
    }
    if (e.key === 'Escape' && inTyping) {
      e.preventDefault()
      session.togglePause(performance.now())
      return
    }
    if (e.metaKey || (e.ctrlKey && e.key !== 'Backspace') || (e.altKey && !e.ctrlKey && e.key.length !== 1)) return
    // В «Коде» Enter набирает перевод строки.
    const key = e.key === 'Enter' && prefs.mode === 'code' ? '\n' : e.key
    if (key !== 'Backspace' && key !== '\n' && !isPrintableKey(key)) return
    // Печать при фокусе на кнопке/поле — не перехватываем (пробел/Enter нажимают кнопки).
    if (!inTyping) return
    if (!canType()) return

    e.preventDefault()
    if (document.activeElement !== inputEl) focusInput()
    processKey(key, e.ctrlKey)
  }

  // Запасной путь ввода: мобильные клавиатуры, IME и автоматизация присылают
  // текст через beforeinput/compositionend без осмысленного keydown.
  // Вставка, перетаскивание, автозамена и insertText длиннее одного символа отбрасываются
  // (lib/inputGuard): иначе целевой текст можно вставить из буфера и он засчитается как набранный.
  function onBeforeInput(e: InputEvent) {
    if (e.inputType === 'insertCompositionText') return
    e.preventDefault()
    if (!canType() || !shouldAcceptInput(e.inputType, e.data)) return
    if (e.inputType === 'deleteContentBackward') processKey('Backspace', false)
    else if (e.inputType === 'deleteWordBackward') processKey('Backspace', true)
    else if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') {
      if (prefs.mode === 'code') processKey('\n', false)
    } else if (e.data) processKey(e.data, false)
  }
  // Composition (IME, мобильные клавиатуры набирают слово через неё): слово должно расти
  // по 1–2 символа за обновление; скачок (подстановка подсказки, вставка) портит всё слово.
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
    if (inputEl) inputEl.value = ''
    const ok = !compTainted && compositionStepOk(compLast, e.data)
    compLast = ''
    compTainted = false
    if (!ok || !canType()) return
    for (const ch of e.data ?? '') processKey(ch, false)
  }
  /** Поле ввода: горячие клавиши буфера обмена ничего не делают. */
  function onInputKeydown(e: KeyboardEvent) {
    if (isClipboardShortcut(e)) e.preventDefault()
  }
  const blockEvent = (e: Event) => e.preventDefault()

  function processKey(key: string, ctrl: boolean) {
    const t = performance.now()
    const expected = session.nextChar
    let res
    if (key === 'Backspace' && ctrl) {
      // Ctrl+Backspace — стереть слово целиком
      do res = session.handleKey('Backspace', t)
      while (session.input.length > 0 && !/[ \n]/.test(session.input[session.input.length - 1]))
    } else {
      res = session.handleKey(key, t)
    }
    now = t

    if (key !== 'Backspace') {
      if (wrongLayout(textLang, expected, key)) {
        layoutWarning =
          textLang === 'ru'
            ? 'Похоже, включена английская раскладка — переключите на русскую'
            : 'Похоже, включена русская раскладка — переключите на английскую'
      } else if (res === 'typed') layoutWarning = null
    }

    const hit = key === 'Backspace' ? undefined : LAYOUTS[layoutId].lookup.get(key)
    if (hit) pressed = { id: hit.key.id, ok: res !== 'error', n: (pressed?.n ?? 0) + 1 }
    if (prefs.sound && res !== 'ignored') playClick(res === 'error')

    // «Время»: подкладываем текст, пока не кончился.
    if (session.mode.kind === 'time' && session.target.length - session.input.length < 120) {
      session.extend(' ' + makeWords(prefs.lang, 40, Math.random, runWords ?? undefined))
    }
    if (res === 'finished') finishRun()
  }

  onMount(() => {
    focusInput()
    void restore().then(() => {
      // Сессию восстановить не удалось (сервер недоступен) — для «Работы над ошибками» показываем вход.
      if (prefs.mode === 'errors' && !auth.user && textState === 'loading') setState('guest')
    })
  })

  // ---- производные для вывода ----
  const elapsed = $derived(session.elapsed(now))
  const liveWpm = $derived(session.liveWpm(now))
  const liveCpm = $derived(elapsed < 1000 ? 0 : calcCpm(session.correctChars, elapsed))
  const totalWords = $derived(session.target === '' ? 0 : session.target.split(' ').length)
  const totalLines = $derived(session.target === '' ? 0 : session.target.split('\n').length)
  const currentLine = $derived.by(() => {
    let n = 1
    for (const ch of session.input) if (ch === '\n') n++
    return Math.min(n, Math.max(1, totalLines))
  })
  const big = $derived.by(() => {
    const m = session.mode
    switch (m.kind) {
      case 'time':
        return String(Math.ceil(session.remaining(now) / 1000))
      case 'words':
      case 'errors':
        return `${session.wordsTyped}/${m.count}`
      case 'quotes':
        return `${session.wordsTyped}/${totalWords}`
      case 'code':
        return `${currentLine}/${totalLines}`
    }
  })
  const bigLabel = $derived(
    session.mode.kind === 'time' ? 'осталось секунд' : session.mode.kind === 'code' ? 'строка из' : 'набрано слов из',
  )
  const timer = $derived(session.mode.kind !== 'time' ? `${Math.floor(elapsed / 1000)} с` : null)
  const hint = $derived(summary || textState !== 'ready' ? null : hintFor(layoutId, session.nextChar))
  const specials = $derived(prefs.mode === 'code' ? specialChars(session.target) : [])
  const langName = $derived(prefs.lang === 'ru' ? 'русский' : 'английский')
  const modeLabel = $derived.by(() => {
    switch (prefs.mode) {
      case 'time':
        return `Время ${prefs.seconds} ${pluralRu(prefs.seconds, ['секунда', 'секунды', 'секунд'])} · ${langName}`
      case 'words':
        return `Слова, ${prefs.words} · ${langName}`
      case 'quotes':
        return `Цитаты · ${QUOTE_LEN_LABEL[prefs.quoteLen].toLowerCase()} · ${langName}`
      case 'code':
        return `Код · ${CODE_LANG_NAME[prefs.codeLang]}`
      case 'errors':
        return `Работа над ошибками · ${prefs.words} ${pluralRu(prefs.words, ['слово', 'слова', 'слов'])} · ${langName}`
      case 'survival':
        return `Выживание · ${DIFFICULTY_LABEL[prefs.difficulty]} · ${langName}`
    }
  })
  const resultTitle = $derived(
    prefs.mode === 'quotes'
      ? 'Цитата набрана'
      : prefs.mode === 'code'
        ? 'Код набран'
        : prefs.mode === 'errors'
          ? 'Слабые буквы: итог'
          : 'Результат забега',
  )
</script>

<svelte:window onkeydown={onKeydown} onhashchange={() => (page = pageFromHash(location.hash))} />

<div class="app-root grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
  <Header {page} onnavigate={navigate} />

  {#if page === 'train'}
    <main class="train mx-auto grid min-h-0 w-full max-w-[1080px] px-8" in:rise={{ y: 6, duration: 260 }}>
      <input
        bind:this={inputEl}
        class="sr-only"
        type="text"
        aria-label="Поле ввода текста"
        aria-hidden={prefs.mode === 'survival'}
        tabindex={prefs.mode === 'survival' ? -1 : 0}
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
        onfocus={() => (focused = true)}
        onblur={() => {
          focused = false
          // ушли из поля ввода (настройки, другая вкладка) — ставим забег на паузу
          if (session.status === 'running') session.pause(performance.now())
        }}
        onbeforeinput={onBeforeInput}
        oncompositionend={onCompositionEnd}
        oninput={(e) => {
          if (!(e as unknown as InputEvent).isComposing) e.currentTarget.value = ''
        }}
      />
      <div class="tabs-row">
        <ModeTabs
          mode={prefs.mode}
          option={prefs.mode === 'time' ? prefs.seconds : prefs.words}
          lang={prefs.lang}
          quoteLen={prefs.quoteLen}
          codeLang={prefs.codeLang}
          difficulty={prefs.difficulty}
          onmode={setMode}
          onoption={setOption}
          onlang={setLang}
          onquotelen={setQuoteLen}
          oncodelang={setCodeLang}
          ondifficulty={setDifficulty}
        >
          {#snippet settings()}
            <SettingsPopover bind:open={settingsOpen} />
          {/snippet}
        </ModeTabs>
      </div>

      {#if prefs.mode === 'survival'}
        <div class="surv-row min-h-0" in:rise={{ y: 6, duration: 240 }}>
          <SurvivalGame
            bind:this={surv}
            lang={prefs.lang}
            difficulty={prefs.difficulty}
            textSize={prefs.textSize}
            showKeyboard={prefs.showKeyboard}
            showFinger={prefs.showFinger}
            sound={prefs.sound}
            {layoutId}
            save={saveState}
            onfinish={finishSurvival}
            onrestart={() => restart()}
            onretry={() => void submitResult()}
            onlogin={() => openAuth('login')}
          />
        </div>
      {:else if summary}
        <div class="result-row min-h-0">
          <Result
            {summary}
            {modeLabel}
            title={resultTitle}
            {source}
            keys={session.keys}
            layout={layoutId}
            onrestart={restart}
            save={saveState}
            onretry={() => void submitResult()}
            onlogin={() => openAuth('login')}
          />
        </div>
      {:else if textState !== 'ready'}
        <div class="stage notice-stage">
          {#if textState === 'loading'}
            <ModeNotice title={prefs.mode === 'errors' ? 'Ищем ваши слабые буквы' : 'Загружаем текст'} busy />
          {:else if textState === 'guest'}
            <ModeNotice
              title="Войдите, чтобы тренировать слабые буквы"
              text="Мы соберём текст из слов с буквами, в которых вы чаще ошибаетесь. Для этого нужна статистика ваших тренировок."
              action="Войти"
              haspopup
              onaction={() => openAuth('login')}
            />
          {:else if textState === 'nodata'}
            <ModeNotice
              title="Пока мало данных: пройдите несколько тренировок"
              text="Слабые буквы появятся, когда наберётся хотя бы по 10 нажатий на клавишу."
              action="Перейти в «Время»"
              onaction={() => setMode('time')}
            />
          {:else}
            <ModeNotice
              title="Не удалось загрузить текст"
              text="Проверьте соединение и попробуйте ещё раз."
              action="Повторить"
              onaction={() => restart()}
            />
          {/if}
        </div>
      {:else}
        <div class="stage" in:rise={{ y: 6, duration: 240 }}>
          <div class="counters-row">
            <Counters
              {big}
              {bigLabel}
              wpm={liveWpm}
              cpm={liveCpm}
              accuracy={session.liveAccuracy()}
              errors={session.errorCount}
              {timer}
              status={session.status}
            />
          </div>
          <div class="text-row min-h-0">
            {#if prefs.mode === 'errors' && weakShown.length > 0}
              <p class="weak text-meta text-muted">
                Тренируем: <b class="text-ink">{weakShown.join(' · ')}</b>
              </p>
            {/if}
            <TypingArea
              target={session.target}
              input={session.input}
              status={session.status}
              caret={prefs.caret}
              textSize={prefs.textSize}
              {focused}
              {layoutWarning}
              onactivate={focusInput}
              {textKey}
              code={prefs.mode === 'code'}
            />
          </div>
          {#if prefs.mode === 'code'}
            <div class="sym-row">
              <SpecialChars chars={specials} next={session.nextChar} />
            </div>
          {/if}
          {#if prefs.showKeyboard}
            <div class="kb-row" class:tight={prefs.mode === 'code'}>
              <OnScreenKeyboard layout={layoutId} {hint} showFinger={prefs.showFinger} {pressed} />
            </div>
          {/if}
        </div>
      {/if}
    </main>
  {:else if page === 'theme'}
    <div class="min-h-0" in:rise={{ y: 6, duration: 260 }}>
      <ThemePage />
    </div>
  {:else if page === 'leaderboard'}
    <div class="min-h-0" in:rise={{ y: 6, duration: 260 }}>
      <LeaderboardPage />
    </div>
  {:else if page === 'admin'}
    <div class="min-h-0" in:rise={{ y: 6, duration: 260 }}>
      <AdminPage />
    </div>
  {:else}
    <div class="min-h-0" in:rise={{ y: 6, duration: 260 }}>
      <CabinetPage onnavigate={navigate} />
    </div>
  {/if}
</div>

{#if authDialog.open}
  <AuthDialog onfallbackfocus={() => page === 'train' && focusInput()} />
{/if}

<style>
  /*
   * Стабильная сетка экрана тренировки. Колонка (1080 px), строка режимов и верхний край
   * контента одинаковы во всех состояниях: печать, пауза, загрузка/плашки, итог, «Выживание».
   * --content-top — отступ от строки режимов до первого блока контента; зависит только от высоты
   * окна (не от содержимого), поэтому блоки не «плавают» при смене режима или показе итога.
   * Формула подобрана так, что группа «счётчики + текст + клавиатура» в «Времени» стоит
   * примерно по центру свободной высоты (768 → ~46 px, 950 → ~101 px, 1300 → ~206 px).
   * --fill-h — ожидаемая высота этой группы (768 → ~526, 950 → ~615, ≥1100 → ~640–675 px):
   * итог растягивается до неё, чтобы его низ совпадал с низом клавиатуры экрана печати.
   */
  .train {
    --content-top: clamp(12px, calc(30vh - 184px), 260px);
    --fill-h: min(calc(49vh + 150px), calc(16vh + 465px));
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    padding-bottom: clamp(12px, 3vh, 40px);
  }
  @media (max-width: 767px) {
    .train {
      --content-top: clamp(8px, 2vh, 20px);
    }
  }
  /* Счётчики, текст и клавиатура — одной группой от общего верхнего края. */
  .stage {
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    min-height: 0;
    padding-top: var(--content-top);
  }
  .surv-row {
    min-height: 0;
    padding-top: var(--content-top);
  }
  .tabs-row {
    padding-top: clamp(8px, 3.5vh, 44px);
  }
  .text-row {
    padding-top: clamp(8px, 2.2vh, 28px);
  }
  .weak {
    margin-bottom: clamp(4px, 1vh, 10px);
  }
  /*
   * Итог начинается там же, где счётчики экрана печати (не центрируется по высоте), и
   * растягивается до --fill-h (см. Result). Если не помещается (узкое/низкое окно) —
   * прокручивается внутри, шапка и строка режимов остаются на месте. Нижний отступ больше
   * сдвига анимации появления (6 px), чтобы полоса прокрутки не мигала.
   */
  .result-row {
    display: flex;
    flex-direction: column;
    align-self: stretch;
    min-height: 0;
    padding-top: var(--content-top);
    padding-bottom: 12px;
    overflow-x: hidden;
    overflow-y: auto;
  }
  /*
   * Уже 1280 итог в одну колонку и может прокручиваться: место под полосу зарезервировано
   * всегда (с правой стороны — левый край итога остаётся на краю колонки, как строка режимов),
   * поэтому ширина контента не меняется при появлении полосы.
   */
  @media (max-width: 1279px) {
    .result-row {
      scrollbar-gutter: stable;
    }
  }
  /*
   * Широкое окно: итог шире колонки печати — симметрично выходит за неё в обе стороны
   * (отрицательные поля), колонка и строка режимов не меняются. Предел — 1416 px контента
   * (как у прежнего контейнера 1480 px с полями 32 px) и не ближе 64 px к краям окна.
   */
  @media (min-width: 1280px) {
    .result-row {
      --res-w: min(1416px, calc(100vw - 128px));
      width: var(--res-w);
      margin-inline: calc((100% - var(--res-w)) / 2);
    }
  }
  .sym-row {
    padding-top: clamp(6px, 1.6vh, 20px);
  }
  .kb-row {
    padding-top: clamp(12px, 4.5vh, 64px);
  }
  .kb-row.tight {
    padding-top: clamp(6px, 2vh, 28px);
  }

  /* Узкий экран: клавиатура сжимается по ширине окна (ширина ряда ~19 клавиш). */
  @media (max-width: 900px) {
    .kb-row :global(.kb-wrap) {
      --k: clamp(16px, calc((100vw - 48px) / 19), 34px);
      --gap: 3px;
    }
  }

  /* Узкий экран: счётчики переносятся по строкам (строка режимов — см. ModeTabs). */
  @media (max-width: 900px) {
    .counters-row :global(.flex),
    .counters-row :global(.stats) {
      flex-wrap: wrap;
      row-gap: 8px;
    }
  }
</style>
