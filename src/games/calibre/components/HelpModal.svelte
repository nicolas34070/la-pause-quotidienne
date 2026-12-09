<script lang="ts">
  interface Props {
    open: boolean;
    onClose: () => void;
  }

  let { open, onClose }: Props = $props();

  function handleBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }
</script>

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="modal-backdrop" onclick={handleBackdropClick}>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="help-title">
      <div class="modal-header">
        <div>
          <h2 id="help-title" class="modal-title">Comment jouer à Calibre</h2>
          <p class="modal-subtitle">Une pause de 2 minutes pour affûter son intuition physique.</p>
        </div>
        <button type="button" class="icon-btn" onclick={onClose} aria-label="Fermer">✕</button>
      </div>

      <ol style="margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.55rem; font-size: 0.92rem;">
        <li>
          Chaque jour, une dimension physique est tirée au sort :
          <strong>masse, hauteur/longueur, vitesse, durée, distance, surface</strong> ou
          <strong>température</strong>.
        </li>
        <li>
          Une <strong>carte repère</strong> est déjà posée sur l’échelle avec sa valeur exacte.
        </li>
        <li>
          Vous recevez <strong>7 cartes successives</strong> à insérer au bon endroit, du
          <strong>plus petit (en haut)</strong> au <strong>plus grand (en bas)</strong>.
        </li>
        <li>
          À chaque placement, la valeur exacte est révélée. En cas d’erreur, la carte glisse
          automatiquement à sa vraie position et vous perdez <strong>1 vie</strong> (3 erreurs max).
        </li>
        <li>
          Toutes les valeurs sont vérifiées et espacées d’au moins 10 % pour éviter toute ambiguïté.
        </li>
      </ol>

      <div
        style="padding: 0.7rem 0.85rem; border-radius: 8px; background: var(--bg-subtle); border: 1px solid var(--border); font-size: 0.84rem;"
      >
        <strong>Raccourcis clavier :</strong>
        <kbd class="kbd">↑</kbd> / <kbd class="kbd">↓</kbd> pour déplacer le curseur,
        <kbd class="kbd">1</kbd>–<kbd class="kbd">8</kbd> pour choisir un rang,
        <kbd class="kbd">Entrée</kbd> pour valider, <kbd class="kbd">?</kbd> pour l’aide.
      </div>

      <div style="display: flex; justify-content: flex-end;">
        <button type="button" class="btn-primary" onclick={onClose}>Compris, c’est parti</button>
      </div>
    </div>
  </div>
{/if}
