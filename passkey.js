// Sign-in by a finger, a face or the PIN of this device. The secret stays in the device.
import { ask } from './page.js'
const b64 = x => btoa(String.fromCharCode(...new Uint8Array(x))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const un = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))

export const can = !!(window.PublicKeyCredential && navigator.credentials?.get)
/** The person closed the window of the device, or there is nothing in it. */
const device = work => work.catch(e => {
  if (e.name === 'InvalidStateError') throw Error('have passkey')
  if (['SecurityError', 'NotSupportedError'].includes(e.name)) throw Error('unsupported passkey')
  if (['NotAllowedError', 'AbortError'].includes(e.name)) throw Error('no passkey')
  throw e
})

export async function add(me) {
  const { challenge, rp } = await ask('/v1/passkey/new', {})
  const c = await device(navigator.credentials.create({ publicKey: { challenge: un(challenge), rp: { id: rp, name: 'Duetto' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: me.email, displayName: me.name || me.email },
    pubKeyCredParams: [-7, -257].map(alg => ({ type: 'public-key', alg })), excludeCredentials: me.passkeys.map(k => ({ type: 'public-key', id: un(k.id) })),
    authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' } } }))
  const r = c.response
  await ask('/v1/passkey/add', { id: b64(c.rawId), key: b64(r.getPublicKey()), alg: r.getPublicKeyAlgorithm(), client: b64(r.clientDataJSON), data: b64(r.getAuthenticatorData()) })
}
// Some browsers require get() directly in the click handler. Prepare a single-use
// challenge while showing the form. Server expiry is ten minutes.
export function prepare(button, success, retry) {
  let ready, until, failure
  async function refresh() {
    button.disabled = true
    until = Date.now() + 9 * 60000
    try { ready = await ask('/v1/passkey/ask', {}) }
    catch (e) { ready = null; failure = e.message }
    button.disabled = false
  }
  refresh()
  button.onclick = async () => {
    if (!ready || Date.now() >= until) {
      await refresh()
      return retry(ready ? 'retry passkey' : failure)
    }
    const request = ready
    ready = null
    button.disabled = true
    try { await enter(request); await success() }
    catch (e) { retry(e.message); await refresh() }
  }
}

async function enter({ challenge, rp }) {
  const c = await device(navigator.credentials.get({ publicKey: { challenge: un(challenge), rpId: rp, userVerification: 'required' } }))
  await ask('/v1/passkey/enter', { id: b64(c.rawId), client: b64(c.response.clientDataJSON), data: b64(c.response.authenticatorData), sign: b64(c.response.signature) })
}
