<script lang="ts">
  import { CARDS_PER_DAY, MAX_LIVES } from '../engine/game';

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
      <div class="modal-head">
        <h2 id="help-title">Comment jouer à Méridien</h2>
        <button type="button" class="close-btn" onclick={onClose} aria-label="Fermer">×</button>
      </div>

      <p>
        Chaque jour, classez <strong>{CARDS_PER_DAY} lieux emblématiques du monde</strong> du plus au
        <strong>Nord</strong> (en haut) au plus au <strong>Sud</strong> (en bas), à partir d’un lieu
        de départ déjà positionné.
      </p>

      <h3 class="section-heading">Règles</h3>
      <ul>
        <li>Insérez chaque nouveau lieu à l’emplacement correspondant à sa latitude.</li>
        <li>
          La latitude exacte (ex. <code>48,86° N</code> ou <code>33,87° S</code>) est révélée
          immédiatement et le repère apparaît sur le planisphère.
        </li>
        <li>
          En cas d’erreur, le lieu est automatiquement replacé à sa vraie position et vous perdez
          une vie (<strong>{MAX_LIVES} vies</strong> par partie).
        </li>
        <li>
          Réussissez les {CARDS_PER_DAY} placements sans aucune erreur pour décrocher le bonus
          <strong>Sans-faute</strong>.
        </li>
        <li>
          Cliquez sur un lieu déjà posé (ou touchez un repère sur la carte) pour lire son anecdote.
        </li>
      </ul>

      <h3 class="section-heading">Mode ⚡ Expert ×2</h3>
      <ul>
        <li>Le planisphère et les latitudes chiffrées sont masqués pendant toute la partie.</li>
        <li>Les points sont doublés (jusqu’à 200 pts).</li>
        <li>À la fin de la partie, toutes les latitudes et le planisphère sont révélés.</li>
      </ul>

      <h3 class="section-heading">Raccourcis clavier</h3>
      <ul>
        <li><kbd>↑</kbd> / <kbd>↓</kbd> : choisir l’emplacement d’insertion</li>
        <li><kbd>1</kbd> à <kbd>9</kbd> : sélectionner directement un emplacement numéroté</li>
        <li><kbd>Entrée</kbd> ou <kbd>Espace</kbd> : valider le placement</li>
        <li><kbd>Échap</kbd> : fermer une fenêtre</li>
      </ul>

      <p class="brand-meta" style="margin-top: 14px;">
        Un nouveau défi identique pour tous chaque jour à minuit (heure locale). 100 % hors-ligne,
        silencieux et sans publicité.
      </p>
    </div>
  </div>
{/if}
