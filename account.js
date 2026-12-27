import { API, ask, h, show } from './page.js'

const q = new URLSearchParams(location.search), main = document.getElementById('main')
let retained = false
let ru = (localStorage.lang ?? navigator.language).startsWith('ru')
const t = (r, e) => ru ? r : e
const date = ms => new Date(ms).toLocaleDateString(ru ? 'ru' : 'en', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s?г\.$/, '')
const money = cents => '$' + (cents / 100).toFixed(2).replace('.00', '')

const WRONG = {
  offline: ['Сервер не отвечает. Проверьте интернет и попробуйте ещё раз.', 'The server does not answer. Check the connection and try again.'],
  email: ['Такой адрес не подходит. Проверьте, нет ли опечатки.', 'This address does not work. Check it for a typo.'],
  computers: ['К аккаунту уже подключены 3 компьютера. Отключите один из них в аккаунте и попробуйте снова.', 'This account already has 3 computers. Remove one of them in the account and try again.'],
  joined: ['За 30 дней к аккаунту подключили слишком много компьютеров. Один аккаунт рассчитан на одного человека. Если это всё ваши, напишите на support@duettocode.com.', 'Too many computers were connected to this account in 30 days. One account is for one person. If they are all yours, write to support@duettocode.com.'],
  slow: ['Слишком много попыток. Подождите час и попробуйте снова.', 'Too many tries. Wait an hour and try again.'],
  code: ['Код не подошёл или устарел. Он действует 10 минут.', 'The code is wrong or too old. It works for 10 minutes.'],
  promo: ['Такого промокода нет, или он закончился.', 'There is no such promo code, or it has ended.'],
  used: ['Этот промокод уже использован.', 'This promo code has been used already.'],
  subscribed: ['Подписка уже есть.', 'You already have a subscription.'],
  'not on sale': ['Подписка пока не продаётся.', 'The subscription is not on sale yet.'],
  again: ['Для удаления нужно войти заново: выйдите, войдите и повторите в течение 15 минут.', 'To delete the account, sign out, sign in again and repeat this within 15 minutes.'],
}
const words = e => { const w = WRONG[e.message] ?? ['Не получилось. Попробуйте ещё раз или напишите на support@duettocode.com.', 'It did not work. Try again or write to support@duettocode.com.']; return t(...w) }

/** A form that is busy while it sends and says what went wrong next to itself. */
function form(fields, label, send, quiet) {
  const said = h('p', { className: 'answer', role: 'alert' }), b = h('button', { className: quiet ? 'button plain' : 'button' }, label)
  const f = h('form', { onsubmit: async e => {
    e.preventDefault(); b.disabled = true; said.textContent = ''
    try { await send(f, text => { said.textContent = text }) } catch (x) { said.textContent = words(x) }
    b.disabled = false
  } }, fields, b, said)
  return f
}
const field = (label, props) => h('label', {}, label, h('input', { required: true, ...props }))
const act = (label, send, quiet = true) => h('button', { type: 'button', className: quiet ? 'button plain' : 'button', onclick: async e => {
  const b = e.currentTarget
  b.disabled = true
  try { await send() } catch (x) { alert(words(x)) }
  b.disabled = false
} }, label)

function signIn(plans) {
  if (!plans.signIn.length) return show(main, h('h1', {}, t('Аккаунты скоро откроются', 'Accounts open soon')), h('p', {}, t('Сейчас в Duetto всё открыто и бесплатно, вход не нужен.', 'Everything in Duetto is open and free right now, and there is nothing to sign in to.')))
  const back = q.has('code') ? `/account?code=${q.get('code').replace(/[^\w-]/g, '')}` : '/account'
  const names = { google: 'Google', github: 'GitHub' }
  show(main, 
    h('h1', {}, t('Вход', 'Sign in')),
    q.has('code') ? h('p', {}, t('Войдите, чтобы подключить компьютер.', 'Sign in to connect the computer.')) : null,
    ...plans.signIn.filter(p => names[p]).length ? [h('div', { className: 'buttons' }, plans.signIn.filter(p => names[p]).map(p =>
      h('a', { className: 'button plain', href: `${API}/v1/auth/${p}?back=${encodeURIComponent(back)}` }, t(`Войти через ${names[p]}`, `Continue with ${names[p]}`))))] : [],
    !plans.signIn.includes('email') ? null : form([field(t('Почта', 'Email'), { type: 'email', name: 'email', autocomplete: 'email', maxLength: 200 })], t('Получить код', 'Get a code'), async f => {
      const email = f.email.value.trim(), { id } = await ask('/v1/auth/email', { email })
      const next = form([field(t('Код из письма', 'Code from the email'), { name: 'code', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 12 })], t('Войти', 'Sign in'), async g => {
        await ask('/v1/auth/code', { id, code: g.code.value })
        await start()
      })
      show(main, h('h1', {}, t('Код отправлен', 'Code sent')), h('p', {}, t(`Письмо ушло на ${email}. Если его нет, посмотрите в спаме.`, `The email went to ${email}. If it is not there, look in spam.`)), next, h('p', {}, act(t('Другой адрес', 'Another address'), () => signIn(plans))))
      next.code.focus()
    }))
}

async function connect(code) {
  const done = () => { q.delete('code'); history.replaceState(null, '', location.pathname); return start() }
  let c
  try { c = await ask(`/v1/pairing?code=${encodeURIComponent(code)}`) } catch (e) {
    return show(main, h('h1', {}, t('Компьютер не подключён', 'The computer is not connected')), h('p', {}, words(e)), h('p', {}, t('Выполните на компьютере ', 'Run '), h('code', {}, 'team account in'), t(' ещё раз.', ' on the computer again.')), h('p', {}, act(t('Открыть аккаунт', 'Open the account'), done)))
  }
  const shown = code.toUpperCase().replace(/[^A-Z]/g, '')
  show(main, 
    h('h1', {}, t('Подключить этот компьютер?', 'Connect this computer?')),
    h('p', {}, h('b', {}, c.name), t(', код ', ', code '), h('code', {}, `${shown.slice(0, 4)}-${shown.slice(4)}`)),
    h('p', {}, t('Подключайте, только если вы сами сейчас выполнили на нём ', 'Connect it only if you have just run '), h('code', {}, 'team account in'), t(' и код совпадает.', ' there yourself and the code is the same.')),
    h('div', { className: 'buttons' }, act(t('Подключить', 'Connect'), async () => {
      await ask('/v1/pairing', { code })
      show(main, h('h1', {}, t('Готово', 'Done')), h('p', {}, t('Компьютер подключится за пару секунд. Можно вернуться в терминал.', 'The computer connects in a few seconds. You can go back to the terminal.')), h('p', {}, act(t('Открыть аккаунт', 'Open the account'), done)))
    }, false), act(t('Не подключать', 'Do not connect'), done)))
}

const STATUS = {
  free: () => t('Один агент одновременно.', 'One agent at a time.'),
  active: d => t(`Следующий платёж: ${d}.`, `Next payment: ${d}.`),
  trial: d => t(`Пробный период до ${d}. Карта не привязана, сам он не продлится.`, `Free trial until ${d}. There is no card, so it does not renew by itself.`),
  grace: d => t(`Ждём подтверждения продления. Pro работает до ${d}.`, `Waiting for the renewal to be confirmed. Pro works until ${d}.`),
  past_due: d => t(`Оплата не прошла. Pro работает до ${d}, обновите способ оплаты.`, `The payment failed. Pro works until ${d}. Please update the payment method.`),
  canceled: d => t(`Подписка отменена. Pro работает до ${d}, больше списаний не будет.`, `Cancelled. Pro works until ${d}, and nothing more is charged.`),
  expired: () => t('Pro закончился. Проекты и настройки на компьютере остались.', 'Pro has ended. The projects and settings on your computer have stayed.'),
  refunded: () => t('Оплата возвращена.', 'The payment was returned.'),
}
const gift = d => d ? t(`Подарено до ${d}.`, `A gift until ${d}.`) : t('Подарено без срока.', 'A gift without an end.')

function account(me, plans) {
  const r = me.rights, live = me.subscriptions.find(s => ['active', 'trialing', 'past_due', 'paused'].includes(s.billing))
  const until = r.until ? date(live && r.status === 'active' ? live.period_end : r.until) : ''
  const buy = period => act(period === 'year' ? t(`${money(plans.prices.year.cents)} в год`, `${money(plans.prices.year.cents)} a year`) : t(`${money(plans.prices.month.cents)} в месяц`, `${money(plans.prices.month.cents)} a month`),
    async () => { location.href = (await ask('/v1/checkout', { period })).url }, period === 'month')
  show(main, 
    h('h1', {}, r.plan === 'pro' ? 'Duetto Pro' : 'Duetto Free'),
    h('p', {}, (STATUS[r.status] ?? gift)(until)),
    h('p', { className: 'dim' }, me.email),
    live || me.subscriptions.length ? h('p', {}, act(t('Счета, карта и отмена', 'Invoices, card and cancelling'), async () => { location.href = (await ask('/v1/portal', {})).url })) : null,
    ...live ? [] : plans.sale ? [
      h('h2', {}, t('Подписка', 'Subscription')),
      h('p', {}, t('Несколько агентов сразу, управление с телефона, цели по расписанию и отчёты. Продлевается сама, отменить можно в любой момент. Claude и ChatGPT оплачиваются отдельно. К цене может добавиться налог вашей страны.', 'Several agents at once, control from the phone, goals on a schedule and reports. It renews by itself, and you can cancel at any time. Claude and ChatGPT are paid for separately. The tax of your country may be added.')),
      h('div', { className: 'buttons' }, buy('year'), buy('month')),
      h('p', { className: 'dim small' }, h('a', { href: 'terms.html' }, t('Условия', 'Terms')), ', ', h('a', { href: 'refund.html' }, t('возврат за 14 дней', 'refunds within 14 days'))),
    ] : [h('p', {}, t('Подписка пока не продаётся, сейчас открыто всё.', 'The subscription is not on sale yet, and everything is open now.'))],
    h('h2', {}, t('Компьютеры', 'Computers')),
    me.devices.length ? h('ul', { className: 'rows' }, me.devices.map(d => h('li', {}, h('span', {}, d.name, h('span', { className: 'dim small' }, t(`был в сети ${date(d.seen)}`, `last seen ${date(d.seen)}`))),
      act(t('Отключить', 'Remove'), async () => { if (confirm(t(`Отключить ${d.name}? Проекты на нём останутся.`, `Remove ${d.name}? Its projects stay.`))) { await ask('/v1/devices/remove', { id: d.id }); await start() } }))))
      : h('p', {}, t('Чтобы подключить компьютер, выполните на нём ', 'To connect a computer, run '), h('code', {}, 'team account in'), t('.', ' on it.')),
    plans.sale ? h('h2', {}, t('Промокод', 'Promo code')) : null,
    plans.sale ? form([field(t('Код', 'Code'), { name: 'code', maxLength: 40, autocomplete: 'off' })], t('Применить', 'Apply'), async f => { await ask('/v1/promo', { code: f.code.value }); await start() }, true) : null,
    h('h2', {}, t('Данные и вход', 'Data and sign-in')),
    h('div', { className: 'buttons' },
      act(t('Скачать мои данные', 'Download my data'), async () => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(await ask('/v1/export'), null, 2)], { type: 'application/json' }))
        h('a', { href: url, download: 'duetto-account.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
      }),
      act(t('Выйти', 'Sign out'), async () => { await ask('/v1/auth/out', {}); await start() }),
      me.sessions.length > 1 ? act(t(`Выйти в других браузерах (${me.sessions.length - 1})`, `Sign out other browsers (${me.sessions.length - 1})`), async () => { await ask('/v1/sessions/out', {}); await start() }) : null),
    h('details', {}, h('summary', {}, t('Удалить аккаунт', 'Delete the account')),
      h('p', {}, t('Подписка сразу отменится, компьютеры отключатся, данные аккаунта сотрутся. Проекты на компьютерах останутся. Записи о платежах без вашего имени хранятся для отчётности. Отменить удаление нельзя.', 'The subscription ends at once, the computers are signed out and the data of the account is erased. The projects on your computers stay. Records of payments are kept for accounting without your name. This cannot be undone.')),
      form([field(t(`Введите ${me.email}, чтобы подтвердить`, `Type ${me.email} to confirm`), { name: 'email', type: 'email', autocomplete: 'off' })], t('Удалить аккаунт', 'Delete the account'), async f => {
        await ask('/v1/account/delete', { email: f.email.value.trim() })
        show(main, h('h1', {}, t('Аккаунт удалён', 'The account is deleted')))
      }, true)))
}

/** Paddle opens its window by itself for ?_ptxn=. That it was paid, only its message to our server says. */
async function pay(plans) {
  if (!plans.paddle.token) throw Error('not on sale')
  await paddle(plans, await ask('/v1/me').catch(() => null), () => {
    show(main, h('h1', {}, t('Оплата', 'Payment')), h('p', {}, act(t('Вернуться в аккаунт', 'Back to the account'), () => { location.href = 'account' })))
    return { checkout: { settings: { allowLogout: false, locale: ru ? 'ru' : 'en' } }, eventCallback: e => { if (e.name === 'checkout.completed') wait() } }
  })
}
/** Paddle Retain, which wins failed payments back, needs Paddle's own number of the customer. Paddle may be started once on a page. */
async function paddle(plans, me, more = () => ({})) {
  await new Promise((ok, no) => document.head.append(h('script', { src: 'https://cdn.paddle.com/paddle/v2/paddle.js', onload: ok, onerror: () => no(Error('offline')) })))
  if (plans.paddle.sandbox) Paddle.Environment.set('sandbox')
  Paddle.Initialize({ token: plans.paddle.token, pwCustomer: me?.customer ? { id: me.customer } : {}, ...more() })
}
async function wait() {
  show(main, h('h1', {}, t('Ждём подтверждения оплаты', 'Waiting for the payment to be confirmed')), h('p', {}, t('Обычно это несколько секунд.', 'It usually takes a few seconds.')))
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 3000))
    const me = await ask('/v1/me').catch(e => { if (e.status === 401) start(); return e.status === 401 ? 'out' : null })
    if (me === 'out') return
    if (me?.subscriptions.some(s => s.billing === 'active')) { location.href = 'account'; return }
  }
  show(main, h('h1', {}, t('Подтверждение задерживается', 'The confirmation is late')), h('p', {}, t('Pro включится сам, когда оно придёт. Если через час этого не случилось, напишите на support@duettocode.com.', 'Pro turns on by itself when it comes. If it has not in an hour, write to support@duettocode.com.')), h('p', {}, act(t('Проверить ещё раз', 'Check again'), wait)))
}

async function start() {
  document.documentElement.lang = ru ? 'ru' : 'en'
  document.title = t('Duetto: аккаунт', 'Duetto: account')
  document.getElementById('lang').textContent = ru ? 'English' : 'Русский'
  document.querySelectorAll('footer a').forEach((a, i) => { a.textContent = [t('Цены', 'Pricing'), t('Условия', 'Terms'), t('Конфиденциальность', 'Privacy'), t('Возврат', 'Refunds'), a.textContent][i] })
  try {
    const plans = await ask('/v1/plans')
    if (q.has('_ptxn')) return await pay(plans)
    const me = await ask('/v1/me').catch(e => { if (e.status === 401) return null; throw e })
    if (!me) signIn(plans)
    else if (q.has('code')) await connect(q.get('code'))
    else {
      account(me, plans)
      if (me.customer && plans.paddle.token && !plans.paddle.sandbox && !retained) { retained = true; paddle(plans, me).catch(() => {}) }
    }
  } catch (e) { show(main, h('h1', {}, t('Аккаунт не открылся', 'The account did not open')), h('p', {}, words(e)), h('p', {}, act(t('Повторить', 'Try again'), start))) }
}
document.getElementById('lang').onclick = () => { ru = !ru; localStorage.lang = ru ? 'ru' : 'en'; start() }
start()
