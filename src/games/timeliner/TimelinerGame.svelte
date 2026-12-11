<script lang="ts">
  import './timeliner.css';
  import rawEvents from './data/events.json';
  import { EventsDatasetSchema, type HistoricalEvent } from './types/event';
  import {
    computeScorePoints,
    evaluateExpertTimeline,
    evaluatePlacement,
    formatLocalDate,
    generateDailyPuzzle,
    getCountdownToNextDay,
    type GameMode,
    type PlacedCard,
  } from './engine';
  import {
    hydrateTimeline,
    loadDailyState,
    loadStats,
    recordCompletedGame,
    saveDailyState,
    type PlayerStats,
  } from './state/storage';
  import ActiveCard from './components/ActiveCard.svelte';
  import Timeline from './components/Timeline.svelte';
  import ResultModal from './components/ResultModal.svelte';
  import HelpModal from './components/HelpModal.svelte';
  import GameHeader from '../../components/GameHeader.svelte';
  import AppFooter from '../../components/AppFooter.svelte';
  import ModeSelector, { type DifficultyMode } from '../../components/ModeSelector.svelte';
  import type { GameId } from '../../lib/games';
  import type { ThemeMode } from '../../lib/theme';
  import { syncTodayScoresToServer } from '../../lib/dailySummary';

  interface Props {
    theme: ThemeMode;
    onToggleTheme: () => void;
    onGoHome: () => void;
    onNavigateGame: (id: GameId) => void;
    onOpenContact: (game: GameId) => void;
    onOpenLeaderboard: () => void;
  }

  let { theme, onToggleTheme, onGoHome, onNavigateGame, onOpenContact, onOpenLeaderboard }: Props = $props();

  const events: HistoricalEvent[] = EventsDatasetSchema.parse(rawEvents);
  const todayDate = formatLocalDate();
  const puzzle = generateDailyPuzzle(events, todayDate);

  const saved = loadDailyState(todayDate);
  const restoredTimeline =
    saved && saved.bucketId === puzzle.bucket.id ? hydrateTimeline(puzzle, saved) : null;

  let modeChosen = $state<boolean>(Boolean(restoredTimeline && saved));
  let mode = $state<GameMode>(restoredTimeline && saved ? saved.mode : 'classic');
  let timeline = $state<PlacedCard[]>(
    restoredTimeline ?? [{ event: puzzle.referenceEvent, status: 'reference' }],
  );
  let results = $state<boolean[]>(restoredTimeline && saved ? saved.results : []);
  let currentIndex = $state<number>(restoredTimeline && saved ? saved.currentIndex : 0);
  let completed = $state<boolean>(restoredTimeline && saved ? saved.completed : false);
  let points = $state<number>(restoredTimeline && saved ? saved.points : 0);

  let stats = $state<PlayerStats>(loadStats());
  let isDragging = $state(false);
  let lastPlacedId = $state<string | null>(null);
  let feedback = $state<{ ok: boolean; text: string; key: number } | null>(null);
  let feedbackCounter = 0;

  let showResultModal = $state(false);
  let showHelpModal = $state(false);

  const initialCountdown = getCountdownToNextDay(puzzle.dateString);
  let countdown = $state(initialCountdown.countdown);
  let nextDayReady = $state(initialCountdown.nextDayReady);

  $effect(() => {
    if (!completed && !showResultModal) return;
    const update = (): void => {
      const next = getCountdownToNextDay(puzzle.dateString);
      countdown = next.countdown;
      nextDayReady = next.nextDayReady;
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  });

  function handlePlayNextDay(): void {
    window.location.reload();
  }

  // Mode is locked once selected on the first screen
  const modeLocked = $derived(modeChosen);
  const readyToValidate = $derived(
    mode === 'expert' && !completed && currentIndex >= puzzle.queue.length,
  );
  const currentEvent = $derived(
    !completed && currentIndex < puzzle.queue.length ? (puzzle.queue[currentIndex] ?? null) : null,
  );

  function persistState(): void {
    saveDailyState({
      dateString: puzzle.dateString,
      puzzleNumber: puzzle.puzzleNumber,
      bucketId: puzzle.bucket.id,
      mode,
      placedIds: timeline.map((item) => ({ id: item.event.id, status: item.status })),
      results: [...results],
      currentIndex,
      completed,
      points,
    });
  }

  function handleChooseInitialMode(selected: DifficultyMode): void {
    mode = selected;
    modeChosen = true;
    persistState();
  }

  function formatWrongFeedback(event: HistoricalEvent): string {
    if (event.day !== undefined) {
      return `C'était le ${event.displayDate}`;
    }
    if (event.displayDate.startsWith('v. ')) {
      return `C'était vers ${event.displayDate.slice(3)}`;
    }
    return `C'était en ${event.displayDate}`;
  }

  function handleSelectMode(nextMode: GameMode): void {
    if (modeLocked) return;
    mode = nextMode;
  }

  function handleInsertAt(slotIndex: number): void {
    const candidate = currentEvent;
    if (!candidate || completed) return;

    isDragging = false;
    lastPlacedId = candidate.id;

    if (mode === 'expert') {
      const clamped = Math.max(0, Math.min(slotIndex, timeline.length));
      const nextTimeline = [...timeline];
      nextTimeline.splice(clamped, 0, { event: candidate, status: 'pending' });
      timeline = nextTimeline;
      currentIndex = currentIndex + 1;
      persistState();
      return;
    }

    const outcome = evaluatePlacement(timeline, candidate, slotIndex);
    timeline = outcome.updatedTimeline;
    results = [...results, outcome.correct];
    feedbackCounter += 1;

    feedback = outcome.correct
      ? { ok: true, text: `Exact · ${candidate.displayDate}`, key: feedbackCounter }
      : { ok: false, text: formatWrongFeedback(candidate), key: feedbackCounter };

    const nextIndex = currentIndex + 1;
    currentIndex = nextIndex;

    const correctCount = results.filter(Boolean).length;
    if (nextIndex >= puzzle.queue.length) {
      completed = true;
      points = computeScorePoints('classic', correctCount, puzzle.queue.length).totalPoints;
      stats = recordCompletedGame(puzzle.dateString, correctCount, puzzle.queue.length, points);
      setTimeout(() => {
        showResultModal = true;
      }, 750);
    } else {
      points = correctCount * 15;
    }

    persistState();
    if (completed) {
      void syncTodayScoresToServer(puzzle.dateString);
    }
  }

  function handleMoveCard(fromIndex: number, toIndex: number): void {
    if (mode !== 'expert' || completed) return;
    if (
      fromIndex < 0 ||
      fromIndex >= timeline.length ||
      toIndex < 0 ||
      toIndex >= timeline.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const moving = timeline[fromIndex];
    if (!moving || moving.status !== 'pending') return;

    const next = [...timeline];
    next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moving);
    timeline = next;
    persistState();
  }

  function handleValidateExpert(): void {
    if (!readyToValidate) return;

    const evaluation = evaluateExpertTimeline(timeline, puzzle.queue);
    timeline = evaluation.sortedTimeline;
    results = evaluation.results;
    completed = true;
    points = computeScorePoints('expert', evaluation.correctCount, puzzle.queue.length).totalPoints;
    stats = recordCompletedGame(
      puzzle.dateString,
      evaluation.correctCount,
      puzzle.queue.length,
      points,
    );
    lastPlacedId = null;
    feedbackCounter += 1;
    feedback = {
      ok: evaluation.correctCount >= Math.ceil(puzzle.queue.length / 2),
      text: `${evaluation.correctCount}/${puzzle.queue.length} · +${points} pts`,
      key: feedbackCounter,
    };

    persistState();
    void syncTodayScoresToServer(puzzle.dateString);
    setTimeout(() => {
      showResultModal = true;
    }, 850);
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (showHelpModal) {
        event.preventDefault();
        showHelpModal = false;
      } else if (showResultModal) {
        event.preventDefault();
        showResultModal = false;
      }
      return;
    }

    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (event.key === '?' && !showHelpModal && !showResultModal) {
      event.preventDefault();
      showHelpModal = true;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="lpq-shell" data-game="timeliner">
  <GameHeader
    gameId="timeliner"
    puzzleNumber={puzzle.puzzleNumber}
    subtitle={modeChosen ? puzzle.bucket.label : 'Frise chronologique'}
    {theme}
    {onGoHome}
    {onToggleTheme}
    onOpenHelp={() => (showHelpModal = true)}
    onOpenStats={modeChosen ? () => (showResultModal = true) : undefined}
  >
    {#snippet extra()}
      {#if modeChosen && mode === 'expert'}
        <span class="expert-chip" title="Mode Expert (points ×2)">
          <span class="expert-chip-full">⚡ Expert ×2</span>
          <span class="expert-chip-short" aria-hidden="true">⚡×2</span>
        </span>
      {/if}
    {/snippet}
  </GameHeader>

  {#if !modeChosen}
    <ModeSelector
      gameId="timeliner"
      puzzleNumber={puzzle.puzzleNumber}
      classic={{
        subtitle: 'Placez les 6 événements un par un avec révélation immédiate.',
        pointsLabel: 'Max 100 pts',
        bullets: [
          'Chaque date est révélée dès le placement',
          '15 pts par carte bien placée',
          'Bonus sans-faute : +10 pts (max 100 pts)',
        ],
      }}
      expert={{
        subtitle: 'Placez les 6 cartes à l’aveugle puis validez la frise.',
        pointsLabel: '×2 · Max 200 pts',
        bullets: [
          'Aucune date révélée avant la validation finale',
          'Réorganisation libre de vos cartes avant de valider',
          'Points doublés : 30 pts/carte (+20 pts sans-faute)',
        ],
      }}
      onSelect={handleChooseInitialMode}
    />
  {:else}
    <div class="app-shell">
      <ActiveCard
        {mode}
        {modeLocked}
        {currentEvent}
        currentStep={currentIndex}
        totalSteps={puzzle.queue.length}
        {results}
        {points}
        {readyToValidate}
        {completed}
        {countdown}
        {nextDayReady}
        {isDragging}
        {feedback}
        onSelectMode={handleSelectMode}
        onValidateExpert={handleValidateExpert}
        onDragStart={() => (isDragging = true)}
        onDragEnd={() => (isDragging = false)}
        onOpenSummary={() => (showResultModal = true)}
        onPlayNextDay={handlePlayNextDay}
      />

      <main>
        <Timeline
          {timeline}
          canInsert={currentEvent !== null}
          canReorder={mode === 'expert' && !completed}
          {isDragging}
          {lastPlacedId}
          onInsertAt={handleInsertAt}
          onMoveCard={handleMoveCard}
        />
      </main>
    </div>

    <ResultModal
      open={showResultModal}
      {completed}
      {mode}
      {points}
      {puzzle}
      {results}
      {stats}
      {countdown}
      {nextDayReady}
      onPlayNextDay={handlePlayNextDay}
      onClose={() => (showResultModal = false)}
      {onNavigateGame}
      {onGoHome}
      {onOpenLeaderboard}
    />
  {/if}

  <AppFooter
    contextLabel="Timeliner"
    contactText="Signaler un bug ou suggérer un événement"
    onOpenContact={() => onOpenContact('timeliner')}
  />

  <HelpModal open={showHelpModal} onClose={() => (showHelpModal = false)} />
</div>

<style>
  .expert-chip {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 700;
    padding: 4px 8px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--brand-accent) 14%, transparent);
    color: var(--brand-accent);
    border: 1px solid color-mix(in srgb, var(--brand-accent) 34%, transparent);
  }
  .expert-chip-short {
    display: none;
  }

  @media (max-width: 640px) {
    .expert-chip-full {
      display: none;
    }

    .expert-chip-short {
      display: inline;
    }

    .expert-chip {
      padding: 3px 6px;
      font-size: 0.7rem;
    }
  }
</style>
