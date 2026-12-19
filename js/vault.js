window.OrganizaPT = window.OrganizaPT || {};

window.OrganizaPT.Vault = (() => {
  // Master PIN is kept ONLY in memory during the current page session (never persisted to disk)
  let sessionPin = null;
  // Cache decrypted credentials in memory while unlocked (clientId -> object)
  const decryptedCache = new Map();

  function isUnlocked() {
    return Boolean(sessionPin);
  }

  function lock() {
    sessionPin = null;
    decryptedCache.clear();
  }

  function bufToB64(buf) {
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function b64ToBuf(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  async function deriveKey(pin, saltBytes) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(pin),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations: 120000,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptData(plainObj, pin) {
    const activePin = pin || sessionPin;
    if (!activePin) throw new Error('Cofre bloqueado. Defina ou informe o PIN Mestre.');

    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(activePin, salt);
    const enc = new TextEncoder();
    const cipherBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      enc.encode(JSON.stringify(plainObj))
    );

    return {
      v: 1,
      alg: 'AES-256-GCM',
      salt: bufToB64(salt),
      iv: bufToB64(iv),
      ct: bufToB64(cipherBuf),
      updatedAt: new Date().toISOString().slice(0, 10)
    };
  }

  async function decryptData(vaultObj, pin) {
    const activePin = pin || sessionPin;
    if (!activePin) throw new Error('Cofre bloqueado.');
    if (!vaultObj || !vaultObj.ct) {
      return { portalCode: '', portalPassword: '', niss: '', ssdPassword: '', accessNotes: '' };
    }

    const salt = new Uint8Array(b64ToBuf(vaultObj.salt));
    const iv = new Uint8Array(b64ToBuf(vaultObj.iv));
    const ct = b64ToBuf(vaultObj.ct);
    const key = await deriveKey(activePin, salt);

    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    const dec = new TextDecoder();
    return JSON.parse(dec.decode(plainBuf));
  }

  async function unlockWithPin(pin, client) {
    const cleanPin = String(pin || '').trim();
    if (cleanPin.length < 4) {
      throw new Error('O PIN Mestre deve ter pelo menos 4 caracteres.');
    }
    // If client already has encrypted vault data, verify PIN by decrypting it
    if (client && client.vaultEncrypted && client.vaultEncrypted.ct) {
      try {
        const data = await decryptData(client.vaultEncrypted, cleanPin);
        sessionPin = cleanPin;
        decryptedCache.set(client.id, data);
        return data;
      } catch (_) {
        throw new Error('PIN Mestre incorreto para este cofre.');
      }
    }
    sessionPin = cleanPin;
    return null;
  }

  async function getDecryptedForClient(client) {
    if (!isUnlocked()) return null;
    if (decryptedCache.has(client.id)) return decryptedCache.get(client.id);
    if (!client.vaultEncrypted || !client.vaultEncrypted.ct) {
      const empty = { portalCode: '', portalPassword: '', niss: '', ssdPassword: '', accessNotes: '' };
      decryptedCache.set(client.id, empty);
      return empty;
    }
    const data = await decryptData(client.vaultEncrypted, sessionPin);
    decryptedCache.set(client.id, data);
    return data;
  }

  async function saveForClient(clientId, plainObj) {
    if (!isUnlocked()) throw new Error('Desbloqueie o cofre antes de salvar.');
    const encrypted = await encryptData(plainObj, sessionPin);
    decryptedCache.set(clientId, plainObj);
    window.OrganizaPT.Store.updateClientVault(clientId, encrypted);
    return encrypted;
  }

  function clearForClient(clientId) {
    decryptedCache.delete(clientId);
    window.OrganizaPT.Store.updateClientVault(clientId, null);
  }

  function getCached(clientId) {
    return decryptedCache.get(clientId) || null;
  }

  return {
    isUnlocked,
    lock,
    unlockWithPin,
    getDecryptedForClient,
    saveForClient,
    clearForClient,
    getCached
  };
})();
