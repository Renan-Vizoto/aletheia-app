import type { CertificateResponse } from './certify';

export type VerifyApiResponse = {
  certified: boolean;
  certificate?: CertificateResponse | null;
};

const VERIFY_TIMEOUT_MS = 90000;

function normalize(baseUrl: string): string {
  return baseUrl.trim().replace(/\/$/, '');
}

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return {};
  }
}

export async function verifyImage(baseUrl: string, fileUri: string): Promise<VerifyApiResponse> {
  const normalized = normalize(baseUrl);
  if (!normalized) {
    throw new Error('Endereço da API não configurado.');
  }

  const endpoint = `${normalized}/certificates/verify`;
  const formData = new FormData();
  const lower = fileUri.toLowerCase();
  const isPng = lower.endsWith('.png') || lower.includes('.png');
  formData.append('file', {
    uri: fileUri,
    name: isPng ? 'verify.png' : 'verify.jpg',
    type: isPng ? 'image/png' : 'image/jpeg',
  } as unknown as Blob);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), VERIFY_TIMEOUT_MS);

  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log('[Aletheia] POST', endpoint);
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    const text = await res.text();
    const body = parseBody(text) as VerifyApiResponse & { error?: string; message?: string };

    if (res.status === 404 && typeof body.certified === 'boolean') {
      return { certified: body.certified, certificate: body.certificate ?? null };
    }

    if (!res.ok) {
      const hint =
        body.error ||
        body.message ||
        text.slice(0, 200) ||
        `Servidor respondeu ${res.status}`;
      throw new Error(hint);
    }

    if (typeof body.certified !== 'boolean') {
      throw new Error('Resposta inesperada do servidor.');
    }

    return {
      certified: body.certified,
      certificate: body.certificate ?? null,
    };
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error(
        'Tempo esgotado ao verificar.\nConfira o endereço da API em ⚙ e a rede.',
      );
    }
    if (e instanceof TypeError || (e instanceof Error && /Network request failed/i.test(e.message))) {
      throw new Error(
        'Falha de rede.\nUse o IP do PC na Wi‑Fi e mantenha o Docker da API rodando.',
      );
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
