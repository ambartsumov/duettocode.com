// What the account page and the admin page share.
export const API = location.hostname === 'duettocode.com' ? 'https://api.duettocode.com' : '/api' // the second one is for tests on this computer

/** An element with its children. Text is always text: the name of a computer cannot become a part of the page. */
export function h(tag, props = {}, ...children) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v)
  e.append(...children.flat().filter(c => c != null && c !== false))
  return e
}

/** Puts these in place of what the page shows; an empty place is left out. */
export const show = (where, ...children) => where.replaceChildren(...children.flat().filter(c => c != null && c !== false))

export async function ask(path, body) {
  let r
  try {
    r = await fetch(API + path, { credentials: 'include', ...body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } })
  } catch { throw Object.assign(Error('offline'), { status: 0 }) }
  const a = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(Error(a.error ?? 'server'), { status: r.status })
  return a
}
