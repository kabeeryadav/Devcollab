/* eslint-disable react-hooks/set-state-in-effect */
'use client';
import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { Pencil, Check, X } from 'lucide-react';

const PRIORITY_META = {
  high: { label: 'High', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.14)', rank: 0 },
  medium: { label: 'Medium', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)', rank: 1 },
  low: { label: 'Low', color: '#22c55e', bg: 'rgba(34, 197, 94, 0.14)', rank: 2 },
};

export default function TaskBoard({ roomId, username }) {
  const [isConnected, setIsConnected] = useState(false);
  const [tasks, setTasks] = useState({});
  const [newTask, setNewTask] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [ymap, setYmap] = useState(null);

  useEffect(() => {
    const doc = new Y.Doc();
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001';
    const wsBase = socketUrl.replace(/^http/, 'ws').replace(/\/$/, '');
    const wsUrl = `${wsBase}/yjs`;

    const wsProvider = new WebsocketProvider(wsUrl, `taskboard-${roomId}`, doc);
    const map = doc.getMap('tasks');
    setYmap(map);

    wsProvider.on('status', event => {
      setIsConnected(event.status === 'connected');
    });

    const updateTasks = () => {
      setTasks(map.toJSON());
    };

    map.observe(updateTasks);
    // Initial sync
    updateTasks();

    return () => {
      wsProvider.disconnect();
    };
  }, [roomId]);

  const addTask = (e) => {
    e.preventDefault();
    if (!newTask.trim() || !ymap) return;
    
    const id = Date.now().toString() + Math.random().toString();
    ymap.set(id, {
      id,
      title: newTask.trim(),
      status: 'todo',
      priority: newPriority,
      createdBy: username || 'Anonymous',
      createdAt: Date.now()
    });
    setNewTask('');
  };

  const startEditing = (task) => {
    setEditingId(task.id);
    setEditingTitle(task.title);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const saveEdit = (id) => {
    if (!ymap || !editingTitle.trim()) {
      cancelEditing();
      return;
    }
    const task = ymap.get(id);
    if (task) {
      ymap.set(id, { ...task, title: editingTitle.trim() });
    }
    cancelEditing();
  };

  const cyclePriority = (id) => {
    if (!ymap) return;
    const task = ymap.get(id);
    if (!task) return;
    const order = ['low', 'medium', 'high'];
    const current = task.priority && PRIORITY_META[task.priority] ? task.priority : 'medium';
    const next = order[(order.indexOf(current) + 1) % order.length];
    ymap.set(id, { ...task, priority: next });
  };

  const moveTask = (id, newStatus) => {
    if (!ymap) return;
    const task = ymap.get(id);
    if (task) {
      ymap.set(id, { ...task, status: newStatus });
    }
  };

  const deleteTask = (id) => {
    if (!ymap) return;
    ymap.delete(id);
  };

  const columns = ['todo', 'in-progress', 'done'];
  const columnTitles = {
    'todo': 'To Do',
    'in-progress': 'In Progress',
    'done': 'Done'
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '1rem', background: 'var(--panel-bg)', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 500 }}>Collaborative Task Board</h3>
          {isConnected ? (
            <span style={{ fontSize: '0.75rem', color: '#22c55e', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#22c55e' }}></span> Connected
            </span>
          ) : (
            <span style={{ fontSize: '0.75rem', color: '#ef4444', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444', animation: 'pulse 1s infinite' }}></span> Offline
            </span>
          )}
        </div>
        <form onSubmit={addTask} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            type="text"
            className="input"
            placeholder="Add new task..."
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
          />
          <select
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value)}
            aria-label="Task priority"
            style={{
              padding: '0.45rem 0.6rem',
              borderRadius: '6px',
              background: 'var(--bg-color)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <button type="submit" className="btn btn-primary">Add Task</button>
        </form>
      </div>
      
      <div style={{ flex: 1, display: 'flex', padding: '1rem', gap: '1rem', overflowX: 'auto', background: 'var(--bg-color)' }}>
        {columns.map(status => {
          const columnTasks = Object.values(tasks)
            .filter(t => t.status === status)
            .sort((a, b) => {
              const rankA = PRIORITY_META[a.priority]?.rank ?? PRIORITY_META.medium.rank;
              const rankB = PRIORITY_META[b.priority]?.rank ?? PRIORITY_META.medium.rank;
              if (rankA !== rankB) return rankA - rankB;
              return (b.createdAt || 0) - (a.createdAt || 0);
            });

          return (
          <div key={status} style={{ flex: 1, minWidth: '250px', background: 'var(--panel-bg)', borderRadius: '8px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', border: '1px solid var(--border-color)' }}>
            <h4 style={{ fontWeight: 600, borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '0.5rem', color: 'var(--accent-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{columnTitles[status]}</span>
              <span style={{ fontSize: '0.75rem', padding: '1px 8px', borderRadius: '999px', background: 'var(--bg-color)', color: 'var(--text-secondary)', border: '1px solid var(--border-color)' }}>
                {columnTasks.length}
              </span>
            </h4>
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {columnTasks.map(task => {
                const prioKey = task.priority && PRIORITY_META[task.priority] ? task.priority : 'medium';
                const prio = PRIORITY_META[prioKey];
                const isEditing = editingId === task.id;
                return (
                  <div key={task.id} style={{ background: 'var(--bg-color)', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      {isEditing ? (
                        <div style={{ display: 'flex', flex: 1, gap: '0.35rem', alignItems: 'center' }}>
                          <input
                            autoFocus
                            type="text"
                            className="input"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveEdit(task.id);
                              if (e.key === 'Escape') cancelEditing();
                            }}
                            style={{ flex: 1, padding: '0.25rem 0.45rem', fontSize: '0.85rem' }}
                          />
                          <button onClick={() => saveEdit(task.id)} style={{ background: 'transparent', border: 'none', color: '#22c55e', cursor: 'pointer', padding: '2px' }} title="Save">
                            <Check size={14} />
                          </button>
                          <button onClick={cancelEditing} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '2px' }} title="Cancel">
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span
                            onDoubleClick={() => startEditing(task)}
                            title="Double-click to edit"
                            style={{ fontSize: '0.9rem', wordBreak: 'break-word', color: 'var(--text-primary)', flex: 1, cursor: 'text' }}
                          >
                            {task.title}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <button onClick={() => startEditing(task)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '2px' }} title="Edit task">
                              <Pencil size={13} />
                            </button>
                            <button onClick={() => deleteTask(task.id)} style={{ background: 'transparent', border: 'none', color: 'var(--error-color, #ff4d4f)', cursor: 'pointer', padding: '2px', fontSize: '1rem', lineHeight: 1 }} title="Delete task">×</button>
                          </div>
                        </>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => cyclePriority(task.id)}
                        title="Click to change priority"
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 600,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          border: `1px solid ${prio.color}55`,
                          background: prio.bg,
                          color: prio.color,
                          cursor: 'pointer'
                        }}
                      >
                        {prio.label}
                      </button>
                      {task.createdBy && (
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                          by {task.createdBy}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', marginTop: 'auto' }}>
                      {columns.map(targetStatus => (
                        status !== targetStatus && (
                          <button 
                            key={targetStatus}
                            onClick={() => moveTask(task.id, targetStatus)}
                            style={{ fontSize: '0.7rem', padding: '4px 8px', background: 'transparent', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'pointer', color: 'var(--text-secondary)', transition: 'background 0.2s' }}
                            onMouseOver={(e) => e.currentTarget.style.background = 'var(--hover-bg)'}
                            onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
                          >
                            Move to {columnTitles[targetStatus]}
                          </button>
                        )
                      ))}
                    </div>
                  </div>
                );
              })}
              {columnTasks.length === 0 && (
                 <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-secondary)', fontSize: '0.85rem', fontStyle: 'italic' }}>
                   No tasks here
                 </div>
              )}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}
