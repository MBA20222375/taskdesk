// The demo data the design audit starts its throwaway Taskdesk with (scripts/design-audit.mjs).
//
// Without it every list is empty, so the audit never sees a task row, a chat, a card or the reply box, and the names
// and colors of those parts are checked nowhere (issue #1108, point 3). Two tasks are enough for the parts the audit
// has to see: a chat with an answered ask card, a done card and an open ask card with the reply box under it, and a
// second task whose row says Done. The data is written before the service starts, the way scripts/ios-shots.sh writes
// the data of the iPhone shots.
//
// The cards carry `commands` and `links` because the server always writes both and Dock.tsx reads
// `ask.commands.length`: an ask event without them crashes the chat (`Cannot read properties of undefined`).
import fs from 'node:fs'
import path from 'node:path'

/** The tasks, in the shape server/store.ts writes tasks.json (the fields it does not need stay out). */
export function demoTasks(now, cwd) {
  const task = (o) => ({
    cwd,
    model: 'opus',
    status: 'input',
    busy: false,
    pending: null,
    sessionId: null,
    autoTurns: 0,
    costUsd: 0,
    createdAt: now - 60_000,
    updatedAt: now - 30_000,
    queue: [],
    lastMode: 'wait',
    ...o,
  })
  return [
    task({ id: 'audit-ask', title: 'Forward the invoice to accounting', pending: 'ask', updatedAt: now - 1_000 }),
    task({ id: 'audit-done', title: 'Ship the release notes', pending: 'done', updatedAt: now - 2_000 }),
  ]
}

/** Each task's chat events, one JSON per line in <data>/events/<task id>.jsonl. */
export function demoEvents(now) {
  const card = { commands: [], links: [] }
  return {
    'audit-ask': [
      { id: 'ask-1', at: now - 60_000, kind: 'user', by: 'person', mode: 'continue', text: 'Forward the invoice to accounting.' },
      {
        id: 'ask-2',
        at: now - 50_000,
        kind: 'ask',
        question: 'Which invoice should go to accounting?',
        options: [{ label: 'The March invoice' }, { label: 'The April invoice' }],
        answered: true,
        ...card,
      },
      {
        id: 'ask-3',
        at: now - 40_000,
        kind: 'done',
        summary: 'The April invoice is with the accountant and the March one stays open until its receipt arrives.',
        nextSteps: [{ label: 'Remind me on Friday' }, { label: 'Nothing else' }],
        ...card,
      },
      {
        id: 'ask-4',
        at: now - 1_000,
        kind: 'ask',
        question: 'Which invoice should go to accounting?',
        context: 'The March and the April invoice are both open. The agent sends the one you pick to the accountant.',
        options: [{ label: 'The March invoice' }, { label: 'The April invoice' }],
        ...card,
      },
    ],
    'audit-done': [
      { id: 'done-1', at: now - 60_000, kind: 'user', by: 'person', mode: 'continue', text: 'Ship the release notes.' },
      {
        id: 'done-2',
        at: now - 2_000,
        kind: 'done',
        summary: 'The release notes for 0.5.0 are on the site, with the new screens and the fixed setup page.',
        nextSteps: [{ label: 'Post them on LinkedIn' }, { label: 'Nothing else' }],
        ...card,
      },
    ],
  }
}

/** Writes the demo tasks and their chats into a data folder that has no service yet. */
export function seedDemo(dataDir, now = Date.now(), cwd = process.cwd()) {
  const events = path.join(dataDir, 'events')
  fs.mkdirSync(events, { recursive: true })
  fs.writeFileSync(path.join(dataDir, 'tasks.json'), JSON.stringify(demoTasks(now, cwd)))
  for (const [id, list] of Object.entries(demoEvents(now))) {
    fs.writeFileSync(path.join(events, `${id}.jsonl`), list.map((e) => JSON.stringify(e)).join('\n') + '\n')
  }
}
