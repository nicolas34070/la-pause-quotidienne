<script lang="ts">
  interface Props {
    contextLabel?: string;
    contactText?: string;
    onOpenContact: () => void;
  }

  let {
    contextLabel,
    contactText = 'Signaler un bug ou proposer une idée',
    onOpenContact,
  }: Props = $props();
</script>

<footer class="lpq-footer">
  <span>La pause quotidienne</span>
  {#if contextLabel}
    <span class="sep" aria-hidden="true">·</span>
    <span>{contextLabel}</span>
  {/if}
  <span class="sep" aria-hidden="true">·</span>
  <button type="button" class="footer-link" onclick={onOpenContact}>
    {contactText}
  </button>
</footer>

<style>
  .lpq-footer {
    margin-top: auto;
    padding: 18px 16px 24px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px 10px;
    font-size: 0.78rem;
    color: var(--ink-muted);
    text-align: center;
  }

  .sep {
    opacity: 0.55;
  }

  .footer-link {
    background: none;
    border: none;
    padding: 0;
    font: inherit;
    color: var(--ink-secondary);
    text-decoration: underline;
    text-underline-offset: 3px;
    transition: color 140ms ease;
  }

  .footer-link:hover {
    color: var(--ink);
  }
</style>
