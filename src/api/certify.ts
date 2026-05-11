export type CertificateResponse = {
  id: string;
  content_hash: string;
  registrant: string;
  tx_hash: string;
  block_number: number;
  created_at: string;
};

/** Timeout maior que o habitual: Redis/cadeia podem falhar primeiro; antes o gargalo costuma ser só rede. */
const CERTIFY_TIMEOUT_MS = 90000;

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

export async function pingHealth(baseUrl: string, timeoutMs = 12000): Promise<void> {
  const normalized = normalize(baseUrl);
  if (!normalized) {
    throw new Error('Informe um endereço válido.');
  }
  const url = `${normalized}/health`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    if (!res.ok) {
      throw new Error(`O servidor respondeu HTTP ${res.status} em /health`);
    }
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error(
        'Tempo esgotado ao contactar /health.\nConfirme o IP do PC na Wi‑Fi e se o firewall aceita porta 8080.',
      );
    }
    if (e instanceof TypeError || (e instanceof Error && /Network request failed/i.test(e.message))) {
      throw new Error(
        'Sem rede até o servidor.\nEm celular físico não use localhost: use http://IP-DO-PC:8080 (⚙).\nMesma rede Wi‑Fi; verifique firewall.',
      );
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function certifyImage(
  baseUrl: string,
  fileUri: string,
  registrant: string,
): Promise<CertificateResponse> {
  const normalized = normalize(baseUrl);
  if (!normalized) {
    throw new Error('Endereço da API não configurado.');
  }

  const endpoint = `${normalized}/certificates`;
  const formData = new FormData();
  const lower = fileUri.toLowerCase();
  const isPng = lower.endsWith('.png') || lower.includes('.png');
  formData.append('file', {
    uri: fileUri,
    name: isPng ? 'capture.png' : 'capture.jpg',
    type: isPng ? 'image/png' : 'image/jpeg',
  } as unknown as Blob);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CERTIFY_TIMEOUT_MS);

  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log('[Aletheia] POST', endpoint);
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'X-Registrant': registrant,
      },
      body: formData,
      signal: controller.signal,
    });

    const text = await res.text();
    const body = parseBody(text) as CertificateResponse & { error?: string; message?: string };

    if (!res.ok) {
      const hint =
        body.error ||
        body.message ||
        text.slice(0, 200) ||
        `Servidor respondeu ${res.status}`;
      throw new Error(hint);
    }

    if (!body.id || !body.content_hash) {
      throw new Error('Resposta inesperada do servidor (sem id ou content_hash).');
    }

    return body as CertificateResponse;
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error(
        'Tempo esgotado ao registrar.\nO pedido nem chega ao servidor neste cenário típico: URL errada ou rede bloqueada.\nConfigure http://IP-DO-SEU-PC:8080 em ⚙ e teste a conexão.',
      );
    }
    if (e instanceof TypeError || (e instanceof Error && /Network request failed/i.test(e.message))) {
      throw new Error(
        'Falha de rede ao enviar.\nNo telefone use o IP da máquina (não localhost), mesma Wi‑Fi, Docker da API ligado.',
      );
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
