import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || '/api';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [tasks, setTasks] = useState([]);
  const [taskForm, setTaskForm] = useState({ title: '', inputText: '', operationType: 'uppercase' });

  useEffect(() => {
    if (!token) return;
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    loadTasks();
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    const interval = window.setInterval(loadTasks, 2000);
    return () => window.clearInterval(interval);
  }, [token]);

  async function loadTasks() {
    if (!token) return;
    const response = await fetch(`${API_URL}/tasks`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (response.ok) setTasks(data);
  }

  async function handleAuth(event) {
    event.preventDefault();
    const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    if (!response.ok) {
      alert(data.error || 'Authentication failed');
      return;
    }
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    setForm({ name: '', email: '', password: '' });
  }

  async function handleCreateTask(event) {
    event.preventDefault();
    const response = await fetch(`${API_URL}/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(taskForm),
    });
    const data = await response.json();
    if (!response.ok) {
      alert(data.error || 'Failed to create task');
      return;
    }
    setTaskForm({ title: '', inputText: '', operationType: 'uppercase' });
    await loadTasks();
  }

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
    setTasks([]);
  }

  if (!token || !user) {
    return (
      <div style={{ maxWidth: 480, margin: '3rem auto', fontFamily: 'sans-serif' }}>
        <h1>AI Task Processing Platform</h1>
        <p>Sign in or create an account to manage tasks.</p>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
          <button onClick={() => setMode('login')}>Login</button>
          <button onClick={() => setMode('register')}>Register</button>
        </div>
        <form onSubmit={handleAuth}>
          {mode === 'register' && (
            <input
              placeholder="Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              style={{ display: 'block', width: '100%', marginBottom: '0.75rem' }}
            />
          )}
          <input
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            style={{ display: 'block', width: '100%', marginBottom: '0.75rem' }}
          />
          <input
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            style={{ display: 'block', width: '100%', marginBottom: '0.75rem' }}
          />
          <button type="submit">{mode === 'login' ? 'Login' : 'Register'}</button>
        </form>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 960, margin: '2rem auto', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Task Dashboard</h1>
        <button onClick={logout}>Logout</button>
      </div>
      <p>Welcome, {user.name}</p>

      <form onSubmit={handleCreateTask} style={{ marginBottom: '2rem' }}>
        <input
          placeholder="Task title"
          value={taskForm.title}
          onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
          style={{ display: 'block', width: '100%', marginBottom: '0.75rem' }}
        />
        <textarea
          placeholder="Input text"
          value={taskForm.inputText}
          onChange={(e) => setTaskForm({ ...taskForm, inputText: e.target.value })}
          style={{ display: 'block', width: '100%', marginBottom: '0.75rem', minHeight: '90px' }}
        />
        <select
          value={taskForm.operationType}
          onChange={(e) => setTaskForm({ ...taskForm, operationType: e.target.value })}
          style={{ display: 'block', marginBottom: '0.75rem' }}
        >
          <option value="uppercase">Uppercase</option>
          <option value="lowercase">Lowercase</option>
          <option value="reverse">Reverse</option>
          <option value="wordcount">Word Count</option>
        </select>
        <button type="submit">Create Task</button>
      </form>

      <h2>Tasks</h2>
      {tasks.length === 0 ? (
        <p>No tasks yet.</p>
      ) : (
        <ul>
          {tasks.map((task) => (
            <li key={task._id} style={{ marginBottom: '1rem' }}>
              <strong>{task.title}</strong> <br />
              Status: {task.status} <br />
              Operation: {task.operationType} <br />
              Result: {task.result || '—'} <br />
              Logs: {task.logs?.join(', ') || '—'}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default App;
