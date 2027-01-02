// Tells Meta which pages an ad has led to. Nothing of Meta is loaded or sent before the person allows it, and the
// pages where people sign in and pay never load its script (account.js sends one line from there).
const META = '1849691879613425', ruMeta = document.documentElement.lang === 'ru'
const live = location.hostname === 'duettocode.com'
const answer = () => { try { return localStorage.meta } catch { return 'no' } } // where it cannot be kept it is not asked

function meta() {
  if (window.fbq || !live) return
  const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments) }
  window._fbq = f
  Object.assign(f, { push: f, loaded: true, version: '2.0', queue: [], disablePushState: true })
  fbq('set', 'autoConfig', false, META) // no clicks and no fields of the page by itself
  fbq('init', META)
  fbq('track', 'PageView')
  const s = document.createElement('script')
  s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'
  document.head.append(s)
}

function decide(yes) {
  const was = answer()
  localStorage.meta = yes ? 'yes' : 'no'
  document.querySelector('.consent')?.remove()
  if (yes) return meta()
  for (const name of ['_fbp', '_fbc']) for (const at of ['', '; domain=.duettocode.com']) document.cookie = `${name}=; path=/; max-age=0${at}`
  if (was === 'yes') location.reload() // what is loaded already goes with the page
}

function ask() {
  if (document.querySelector('.consent')) return
  const box = document.createElement('section'), p = document.createElement('p'), row = document.createElement('div')
  box.className = 'consent'; box.setAttribute('aria-label', ruMeta ? 'Реклама и cookie' : 'Ads and cookies')
  p.textContent = ruMeta ? 'Можно передавать в Meta, какие страницы вы открыли? Так мы узнаём, какая реклама приводит людей. Meta оставит cookie.'
    : 'May we tell Meta which pages you open? It shows us which ads bring people here. Meta will set cookies.'
  for (const [yes, word] of [[false, ruMeta ? 'Не разрешать' : 'Don’t allow'], [true, ruMeta ? 'Разрешить' : 'Allow']]) {
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'button'; b.textContent = word; b.onclick = () => decide(yes)
    row.append(b)
  }
  box.append(p, row)
  document.body.append(box)
  return box
}

for (const b of document.querySelectorAll('[data-consent]')) { b.hidden = false; b.addEventListener('click', () => ask()?.querySelector('button').focus()) }
if (answer() === 'yes') meta()
else if (live && !answer() && !navigator.globalPrivacyControl) ask()

// Which way of installing was taken, and nothing of what is typed or chosen on the page.
for (const b of document.querySelectorAll('[data-got=command],[data-got=desktop],[data-got=android]')) b.addEventListener('click', () => window.fbq?.('trackCustom', 'InstallDuetto'))
