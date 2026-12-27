// Sign-in by a finger, a face or the PIN of this device. The secret stays in the device.
import { ask } from './page.js'
const b64 = x => btoa(String.fromCharCode(...new Uint8Array(x))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const un = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))

export const can = 'PublicKeyCredential' in window
/** The person closed the window of the device, or there is nothing in it. */
const device = work => work.catch(e => { throw Error(e.name === 'InvalidStateError' ? 'have passkey' : 'no passkey') })

export async function add(me) {
  const { challenge, rp } = await ask('/v1/passkey/new', {})
  const c = await device(navigator.credentials.create({ publicKey: { challenge: un(challenge), rp: { id: rp, name: 'Duetto' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: me.email, displayName: me.name || me.email },
    pubKeyCredParams: [-7, -257].map(alg => ({ type: 'public-key', alg })), excludeCredentials: me.passkeys.map(k => ({ type: 'public-key', id: un(k.id) })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' } } }))
  const r = c.response
  await ask('/v1/passkey/add', { id: b64(c.rawId), key: b64(r.getPublicKey()), alg: r.getPublicKeyAlgorithm(), client: b64(r.clientDataJSON), data: b64(r.getAuthenticatorData()) })
}
export async function enter() {
  const { challenge, rp } = await ask('/v1/passkey/ask', {})
  const c = await device(navigator.credentials.get({ publicKey: { challenge: un(challenge), rpId: rp, userVerification: 'required' } }))
  await ask('/v1/passkey/enter', { id: b64(c.rawId), client: b64(c.response.clientDataJSON), data: b64(c.response.authenticatorData), sign: b64(c.response.signature) })
}
