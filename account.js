import { API, ask, h, show } from './page.js'
import * as passkey from './passkey.js'

// Our hosting cannot send frame-ancestors, and a page of somebody else could lay itself over these buttons.
if (self !== top) { document.documentElement.replaceChildren(); throw Error('framed') }
const q = new URLSearchParams(location.search), main = document.getElementById('main')
const ru = (localStorage.lang ?? (new URL(document.referrer || location).pathname.startsWith('/ru/') ? 'ru' : navigator.language)).startsWith('ru')
const t = (r, e) => ru ? r : e
const date = ms => new Date(ms).toLocaleDateString(ru ? 'ru' : 'en', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s?г\.$/, '')
/** The day in words while it is near. */
const day = ms => { const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 864e5); return n < 1 ? t('сегодня', 'today') : n < 2 ? t('вчера', 'yesterday') : date(ms) }
const connected = (n, most) => most == null ? t(`Подключено ${n}`, `${n} connected`) : t(`Подключено ${n} из ${most}`, `${n} of ${most} connected`)
const money = cents => '$' + (cents / 100).toFixed(2).replace('.00', '')

const WRONG = {
  offline: ['Сервер не отвечает. Проверьте интернет и попробуйте ещё раз.', 'The server does not answer. Check the connection and try again.'],
  email: ['Такой адрес не подходит. Проверьте, нет ли опечатки.', 'This address does not work. Check it for a typo.'],
  computers: ['К аккаунту уже подключено столько компьютеров, сколько даёт тариф. Отключите один из них или выберите тариф больше.', 'This account already has as many computers as its plan allows. Remove one of them or choose a larger plan.'],
  joined: ['За 30 дней к аккаунту подключили слишком много компьютеров. Один аккаунт рассчитан на одного человека. Если это всё ваши, напишите на support@duettocode.com.', 'Too many computers were connected to this account in 30 days. One account is for one person. If they are all yours, write to support@duettocode.com.'],
  slow: ['Слишком много попыток. Подождите час и попробуйте снова.', 'Too many tries. Wait an hour and try again.'],
  code: ['Код не подошёл или устарел. Он действует 10 минут.', 'The code is wrong or too old. It works for 10 minutes.'],
  letters: ['Сегодня писем больше не отправить. Войдите через GitHub или попробуйте завтра.', 'No more emails can be sent today. Sign in with GitHub or try tomorrow.'],
  passkey: ['Этот ключ не подошёл. Войдите другим способом и добавьте его заново.', 'This key did not work. Sign in another way and add it again.'],
  'unsupported passkey': ['Откройте duettocode.com в системном браузере с поддержкой ключей доступа.', 'Open duettocode.com in a browser that supports passkeys.'],
  'retry passkey': ['Запрос обновлён. Нажмите ещё раз для входа.', 'Request refreshed. Press again to sign in.'],
  'no passkey': ['Вход не подтверждён. Если на этом устройстве ключа ещё нет, войдите через GitHub или почту и добавьте его на странице «Вход».', 'Not confirmed. If this device has no passkey yet, sign in with GitHub or email and add one under Sign-ins.'],
  'have passkey': ['На этом устройстве вход по отпечатку уже включён.', 'The fingerprint sign-in is already on for this device.'],
  promo: ['Такого промокода нет, или он закончился.', 'There is no such promo code, or it has ended.'],
  used: ['Этот промокод уже использован.', 'This promo code has been used already.'],
  'deal over': ['Это предложение закончилось. Обновите страницу, чтобы увидеть нынешние цены.', 'This offer has ended. Reload the page to see the present prices.'],
  'refund over': ['Срок возврата прошёл, или деньги уже вернулись. Если это ошибка, напишите на support@duettocode.com.', 'The refund period is over, or the money is already back. If this is a mistake, write to support@duettocode.com.'],
  'refund letter': ['Заявка не ушла. Напишите на support@duettocode.com, и мы рассмотрим её там.', 'The request was not sent. Write to support@duettocode.com and we will look at it there.'],
  subscribed: ['Подписка уже есть.', 'You already have a subscription.'],
  processing: ['Оплата уже проходит. Тариф сменится, как только она пройдёт.', 'The payment is on its way. The plan changes as soon as it goes through.'],
  quote_required: ['Сумма успела устареть. Выберите тариф ещё раз.', 'The amount is out of date. Choose the plan again.'],
  quote_changed: ['Сумма успела измениться. Выберите тариф ещё раз.', 'The amount has changed. Choose the plan again.'],
  declined: ['Банк отклонил карту, тариф прежний. Карту можно сменить в «Счета, карта и отмена».', 'The bank declined the card, your plan is the same. You can change the card in “Manage billing or cancel”.'],
  denied: ['Вы отменили вход на стороне GitHub. Можно попробовать ещё раз.', 'You cancelled the sign-in at GitHub. You can try again.'],
  state: ['Вход занял слишком много времени или начался в другом браузере. Попробуйте ещё раз.', 'The sign-in took too long or began in another browser. Try again.'],
  unverified: ['В GitHub не подтверждена основная почта. Подтвердите её в настройках GitHub и войдите снова.', 'Your main email is not confirmed at GitHub. Confirm it in the settings of GitHub and sign in again.'],
  name: ['Напишите название.', 'Write a name.'],
  wallet: ['Проверьте адрес кошелька Solana. Скопируйте его целиком, сохранив регистр букв.', 'Check the Solana wallet address. Copy the full address, keeping uppercase and lowercase letters as shown.'],
  balance: ['На балансе пока меньше.', 'There is less than that on the balance.'],
  renews: ['Ваша подписка продлевается сама. Отмените продление, и дни с баланса начнутся после оплаченного срока.', 'Your subscription renews by itself. Cancel the renewal, and the days from the balance begin after the time you have paid for.'],
  forever: ['У вас уже есть тариф без срока.', 'You already have a plan without an end.'],
  'not on sale': ['Сейчас нельзя оформить подписку.', 'Checkout is unavailable.'],
  again: ['Для этого нужно войти заново: выйдите, войдите и повторите в течение 15 минут.', 'For this, sign out, sign in again and repeat it within 15 minutes.'],
}
const words = e => { const w = WRONG[e.message] ?? ['Не получилось. Попробуйте ещё раз или напишите на support@duettocode.com.', 'It did not work. Try again or write to support@duettocode.com.']; return t(...w) }

const toast = h('p', { className: 'toast', role: 'status' })
document.body.append(toast)
let hides
const tell = text => { toast.textContent = text; toast.classList.add('on'); clearTimeout(hides); hides = setTimeout(() => toast.classList.remove('on'), 4000) }

/** Asks before something that takes a thing away. */
const sure = (title, text, label) => new Promise(done => {
  const box = h('dialog', { className: 'sure' }, h('h2', {}, title), h('p', {}, text), h('div', { className: 'buttons' },
    h('button', { type: 'button', className: 'button', onclick: () => box.close('yes') }, label), h('button', { type: 'button', className: 'button plain', onclick: () => box.close() }, t('Отмена', 'Cancel'))))
  box.addEventListener('close', () => { box.remove(); done(box.returnValue === 'yes') })
  document.body.append(box); box.showModal()
})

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
  try { await send() } catch (x) { tell(words(x)) }
  b.disabled = false
} }, label)

function signIn(plans) {
  if (!plans.signIn.length) return show(main, h('h1', {}, t('Вход недоступен', 'Sign-in unavailable')), h('p', {}, t('Попробуйте войти позже. Если проблема останется, напишите в поддержку.', 'Try signing in again later. If the problem persists, contact support.')))
  const key = passkey.can && h('button', { type: 'button', className: 'button plain' }, t('Войти с ключом доступа', 'Sign in with a passkey'))
  if (key) passkey.prepare(key, start, message => tell(words({ message })))
  const back = q.has('code') ? `/account?code=${q.get('code').replace(/[^\w-]/g, '')}` : '/account'
  const names = { google: 'Google', github: 'GitHub' }, others = plans.signIn.filter(p => names[p])
  show(main, h('div', { className: 'enter' },
    h('h1', {}, t('Вход в Duetto', 'Sign in to Duetto')),
    h('p', {}, q.has('code') ? t('Войдите, чтобы подключить компьютер.', 'Sign in to connect the computer.') : t('Если аккаунта ещё нет, он создастся сам.', 'If you have no account yet, it is made for you.')),
    q.has('wrong') ? h('p', { className: 'answer', role: 'alert' }, words({ message: q.get('wrong') })) : null,
    others.map(p => h('a', { className: 'button', href: `${API}/v1/auth/${p}?back=${encodeURIComponent(back)}` }, p === 'github' ? h('img', { src: 'img/github.svg', alt: '' }) : null, t(`Войти через ${names[p]}`, `Continue with ${names[p]}`))),
    key,
    !plans.signIn.includes('email') ? null : form([field(t('Почта', 'Email'), { type: 'email', name: 'email', autocomplete: 'email', maxLength: 200 })], t('Получить код', 'Get a code'), async f => {
      const email = f.email.value.trim(), { id } = await ask('/v1/auth/email', { email, ru })
      const next = form([field(t('Код из письма', 'Code from the email'), { name: 'code', inputMode: 'numeric', autocomplete: 'one-time-code', maxLength: 12 })], t('Войти', 'Sign in'), async g => {
        try { await ask('/v1/auth/code', { id, code: g.code.value }) } catch (e) {
          if (e.message === 'code') {
            g.code.value = ''; g.code.focus()
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) g.code.animate({ transform: ['none', 'translateX(-8px)', 'translateX(6px)', 'translateX(-3px)', 'none'] }, 400)
          }
          throw e
        }
        await start()
      })
      const go = next.querySelector('button')
      next.code.oninput = () => { if (next.code.value.replace(/\D/g, '').length === 8 && !go.disabled) next.requestSubmit() } // the last digit is enough
      show(main, h('div', { className: 'enter' }, h('h1', {}, t('Код отправлен', 'Code sent')), h('p', {}, t(`Письмо ушло на ${email}. Если его нет, посмотрите в спаме.`, `The email went to ${email}. If it is not there, look in spam.`)), next, act(t('Другой адрес', 'Another address'), () => signIn(plans))))
      next.code.focus()
    }, others.length > 0),
    h('p', { className: 'dim small' }, t('Входя, вы принимаете ', 'By signing in you accept the '), h('a', { href: 'terms.html' }, t('условия', 'terms')), t(' и ', ' and the '), h('a', { href: 'privacy.html' }, t('правила приватности', 'privacy policy')), '.')))
}

async function connect(code) {
  const done = () => { q.delete('code'); history.replaceState(null, '', location.pathname); return start() }
  let c
  try { c = await ask(`/v1/pairing?code=${encodeURIComponent(code)}`) } catch (e) {
    return show(main, h('h1', {}, t('Компьютер не подключён', 'The computer is not connected')), h('p', {}, words(e)), h('p', {}, t('Выполните на компьютере ', 'Run '), h('code', {}, 'team account'), t(' ещё раз.', ' on the computer again.')), h('p', {}, act(t('Открыть аккаунт', 'Open the account'), done)))
  }
  const shown = code.toUpperCase().replace(/[^A-Z]/g, '')
  show(main, 
    h('h1', {}, t('Подключить этот компьютер?', 'Connect this computer?')),
    h('p', {}, h('b', {}, c.name), t(', код ', ', code '), h('code', {}, `${shown.slice(0, 4)}-${shown.slice(4)}`)),
    h('p', {}, t('Подключайте, только если вы сами сейчас начали это на своём компьютере и код в терминале такой же.', 'Connect it only if you have just started this on your own computer and the terminal shows the same code.')),
    h('div', { className: 'buttons' }, act(t('Подключить', 'Connect'), async () => {
      await ask('/v1/pairing', { code })
      show(main, h('h1', {}, t('Готово', 'Done')), h('p', {}, t('Компьютер подключится за пару секунд. Можно вернуться в терминал.', 'The computer connects in a few seconds. You can go back to the terminal.')), h('p', {}, act(t('Открыть аккаунт', 'Open the account'), done)))
    }, false), act(t('Не подключать', 'Do not connect'), done)))
}

const STATUS = {
  free: () => t('Один агент одновременно.', 'One agent at a time.'),
  active: d => t(`Следующий платёж: ${d}.`, `Next payment: ${d}.`),
  trial: d => t(`Пробный период до ${d}. Карта не привязана, сам он не продлится.`, `Free trial until ${d}. There is no card, so it does not renew by itself.`),
  grace: d => t(`Ждём подтверждения продления. Тариф работает до ${d}.`, `Waiting for the renewal to be confirmed. Your plan works until ${d}.`),
  past_due: d => t(`Оплата не прошла. Тариф работает до ${d}, обновите способ оплаты.`, `The payment failed. Your plan works until ${d}. Please update the payment method.`),
  canceled: d => t(`Подписка отменена. Тариф работает до ${d}, больше списаний не будет.`, `Cancelled. Your plan works until ${d}, and nothing more is charged.`),
  expired: () => t('Подписка закончилась. Проекты и настройки на компьютере остались.', 'The subscription has ended. The projects and settings on your computer have stayed.'),
  refunded: () => t('Оплата возвращена.', 'The payment was returned.'),
}
const gift = d => d ? t(`Подарено до ${d}.`, `A gift until ${d}.`) : t('Подарено без срока.', 'A gift without an end.')

const planName = plan => plan[0].toUpperCase() + plan.slice(1)
const row = (title, about, ...right) => h('li', {}, h('div', {}, h('b', {}, title), about ? h('span', { className: 'dim' }, about) : null), h('div', { className: 'do' }, right))
const rows = (...x) => h('ul', { className: 'rows' }, x.flat())
const plural = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : many

const photo = me => me.identities.find(i => i.picture)?.picture
const face = (me, look = me.look) => !look && photo(me) ? h('img', { className: 'face', src: photo(me), alt: '' }) : h('span', { className: `face ${look ?? 'coral'}`, ariaHidden: 'true' }, [...me.name || me.email][0].toUpperCase())
const command = (text, done = t('Команда скопирована', 'Command copied')) => h('div', { className: 'command' }, h('code', {}, text), h('button', { type: 'button', className: 'button', onclick: async () => { try { await navigator.clipboard.writeText(text); tell(done) } catch { tell(t('Не скопировалось, выделите текст', 'Not copied, select the text')) } } }, t('Копировать', 'Copy')))

const days = n => t(`${n} ${plural(n, 'день', 'дня', 'дней')}`, `${n} days`)
const waits = me => me.trial && me.rights.status === 'free' // the free days have not begun

const withFinger = me => act(t('Включить', 'Turn on'), async () => { await passkey.add(me); await start(); tell(t('Вход по отпечатку включён', 'The fingerprint sign-in is on')) }, false)

const PARTS = {
  home: { name: () => t('Обзор', 'Overview'), show: (me, plans) => {
    const n = me.devices.length, r = me.rights, s = me.sessions.length
    return h('div', { className: 'tiles' },
      n ? h('a', { className: 'tile ink', href: '#devices' }, h('h3', {}, t('Компьютеры', 'Computers')), h('ul', {}, me.devices.slice(0, 3).map(d => h('li', {}, h('b', {}, d.name), h('span', {}, t(`в сети ${day(d.seen)}`, `seen ${day(d.seen)}`))))), h('p', {}, connected(n, r.limits.computers)))
        : h('div', { className: 'tile ink' }, h('h3', {}, t('Подключите компьютер', 'Connect a computer')), h('p', {}, t('Выполните на нём команду, браузер откроется сам, останется нажать «Подключить». Если он ещё не установлен, начните с ', 'Run this command on it. The browser opens by itself, and you press Connect. If it is not installed yet, start with '), h('a', { href: ru ? 'ru/download.html' : 'download.html' }, t('установки', 'the installation')), '.'), command('team account')),
      h('a', { className: 'tile coral', href: '#plan' }, h('h3', {}, t('Тариф', 'Plan')), h('strong', {}, planName(r.plan)), h('p', {}, plans.sale ? r.until ? t(`до ${date(r.until)}`, `until ${date(r.until)}`) : waits(me) ? t(`${days(me.trial)} Pro бесплатно`, `${days(me.trial)} of Pro for free`) : t('без срока', 'no end date') : t('Покупка подписки недоступна', 'Checkout unavailable'))),
      h('a', { className: 'tile blue', href: '#security' }, h('h3', {}, t('Вход', 'Sign-ins')), h('strong', {}, String(s)), h('p', {}, t(`${plural(s, 'браузер', 'браузера', 'браузеров')} с доступом к аккаунту`, `${s === 1 ? 'browser' : 'browsers'} with access to the account`))),
      passkey.can && !me.passkeys.length ? h('div', { className: 'tile quick' }, h('div', {}, h('h3', {}, t('Вход по отпечатку или лицу', 'Sign in by fingerprint or face')), h('p', {}, t('В следующий раз не понадобится ни GitHub, ни код из письма.', 'Next time you need neither GitHub nor a code.'))), withFinger(me)) : null,
      me.admin ? h('a', { className: 'tile quick', href: 'admin' }, h('div', {}, h('h3', {}, t('Управление', 'Admin')), h('p', {}, t('Люди, партнёры, промокоды и оплата. Понадобится код из Google Authenticator.', 'People, partners, promo codes and payments. You need a code from Google Authenticator.')))) : null)
  } },
  profile: { name: () => t('Профиль', 'Profile'), show: me => {
    const looks = { ...photo(me) && { '': t('Фото из GitHub', 'Photo from GitHub') }, coral: t('Коралловый', 'Coral'), blue: t('Синий', 'Blue'), ink: t('Чёрный', 'Black') }, now = me.look ?? Object.keys(looks)[0]
    const f = form([
      h('fieldset', {}, h('legend', {}, t('Аватар', 'Picture')), Object.entries(looks).map(([id, name]) => h('label', { className: 'look', title: name }, h('input', { type: 'radio', name: 'look', value: id, checked: id === now, ariaLabel: name }), face(me, id)))),
      field(t('Имя', 'Name'), { name: 'name', value: me.name ?? '', maxLength: 60, autocomplete: 'name', required: false, placeholder: t('Как к вам обращаться', 'What to call you') }),
    ], t('Сохранить', 'Save'), async f => {
      await ask('/v1/profile', { name: f.elements.name.value, look: f.elements.look.value || null }); await start(); tell(t('Профиль сохранён', 'Profile saved'))
    })
    const b = f.querySelector('button')
    b.disabled = true
    f.oninput = () => { b.disabled = f.elements.name.value.trim() === (me.name ?? '') && f.elements.look.value === now }
    return [f, rows(
      row(t('Почта', 'Email'), me.email),
      row(t('Язык страницы', 'Language of the page'), ru ? 'Русский' : 'English', act(ru ? 'English' : 'Русский', turn)),
      row(t('Аккаунт создан', 'Account created'), date(me.created)))]
  } },
  plan: { name: () => t('Тариф', 'Plan'), show: (me, plans) => {
    const r = me.rights, live = me.subscriptions.find(s => ['active', 'trialing', 'past_due', 'paused'].includes(s.billing)), n = r.limits
    const until = r.until ? date(live && r.status === 'active' ? live.period_end : r.until) : ''
    const many = t('без ограничений', 'no limit'), WHAT = {
      solo: t('Один агент, управление с телефона, цели по расписанию, утренняя сводка', 'One agent, control from the phone, goals on a schedule, a morning summary'),
      pro: t('Несколько агентов проверяют друг друга, две команды сразу, отчёты и помощь вне очереди', 'Several agents check each other, two teams at once, reports, help ahead of others'),
      max: t(`Команды во всех проектах сразу, до ${plans.plans.max.limits.computers} компьютеров, общий отчёт и память, личная помощь`, `Teams in all projects at once, up to ${plans.plans.max.limits.computers} computers, one report and one memory, help in person`) }
    const price = (plan, period) => { const sum = money(plans.plans[plan].prices[period].cents); return period === 'year' ? t(`${sum} в год`, `${sum} a year`) : t(`${sum} в месяц`, `${sum} a month`) }
    const { founding, invited = {} } = me.deals ?? {}
    // What a lower first payment turns into is told before paying.
    const buy = (plan, period, plain, deal, first) => act(first ? money(first) : price(plan, period), async () => {
      if (waits(me) && !await sure(t('Оплатить сейчас?', 'Pay now?'), t(`У вас есть ${days(me.trial)} Pro бесплатно и без карты, они ещё не начались. Если оплатить сейчас, деньги спишутся сразу.`, `You have ${days(me.trial)} of Pro for free, without a card, and they have not begun. If you pay now, you are charged at once.`), t('Оплатить сейчас', 'Pay now'))) return
      location.href = (await ask('/v1/checkout', { plan, period, deal })).url
    }, plain)
    const ranks = Object.keys(plans.plans), higher = !plans.sale || live?.billing !== 'active' || live.cancel_at ? [] : Object.keys(WHAT).filter(p => plans.plans[p]).flatMap(p => ['year', 'month']
      .filter(x => ranks.indexOf(p) > ranks.indexOf(live.plan) || (p === live.plan && x === 'year' && live.months < 12)).map(x => [p, x]))
    const move = (plan, period) => act(price(plan, period), async () => {
      const { chargeCents, confirmation } = await ask('/v1/upgrade-quote', { plan, period })
      if (!await sure(t(`Перейти на ${planName(plan)}?`, `Move to ${planName(plan)}?`), t(`Сейчас с вашей карты спишется ${money(chargeCents)} и налог вашей страны, если он есть. Неиспользованная часть нынешней подписки уже вычтена. Дальше ${price(plan, period)}.`,
        `Your card is charged ${money(chargeCents)} now, plus the tax of your country if there is one. The unused part of your present subscription is already taken off. After that it is ${price(plan, period)}.`), t('Оплатить и перейти', 'Pay and move'))) return
      // The answer to the first try may be lost on the way: then the payment is already going on.
      await ask('/v1/upgrade', { plan, period, chargeCents, confirmation }).catch(e => { if (e.message !== 'processing') throw e })
      await settled(x => x.subscriptions.some(s => s.billing === 'active' && s.plan === plan && s.months === (period === 'year' ? 12 : 1)))
    })
    return [
      h('div', { className: 'now' }, h('h3', {}, `Duetto ${planName(r.plan)}`), h('p', {}, plans.sale ? (STATUS[r.status] ?? gift)(until) : t('Сейчас нельзя оформить подписку. Попробуйте позже.', 'Checkout is unavailable. Please try again later.')),
        live || me.subscriptions.length ? act(t('Счета, карта и отмена', 'Manage billing or cancel'), async () => { location.href = (await ask('/v1/portal', {})).url }) : null),
      plans.sale ? rows([[t('Агенты одновременно', 'Agents at a time'), n.agents], [t('Команды одновременно', 'Teams at a time'), n.teams], [t('Компьютеры', 'Computers'), n.computers]].map(([name, most]) => row(name, null, String(most ?? many)))) : null,
      ...waits(me) && !live && plans.sale ? [
        h('h3', {}, t(`Сначала ${days(me.trial)} Pro бесплатно`, `First, ${days(me.trial)} of Pro for free`)),
        h('p', {}, t('Карта не нужна. Выполните на компьютере команду и нажмите «Подключить»: дни начнутся, когда вы запустите там команду агентов. Они даются один раз на человека и на компьютер. ', 'No card is needed. Run this command on your computer and press Connect. The days begin when you start a team of agents there. They are given once per person and per computer. '), h('a', { href: ru ? 'ru/download.html' : 'download.html' }, t('Установить Duetto', 'Install Duetto'))),
        command('team account'),
      ] : [],
      ...!live && plans.sale ? [
        h('h3', {}, t('Выбрать подписку', 'Choose a subscription')),
        h('p', {}, t('Подписка продлевается автоматически. Отменить её можно в любой момент. Claude и ChatGPT оплачиваются отдельно. К цене может добавиться налог вашей страны.', 'Subscriptions renew automatically. Cancel anytime. Claude and ChatGPT are paid for separately. The tax of your country may be added.')),
        founding || Object.keys(invited).length ? rows(
          founding ? row(t('Pro, первый год', 'Pro, the first year'), t(`Со второго года ${price('pro', 'year')}. Для первых ${founding.seats} покупателей до 31 января 2027, осталось мест: ${founding.left}`, `${price('pro', 'year')} from the second year. For the first ${founding.seats} buyers until 31 January 2027, ${founding.left} left`), buy('pro', 'year', false, 'founding', founding.first)) : null,
          Object.entries(invited).map(([p, first]) => row(t(`${planName(p)}, первый месяц`, `${planName(p)}, the first month`), t(`По приглашению. Со второго месяца ${price(p, 'month')}`, `For invited people. ${price(p, 'month')} from the second month`), buy(p, 'month', true, 'invited', first)))) : null,
        rows(Object.keys(WHAT).filter(p => plans.plans[p]).map(p => row(planName(p), WHAT[p], buy(p, 'year', p !== 'pro' || !!founding), buy(p, 'month', true)))),
        h('p', { className: 'dim small' }, h('a', { href: 'terms.html' }, t('Условия', 'Terms')), ', ', h('a', { href: 'refund.html' }, t('возврат за 14 дней', 'refunds within 14 days'))),
      ] : [],
      ...higher.length ? [h('h3', {}, t('Перейти на тариф выше', 'Move to a larger plan')),
        rows([...new Set(higher.map(([p]) => p))].map(p => row(planName(p), WHAT[p], ...higher.filter(([x]) => x === p).map(([, x]) => move(p, x))))),
        h('p', { className: 'dim small' }, t('Чтобы перейти на тариф ниже, отмените подписку и выберите другую, когда оплаченный срок закончится.', 'To move to a smaller plan, cancel the subscription and choose another one when the paid time ends.'))] : [],
      ...me.payments.length ? [h('h3', {}, t('Платежи', 'Payments')), rows(me.payments.map(p => row(`${(p.cents / 100).toFixed(2)} ${p.currency}`, date(p.at), p.refunded_cents ? h('span', {}, p.refunded_cents < p.cents ? t(`Возвращено ${(p.refunded_cents / 100).toFixed(2)}`, `${(p.refunded_cents / 100).toFixed(2)} returned`) : t('Возвращён', 'Returned')) : me.refundable?.at === p.at && !me.refundable.asked ? act(t('Попросить возврат', 'Ask for a refund'), async () => {
          if (!await sure(t('Попросить вернуть деньги?', 'Ask for the money back?'), t('Мы рассмотрим заявку и ответим на почту аккаунта. Подписка пока работает и продлевается как обычно. Чтобы она не продлилась, отмените её в «Счета, карта и отмена».', 'We look at the request and answer to the email of the account. Meanwhile the subscription works and renews as usual. To stop the renewal, cancel it in “Manage billing or cancel”.'), t('Отправить заявку', 'Send the request'))) return
          await ask('/v1/refund', {}); await start(); tell(t('Заявка на возврат отправлена', 'The refund request is sent'))
        }) : h('span', { className: 'dim' }, me.refundable?.at === p.at ? t('Возврат рассматривается', 'Refund under review') : t('Оплачен', 'Paid')))))] : [],
      ...plans.sale ? [h('h3', {}, t('Промокод', 'Promo code')), form([field(t('Код', 'Code'), { name: 'code', maxLength: 40, autocomplete: 'off' })], t('Применить', 'Apply'), async f => { await ask('/v1/promo', { code: f.code.value }); await start(); tell(t('Промокод применён', 'Promo code applied')) }, true)] : [],
    ]
  } },
  invites: { name: () => t('Приглашения', 'Invites'), show: (me, plans) => {
    const i = me.invites, p = i.partner, link = `https://duettocode.com/${ru ? 'ru/' : ''}?ref=${i.code}`, least = 20, half = Object.keys(plans.invited ?? {}).length
    const again = async () => { await start(); return null }
    return [
      h('p', {}, p ? t(`Вы партнёр Duetto: ${i.percent}% от каждого платежа тех, кто пришёл по вашей ссылке, ${p.months ? `${p.months} мес. с их прихода` : 'всё время, пока они платят'}.`, `You are a partner of Duetto: ${i.percent}% of every payment by those who came through your link, ${p.months ? `for ${p.months} months after they came` : 'for as long as they pay'}.`)
        : t(`Вы получаете ${i.percent}% от каждого платежа друга, пока он платит. Этим можно оплачивать Duetto. ${half ? 'Друг платит за первый месяц половину.' : ''}`, `You get ${i.percent}% of every payment your friend makes, for as long as they pay. You can pay for Duetto with it. ${half ? 'Your friend pays half for the first month.' : ''}`)),
      command(link, t('Ссылка скопирована', 'Link copied')),
      navigator.share ? h('p', {}, act(t('Поделиться', 'Share'), () => navigator.share({ url: link, title: 'Duetto' }).catch(() => {}))) : null,
      i.next ? h('p', { className: 'dim' }, t(`Когда будут платить ${i.next[0]} приглашённых, доля станет ${i.next[1]}%. Сейчас платят ${i.paying}.`, `Your share rises to ${i.next[1]}% at ${i.next[0]} paying referrals. You currently have ${i.paying}.`)) : null,
      rows([[t('Открыли ссылку', 'Opened the link'), i.opened], [t('Завели аккаунт', 'Sign-ups'), i.came], [t('Платят сейчас', 'Paying users'), i.paying], [t('Заработано всего', 'Total earned'), money(i.earned)]].map(([name, n]) => row(name, null, String(n))),
        row(t('В ожидании', 'Pending'), t('Начисления доступны через 30 дней после платежа', 'Earnings become available 30 days after payment'), money(i.waiting)),
        i.balance < 0 ? row(t('Осталось покрыть', 'Balance to recover'), t('После возврата платежа эту сумму покроют следующие начисления.', 'Future earnings will cover this amount after a payment reversal.'), money(-i.balance)) : row(t('Доступно', 'Available'), null, h('b', {}, money(i.balance)))),
      ...p ? [h('h3', {}, t('Выплаты', 'Payouts')),
        h('p', {}, t(`Автоматически отправляем USDC в сети Solana, когда доступно от $${least}. После сохранения адреса выплаты приостанавливаются на 3 дня.`, `We send USDC on Solana automatically once at least $${least} is available. Saving an address pauses payouts for 3 days.`)),
        h('p', {}, t('Укажите адрес самого кошелька Solana. Адрес токен-счёта USDC или другой сети не подходит.', 'Use your Solana wallet address. Do not enter a USDC token account or an address on another network.')),
        form([field(t('Адрес кошелька Solana', 'Solana wallet address'), { name: 'wallet', value: p.wallet ?? '', maxLength: 60, autocomplete: 'off', spellcheck: false, autocapitalize: 'off', autocorrect: 'off' })], t('Сохранить', 'Save'), async f => {
          await ask('/v1/invites/wallet', { wallet: f.elements.wallet.value }); await again(); tell(t('Кошелёк сохранён. Выплаты возобновятся не раньше чем через 3 дня.', 'Wallet saved. Payouts can resume in 3 days.')) })] : [],
      plans.sale ? [h('h3', {}, t('Оплатить Duetto с баланса', 'Pay for Duetto from the balance')),
        rows(Object.entries(plans.plans).filter(([, x]) => x.prices).map(([plan, x]) => row(planName(plan), t(`30 дней за ${money(x.prices.month.cents)}`, `30 days for ${money(x.prices.month.cents)}`), i.balance < x.prices.month.cents ? h('span', { className: 'dim' }, t(`Не хватает ${money(x.prices.month.cents - i.balance)}`, `${money(x.prices.month.cents - i.balance)} more needed`)) : act(t('Включить', 'Turn on'), async () => {
          if (!await sure(t(`30 дней ${planName(plan)}?`, `30 days of ${planName(plan)}?`), t(`С баланса уйдёт ${money(x.prices.month.cents)}. Дни начнутся, когда закончится то, что у вас уже есть.`, `${money(x.prices.month.cents)} is taken from the balance. The days begin when what you already have ends.`), t('Включить', 'Turn on'))) return
          const { ends } = await ask('/v1/invites/spend', { plan }); await again(); tell(t(`${planName(plan)} оплачен до ${date(ends)}`, `${planName(plan)} is paid until ${date(ends)}`)) }))))] : null,
      i.payouts.length ? [h('h3', {}, t('Что ушло с баланса', 'Taken from the balance')), rows(i.payouts.map(o => row(money(o.cents), `${o.kind === 'plan' ? t('Оплата Duetto', 'Payment for Duetto') : 'USDC · Solana'}, ${date(o.at)}`,
        o.kind === 'plan' ? null : o.state === 'done' ? h('a', { href: `https://solscan.io/tx/${o.hash}`, rel: 'noopener' }, t('Перевод', 'Transfer')) : h('span', { className: 'dim' }, o.state === 'sent' ? t('Отправляется', 'On its way') : t('Не прошла, сумма вернулась', 'Failed, the sum is back')))))] : null,
      h('p', { className: 'dim small' }, h('a', { href: ru ? 'ru/partners.html' : 'partners.html' }, t('Условия приглашений', 'Terms of the invites')), p ? null : t('. Блог или канал? Напишите нам, для вас условия отдельные.', '. A blog or a channel? Write to us, you get terms of your own.')),
    ].flat()
  } },
  devices: { name: () => t('Компьютеры', 'Computers'), show: me => {
    const most = me.rights.limits.computers, n = me.devices.length
    return [
      h('div', { className: 'used' }, h('p', {}, n ? connected(n, most) + (most != null && n > most ? t(`. Тариф действует на ${most}, подключённых раньше других`, `. The plan counts on the ${most} connected first`) : '') : t('Пока ни одного', 'None yet')), most != null && h('meter', { min: 0, max: most, value: n, ariaLabel: t('Подключённые компьютеры', 'Connected computers') })),
      n ? rows(me.devices.map(d => row(d.name, t(`В сети ${day(d.seen)}, подключён ${date(d.created)}`, `Seen ${day(d.seen)}, connected ${date(d.created)}`),
        act(t('Переименовать', 'Rename'), async () => {
          const box = h('dialog', { className: 'sure' }, h('h2', {}, t('Название компьютера', 'Name of the computer')), form([field(t('Название', 'Name'), { name: 'name', value: d.name, maxLength: 60, autocomplete: 'off' })], t('Сохранить', 'Save'), async f => {
            await ask('/v1/devices/rename', { id: d.id, name: f.elements.name.value }); box.close(); await start(); tell(t('Название сохранено', 'Name saved'))
          }), h('button', { type: 'button', className: 'button plain', onclick: () => box.close() }, t('Отмена', 'Cancel')))
          box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal()
        }),
        act(t('Отключить', 'Remove'), async () => { if (await sure(t(`Отключить ${d.name}?`, `Remove ${d.name}?`), t('Duetto на нём выйдет из аккаунта. Проекты останутся на месте.', 'Duetto there is signed out of the account. Its projects stay where they are.'), t('Отключить', 'Remove'))) { await ask('/v1/devices/remove', { id: d.id }); await start(); tell(t('Компьютер отключён', 'Computer removed')) } })))) : null,
      h('h3', {}, t('Подключить компьютер', 'Connect a computer')),
      h('p', {}, t('Выполните на нём команду, браузер откроется сам, останется нажать «Подключить».', 'Run this command on it. The browser opens by itself, and you press Connect.')),
command('team account'),
      h('h3', {}, t('Подключить телефон', 'Connect a phone')),
      h('p', {}, t('Выполните команду на компьютере и отсканируйте код. Телефон связывается с компьютером напрямую, в аккаунте его не видно.', 'Run this command on the computer and scan the code. The phone talks to the computer directly and is not seen in the account.')),
      command('team phone'),
    ]
  } },
  security: { name: () => t('Безопасность', 'Security'), show: (me, plans) => {
    const names = { github: 'GitHub', google: 'Google' }, others = me.sessions.filter(s => !s.here).length
    return [
      h('h3', {}, t('Способы входа', 'Ways to sign in')),
      rows(me.identities.map(i => row(names[i.provider], i.name)), plans.signIn.includes('email') ? row(t('Код из письма', 'A code by email'), me.email) : [],
        me.passkeys.map(k => row(t('Отпечаток или лицо', 'Fingerprint or face'), `${k.name ?? t('Браузер', 'A browser')}, ${t('последний раз', 'last used')} ${day(k.seen)}`, act(t('Убрать', 'Remove'), async () => {
          if (await sure(t('Убрать этот способ входа?', 'Remove this way to sign in?'), t('Войти можно будет через GitHub или код из письма.', 'You can still sign in with GitHub or a code by email.'), t('Убрать', 'Remove'))) { await ask('/v1/passkey/remove', { id: k.id }); await start(); tell(t('Способ входа убран', 'Removed')) } }))),
        passkey.can ? row(t('Добавить отпечаток или лицо', 'Add a fingerprint or face'), t('Для этого устройства', 'For this device'), withFinger(me)) : []),
      h('h3', {}, t('Где выполнен вход', 'Where you are signed in')),
      rows(me.sessions.map(s => row(s.agent ?? t('Браузер', 'A browser'), s.here ? t('Этот браузер', 'This browser') : t(`Последний раз ${day(s.seen)}`, `Last used ${day(s.seen)}`),
        s.here ? act(t('Выйти', 'Sign out'), async () => { await ask('/v1/auth/out', {}); localStorage.removeItem('duetto-support'); await start() }) : act(t('Завершить', 'End'), async () => { await ask('/v1/sessions/end', { id: s.id }); await start(); tell(t('Вход завершён', 'Signed out there')) })))),
      others ? h('div', { className: 'buttons' }, act(t('Выйти везде, кроме этого браузера', 'Sign out everywhere but here'), async () => {
        if (await sure(t('Выйти в других браузерах?', 'Sign out other browsers?'), t(`Завершится ${others} ${plural(others, 'вход', 'входа', 'входов')}. Компьютеры останутся подключёнными.`, `${others} ${others === 1 ? 'sign-in ends' : 'sign-ins end'}. The computers stay connected.`), t('Выйти', 'Sign out'))) { await ask('/v1/sessions/out', {}); await start(); tell(t('Готово', 'Done')) }
      })) : null,
    ]
  } },
  help: { name: () => t('Помощь', 'Help'), show: () => [rows(
    row(t('Чат', 'Chat'), t('Сразу отвечает ИИ и в срочном случае зовёт человека', 'An AI answers at once and calls a person in an urgent case'), act(t('Задать вопрос', 'Ask a question'), async () => (await import('./chat.js')).open(), false)),
    row('Telegram', '@duettosupportbot', h('a', { className: 'button plain', href: 'https://t.me/duettosupportbot' }, t('Открыть бот', 'Open the bot'))),
    row(t('Почта', 'Email'), 'support@duettocode.com', h('a', { className: 'button plain', href: 'mailto:support@duettocode.com' }, t('Написать письмо', 'Write an email'))))] },
  data: { name: () => t('Мои данные', 'My data'), show: me => [rows(row(t('Копия данных', 'A copy of the data'), t('Всё, что сервер хранит об аккаунте, одним файлом JSON', 'All the server keeps about the account, in one JSON file'), act(t('Скачать', 'Download'), async () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await ask('/v1/export'), null, 2)], { type: 'application/json' }))
      h('a', { href: url, download: 'duetto-account.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    }))),
    h('details', { className: 'danger' }, h('summary', {}, t('Удалить аккаунт', 'Delete the account')),
      h('p', {}, t('Подписка сразу отменится, компьютеры отключатся, данные аккаунта сотрутся. Проекты на компьютерах останутся. Записи о платежах без вашего имени хранятся для отчётности. Отменить удаление нельзя.', 'The subscription ends at once, the computers are signed out and the data of the account is erased. The projects on your computers stay. Records of payments are kept for accounting without your name. This cannot be undone.')),
      form([field(t(`Введите ${me.email}, чтобы подтвердить`, `Type ${me.email} to confirm`), { name: 'email', type: 'email', autocomplete: 'off' })], t('Удалить аккаунт', 'Delete the account'), async f => {
        await ask('/v1/account/delete', { email: f.email.value.trim() }); localStorage.removeItem('duetto-support')
        show(main, h('h1', {}, t('Аккаунт удалён', 'The account is deleted')))
      }, true))] },
}

let last
function account(me, plans) {
  last = [me, plans]
  const at = PARTS[location.hash.slice(1)] ? location.hash.slice(1) : 'home', name = me.name || me.email
  show(main, h('div', { className: 'cabinet' },
    h('div', { className: 'who' }, face(me),
      h('div', {}, h('h1', {}, name), h('p', { className: 'dim' }, me.name ? `${me.email}, Duetto ${planName(me.rights.plan)}` : `Duetto ${planName(me.rights.plan)}`))),
    h('nav', { ariaLabel: t('Разделы аккаунта', 'Parts of the account') }, Object.entries(PARTS).map(([id, p]) => h('a', { href: `#${id}`, ...id === at && { ariaCurrent: 'page' } }, p.name()))),
    h('section', {}, h('h2', {}, PARTS[at].name()), PARTS[at].show(me, plans))))
  const tab = main.querySelector('nav [aria-current]'), bar = tab.parentElement
  bar.scrollLeft = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2
}
addEventListener('hashchange', () => {
  if (!last || !main.querySelector('.cabinet')) return
  account(...last)
  main.querySelector('section').classList.add('fresh')
  main.querySelector('section h2').scrollIntoView({ block: 'nearest', behavior: 'instant' })
})

/** The payment company tells our server of a payment within seconds. Only the server says what the plan is. */
async function settled(done) {
  tell(t('Ждём подтверждения оплаты', 'Waiting for the payment to be confirmed'))
  for (let i = 0; i < 20; i++) {
    if (i === 4 || i === 14) await ask('/v1/paid', {}).catch(() => null) // the news of the payment is late: the server looks itself
    const me = await ask('/v1/me').catch(() => null)
    if (me && done(me)) { account(me, last[1]); return tell(t('Оплата прошла', 'The payment went through')) }
    await new Promise(ok => setTimeout(ok, 2000))
  }
  tell(t('Подтверждения ещё нет. Тариф сменится сам, платить второй раз не нужно.', 'It is not confirmed yet. The plan changes by itself, do not pay again.'))
}

/** A new account is told to Meta only if the person has allowed it on the site. One picture, no script of Meta here and no address of this page. */
function registered(me) {
  try {
    if (localStorage.meta !== 'yes' || localStorage.metaAccount || Date.now() - me.created > 900e3 || location.hostname !== 'duettocode.com') return
    localStorage.metaAccount = '1'
  } catch { return }
  const i = new Image()
  i.referrerPolicy = 'no-referrer'
  i.src = 'https://www.facebook.com/tr/?id=1849691879613425&ev=CompleteRegistration&noscript=1'
}

/** Somebody came by an invitation: it is said once, right after signing in. */
async function guest() {
  let code
  try { code = JSON.parse(localStorage.invited ?? 'null')?.code } catch { }
  code = q.get('ref') ?? code
  if (!code) return false
  await ask('/v1/invited', { code }).catch(e => { if (e.status === 0 || e.status >= 500) throw e; if (e.status === 404) tell(t('Такого приглашения нет, скидка не применится', 'There is no such invitation, the discount does not apply')) })
  localStorage.removeItem('invited'); q.delete('ref'); history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`)
  return true
}

async function start() {
  document.documentElement.lang = ru ? 'ru' : 'en'
  document.title = t('Duetto: аккаунт', 'Duetto: account')
  document.getElementById('lang').textContent = ru ? 'English' : 'Русский'
  document.querySelectorAll('.sections a').forEach((a, i) => { a.textContent = [t('Возможности', 'Features'), t('Цены', 'Pricing'), t('Скачать', 'Download'), t('Аккаунт', 'Account')][i]; if (ru && i < 3) a.href = `ru/${a.getAttribute('href').replace('ru/', '')}` })
  document.querySelectorAll('footer a').forEach((a, i) => { a.textContent = [t('Цены', 'Pricing'), t('Условия', 'Terms'), t('Конфиденциальность', 'Privacy'), t('Возврат', 'Refunds'), a.textContent][i] })
  try {
    const plans = await ask('/v1/plans')
    const me = await ask('/v1/me').catch(e => { if (e.status === 401) return null; throw e })
    if (me) registered(me)
    if (me && await guest()) return start()
    if (!me) signIn(plans)
    else if (q.has('code')) await connect(q.get('code'))
    else {
      const paid = q.has('paid')
      if (paid) { q.delete('paid'); history.replaceState(null, '', `${location.pathname}#plan`) }
      account(me, plans)
      if (paid) await settled(x => x.subscriptions.some(s => s.billing === 'active'))
    }
  } catch (e) { show(main, h('h1', {}, t('Аккаунт не открылся', 'The account did not open')), h('p', {}, words(e)), h('p', {}, act(t('Повторить', 'Try again'), start))) }
}
// The page is loaded anew: the chat takes its language once.
const turn = () => { localStorage.lang = ru ? 'en' : 'ru'; location.reload() }
document.getElementById('lang').onclick = turn
start()
