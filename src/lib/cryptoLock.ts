import type { Block, EncryptedSheetBlob, Sheet } from '../types/workspace';

const PBKDF2_ITERATIONS = 120000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function assertWebCryptoAvailable(): SubtleCrypto {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error(
      'Enkripsi AES-GCM membutuhkan konteks aman (HTTPS atau localhost). Buka lewat HTTPS atau localhost untuk mengunci lembar.'
    );
  }
  return crypto.subtle;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array, usage: KeyUsage[]): Promise<CryptoKey> {
  const subtle = assertWebCryptoAvailable();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    usage
  );
}

export async function encryptSheetPayload(
  passphrase: string,
  payload: { blocks: Block[]; database: Sheet['database'] }
): Promise<EncryptedSheetBlob> {
  const cleanPass = passphrase.trim();
  if (cleanPass.length < 4) {
    throw new Error('PIN atau frasa sandi minimal 4 karakter.');
  }

  const subtle = assertWebCryptoAvailable();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(cleanPass, salt, ['encrypt']);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuffer = await subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  return {
    alg: 'AES-GCM',
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptSheetPayload(
  passphrase: string,
  blob: EncryptedSheetBlob
): Promise<{ blocks: Block[]; database: Sheet['database'] }> {
  const subtle = assertWebCryptoAvailable();
  try {
    const salt = fromBase64(blob.salt);
    const iv = fromBase64(blob.iv);
    const ciphertext = fromBase64(blob.ciphertext);
    const key = await deriveAesKey(passphrase.trim(), salt, ['decrypt']);
    const plainBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    const parsed = JSON.parse(new TextDecoder().decode(plainBuffer)) as {
      blocks?: Block[];
      database?: Sheet['database'];
    };
    return {
      blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
      database: parsed.database || { columns: [], rows: [] },
    };
  } catch {
    throw new Error('PIN atau frasa sandi salah.');
  }
}
