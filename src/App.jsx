import { useEffect, useState } from 'react'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const uid = () => crypto.randomUUID()

const makeList = (name, tasks) => ({
  id: uid(),
  name,
  tasks: tasks.map((text) => ({ id: uid(), text })),
})

// Starter checklists, taken from the template. Edit them in Edit mode.
const seed = () => [
  makeList('Opening', [
    'Type up schedules',
    'Check equipment to make sure working properly',
    'Check reservation list and verify guests',
    'Verify that dining room, kitchen and bathrooms are clean',
    'Kitchen staff meeting to go over menu & specials',
    'Turn on grill, oven, stove, etc.',
    'Set up prep stations',
    'Arrange tables, chairs, table settings',
  ]),
  makeList('Cleaning', [
    'Wipe counter tops',
    'Wipe down tables',
    'Sanitize all cutting boards and put away',
    'Sweep and mop floors',
    'Clean oven, grills, fryers',
    'Wipe down refrigerator and freezer',
    'Empty trash cans, put trash in dumpster',
    'Wipe down sinks and sanitize',
  ]),
  makeList('Food Safety', [
    'Check expiration dates',
    'Clean counter tops and cutting boards',
    'Check food temperatures',
    'Wash hands often',
    'Make sure you are in proper uniform',
    'Cook to proper temperatures',
    'Store food off the floor',
    'Mop floors often',
  ]),
]

// Saves state in the browser so it survives refreshes.
function usePersistentState(key, makeInitial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key)
      if (saved) return JSON.parse(saved)
    } catch {
      /* ignore bad data */
    }
    return makeInitial()
  })
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value))
  }, [key, value])
  return [value, setValue]
}

// True on narrow screens, so phones get a one-day-at-a-time layout.
function useIsPhone() {
  const query = '(max-width: 700px)'
  const [isPhone, setIsPhone] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = (e) => setIsPhone(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return isPhone
}

const startOfWeek = (d) => {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - x.getDay())
  return x
}

const dateKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export default function App() {
  const [lists, setLists] = usePersistentState('lists', seed)
  const [checks, setChecks] = usePersistentState('checks', () => ({}))
  const [theme, setTheme] = usePersistentState('theme', () =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  )
  const [activeId, setActiveId] = useState(null)
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [editing, setEditing] = useState(false)
  const [newTask, setNewTask] = useState('')
  const isPhone = useIsPhone()
  const [dayIndex, setDayIndex] = useState(() => new Date().getDay())

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const active = lists.find((l) => l.id === activeId) ?? lists[0]
  const todayKey = dateKey(new Date())

  const days = DAYS.map((label, i) => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + i)
    return { label, date: d, key: dateKey(d) }
  })

  const updateActive = (fn) =>
    setLists((ls) => ls.map((l) => (l.id === active.id ? fn(l) : l)))

  const toggle = (taskId, key) =>
    setChecks((c) => {
      const k = `${taskId}|${key}`
      const next = { ...c }
      if (next[k]) delete next[k]
      else next[k] = true
      return next
    })

  const addTask = () => {
    const text = newTask.trim()
    if (!text) return
    updateActive((l) => ({ ...l, tasks: [...l.tasks, { id: uid(), text }] }))
    setNewTask('')
  }

  const renameTask = (id, text) =>
    updateActive((l) => ({
      ...l,
      tasks: l.tasks.map((t) => (t.id === id ? { ...t, text } : t)),
    }))

  const deleteTask = (id) =>
    updateActive((l) => ({ ...l, tasks: l.tasks.filter((t) => t.id !== id) }))

  const addList = () => {
    const name = window.prompt('Name of the new checklist?')
    if (!name || !name.trim()) return
    const list = makeList(name.trim(), [])
    setLists((ls) => [...ls, list])
    setActiveId(list.id)
    setEditing(true)
  }

  const deleteList = () => {
    if (!window.confirm(`Delete the "${active.name}" checklist?`)) return
    setLists((ls) => ls.filter((l) => l.id !== active.id))
    setActiveId(null)
  }

  const shiftWeek = (n) =>
    setWeekStart((w) => {
      const d = new Date(w)
      d.setDate(d.getDate() + n * 7)
      return d
    })

  const progress = (() => {
    if (!active || active.tasks.length === 0) return 0
    const total = active.tasks.length * 7
    const done = active.tasks.reduce(
      (sum, t) => sum + days.filter((d) => checks[`${t.id}|${d.key}`]).length,
      0
    )
    return Math.round((done / total) * 100)
  })()

  const selected = days[dayIndex]
  const dayDone = active
    ? active.tasks.filter((t) => checks[`${t.id}|${selected.key}`]).length
    : 0
  const dayTotal = active ? active.tasks.length : 0
  const dayPercent = dayTotal ? Math.round((dayDone / dayTotal) * 100) : 0

  const goToday = () => {
    setWeekStart(startOfWeek(new Date()))
    setDayIndex(new Date().getDay())
  }

  const renderTaskEditor = (t) => (
    <div className="edit-row">
      <input
        type="text"
        value={t.text}
        onChange={(e) => renameTask(t.id, e.target.value)}
        aria-label="Task name"
      />
      <button
        className="btn danger small"
        onClick={() => deleteTask(t.id)}
        aria-label={`Delete task: ${t.text}`}
      >
        ✕
      </button>
    </div>
  )

  return (
    <div className="app">
      <header className="topbar">
        <h1>Restaurant Checklists</h1>
        <div className="topbar-actions">
          <button
            className="btn icon"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              </svg>
            )}
          </button>
          <button
            className={editing ? 'btn primary' : 'btn'}
            onClick={() => setEditing((e) => !e)}
          >
            {editing ? 'Done editing' : 'Edit mode'}
          </button>
        </div>
      </header>

      <nav className="tabs">
        {lists.map((l) => (
          <button
            key={l.id}
            className={l.id === active?.id ? 'tab selected' : 'tab'}
            onClick={() => setActiveId(l.id)}
          >
            {l.name}
          </button>
        ))}
        <button className="tab add" onClick={addList}>
          + New checklist
        </button>
      </nav>

      {!active ? (
        <p className="empty">
          No checklists yet. Click "+ New checklist" to create one.
        </p>
      ) : (
        <main>
          {isPhone ? (
            <>
              <div className="phone-week">
                <button className="btn icon" onClick={() => shiftWeek(-1)} aria-label="Previous week">◀</button>
                <span className="range">
                  {days[0].date.toLocaleDateString()} to {days[6].date.toLocaleDateString()}
                </span>
                <button className="btn" onClick={goToday}>Today</button>
                <button className="btn icon" onClick={() => shiftWeek(1)} aria-label="Next week">▶</button>
              </div>

              <div className="chips" role="group" aria-label="Day of the week">
                {days.map((d, i) => (
                  <button
                    key={d.key}
                    className={
                      'chip' + (i === dayIndex ? ' selected' : '') + (d.key === todayKey ? ' is-today' : '')
                    }
                    onClick={() => setDayIndex(i)}
                    aria-pressed={i === dayIndex}
                  >
                    <span>{d.label}</span>
                    <b>{d.date.getDate()}</b>
                  </button>
                ))}
              </div>

              <div className="progress phone">
                <div className="bar" role="progressbar" aria-valuenow={dayPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Day progress">
                  <span style={{ width: `${dayPercent}%` }} />
                </div>
                {dayDone} of {dayTotal} done
              </div>

              <div className="card">
                {active.tasks.length === 0 ? (
                  <p className="empty small">No tasks yet. Turn on Edit mode to add some.</p>
                ) : (
                  <ul className="task-list">
                    {active.tasks.map((t) => (
                      <li key={t.id}>
                        {editing ? (
                          <div className="task-row">{renderTaskEditor(t)}</div>
                        ) : (
                          <label className="task-row">
                            <input
                              type="checkbox"
                              checked={!!checks[`${t.id}|${selected.key}`]}
                              onChange={() => toggle(t.id, selected.key)}
                            />
                            <span className={checks[`${t.id}|${selected.key}`] ? 'done' : ''}>{t.text}</span>
                          </label>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="weekbar">
                <button className="btn" onClick={() => shiftWeek(-1)}>◀ Previous</button>
                <button className="btn" onClick={() => shiftWeek(1)}>Next ▶</button>
                <button className="btn" onClick={goToday}>This week</button>
                <span className="range">
                  {days[0].date.toLocaleDateString()} to {days[6].date.toLocaleDateString()}
                </span>
                <div className="progress">
                  <div className="bar" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Week progress">
                    <span style={{ width: `${progress}%` }} />
                  </div>
                  {progress}% done
                </div>
              </div>

              <div className="card">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th className="task-col">{active.name}</th>
                        {days.map((d) => (
                          <th key={d.key} className={d.key === todayKey ? 'today' : ''}>
                            {d.label}
                            <small>{d.date.getDate()}</small>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {active.tasks.map((t) => (
                        <tr key={t.id}>
                          <td className="task-col">{editing ? renderTaskEditor(t) : t.text}</td>
                          {days.map((d) => (
                            <td key={d.key} className={d.key === todayKey ? 'today-col' : ''}>
                              <input
                                type="checkbox"
                                checked={!!checks[`${t.id}|${d.key}`]}
                                onChange={() => toggle(t.id, d.key)}
                                aria-label={`${t.text}, ${d.label}`}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {editing && (
            <div className="editor">
              <input
                type="text"
                placeholder="Add a new task..."
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addTask()}
              />
              <button className="btn primary" onClick={addTask}>
                Add task
              </button>
              <button className="btn danger" onClick={deleteList}>
                Delete this checklist
              </button>
            </div>
          )}
        </main>
      )}
    </div>
  )
}
