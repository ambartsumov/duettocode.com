// Visits are counted without cookies and without anything kept in the browser: PostHog's own snippet, and only
// what is written here is sent.
!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
const TOKEN = 'phc_uj6fPmEQDoUScK6AGYjv5R5WwCTA9eU6yCYhs3C9CBKs', HOST = 'https://us.i.posthog.com'
if (location.hostname === 'duettocode.com') posthog.init(TOKEN, {
  api_host: HOST, defaults: '2026-08-30', persistence: 'memory', person_profiles: 'never', respect_dnt: true,
  autocapture: false, capture_pageleave: false, disable_session_recording: true, disable_surveys: true,
})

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

// The stage on the home page plays how a goal goes. Without this script it shows the end of it.
const stage = document.getElementById('stage')
if (stage) {
  const w = JSON.parse(document.getElementById('show').textContent), buttons = [...document.querySelectorAll('.pick button')]
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), $ = q => stage.querySelector(q)
  const side = name => ({ hand: $(`.${name} ul`), does: $(`.${name} .who span`), says: $(`.${name} .says`) })
  const claude = side('claude'), codex = side('codex'), ask = $('.ask'), goal = $('.ask b'), out = $('.out')
  let turn = 0
  const ticket = (to, name, state) => {
    const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span')
    b.textContent = name; s.textContent = state; li.append(b, s); li.className = 'new'; to.hand.append(li)
    li.style.setProperty('--from', getComputedStyle(li).backgroundColor) // it keeps the colour of who wrote it
    return li
  }
  const mark = (li, state, look = '') => { li.lastChild.textContent = state; li.className = look }
  const move = (all) => { // [[ticket, to]]: each flies from where it was
    const from = all.map(([li]) => li.getBoundingClientRect())
    for (const [li, to] of all) to.hand.append(li)
    all.forEach(([li], i) => {
      const at = li.getBoundingClientRect()
      li.animate([{ transform: `translate(${from[i].x - at.x}px,${from[i].y - at.y}px)`, width: `${from[i].width}px`, zIndex: 9 }, { transform: 'none', width: `${at.width}px`, zIndex: 9 }], { duration: 850, easing: 'cubic-bezier(.65,0,.2,1)' })
    })
  }
  async function play(g) {
    const mine = ++turn, wait = ms => new Promise((go, stop) => setTimeout(() => mine === turn ? go() : stop(turn), ms))
    const both = (a, b) => { claude.does.textContent = a; codex.does.textContent = b }
    for (const s of [claude, codex]) { s.hand.replaceChildren(); s.says.textContent = '' }
    out.style.opacity = 0; both('', ''); goal.textContent = ''; ask.classList.add('typing')
    for (const c of g.goal) { goal.textContent += c; await wait(26) }
    ask.classList.remove('typing'); claude.does.textContent = w.plan; await wait(700)
    const a = ticket(claude, g.a, w.writes); await wait(250)
    const b = ticket(codex, g.b, w.writes); both(w.writes, w.writes); await wait(1500)
    mark(a, w.check); mark(b, w.check); move([[a, codex], [b, claude]]); both(w.reviews, w.reviews); await wait(1500)
    codex.says.textContent = g.bug; mark(a, w.back, 'back'); await wait(900)
    claude.says.textContent = g.good; mark(b, w.ok, 'ok'); await wait(1100)
    move([[a, claude], [b, codex]]); both(w.fixes, w.done); await wait(1500)
    claude.says.textContent = g.fix; mark(a, w.check); await wait(900)
    move([[a, codex]]); both(w.done, w.reviews); await wait(1300)
    mark(a, w.ok, 'ok'); codex.does.textContent = w.done; await wait(500)
    end(g)
  }
  const end = g => { out.querySelector('code').textContent = g.out; out.style.opacity = 1; out.animate([{ transform: 'scaleX(.94)' }, { transform: 'none' }], { duration: calm.matches ? 0 : 600, easing: 'cubic-bezier(.16,1,.3,1)' }) }
  const start = i => {
    const g = w.goals[i]
    buttons.forEach((b, n) => b.setAttribute('aria-pressed', n === i))
    if (!calm.matches) return play(g).catch(e => { if (typeof e !== 'number') throw e })
    turn++; goal.textContent = g.goal
    for (const [s, name, says] of [[claude, g.a, g.fix], [codex, g.b, g.bug]]) { s.hand.replaceChildren(); mark(ticket(s, name, ''), w.ok, 'ok'); s.says.textContent = says }
    end(g)
  }
  buttons.forEach((b, i) => b.addEventListener('click', () => { posthog.capture?.('got', { what: `goal_${i}` }); start(i) }))
  if (!calm.matches) new IntersectionObserver((seen, eye) => { if (seen.some(x => x.isIntersecting)) { eye.disconnect(); start(0) } }, { threshold: .35 }).observe(stage)
}
