// The conversation with support. Loaded only when somebody opens it; its key is kept in this browser, so that it is here after a reload.
import { ask, h, show } from './page.js'

const ru = document.documentElement.lang === 'ru', NAME = 'duetto-support'
const T = ru
  ? { title: 'Помощь', about: 'Отвечает ИИ. В срочном случае он позовёт человека. Сообщения обрабатывает сервис ИИ: не присылайте пароли, ключи и код.', place: 'Ваш вопрос', send: 'Отправить', person: 'Позвать человека', close: 'Закрыть', ai: 'ИИ', owner: 'Человек', client: 'Вы',
      thinks: 'ИИ пишет ответ', waits: 'Человек получил ваш вопрос. Ответ появится здесь, страницу можно закрыть и открыть позже. ИИ пока отвечает дальше.', slow: 'Слишком много сообщений. Попробуйте через час.', broken: 'Не отправилось. Проверьте интернет и попробуйте ещё раз или напишите на support@duettocode.com.' }
  : { title: 'Help', about: 'An AI answers. In an urgent case it calls a person. An AI service processes the messages: do not send passwords, keys or code.', place: 'Your question', send: 'Send', person: 'Call a person', close: 'Close', ai: 'AI', owner: 'Person', client: 'You',
      thinks: 'The AI is writing', waits: 'A person has your question. The answer will appear here, you can close the page and come back later. The AI goes on answering meanwhile.', slow: 'Too many messages. Try again in an hour.', broken: 'Not sent. Check the connection and try again, or write to support@duettocode.com.' }

let key = null, waiting = false, busy = false, shown = [], timer
try { key = localStorage.getItem(NAME) } catch {}

const list = h('div', { className: 'said', role: 'log' }), note = h('p', { className: 'state', role: 'status' })
const field = h('textarea', { id: 'question', rows: 2, maxLength: 4000, required: true }), send = h('button', { className: 'button' }, T.send)
const person = h('button', { type: 'button', className: 'plain' }, T.person)
const form = h('form', {}, h('label', { htmlFor: 'question' }, T.place), field, h('div', {}, person, send))
const box = h('dialog', { className: 'chat' }, h('header', {}, h('h2', {}, T.title), h('button', { type: 'button', className: 'plain', onclick: () => box.close() }, T.close)), h('p', { className: 'about' }, T.about), list, note, form)
document.body.append(box)

const draw = (more = []) => {
  show(list, [...shown, ...more].map(m => h('div', { className: m.by }, h('b', {}, T[m.by]), h('p', {}, m.text))))
  person.hidden = waiting
  list.scrollTop = list.scrollHeight
}
const take = a => {
  if (a.key) { key = a.key; try { localStorage.setItem(NAME, key) } catch {} }
  const news = a.messages.at(-1)?.id !== shown.at(-1)?.id || a.waiting !== waiting
  shown = a.messages; waiting = a.waiting
  if (news) { draw(); note.textContent = waiting && shown.at(-1)?.by !== 'owner' ? T.waits : '' }
}
async function news() {
  if (!key || busy || document.hidden) return
  try { const a = await ask('/v1/support/news', { key }); if (!busy) take(a) } catch (e) { if (e.status === 404) { key = null; try { localStorage.removeItem(NAME) } catch {} } }
}
async function say(text, call = false) {
  if (busy) return
  busy = send.disabled = person.disabled = true
  draw([{ by: 'client', text: text || T.person }])
  note.textContent = T.thinks
  try {
    take(await ask('/v1/support', { text, person: call, key, lang: ru ? 'ru' : 'en' }))
    if (text) field.value = ''
    note.textContent = waiting ? T.waits : ''
  } catch (e) { draw(); note.textContent = e.status === 429 ? T.slow : T.broken }
  busy = send.disabled = person.disabled = false
}
form.addEventListener('submit', e => { e.preventDefault(); if (field.value.trim()) say(field.value.trim()) })
field.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); form.requestSubmit() } })
person.addEventListener('click', () => say(field.value.trim(), true))
box.addEventListener('click', e => { if (e.target === box) box.close() })
box.addEventListener('close', () => clearInterval(timer))

export function open() {
  box.showModal(); field.focus(); news()
  clearInterval(timer); timer = setInterval(news, 8000)
}
