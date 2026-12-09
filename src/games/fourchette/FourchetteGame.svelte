<script lang="ts">
  import './fourchette.css';
  import questionsData from './data/questions.json';
  import HelpModal from './components/HelpModal.svelte';
  import QuestionCard from './components/QuestionCard.svelte';
  import ResultModal from './components/ResultModal.svelte';
  import ScoreBar from './components/ScoreBar.svelte';
  import GameHeader from '../../components/GameHeader.svelte';
  import AppFooter from '../../components/AppFooter.svelte';
  import ModeSelector, { type DifficultyMode } from '../../components/ModeSelector.svelte';
  import {
    evaluateGuess,
    formatFrenchDate,
    getInitialRange,
    getLocalDateKey,
    getMaxDailyScore,
    getPuzzleNumber,
    loadDailyProgress,
    loadPlayerStats,
    markHelpSeen,
    QUESTIONS_PER_DAY,
    recordCompletedGame,
    saveDailyProgress,
    selectDailyQuestions,
    type DailyProgress,
    type GameMode,
    type PlayerStats,
    type Question,
  } from './engine';
  import type { GameId } from '../../lib/games';
  import type { ThemeMode } from '../../lib/theme';
  import { syncTodayScoresToServer } from '../../lib/dailySummary';

  interface Props {
    theme: ThemeMode;
    onToggleTheme: () => void;
    onGoHome: () => void;
    onNavigateGame: (id: GameId) => void;
    onOpenContact: (game: GameId) => void;
  }

  let { theme, onToggleTheme, onGoHome, onNavigateGame, onOpenContact }: Props = $props();

  const allQuestions = questionsData as Question[];
  const dateKey = getLocalDateKey();
  const puzzleNumber = getPuzzleNumber(dateKey);
  const formattedDate = formatFrenchDate(dateKey);
  const dailyQuestions = selectDailyQuestions(dateKey, allQuestions);

  function loadValidSaved(): DailyProgress | null {
    const saved = loadDailyProgress(dateKey);
    if (!saved) return null;
    const valid = saved.results.every((r, idx) => dailyQuestions[idx]?.id === r.questionId);
    return valid ? saved : null;
  }

  const initialSaved = loadValidSaved();
  const initialIndex = initialSaved
    ? initialSaved.completed
      ? dailyQuestions.length - 1
      : Math.min(initialSaved.results.length, dailyQuestions.length - 1)
    : 0;
  const initialMode: GameMode = initialSaved?.mode === 'expert' ? 'expert' : 'classic';
  const initialQ = dailyQuestions[initialIndex]!;
  const savedResForInitial = initialSaved?.results[initialIndex];
  const initialRange = savedResForInitial
    ? ([savedResForInitial.min, savedResForInitial.max] as [number, number])
    : getInitialRange(initialQ.minBound, initialQ.maxBound, initialQ.step, initialMode);

  let progress = $state<DailyProgress | null>(initialSaved);
  let stats = $state<PlayerStats>(loadPlayerStats());
  let currentIndex = $state<number>(initialIndex);
  let minVal = $state<number>(initialRange[0]);
  let maxVal = $state<number>(initialRange[1]);

  let showHelp = $state(false);
  let showResults = $state(Boolean(initialSaved?.completed));

  const activeMode = $derived<GameMode>(progress?.mode === 'expert' ? 'expert' : 'classic');
  const maxDailyScore = $derived(getMaxDailyScore(activeMode));
  const currentQuestion = $derived(dailyQuestions[currentIndex]!);
  const currentResult = $derived(progress?.results[currentIndex] ?? null);
  const isLastQuestion = $derived(currentIndex === dailyQuestions.length - 1);

  function handleSelectMode(mode: DifficultyMode): void {
    const fresh: DailyProgress = {
      dateKey,
      puzzleNumber,
      mode,
      results: [],
      completed: false,
      totalScore: 0,
      averageWidthPct: 0,
    };
    const firstQ = dailyQuestions[0]!;
    const [initMin, initMax] = getInitialRange(firstQ.minBound, firstQ.maxBound, firstQ.step, mode);
    progress = fresh;
    currentIndex = 0;
    minVal = initMin;
    maxVal = initMax;
    saveDailyProgress(fresh);
  }

  function handleCloseHelp(): void {
    showHelp = false;
    markHelpSeen();
  }

  function handleRangeChange(nextMin: number, nextMax: number): void {
    minVal = nextMin;
    maxVal = nextMax;
  }

  function handleSubmitGuess(): void {
    if (!progress || currentResult) return;

    const result = evaluateGuess(minVal, maxVal, currentQuestion, activeMode);
    const nextResults = [...progress.results, result];
    const totalScore = nextResults.reduce((acc, r) => acc + r.score, 0);
    const avgWidth =
      nextResults.length > 0
        ? Math.round(
            (nextResults.reduce((acc, r) => acc + r.widthRatio, 0) / nextResults.length) * 100,
          )
        : 0;
    const completed = nextResults.length >= dailyQuestions.length;

    const nextProgress: DailyProgress = {
      dateKey,
      puzzleNumber,
      mode: activeMode,
      results: nextResults,
      completed,
      totalScore,
      averageWidthPct: avgWidth,
    };

    progress = nextProgress;
    saveDailyProgress(nextProgress);

    if (completed) {
      stats = recordCompletedGame(stats, nextProgress);
      void syncTodayScoresToServer(dateKey);
    }
  }

  function handleNext(): void {
    if (isLastQuestion) {
      showResults = true;
      return;
    }
    const nextIdx = currentIndex + 1;
    const nextQ = dailyQuestions[nextIdx]!;
    const [initMin, initMax] = getInitialRange(
      nextQ.minBound,
      nextQ.maxBound,
      nextQ.step,
      activeMode,
    );
    currentIndex = nextIdx;
    minVal = initMin;
    maxVal = initMax;
  }
</script>

<div class="lpq-shell" data-game="fourchette">
  <GameHeader
    gameId="fourchette"
    {puzzleNumber}
    subtitle={formattedDate}
    {theme}
    {onGoHome}
    {onToggleTheme}
    onOpenHelp={() => (showHelp = true)}
    onOpenStats={() => (showResults = true)}
  >
    {#snippet extra()}
      {#if progress && activeMode === 'expert'}
        <span class="expert-chip">⚡ Expert ×2</span>
      {/if}
    {/snippet}
  </GameHeader>

  {#if !progress}
    <ModeSelector
      gameId="fourchette"
      {puzzleNumber}
      editionContext={formattedDate}
      classic={{
        subtitle: 'Ajustez librement votre fourchette sur toute l’échelle.',
        pointsLabel: 'Max 100 pts',
        bullets: [
          '5 questions chiffrées du jour',
          'Largeur de fourchette libre jusqu’à 100 %',
          'De 2 à 20 pts par bonne estimation',
        ],
      }}
      expert={{
        subtitle: 'Fourchette plafonnée à 30 % max — visez juste !',
        pointsLabel: '×2 · Max 200 pts',
        bullets: [
          'Largeur maximale limitée à 30 % de l’échelle',
          'Impossible de sécuriser avec une fourchette géante',
          'Points doublés : jusqu’à 40 pts par question',
        ],
      }}
      onSelect={handleSelectMode}
    />
  {:else}
    <main class="main-content">
      <ScoreBar
        totalQuestions={QUESTIONS_PER_DAY}
        {currentIndex}
        results={progress.results}
        totalScore={progress.totalScore}
        mode={activeMode}
      />

      <QuestionCard
        question={currentQuestion}
        questionNumber={currentIndex + 1}
        totalQuestions={QUESTIONS_PER_DAY}
        mode={activeMode}
        {minVal}
        {maxVal}
        result={currentResult}
        {isLastQuestion}
        onRangeChange={handleRangeChange}
        onSubmit={handleSubmitGuess}
        onNext={handleNext}
      />

      {#if progress.completed}
        <div class="completed-banner">
          <span>
            Partie du jour terminée · <strong>{progress.totalScore}/{maxDailyScore}</strong>
          </span>
          <button type="button" class="secondary-btn" onclick={() => (showResults = true)}>
            Ouvrir le bilan & partager
          </button>
        </div>
      {/if}
    </main>

    <ResultModal
      open={showResults}
      {puzzleNumber}
      questions={dailyQuestions}
      {progress}
      {stats}
      onClose={() => (showResults = false)}
      {onNavigateGame}
      {onGoHome}
    />
  {/if}

  <AppFooter
    contextLabel="Fourchette"
    contactText="Signaler un bug ou suggérer une question"
    onOpenContact={() => onOpenContact('fourchette')}
  />

  <HelpModal open={showHelp} onClose={handleCloseHelp} />
</div>

<style>
  .expert-chip {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    font-weight: 700;
    padding: 4px 8px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    border: 1px solid color-mix(in srgb, var(--accent) 32%, transparent);
  }

  .main-content {
    flex: 1;
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    padding: 20px 18px 36px;
  }

  .completed-banner {
    margin-top: 16px;
    padding: 14px 18px;
    border-radius: var(--radius-md);
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    font-size: 0.92rem;
    color: var(--ink-secondary);
  }

  @media (max-width: 480px) {
    .main-content {
      padding: 14px 12px 28px;
    }
  }
</style>
