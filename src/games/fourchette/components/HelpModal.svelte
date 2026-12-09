<script lang="ts">
  interface Props {
    open: boolean;
    onClose: () => void;
  }

  let { open, onClose }: Props = $props();

  function handleKeyDown(e: KeyboardEvent): void {
    if (open && e.key === 'Escape') {
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeyDown} />

{#if open}
  <div
    class="modal-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="help-modal-title"
    tabindex="-1"
    onclick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
    onkeydown={handleKeyDown}
  >
    <div class="modal-panel">
      <div class="modal-header">
        <h2 id="help-modal-title" class="modal-title">Comment jouer à Fourchette</h2>
        <button type="button" class="icon-btn" onclick={onClose} aria-label="Fermer">
          ✕
        </button>
      </div>

      <p class="lead">
        Chaque jour, <strong>5 questions chiffrées intemporelles</strong> à résoudre en 2 minutes.
        Inutile de connaître la réponse au chiffre près : encadrez-la !
      </p>

      <ol class="rules-list">
        <li>
          <strong>Ajustez votre fourchette [min, max]</strong> en déplaçant les deux poignées (ou la barre centrale) sur la jauge.
        </li>
        <li>
          <strong>Dosez votre prise de risque :</strong> plus votre fourchette est serrée, plus le gain potentiel monte — jusqu’à <strong>20 points</strong> par question (100 points au total).
        </li>
        <li>
          <strong>Dedans ou dehors :</strong> si la vraie valeur tombe dans votre intervalle (bornes incluses), vous empochez les points (minimum 2 pts). Si elle tombe dehors, même à 1 unité près, c’est <strong>0 point</strong>.
        </li>
      </ol>

      <div class="examples-box">
        <p class="examples-title">Exemples sur une échelle de 0 à 100 %</p>
        <div class="example-row">
          <span>Fourchette de <strong>10 %</strong> de large</span>
          <span class="badge bull tabular">+17 pts</span>
        </div>
        <div class="example-row">
          <span>Fourchette de <strong>30 %</strong> de large</span>
          <span class="badge mid tabular">+12 pts</span>
        </div>
        <div class="example-row">
          <span>Fourchette de <strong>60 %</strong> de large</span>
          <span class="badge safe tabular">+5 pts</span>
        </div>
        <div class="example-row">
          <span>Réponse hors fourchette</span>
          <span class="badge miss tabular">0 pt</span>
        </div>
      </div>

      <p class="footnote">
        Astuce clavier : utilisez <kbd>←</kbd> <kbd>→</kbd> sur une poignée, et maintenez <kbd>Shift</kbd> pour un déplacement rapide.
      </p>

      <button type="button" class="primary-btn" onclick={onClose}>
        C’est compris, à moi de jouer !
      </button>
    </div>
  </div>
{/if}

<style>
  .lead {
    margin: 0 0 16px;
    font-size: 0.95rem;
    line-height: 1.55;
    color: var(--ink-secondary);
  }

  .rules-list {
    margin: 0 0 18px;
    padding-left: 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 0.92rem;
    line-height: 1.5;
    color: var(--ink-secondary);
  }

  .rules-list strong {
    color: var(--ink);
  }

  .examples-box {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    padding: 14px 16px;
    margin-bottom: 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .examples-title {
    margin: 0 0 4px;
    font-size: 0.76rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ink-muted);
  }

  .example-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.88rem;
    color: var(--ink-secondary);
  }

  .badge {
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 0.8rem;
    font-weight: 700;
  }

  .badge.bull {
    background: var(--hit-bg);
    color: var(--hit);
  }

  .badge.mid {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .badge.safe {
    background: var(--warn-bg);
    color: var(--warn);
  }

  .badge.miss {
    background: var(--miss-bg);
    color: var(--miss);
  }

  .footnote {
    margin: 0 0 18px;
    font-size: 0.82rem;
    color: var(--ink-muted);
  }

  kbd {
    display: inline-block;
    padding: 1px 5px;
    border-radius: 4px;
    border: 1px solid var(--border-strong);
    background: var(--bg-subtle);
    font-size: 0.76rem;
    font-family: inherit;
  }
</style>
