<script lang="ts">
  import {
    createLeague,
    createProfile,
    joinLeague,
    leaveLeague,
    recoverProfile,
    updatePseudo,
    type PlayerProfile,
  } from '../lib/leaderboard';
  import { pullTodayScoresFromServer, syncTodayScoresToServer } from '../lib/dailySummary';

  interface Props {
    open: boolean;
    profile: PlayerProfile | null;
    pendingJoinCode?: string | null;
    onProfileChange: (next: PlayerProfile) => void;
    onScoresSynced?: () => void;
    onConsumeJoinCode?: () => void;
    onClose: () => void;
  }

  let {
    open,
    profile,
    pendingJoinCode = null,
    onProfileChange,
    onScoresSynced,
    onConsumeJoinCode,
    onClose,
  }: Props = $props();

  let setupTab = $state<'create' | 'recover'>('create');
  let pseudoInput = $state('');
  let recoveryInput = $state('');
  let leagueNameInput = $state('');
  let leagueCodeInput = $state('');

  let busy = $state(false);
  let errorMsg = $state('');
  let infoMsg = $state('');
  let copiedKey = $state<string | null>(null);
  let showRecoverBox = $state(false);

  $effect(() => {
    if (open) {
      pseudoInput = profile?.pseudo ?? '';
      recoveryInput = '';
      errorMsg = '';
      infoMsg = '';
      showRecoverBox = false;
      if (pendingJoinCode) {
        leagueCodeInput = pendingJoinCode;
      }
    }
  });

  function buildLeagueInviteUrl(code: string): string {
    const base =
      (import.meta.env.VITE_SITE_URL as string | undefined)?.trim().replace(/\/+$/, '') ||
      (typeof window !== 'undefined' ? window.location.origin : '');
    return `${base}/?join=${encodeURIComponent(code)}`;
  }

  async function copyText(key: string, text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      copiedKey = key;
      setTimeout(() => {
        if (copiedKey === key) copiedKey = null;
      }, 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  async function handleCreate(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    if (busy) return;
    busy = true;
    errorMsg = '';
    infoMsg = '';
    const res = await createProfile(pseudoInput);
    busy = false;
    if (!res.ok) {
      errorMsg = res.error;
      return;
    }
    onProfileChange(res.profile);
    await syncTodayScoresToServer();
    if (pendingJoinCode) {
      const joined = await joinLeague(res.profile.playerId, pendingJoinCode);
      onConsumeJoinCode?.();
      if (joined.ok) {
        onProfileChange({ ...res.profile, leagues: joined.leagues });
        leagueCodeInput = '';
        infoMsg = `Profil créé et ligue « ${joined.league.name} » rejointe !`;
        return;
      }
    }
    infoMsg = 'Profil créé ! Vos scores du jour sont enregistrés.';
  }

  async function handleUpdatePseudo(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    if (busy || !profile) return;
    busy = true;
    errorMsg = '';
    infoMsg = '';
    const res = await updatePseudo(profile.playerId, pseudoInput);
    busy = false;
    if (!res.ok) {
      errorMsg = res.error;
      return;
    }
    onProfileChange(res.profile);
    infoMsg = 'Pseudo mis à jour.';
  }

  async function handleRecover(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    if (busy) return;
    busy = true;
    errorMsg = '';
    infoMsg = '';
    const res = await recoverProfile(recoveryInput);
    busy = false;
    if (!res.ok) {
      errorMsg = res.error;
      return;
    }
    onProfileChange(res.profile);
    await syncTodayScoresToServer();
    await pullTodayScoresFromServer();
    onScoresSynced?.();
    if (pendingJoinCode) {
      const joined = await joinLeague(res.profile.playerId, pendingJoinCode);
      onConsumeJoinCode?.();
      if (joined.ok) {
        onProfileChange({ ...res.profile, leagues: joined.leagues });
        leagueCodeInput = '';
      }
    }
    recoveryInput = '';
    showRecoverBox = false;
    infoMsg = `Profil « ${res.profile.pseudo} » restauré et synchronisé !`;
  }

  async function handleCreateLeague(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    if (busy || !profile) return;
    busy = true;
    errorMsg = '';
    infoMsg = '';
    const res = await createLeague(profile.playerId, leagueNameInput);
    busy = false;
    if (!res.ok) {
      errorMsg = res.error;
      return;
    }
    leagueNameInput = '';
    onProfileChange({ ...profile, leagues: res.leagues });
    infoMsg = `Ligue « ${res.league.name} » créée ! Code : ${res.league.code}`;
  }

  async function handleJoinLeague(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    if (busy || !profile) return;
    busy = true;
    errorMsg = '';
    infoMsg = '';
    const res = await joinLeague(profile.playerId, leagueCodeInput);
    busy = false;
    if (!res.ok) {
      errorMsg = res.error;
      return;
    }
    leagueCodeInput = '';
    onConsumeJoinCode?.();
    onProfileChange({ ...profile, leagues: res.leagues });
    infoMsg = `Vous avez rejoint la ligue « ${res.league.name} » !`;
  }

  async function handleLeaveLeague(leagueId: string): Promise<void> {
    if (busy || !profile) return;
    busy = true;
    errorMsg = '';
    const res = await leaveLeague(profile.playerId, leagueId);
    busy = false;
    if (!res.ok) {
      errorMsg = res.error;
      return;
    }
    onProfileChange({ ...profile, leagues: res.leagues });
  }

  function handleBackdropClick(e: MouseEvent): void {
    if (e.target === e.currentTarget) onClose();
  }

  function handleKeydown(e: KeyboardEvent): void {
    if (open && e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="modal-backdrop" onclick={handleBackdropClick}>
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="profile-title">
      <div class="modal-header">
        <h2 id="profile-title">{profile ? 'Mon profil & ligues' : 'Rejoindre le classement'}</h2>
        <button type="button" class="modal-close" onclick={onClose} aria-label="Fermer">✕</button>
      </div>

      {#if errorMsg}
        <p class="msg error" role="alert">{errorMsg}</p>
      {/if}
      {#if infoMsg}
        <p class="msg info" role="status">{infoMsg}</p>
      {/if}
      {#if pendingJoinCode && !infoMsg}
        <p class="msg invite" role="status">
          Invitation à une ligue détectée (code <code>{pendingJoinCode}</code>)
          {#if !profile}
            — choisissez votre pseudo pour la rejoindre automatiquement !
          {:else}
            — cliquez sur « Rejoindre » ci-dessous.
          {/if}
        </p>
      {/if}

      {#if !profile}
        <div class="tabs">
          <button
            type="button"
            class="tab-btn"
            class:active={setupTab === 'create'}
            onclick={() => (setupTab = 'create')}
          >
            Nouveau pseudo
          </button>
          <button
            type="button"
            class="tab-btn"
            class:active={setupTab === 'recover'}
            onclick={() => (setupTab = 'recover')}
          >
            J’ai déjà un code
          </button>
        </div>

        {#if setupTab === 'create'}
          <form class="stack" onsubmit={handleCreate}>
            <p class="hint">
              Choisissez un pseudo sans mot de passe ni e-mail. Un code de récupération personnel
              vous sera attribué pour ne jamais perdre votre historique.
            </p>
            <label class="field">
              <span>Votre pseudo</span>
              <input
                type="text"
                bind:value={pseudoInput}
                minlength="2"
                maxlength="24"
                required
                placeholder="ex. Nico, Alex, Marie..."
              />
            </label>
            <button type="submit" class="primary-btn" disabled={busy}>
              {busy ? 'Création…' : 'Enregistrer mon pseudo'}
            </button>
          </form>
        {:else}
          <form class="stack" onsubmit={handleRecover}>
            <p class="hint">
              Saisissez votre code personnel (ex. <code>LPQ-7F3K-9M2P</code>) pour retrouver votre
              pseudo, vos ligues et tous vos scores.
            </p>
            <label class="field">
              <span>Code de récupération</span>
              <input
                type="text"
                bind:value={recoveryInput}
                required
                placeholder="LPQ-XXXX-XXXX"
              />
            </label>
            <button type="submit" class="primary-btn" disabled={busy}>
              {busy ? 'Recherche…' : 'Restaurer mon profil'}
            </button>
          </form>
        {/if}
      {:else}
        <div class="stack">
          <form class="inline-form" onsubmit={handleUpdatePseudo}>
            <label class="field flex-1">
              <span>Pseudo affiché</span>
              <input type="text" bind:value={pseudoInput} minlength="2" maxlength="24" required />
            </label>
            <button type="submit" class="secondary-btn" disabled={busy}>Modifier</button>
          </form>

          <div class="recovery-box">
            <div class="recovery-top">
              <span class="box-label">Code de récupération personnel</span>
              <button
                type="button"
                class="mini-btn"
                onclick={() => copyText('recovery', profile.recoveryCode)}
              >
                {copiedKey === 'recovery' ? '✓ Copié' : 'Copier'}
              </button>
            </div>
            <div class="recovery-code">{profile.recoveryCode}</div>
            <p class="box-hint">
              Conservez ce code pour retrouver votre profil et tout votre historique sur un autre
              appareil (téléphone, PC du bureau…).
            </p>
          </div>

          <section class="leagues-section">
            <h3>Mes ligues privées (entre collègues)</h3>

            {#if profile.leagues.length > 0}
              <ul class="league-list">
                {#each profile.leagues as lg (lg.id)}
                  <li class="league-row">
                    <div>
                      <strong>{lg.name}</strong>
                      <span class="league-meta">
                        Code : <code>{lg.code}</code> · {lg.memberCount} membre{lg.memberCount > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div class="league-actions">
                      <button
                        type="button"
                        class="mini-btn"
                        onclick={() => copyText(`link-${lg.id}`, buildLeagueInviteUrl(lg.code))}
                        title="Copier un lien d'invitation direct"
                      >
                        {copiedKey === `link-${lg.id}` ? '✓ Lien copié' : '🔗 Inviter'}
                      </button>
                      <button
                        type="button"
                        class="mini-btn"
                        onclick={() => copyText(lg.id, lg.code)}
                      >
                        {copiedKey === lg.id ? '✓ Copié' : 'Code'}
                      </button>
                      <button
                        type="button"
                        class="mini-btn danger"
                        onclick={() => handleLeaveLeague(lg.id)}
                      >
                        Quitter
                      </button>
                    </div>
                  </li>
                {/each}
              </ul>
            {:else}
              <p class="hint">Vous n’êtes dans aucune ligue privée pour l’instant.</p>
            {/if}

            <div class="league-forms">
              <form class="inline-form" onsubmit={handleJoinLeague}>
                <input
                  type="text"
                  bind:value={leagueCodeInput}
                  maxlength="12"
                  placeholder="Code d’invitation (ex. K7M9P2)"
                  required
                />
                <button type="submit" class="secondary-btn" disabled={busy}>Rejoindre</button>
              </form>

              <form class="inline-form" onsubmit={handleCreateLeague}>
                <input
                  type="text"
                  bind:value={leagueNameInput}
                  minlength="2"
                  maxlength="36"
                  placeholder="Créer une ligue (ex. Équipe Produit)"
                  required
                />
                <button type="submit" class="primary-btn" disabled={busy}>Créer</button>
              </form>
            </div>
          </section>

          <div class="switch-row">
            <button
              type="button"
              class="text-link"
              onclick={() => (showRecoverBox = !showRecoverBox)}
            >
              {showRecoverBox ? 'Masquer' : 'Restaurer un autre profil avec un code'}
            </button>
          </div>

          {#if showRecoverBox}
            <form class="inline-form" onsubmit={handleRecover}>
              <input type="text" bind:value={recoveryInput} placeholder="LPQ-XXXX-XXXX" required />
              <button type="submit" class="secondary-btn" disabled={busy}>Restaurer</button>
            </form>
          {/if}
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    padding: 4px;
    border-radius: var(--radius-sm);
    background: var(--bg-subtle);
    margin-bottom: 14px;
  }

  .tab-btn {
    padding: 8px 10px;
    border-radius: 6px;
    border: none;
    background: transparent;
    color: var(--ink-secondary);
    font-size: 0.84rem;
    font-weight: 600;
  }

  .tab-btn.active {
    background: var(--bg-elevated);
    color: var(--ink);
    box-shadow: var(--shadow-xs);
  }

  .hint {
    margin: 0;
    font-size: 0.86rem;
    line-height: 1.45;
    color: var(--ink-secondary);
  }

  .msg {
    margin: 0 0 12px;
    padding: 9px 12px;
    border-radius: var(--radius-sm);
    font-size: 0.84rem;
  }

  .msg.error {
    background: var(--bad-bg);
    border: 1px solid var(--bad-border);
    color: var(--bad);
  }

  .msg.info {
    background: var(--good-bg);
    border: 1px solid var(--good-border);
    color: var(--good);
  }

  .msg.invite {
    background: var(--accent-soft);
    border: 1px solid color-mix(in srgb, var(--accent) 32%, transparent);
    color: var(--ink);
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--ink-secondary);
  }

  .flex-1 {
    flex: 1;
  }

  .field input,
  .inline-form input {
    width: 100%;
    padding: 9px 11px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--bg);
    color: var(--ink);
    font-size: 0.9rem;
  }

  .inline-form {
    display: flex;
    align-items: flex-end;
    gap: 8px;
  }

  .recovery-box {
    padding: 12px 14px;
    border-radius: var(--radius-md);
    background: var(--bg-subtle);
    border: 1px solid var(--border);
  }

  .recovery-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
  }

  .box-label {
    font-size: 0.76rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ink-muted);
  }

  .recovery-code {
    font-family: var(--font-mono);
    font-size: 1.12rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink);
    margin-bottom: 6px;
  }

  .box-hint {
    margin: 0;
    font-size: 0.78rem;
    line-height: 1.4;
    color: var(--ink-muted);
  }

  .leagues-section {
    padding-top: 12px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .leagues-section h3 {
    margin: 0;
    font-size: 0.82rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ink-muted);
  }

  .league-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .league-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 9px 11px;
    border-radius: var(--radius-sm);
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .league-meta {
    display: block;
    font-size: 0.78rem;
    color: var(--ink-muted);
    margin-top: 2px;
  }

  .league-actions {
    display: flex;
    gap: 6px;
    flex-shrink: 0;
  }

  .league-forms {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .mini-btn {
    padding: 5px 9px;
    border-radius: 6px;
    border: 1px solid var(--border-strong);
    background: var(--bg-elevated);
    font-size: 0.76rem;
    font-weight: 600;
    color: var(--ink);
  }

  .mini-btn.danger {
    color: var(--bad);
    border-color: var(--bad-border);
  }

  .switch-row {
    text-align: center;
    padding-top: 6px;
  }

  .text-link {
    background: none;
    border: none;
    padding: 0;
    font-size: 0.8rem;
    color: var(--ink-muted);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
