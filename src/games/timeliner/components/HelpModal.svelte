<script lang="ts">
  interface Props {
    open: boolean;
    onClose: () => void;
  }

  let { open, onClose }: Props = $props();
</script>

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
    onkeydown={(e) => {
      if (e.key === 'Escape') onClose();
    }}
  >
    <div class="modal-panel">
      <div class="modal-header">
        <h2 id="help-modal-title" class="modal-title">Comment jouer</h2>
        <button type="button" class="icon-btn" onclick={onClose} aria-label="Fermer">
          ✕
        </button>
      </div>

      <div class="help-body">
        <p>
          Chaque jour, reconstituez une frise de <strong>7 événements historiques</strong> autour
          d'une carte repère déjà posée avec sa date.
        </p>

        <div class="modes-box">
          <div class="mode-item">
            <strong>Mode Classique · 100 pts/carte</strong>
            <p>
              Chaque date se révèle immédiatement après placement. Bonus sans-faute :
              <strong>+100 pts</strong> (max 700 pts).
            </p>
          </div>
          <div class="mode-item">
            <strong>Mode Expert ×2 · 200 pts/carte</strong>
            <p>
              Vous placez les 6 cartes <em>à l'aveugle</em> sans révéler les dates, avec liberté de
              réajuster leur ordre (↑/↓ ou glisser) avant de valider. Bonus sans-faute :
              <strong>+300 pts</strong> (max 1 500 pts).
            </p>
          </div>
        </div>

        <p class="tip-line">
          Touchez une carte révélée sur la frise pour lire son contexte historique.
        </p>

        <div class="legend">
          <span class="leg-item"><span class="badge b-ref">★</span> Repère</span>
          <span class="leg-item"><span class="badge b-ok">✓</span> Bien placé</span>
          <span class="leg-item"><span class="badge b-err">✕</span> Replacé</span>
        </div>

        <button type="button" class="primary-btn full-btn" onclick={onClose}>
          C'est parti
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .help-body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    font-size: 0.88rem;
    color: var(--ink-secondary);
  }

  .help-body p {
    margin: 0;
  }

  .modes-box {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .mode-item {
    background: var(--bg-paper);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .mode-item strong {
    color: var(--ink);
    font-size: 0.86rem;
  }

  .mode-item p {
    font-size: 0.82rem;
    line-height: 1.45;
  }

  .tip-line {
    font-size: 0.82rem;
    color: var(--ink-muted);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    padding: 10px 12px;
    background: var(--bg-paper);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    font-size: 0.82rem;
  }

  .leg-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 500;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    font-size: 0.68rem;
    font-weight: 700;
  }

  .b-ref {
    background: var(--ref-bg);
    color: var(--ref);
  }

  .b-ok {
    background: var(--ok-bg);
    color: var(--ok);
  }

  .b-err {
    background: var(--err-bg);
    color: var(--err);
  }

  .full-btn {
    width: 100%;
    margin-top: 2px;
  }
</style>
