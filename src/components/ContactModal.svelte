<script lang="ts">
  import { GAMES, type GameId } from '../lib/games';

  interface Props {
    open: boolean;
    defaultGame?: GameId | 'general';
    onClose: () => void;
  }

  let { open, defaultGame = 'general', onClose }: Props = $props();

  let game = $state<string>('general');
  let topic = $state('suggestion');
  let name = $state('');
  let email = $state('');
  let message = $state('');
  let website = $state(''); // honeypot

  let status = $state<'idle' | 'sending' | 'sent' | 'error'>('idle');
  let errorMessage = $state('');

  $effect(() => {
    if (open) {
      game = defaultGame;
      status = 'idle';
      errorMessage = '';
    }
  });

  async function handleSubmit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (status === 'sending') return;

    const trimmedMsg = message.trim();
    if (trimmedMsg.length < 10) {
      status = 'error';
      errorMessage = 'Merci d’écrire au moins 10 caractères.';
      return;
    }

    status = 'sending';
    errorMessage = '';

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          game,
          topic,
          name: name.trim(),
          email: email.trim(),
          message: trimmedMsg,
          website,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };

      if (!response.ok || !data.ok) {
        status = 'error';
        errorMessage = data.error || 'Impossible d’envoyer le message pour le moment.';
        return;
      }

      status = 'sent';
      message = '';
    } catch {
      status = 'error';
      errorMessage = 'Erreur réseau lors de l’envoi. Réessayez plus tard.';
    }
  }

  function handleBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div class="modal-backdrop" role="presentation" onclick={handleBackdropClick}>
    <div
      class="modal-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div class="modal-header">
        <h2 id="contact-modal-title">Nous écrire</h2>
        <button type="button" class="modal-close" onclick={onClose} aria-label="Fermer">
          ✕
        </button>
      </div>

      {#if status === 'sent'}
        <div class="contact-success">
          <p class="success-title">Message envoyé !</p>
          <p class="success-text">
            Merci pour votre retour sur <strong>La pause quotidienne</strong>.
          </p>
          <button type="button" class="primary-btn" onclick={onClose}>
            Fermer
          </button>
        </div>
      {:else}
        <form class="contact-form" onsubmit={handleSubmit}>
          <div class="form-row">
            <label class="field">
              <span>Jeu concerné</span>
              <select bind:value={game}>
                <option value="general">La pause quotidienne (général)</option>
                {#each GAMES as g (g.id)}
                  <option value={g.id}>{g.name}</option>
                {/each}
              </select>
            </label>

            <label class="field">
              <span>Sujet</span>
              <select bind:value={topic}>
                <option value="suggestion">Suggestion de contenu</option>
                <option value="correction">Erreur factuelle</option>
                <option value="bug">Bug technique</option>
                <option value="autre">Autre message</option>
              </select>
            </label>
          </div>

          <div class="form-row">
            <label class="field">
              <span>Nom (optionnel)</span>
              <input type="text" bind:value={name} maxlength="80" placeholder="Votre prénom ou pseudo" />
            </label>

            <label class="field">
              <span>E-mail (optionnel)</span>
              <input type="email" bind:value={email} maxlength="120" placeholder="pour vous répondre" />
            </label>
          </div>

          <label class="field">
            <span>Message</span>
            <textarea
              bind:value={message}
              rows="4"
              minlength="10"
              maxlength="2000"
              required
              placeholder="Décrivez votre suggestion, erreur ou remarque..."
            ></textarea>
          </label>

          <!-- Honeypot anti-spam -->
          <div class="hp-field" aria-hidden="true">
            <label>
              Site web
              <input type="text" tabindex="-1" autocomplete="off" bind:value={website} />
            </label>
          </div>

          {#if status === 'error' && errorMessage}
            <p class="form-error" role="alert">{errorMessage}</p>
          {/if}

          <div class="form-actions">
            <button type="button" class="secondary-btn" onclick={onClose}>
              Annuler
            </button>
            <button type="submit" class="primary-btn" disabled={status === 'sending'}>
              {status === 'sending' ? 'Envoi…' : 'Envoyer'}
            </button>
          </div>
        </form>
      {/if}
    </div>
  </div>
{/if}

<style>
  .contact-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--ink-secondary);
  }

  .field input,
  .field select,
  .field textarea {
    width: 100%;
    padding: 9px 11px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--bg);
    color: var(--ink);
    font-size: 0.9rem;
    font-weight: 400;
  }

  .field input:focus,
  .field select:focus,
  .field textarea:focus {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
    border-color: var(--accent);
  }

  .field textarea {
    resize: vertical;
    min-height: 96px;
  }

  .hp-field {
    position: absolute;
    left: -9999px;
    opacity: 0;
    pointer-events: none;
  }

  .form-error {
    margin: 0;
    padding: 9px 12px;
    border-radius: var(--radius-sm);
    background: var(--bad-bg);
    border: 1px solid var(--bad-border);
    color: var(--bad);
    font-size: 0.84rem;
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 4px;
  }

  .contact-success {
    text-align: center;
    padding: 12px 4px;
  }

  .success-title {
    margin: 0 0 6px;
    font-family: var(--font-serif);
    font-size: 1.25rem;
    font-weight: 700;
    color: var(--good);
  }

  .success-text {
    margin: 0 0 18px;
    font-size: 0.92rem;
    color: var(--ink-secondary);
  }

  @media (max-width: 520px) {
    .form-row {
      grid-template-columns: 1fr;
    }
  }
</style>
