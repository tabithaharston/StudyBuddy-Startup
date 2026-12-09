import React from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import './app.css';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Login } from './login/login';
import { Dashboard } from './dashboard/dashboard';
import { Session } from './session/session';

export default function App() {
  const [userName, setUserName] = React.useState(localStorage.getItem('userName') || '');

  function logout() {
    fetch('/api/auth/logout', { method: 'delete' })
      .catch(() => {
        // Logout failed. Assuming offline
      })
      .finally(() => {
        localStorage.removeItem('userName');
        setUserName('');
      });
  }

  return (
    <BrowserRouter>
      <div className="body">
        <header>
          <h1>StudyBuddy</h1>
          <p>By Tabitha Harston</p>
          {userName && (
            <p>
              <span className="badge rounded-pill bg-light text-primary fs-5 px-3 py-2">✓ Signed in as {userName}</span>
            </p>
          )}
          <nav>
            <ul>
              <li><NavLink to="">{userName ? 'Account' : 'Login'}</NavLink></li>
              {userName && <li><NavLink to="dashboard">Dashboard</NavLink></li>}
              {userName && <li><NavLink to="session">Study Session</NavLink></li>}
            </ul>
          </nav>
        </header>

        <Routes>
          <Route path="/" element={<Login userName={userName} onLogin={setUserName} onLogout={logout} />} exact />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/session" element={<Session />} />
          <Route path="*" element={<NotFound />} />
        </Routes>

        <footer>
          <p>StudyBuddy &copy; 2026 Tabitha Harston</p>
          <p><a href="https://github.com/tabithaharston/StudyBuddy-Startup">View this project on GitHub</a></p>
        </footer>
      </div>
    </BrowserRouter>
  );
}

function NotFound() {
  return <main>404: Page not found.</main>;
}