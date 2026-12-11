<script lang="ts">
  import { DECK_SIZE } from '../engine/daily';
  import { getScore } from '../engine/game';
  import type { CalibreItem, DailyChallenge, GameState } from '../engine/types';

  interface Props {
    challenge: DailyChallenge;
    game: GameState;
    activeItem: CalibreItem | null;
    onOpenResult: () => void;
  }

  let { challenge, game, activeItem, onOpenResult }: Props = $props();

  const score = $derived(getScore(game));
</script>

<section class="active-panel" aria-live="polite">
  {#if game.status === 'playing' && activeItem}
    <div class="active-eyebrow">
      <span>Carte {game.deckIndex + 1} sur {DECK_SIZE}</span>
      <span>{challenge.dimensionMeta.prompt}</span>
    </div>
    <h2 class="active-title">{activeItem.label}</h2>
    <p class="active-subtitle">{activeItem.subtitle}</p>
    <div class="active-hint">
      <span>Cliquez sur un emplacement de l’échelle ci-dessous.</span>
      <span class="kbd-help">
        Clavier : <kbd class="kbd">↑</kbd> <kbd class="kbd">↓</kbd> puis <kbd class="kbd">Entrée</kbd>
      </span>
    </div>
  {:else}
    <div class="finished-banner">
      <div>
        <h2>
          {#if game.status === 'won'}
            Partie terminée — {score}/{DECK_SIZE}
          {:else}
            Plus de vies — {score}/{DECK_SIZE}
          {/if}
        </h2>
        <p>
          {#if game.status === 'won'}
            Bravo ! Consultez l’échelle proportionnelle et partagez votre grille.
          {:else}
            {game.maxLives === 2 ? 'Deux' : 'Trois'} erreurs atteintes. Découvrez l’échelle complète du jour.
          {/if}
        </p>
      </div>
      <button type="button" class="btn-primary" onclick={onOpenResult}>
        Voir le bilan &amp; partager
      </button>
    </div>
  {/if}
</section>
