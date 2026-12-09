interface Env {
  ASSETS: Fetcher;
  RESEND_API_KEY?: string;
  CONTACT_TO_EMAIL?: string;
  CONTACT_FROM_EMAIL?: string;
}

interface ContactPayload {
  game?: unknown;
  topic?: unknown;
  name?: unknown;
  email?: unknown;
  message?: unknown;
  website?: unknown;
}

const VALID_GAMES: Record<string, string> = {
  general: 'La pause quotidienne',
  calibre: 'Calibre',
  fourchette: 'Fourchette',
  meridien: 'Méridien',
  timeliner: 'Timeliner',
};

const VALID_TOPICS: Record<string, string> = {
  suggestion: 'Suggestion de contenu',
  correction: 'Signalement d’erreur',
  bug: 'Bug technique',
  autre: 'Autre message',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  extraHeaders?: HeadersInit,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function logEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  details: Record<string, unknown> = {},
): void {
  const entry = JSON.stringify({
    level,
    event,
    timestamp: new Date().toISOString(),
    ...details,
  });
  if (level === 'error') console.error(entry);
  else if (level === 'warn') console.warn(entry);
  else console.log(entry);
}

async function handleContactPost(request: Request, env: Env): Promise<Response> {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return jsonResponse({ ok: false, error: 'Format JSON attendu.' }, 415);
  }

  let body: ContactPayload;
  try {
    const raw = await request.text();
    if (raw.length > 10_000) {
      return jsonResponse({ ok: false, error: 'Requête trop volumineuse.' }, 413);
    }
    body = JSON.parse(raw) as ContactPayload;
  } catch {
    return jsonResponse({ ok: false, error: 'Corps JSON invalide.' }, 400);
  }

  // Honeypot anti-spam: silently accept without sending
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    logEvent('info', 'contact_honeypot_triggered');
    return jsonResponse({ ok: true });
  }

  const gameKey =
    typeof body.game === 'string' && body.game in VALID_GAMES ? body.game : 'general';
  const topicKey =
    typeof body.topic === 'string' && body.topic in VALID_TOPICS ? body.topic : 'autre';
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
  const email = typeof body.email === 'string' ? body.email.trim().slice(0, 120) : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (message.length < 10 || message.length > 2000) {
    return jsonResponse(
      { ok: false, error: 'Le message doit contenir entre 10 et 2 000 caractères.' },
      400,
    );
  }

  if (email.length > 0 && !EMAIL_REGEX.test(email)) {
    return jsonResponse({ ok: false, error: 'Adresse e-mail invalide.' }, 400);
  }

  const apiKey = env.RESEND_API_KEY?.trim();
  const toEmail = env.CONTACT_TO_EMAIL?.trim();
  const fromEmail =
    env.CONTACT_FROM_EMAIL?.trim() || 'La pause quotidienne <onboarding@resend.dev>';

  if (!apiKey || !toEmail) {
    logEvent('warn', 'contact_not_configured', {
      hasApiKey: Boolean(apiKey),
      hasToEmail: Boolean(toEmail),
    });
    return jsonResponse(
      { ok: false, error: 'Le formulaire de contact n’est pas encore configuré sur ce serveur.' },
      503,
    );
  }

  const gameLabel = VALID_GAMES[gameKey] ?? 'La pause quotidienne';
  const topicLabel = VALID_TOPICS[topicKey] ?? 'Message';

  const subject = `[${gameLabel}] ${topicLabel}${name ? ` — ${name}` : ''}`;
  const textBody = [
    `Application : La pause quotidienne`,
    `Jeu : ${gameLabel}`,
    `Sujet : ${topicLabel}`,
    `Nom : ${name || '(non renseigné)'}`,
    `E-mail : ${email || '(non renseigné)'}`,
    '',
    'Message :',
    message,
  ].join('\n');

  const resendPayload: Record<string, unknown> = {
    from: fromEmail,
    to: [toEmail],
    subject,
    text: textBody,
  };
  if (email) {
    resendPayload.reply_to = email;
  }

  try {
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(resendPayload),
    });

    if (!resendResponse.ok) {
      logEvent('error', 'resend_api_error', { status: resendResponse.status, game: gameKey });
      return jsonResponse(
        { ok: false, error: 'Erreur lors de l’envoi du message. Merci de réessayer plus tard.' },
        502,
      );
    }

    logEvent('info', 'contact_sent', { game: gameKey, topic: topicKey });
    return jsonResponse({ ok: true });
  } catch (err) {
    logEvent('error', 'resend_fetch_failed', {
      message: err instanceof Error ? err.message : 'unknown',
    });
    return jsonResponse(
      { ok: false, error: 'Service d’envoi temporairement indisponible.' },
      502,
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/contact') {
      if (request.method !== 'POST') {
        return jsonResponse(
          { ok: false, error: 'Méthode non autorisée.' },
          405,
          { Allow: 'POST' },
        );
      }
      return handleContactPost(request, env);
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ ok: false, error: 'Route API introuvable.' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
