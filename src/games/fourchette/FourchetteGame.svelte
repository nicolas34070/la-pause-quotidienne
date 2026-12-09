<script lang="ts">
  import './fourchette.css';
  import questionsData from './data/questions.json';
  import HelpModal from './components/HelpModal.svelte';
  import QuestionCard from './components/QuestionCard.svelte';
  import ResultModal from './components/ResultModal.svelte';
  import ScoreBar from './components/ScoreBar.svelte';
  import GameHeader from '../../components/GameHeader.svelte';
  import AppFooter from '../../components/AppFooter.svelte';
  import {
    evaluateGuess,
    formatFrenchDate,
    getInitialRange,
    getLocalDateKey,
    getPuzzleNumber,
    hasSeenHelp,
    loadDailyProgress,
    loadPlayerStats,
    markHelpSeen,
    QUESTIONS_PER_DAY,
    recordCompletedGame,
    saveDailyProgress,
    selectDailyQuestions,
    type DailyProgress,
    type PlayerStats,
    type Question,
  } from './engine';
  import type { GameId } from '../../lib/games';
  import type { ThemeMode } from '../../lib/theme';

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

  function initProgress(): DailyProgress {
    const saved = loadDailyProgress(dateKey);
    if (saved) {
      const valid = saved.results.every((r, idx) => dailyQuestions[idx]?.id === r.questionId);
      if (valid) return saved;
    }
    return {
      dateKey,
      puzzleNumber,
      results: [],
      completed: false,
      totalScore: 0,
      averageWidthPct: 0,
    };
  }

  const initialProgress = initProgress();
  const initialIndex = initialProgress.completed
    ? dailyQuestions.length - 1
    : Math.min(initialProgress.results.length, dailyQuestions.length - 1);

  const initialQ = dailyQuestions[initialIndex]!;
  const savedResForInitial = initialProgress.results[initialIndex];
  const initialRange = savedResForInitial
    ? ([savedResForInitial.min, savedResForInitial.max] as [number, number])
    : getInitialRange(initialQ.minBound, initialQ.maxBound, initialQ.step);

  let progress: DailyProgress = $state(initialProgress);
  let stats: PlayerStats = $state(loadPlayerStats());
  let currentIndex: number = $state(initialIndex);

  let minVal: number = $state(initialRange[0]);
  let maxVal: number = $state(initialRange[1]);

  let showHelp: boolean = $state(!hasSeenHelp() && initialProgress.results.length === 0);
  let showResults: boolean = $state(initialProgress.completed);

  const currentQuestion = $derived(dailyQuestions[currentIndex]!);
  const currentResult = $derived(progress.results[currentIndex] ?? null);
  const isLastQuestion = $derived(currentIndex === dailyQuestions.length - 1);

  function handleCloseHelp(): void {
    showHelp = false;
    markHelpSeen();
  }

  function handleRangeChange(nextMin: number, nextMax: number): void {
    minVal = nextMin;
    maxVal = nextMax;
  }

  function handleSubmitGuess(): void {
    if (currentResult) return;

    const result = evaluateGuess(minVal, maxVal, currentQuestion);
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
      results: nextResults,
      completed,
      totalScore,
      averageWidthPct: avgWidth,
    };

    progress = nextProgress;
    saveDailyProgress(nextProgress);

    if (completed) {
      stats = recordCompletedGame(stats, nextProgress);
    }
  }

  function handleNext(): void {
    if (isLastQuestion) {
      showResults = true;
      return;
    }
    const nextIdx = currentIndex + 1;
    const nextQ = dailyQuestions[nextIdx]!;
    const [initMin, initMax] = getInitialRange(nextQ.minBound, nextQ.maxBound, nextQ.step);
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
  />

  <main class="main-content">
    <ScoreBar
      totalQuestions={QUESTIONS_PER_DAY}
      {currentIndex}
      results={progress.results}
      totalScore={progress.totalScore}
    />

    <QuestionCard
      question={currentQuestion}
      questionNumber={currentIndex + 1}
      totalQuestions={QUESTIONS_PER_DAY}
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
        <span>Partie du jour terminée · <strong>{progress.totalScore}/100</strong></span>
        <button type="button" class="secondary-btn" onclick={() => (showResults = true)}>
          Ouvrir le bilan & partager
        </button>
      </div>
    {/if}
  </main>

  <AppFooter
    contextLabel="Fourchette"
    contactText="Signaler un bug ou suggérer une question"
    onOpenContact={() => onOpenContact('fourchette')}
  />

  <HelpModal open={showHelp} onClose={handleCloseHelp} />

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
</div>

<style>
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
