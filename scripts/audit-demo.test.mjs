import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { demoTasks, demoEvents, seedDemo } from './audit-demo.mjs'

const NOW = 1_800_000_000_000

test('seedDemo writes the tasks and one chat per task', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-audit-demo-'))
  try {
    seedDemo(dir, NOW, '/tmp/checkout')
    const tasks = JSON.parse(fs.readFileSync(path.join(dir, 'tasks.json'), 'utf8'))
    assert.deepEqual(tasks.map((t) => t.id).sort(), ['audit-ask', 'audit-done'])
    assert.ok(tasks.every((t) => t.cwd === '/tmp/checkout' && t.pending))
    for (const t of tasks) {
      const text = fs.readFileSync(path.join(dir, 'events', `${t.id}.jsonl`), 'utf8')
      const events = text.trim().split('\n').map((line) => JSON.parse(line))
      assert.ok(events.length >= 2, `${t.id} has a message and a card`)
      assert.equal(events[0].kind, 'user')
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('every card carries commands and links, which the chat reads', () => {
  // Dock.tsx reads `ask.commands.length`: a card without them throws and the chat shows nothing.
  const cards = Object.values(demoEvents(NOW)).flat().filter((e) => e.kind === 'ask' || e.kind === 'done')
  assert.ok(cards.length >= 2)
  for (const c of cards) {
    assert.ok(Array.isArray(c.commands), `${c.id} has commands`)
    assert.ok(Array.isArray(c.links), `${c.id} has links`)
  }
})

test('every message carries the mode and the sender the store reads', () => {
  const said = Object.values(demoEvents(NOW)).flat().filter((e) => e.kind === 'user')
  assert.ok(said.length >= 2)
  for (const e of said) assert.deepEqual([e.by, e.mode], ['person', 'continue'], `${e.id} is the person's own message`)
})

test('the chat has an open ask card and a done card, so the audit sees both', () => {
  const chat = demoEvents(NOW)['audit-ask']
  const asks = chat.filter((e) => e.kind === 'ask')
  assert.ok(asks.some((e) => !e.answered), 'one ask card still waits for the person')
  assert.ok(chat.some((e) => e.kind === 'done'), 'a done card is in the chat too')
  const tasks = demoTasks(NOW, '/tmp/checkout')
  assert.equal(tasks.find((t) => t.id === 'audit-ask').pending, 'ask')
})
