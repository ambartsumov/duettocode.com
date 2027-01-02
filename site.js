// Visits are counted without cookies and without anything kept in the browser: PostHog's own snippet, and only
// what is written here is sent. Meta has its own file, pixel.js, and is asked about first.
!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
const TOKEN = 'phc_uj6fPmEQDoUScK6AGYjv5R5WwCTA9eU6yCYhs3C9CBKs', HOST = 'https://us.i.posthog.com'
if (location.hostname === 'duettocode.com') posthog.init(TOKEN, {
  api_host: HOST, defaults: '2026-08-30', persistence: 'memory', person_profiles: 'never', respect_dnt: true,
  autocapture: false, capture_pageleave: false, disable_session_recording: true, disable_surveys: true,
})

// Carry campaign tags between public pages only.
if (location.hostname === 'duettocode.com') {
  const params = new URLSearchParams(location.search)
  const tags = ['utm_source', 'utm_medium', 'utm_campaign'].filter(k => params.get(k))
  if (tags.length) for (const a of document.querySelectorAll('a[href]:not([href^="#"])')) {
    if (a.origin !== location.origin || !/^\/(ru\/)?([\w-]+\.html)?$/.test(a.pathname)) continue
    if (/\/(account|admin)\.html$/.test(a.pathname)) continue
    const url = new URL(a.href)
    for (const k of tags) if (!url.searchParams.has(k)) url.searchParams.set(k, params.get(k))
    a.href = url.href
  }
}

// Somebody came by an invitation. It is kept in the browser until they make an account, and for 90 days at most.
{
  const code = new URLSearchParams(location.search).get('ref'), ru = document.documentElement.lang === 'ru'
  let kept
  try {
    kept = JSON.parse(localStorage.invited ?? 'null')
    if (kept && Date.now() - kept.at > 90 * 864e5) { kept = null; localStorage.removeItem('invited') }
    if (code && /^[a-z0-9-]{3,30}$/i.test(code)) {
      if (kept?.code !== code.toLowerCase()) fetch('https://api.duettocode.com/v1/event', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'invite_opened', props: { place: code.toLowerCase() } }) }).catch(() => {})
      localStorage.invited = JSON.stringify(kept = { code: code.toLowerCase(), at: Date.now() })
    }
  } catch { }
  if (kept) {
    const p = document.createElement('p'), a = document.createElement('a')
    p.className = 'invited'
    a.href = ru ? '../account.html' : 'account.html'
    a.textContent = ru ? 'Создать аккаунт' : 'Create an account'
    const half = document.createElement('span')
    half.dataset.deal = 'invited'; half.hidden = true
    half.textContent = ru ? 'Первый месяц любого тарифа за полцены. ' : 'The first month of any plan is half price. '
    p.append(ru ? 'Вас пригласили в Duetto. ' : 'You are invited to Duetto. ', half, a)
    const deal = document.querySelector('.home .deal')
    deal ? deal.prepend(p) : document.querySelector('header').after(p)
  }
}

// Offers stand in the pages hidden and are shown only while the server really has them.
{
  const all = [...document.querySelectorAll('[data-deal]')]
  if (all.length) fetch('https://api.duettocode.com/v1/plans').then(r => r.json()).then(({ founding, invited }) => {
    const open = { founding: !!founding, invited: Object.keys(invited ?? {}).length > 0 }
    for (const el of all) {
      el.hidden = !open[el.dataset.deal]
      const left = el.querySelector('[data-left]')
      if (left && founding) left.textContent = founding.left
    }
  }).catch(() => {})
}

for (const el of document.querySelectorAll('[data-got]')) el.addEventListener('click', () => posthog.capture?.('got', { what: el.dataset.got }))

for (const copy of document.querySelectorAll('.command button')) {
  const usual = copy.textContent, code = copy.parentNode.querySelector('code')
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(code.textContent) }
    catch { return getSelection().selectAllChildren(code) }
    copy.textContent = copy.dataset.done
    setTimeout(() => { copy.textContent = usual }, 2000)
  })
}

const $ = (q, el = document) => el.querySelector(q), all = (q, el = document) => [...el.querySelectorAll(q)]
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
document.documentElement.classList.add('js')

// The header leaves the page to the reader on the way down and comes back on the way up.
const header = $('body > header')
let from = scrollY
addEventListener('scroll', () => {
  const y = Math.max(0, scrollY)
  if (Math.abs(y - from) < 12) return
  header.classList.toggle('away', y > from && y > 160 && y < document.documentElement.scrollHeight - innerHeight - 160)
  from = y
}, { passive: true })

// The task has reached the other one: now they change places.
document.addEventListener('passed', e => { $('.pair')?.classList.toggle('turned', !!e.detail) })

// The story goes on with the scroll.
const story = $('.story')
if (story) {
  const parts = all('[data-s]', story), caps = all('[data-c]', story), dots = all('.track i', story), goal = $('.goal span', story), text = goal.textContent
  let last = -1
  const tell = () => {
    const r = story.getBoundingClientRect(), t = Math.min(.999, Math.max(0, -r.top / (r.height - innerHeight))) * 5, step = Math.floor(t)
    goal.textContent = step || calm ? text : text.slice(0, Math.ceil(text.length * Math.min(1, t * 1.5 + .25)))
    dots.forEach((d, i) => d.style.setProperty('--full', Math.min(1, Math.max(0, t - i))))
    if (step === last) return
    last = step
    $('.scene', story).dataset.step = step
    caps.forEach((c, i) => { c.className = i === step ? 'on' : i < step ? 'gone' : '' })
    let wait = 0
    for (const p of parts) {
      const on = +p.dataset.s <= step
      p.style.transitionDelay = on && !p.classList.contains('on') ? `${wait++ % 6 * 110}ms` : '0ms'
      p.classList.toggle('on', on)
    }
  }
  addEventListener('scroll', tell, { passive: true }); addEventListener('resize', tell); tell()
}

const pick = (group, act) => {
  const b = all('button', group)
  b.forEach((x, i) => x.addEventListener('click', () => { b.forEach(y => y.setAttribute('aria-pressed', y === x)); act(i) }))
}

// The app itself in a frame, with an example project. It loads when the reader is near, and a new screen gets a new frame:
// another address in the same one would leave a step in the browser's history.
for (const app of all('.app')) {
  const device = $('.device', app), glass = $('.glass', device), words = all('.aside', app), office = app.classList.contains('office'), roomy = matchMedia('(min-width:901px)')
  let frame = $('iframe', device), near = false
  const fit = () => { frame.style.scale = glass.clientWidth / (device.classList.contains('wide') ? 1180 : 390) }
  const open = src => {
    const next = frame.cloneNode()
    next.addEventListener('load', () => device.classList.add('ready'))
    next.src = src; device.classList.remove('ready'); frame.replaceWith(next); frame = next; fit()
  }
  new ResizeObserver(fit).observe(glass)
  new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { near = true; open(frame.dataset.src); o.disconnect() } }, { rootMargin: '600px' }).observe(device)
  const wide = () => { device.classList.toggle('wide', roomy.matches); fit() }
  if (office) { wide(); roomy.addEventListener('change', wide) }
  pick($('.switch', app), i => {
    if (office) {
      device.classList.toggle('home-view', i > 0); frame.dataset.src = frame.dataset.src.replace(/office=\w+/, 'office=' + (i ? 'house' : 'work'))
      if (near) open(frame.dataset.src)
    } else { device.classList.toggle('wide', i < 2); device.classList.toggle('cli', !i) }
    words.forEach((w, n) => w.classList.toggle('on', n === i)); fit()
  })
}

const finger = $('.finger')
if (finger) {
  const b = $('button', finger), word = $('span', b), usual = word.textContent
  let wait
  const press = () => {
    if (finger.classList.contains('done')) { finger.classList.remove('done'); word.textContent = usual; return }
    finger.classList.add('held')
    wait = setTimeout(() => {
      finger.classList.replace('held', 'done'); word.textContent = finger.dataset.done
      setTimeout(() => { if (finger.classList.contains('done')) word.textContent = finger.dataset.again }, 1400)
    }, 1100)
  }
  const leave = () => { clearTimeout(wait); finger.classList.remove('held') }
  b.addEventListener('pointerdown', press)
  for (const n of ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur']) b.addEventListener(n, leave)
  b.addEventListener('contextmenu', e => e.preventDefault())
  b.addEventListener('keydown', e => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) press() })
}

const limit = $('.limit')
if (limit) {
  const range = $('input', limit), [mine, other] = all('.board > div', limit), tasks = all('span', mine)
  range.addEventListener('input', () => {
    range.style.setProperty('--v', range.value + '%')
    tasks.forEach((s, i) => { const to = +range.value > [8, 50][i] ? mine : other; if (s.parentNode !== to) { to.append(s); s.classList.toggle('moved', to === other) } })
  })
}

const clock = $('.clock')
if (clock) for (const b of all('button', clock)) b.addEventListener('click', () => {
  b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')
  const days = all('[aria-pressed=true]', clock).map(x => x.textContent)
  $('.when b', clock).textContent = days.length ? `${days.join(', ')} ${clock.dataset.at}` : clock.dataset.none
})

const crash = $('.crash')
if (crash) $('button', crash).addEventListener('click', async e => {
  const b = e.currentTarget
  b.disabled = true
  for (let i = 1; i < 4; i++) { crash.dataset.step = i; await new Promise(r => setTimeout(r, 900)) }
  await new Promise(r => setTimeout(r, 1400)); delete crash.dataset.step; b.disabled = false
})

if ($('.price')) pick($('.price .switch'), i => all('.price [data-month]').forEach(x => { x.textContent = i ? x.dataset.year : x.dataset.month }))

for (const b of all('[data-ask]')) b.addEventListener('click', async () => { b.disabled = true; try { (await import('./chat.js')).open() } catch { location.href = 'mailto:support@duettocode.com' } b.disabled = false })

const replyDemo = document.querySelector('.reply-demo')
if (replyDemo) {
  replyDemo.hidden = false
  const choices = replyDemo.querySelectorAll('button')
  for (const choice of choices) choice.addEventListener('click', () => {
    for (const button of choices) button.setAttribute('aria-pressed', String(button === choice))
    replyDemo.querySelector('output').textContent = choice.dataset.result
  })
}

const search = $('.help-search')
if (search) {
  const field = $('input',search), status = $('[role=status]',search)
  const normalize = text => text.toLowerCase().replaceAll('ё','е')
  const entries = all('.answers h2').map(title => {
    const body = title.nextElementSibling
    return { title, body, text: normalize(title.textContent + ' ' + body.textContent) }
  })
  field.oninput = () => {
    const words = normalize(field.value.trim()).split(/\s+/)
    let count = 0
    for (const { title, body, text } of entries) {
      title.hidden = body.hidden = !words.every(word => text.includes(word))
      if (!title.hidden) count++
    }
    status.textContent = !count ? status.dataset.empty : words[0] ? count + ' / ' + entries.length : ''
  }
  search.hidden = false
  field.oninput()
}

const estimate = document.querySelector('[data-estimate]')
if (estimate) {
  const [plan, period, provider] = estimate.querySelectorAll('select,input')
  const usd = new Intl.NumberFormat(document.documentElement.lang, {style: 'currency', currency: 'USD'})
  const calculate = () => {
    const price = Number(plan.selectedOptions[0].dataset[period.value])
    const extra = provider.valueAsNumber * (period.value === 'year' ? 12 : 1)
    estimate.querySelector('output').value = provider.validity.valid
      ? usd.format(price) + ' + ' + usd.format(extra) + ' = ' + usd.format(price + extra)
      : '…'
  }
  estimate.addEventListener('input', calculate)
  calculate()
}
