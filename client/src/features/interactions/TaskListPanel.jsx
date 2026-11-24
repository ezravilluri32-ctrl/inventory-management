import { useState } from 'react'

function TaskListPanel() {
  const [tasks, setTasks] = useState([])
  const [taskTitle, setTaskTitle] = useState('')
  const [nextTaskId, setNextTaskId] = useState(1)

  const handleSubmit = (event) => {
    event.preventDefault()
    const title = taskTitle.trim()

    if (!title) {
      return
    }

    setTasks((currentTasks) => [...currentTasks, { id: nextTaskId, title }])
    setNextTaskId((currentId) => currentId + 1)
    setTaskTitle('')
  }

  const handleDelete = (taskId) => {
    setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId))
  }

  return (
    <section className="tool-card task-list-card">
      <div className="tool-card__heading">
        <span className="tool-card__icon" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </span>
        <div>
          <h3>My tasks</h3>
          <p>Add a task, then remove it when you are done.</p>
        </div>
      </div>

      <form className="task-form" onSubmit={handleSubmit}>
        <label className="form-field" htmlFor="new-task">
          <span>New task</span>
          <input
            id="new-task"
            type="text"
            value={taskTitle}
            onChange={(event) => setTaskTitle(event.target.value)}
            placeholder="What do you need to do?"
            required
          />
        </label>
        <button className="button button--primary" type="submit">
          Add task
        </button>
      </form>

      <p className="task-list__count" role="status" aria-live="polite">
        {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
      </p>

      {tasks.length > 0 ? (
        <ul className="task-list" aria-label="Your tasks">
          {tasks.map((task) => (
            <li className="task-list__item" key={task.id}>
              <span>{task.title}</span>
              <button
                className="task-list__delete"
                type="button"
                onClick={() => handleDelete(task.id)}
                aria-label={`Delete task: ${task.title}`}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="task-list__empty">No tasks yet. Add one above to get started.</p>
      )}
    </section>
  )
}

export default TaskListPanel
