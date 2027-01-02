// The page itself holds nothing: every number and every right comes from the server, which checks the role and the second factor.
import { ask, h } from './page.js'

// Our hosting cannot send frame-ancestors, and a page of somebody else could lay itself over these buttons.
if (self !== top) { document.documentElement.replaceChildren(); throw Error('framed') }
const main = document.getElementById('main'), nav = document.getElementById('nav')
const day = ms => ms ? new Date(ms).toLocaleString('ru', { dateStyle: 'short', timeStyle: 'short' }) : ''
const usd = c => '$' + (c / 100).toFixed(2), part = x => x == null ? 'нет данных' : `${(x * 100).toFixed(1)}%`
const get = (path, q) => ask(`/admin/v1/${path}${q ? '?' + new URLSearchParams(q) : ''}`).then(a => a.list ?? a)
const post = (path, body) => ask(`/admin/v1/${path}`, body)

const table = (heads, rows, layout = 'table') => rows.length ? h('div', { className: layout, tabIndex: 0 }, h('table', {}, h('thead', {}, h('tr', {}, heads.map(x => h('th', {}, x)))),
  h('tbody', {}, rows.map(r => h('tr', {}, r.map((c, i) => h('td', { 'data-label': heads[i] }, c ?? ''))))))) : h('p', { className: 'dim' }, 'Пусто')
const act = (label, run) => h('button', { type: 'button', className: 'button plain', onclick: e => once(e.target, run) }, label)
/** A button waits for the answer: two clicks are not two gifts. */
async function once(button, run) {
  button.disabled = true
  try { await run() } catch (e) { failed(e) } finally { button.disabled = false }
}
const input = (label, name, props) => h('label', {}, label, h('input', { name, ...props }))
function form(label, fields, run) {
  const f = h('form', { onsubmit: e => { e.preventDefault(); once(f.querySelector('button.button'), () => run(Object.fromEntries(new FormData(f)))) } }, fields, h('button', { className: 'button' }, label))
  return f
}
const WRONG = { email: 'Проверьте почту', percent: 'Доля от 0 до 70, срок до 120 месяцев', daily: 'Выплата в сутки от $20 до $1000', 'invite code': 'Код ссылки: от 3 латинских букв, цифр или дефисов', 'code taken': 'Такой код ссылки уже занят', role: 'Для этого не хватает роли', days: 'Такой срок вашей роли не разрешён', promo: 'Код: от 6 букв, цифр или дефисов. Дни до 366, использований хотя бы одно', flag: 'Доли от 0 до 1, вместе не больше 1', code: 'Код не подошёл', slow: 'Слишком много попыток, подождите 15 минут', offline: 'Сервер не отвечает' }
const failed = e => e.message === 'mfa' ? second() : alert(WRONG[e.message] ?? `Не получилось: ${e.message}`)

const KINDS = { trial: 'пробный', complimentary: 'в подарок', founder: 'первым пользователям', promotional: 'по акции' }
const PAGES = {
  async overview() {
    const o = await get('overview')
    return [h('h1', {}, 'Обзор'),
      table(['', ''], [['Доход в месяц, MRR', usd(o.mrrCents)], ['Доход в год, ARR', usd(o.arrCents)], ['Платят', o.paying], ['На пробном', o.trials], ['Из пробного в оплату', part(o.trialToPaid)], ['Из всех в оплату', part(o.userToPaid)],
        ['Ушли за 30 дней', part(o.churn)], ['Остались за 30 дней', part(o.retention)], ['Оплата не прошла', o.pastDue], ['Возвращено за 30 дней', usd(o.refundedCents)], ['Аккаунтов', o.users], ['Компьютеров в сети за 30 дней', o.activeDevices]]),
      h('h2', {}, 'События за 30 дней'), table(['Событие', 'Раз', 'Людей с аккаунтом'], o.events.map(e => [e.name, e.n, e.people]))]
  },
  async users(q = '') {
    const list = await get('users', { q })
    return [h('h1', {}, 'Люди'), form('Найти', [input('Почта или номер', 'q', { value: q })], async v => show('users', v.q)),
      table(['Почта', 'С', 'Компьютеры', 'Подписка', ''], list.map(u => [u.email, day(u.created), u.devices, u.billing, act('Открыть', () => show('user', u.id))]))]
  },
  async user(id) {
    const u = await get('user', { id })
    return [h('h1', {}, u.user.email), h('p', { className: 'dim' }, `${u.user.id}, с ${day(u.user.created)}`),
      h('h2', {}, 'Права'), table(['Вид', 'С', 'До', 'Заметка', ''], u.rights.map(r => [KINDS[r.kind], day(r.starts), r.ends ? day(r.ends) : 'без срока', r.note, r.revoked ? `отозвано ${day(r.revoked)}` : act('Отозвать', async () => { if (confirm(`Отозвать ${r.kind}?`)) { await post('revoke', { id: r.id }); await show('user', id) } })])),
      form('Выдать Pro', [h('label', {}, 'Вид', h('select', { name: 'kind' }, Object.entries(KINDS).filter(([k]) => k !== 'trial').map(([value, text]) => h('option', { value }, text)))),
        input('Дней (пусто: без срока, только владелец)', 'days', { type: 'number', min: 1 }), input('Заметка', 'note', { maxLength: 200 })], async v => { await post('grant', { user: id, kind: v.kind, days: v.days ? +v.days : null, note: v.note }); await show('user', id) }),
      h('h2', {}, 'Подписки'), table(['Номер', 'Состояние', 'Цена', 'Оплачено до', 'Отмена'], u.subscriptions.map(s => [s.id, s.billing, usd(s.cents), day(s.period_end), day(s.cancel_at)])),
      h('h2', {}, 'Платежи'), table(['Номер', 'Сумма', 'Возвращено', 'Когда'], u.payments.map(p => [p.txn, usd(p.cents), usd(p.refunded_cents), day(p.at)])),
      h('h2', {}, 'Компьютеры'), table(['Имя', 'Добавлен', 'В сети'], u.devices.map(d => [d.name, day(d.created), day(d.seen)]))]
  },
  async promos() {
    return [h('h1', {}, 'Промокоды'), table(['Код', 'Дней', 'Использован', 'До'], (await get('promos')).map(p => [p.code, p.days, `${p.used} из ${p.uses}`, day(p.ends)])),
      form('Создать', [input('Код', 'code', { required: true }), input('Дней Pro', 'days', { type: 'number', min: 1, max: 366, required: true }), input('Сколько раз', 'uses', { type: 'number', min: 1, required: true })],
        async v => { await post('promo', { code: v.code, days: +v.days, uses: +v.uses }); await show('promos') })]
  },
  async partners() {
    const { partners, till, payouts } = await get('partners')
    const owed = f => partners.reduce((n, p) => n + Math.max(0, f(p)), 0)
    const all = owed(p => p.earned - p.paid), ready = owed(p => p.earned - p.waiting - p.paid)
    const usdc = c => (c / 100).toFixed(2) + ' USDC'
    const headings = ['Сумма', 'Состояние', 'Когда', 'Перевод']
    const transfer = o => [usdc(o.cents), { sent: 'отправляется', done: 'подтверждён', failed: 'не прошёл' }[o.state], day(o.at),
      o.hash ? h('a', { href: `https://solscan.io/tx/${o.hash}`, rel: 'noopener' }, 'Solscan') : null]
    return [h('h1', {}, 'Партнёры'),
      h('p', {}, `Партнёрам причитается ${usd(all)}. Из этой суммы уже доступно ${usd(ready)}.`),
      ...!till || till.error ? [h('p', {}, till ? `Кошелёк выплат не ответил: ${till.error}` : 'Кошелёк выплат не подключён.')] : [
        h('h2', {}, 'Кошелёк выплат в сети Solana'),
        h('p', {}, h('code', {}, till.address)),
        h('p', {}, 'На кошельке ', h('b', {}, usdc(till.cents)), ` и ${(Number(till.lamports) / 1e9).toFixed(9)} SOL.`),
        h('p', {}, 'Отложено партнёрам ', h('b', {}, usdc(till.reserved)), '. Отправлено вам ', h('b', {}, usdc(till.swept)), '.'),
        h('p', { className: 'dim' }, 'SOL нужны для комиссий и создания токен-счетов получателей.'),
        h('h2', {}, 'Последние переводы вам'),
        table(headings, till.transfers.map(transfer), 'table records')],
      h('h2', {}, 'Условия партнёров'),
      table(['Почта', 'Ссылка', 'Доля', 'Срок', 'В сутки до', 'Открыли', 'Аккаунтов', 'Платят', 'Заработано', 'Ждёт', 'Ушло', 'Кошелёк', 'Заметка'], partners.map(p => [p.email, `duettocode.com/?ref=${p.code}`, `${p.percent}%`, p.months ? `${p.months} мес.` : 'пожизненно', usd(p.daily), p.opened, p.came, p.paying, usd(p.earned), usd(p.waiting), usd(p.paid), p.wallet ? 'есть' : 'не указан', p.note]), 'table records'),
      h('h2', {}, 'Новый партнёр или другие условия'),
      h('p', { className: 'dim' }, 'Чтобы изменить условия, укажите ту же почту. Новая доля действует со следующего платежа. Начисления доступны через 30 дней. После сохранения кошелька выплаты приостанавливаются на 3 дня. За сутки отправляем от $20 до $500 на партнёра и до $1000 на всех. Чтобы разрешить партнёру больше $500, укажите сумму здесь. При следующем изменении условий укажите её снова.'),
      form('Сохранить', [input('Почта', 'email', { type: 'email', required: true }), input('Доля, %', 'percent', { type: 'number', min: 0, max: 70, value: 30, required: true }), input('Код ссылки: латиница, цифры, дефис', 'code', { required: true, pattern: '[A-Za-z0-9\\-]{3,30}' }), input('Месяцев (пусто: пожизненно)', 'months', { type: 'number', min: 1, max: 120 }), input('Выплата в сутки до, $', 'daily', { type: 'number', min: 20, max: 1000, value: 500, required: true }), input('Заметка', 'note', { maxLength: 200 })],
        async v => { await post('partner', { email: v.email, percent: +v.percent, code: v.code, months: v.months ? +v.months : null, daily: Math.round(+v.daily * 100), note: v.note }); await show('partners') }),
      h('h2', {}, 'Выплаты партнёрам'), table(['Почта', ...headings], payouts.map(o => [o.email, ...transfer(o)]), 'table records')].filter(Boolean)
  },
  async flags() {
    return [h('h1', {}, 'Опыты'), table(['Имя', 'Доли вариантов'], (await get('flags')).map(f => [f.name, f.value])),
      form('Сохранить', [input('Имя', 'name', { required: true, pattern: '[a-z_.]+' }), input('Доли вариантов', 'value', { required: true, placeholder: '{"a":0.5,"b":0.5}' })],
        async v => { let value; try { value = JSON.parse(v.value) } catch { throw Error('flag') } await post('flag', { name: v.name, value }); await show('flags') })]
  },
  async health() {
    const x = await get('health')
    return [h('h1', {}, 'Оплата'), h('p', {}, x.last ? `Последнее сообщение: ${day(x.last)}` : 'Сообщений ещё не было'),
      h('h2', {}, 'Не обработаны'), table(['Номер', 'Вид', 'Ошибка', 'Когда'], x.failed.map(e => [e.id, e.type, e.error, day(e.received)])),
      h('h2', {}, 'Подписки без аккаунта'), table(['Номер', 'Покупатель', 'Состояние'], x.orphans.map(o => [o.id, o.customer, o.billing])),
      h('h2', {}, 'Две подписки у одного человека'), table(['Человек', 'Подписок', ''], x.doubles.map(d => [d.user, d.n, act('Открыть', () => show('user', d.user))]))]
  },
  async audit() { return [h('h1', {}, 'Журнал'), table(['Когда', 'Кто', 'Что', 'Над чем', 'Подробности'], (await get('audit')).map(a => [day(a.at), a.who, a.what, a.target, a.detail]))] },
}
const NAMES = { overview: 'Обзор', users: 'Люди', partners: 'Партнёры', promos: 'Промокоды', flags: 'Опыты', health: 'Оплата', audit: 'Журнал' }

let asked = 0
async function show(page, x) {
  const mine = ++asked
  try {
    const made = await PAGES[page](x)
    if (mine !== asked) return // another page has been chosen meanwhile
    main.replaceChildren(...made)
  } catch (e) {
    if (mine !== asked) return
    if (e.message === 'mfa') return second()
    if (e.status === 404 && page === 'overview') return main.replaceChildren(h('h1', {}, 'Нет доступа'), h('p', {}, h('a', { href: 'account' }, 'Войдите в аккаунт'), ' с правом управления.'))
    return failed(e)
  }
  window.scrollTo({ top: 0, behavior: 'instant' })
  nav.replaceChildren(...Object.entries(NAMES).map(([k, v]) => h('button', { type: 'button', className: 'link', ariaCurrent: k === page ? 'page' : null, onclick: () => show(k) }, v)))
  nav.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
}
function second() {
  nav.replaceChildren()
  const f = form('Продолжить', [input('Код из приложения', 'code', { required: true, inputMode: 'numeric', autocomplete: 'one-time-code' })], async v => { await post('mfa', { code: v.code }); await show('overview') })
  main.replaceChildren(h('h1', {}, 'Второй шаг'), f)
  f.code.focus()
}
show('overview')
