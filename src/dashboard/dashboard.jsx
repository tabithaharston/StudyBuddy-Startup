import React from 'react';
import { NavLink } from 'react-router-dom';
import './dashboard.css';
import { notifier } from '../notifier';
import { formatTime, formatDate } from '../format';

export function Dashboard() {
  const [sessions, setSessions] = React.useState([]);
  const [openSessions, setOpenSessions] = React.useState([]);
  const [error, setError] = React.useState('');

  // Load my sessions and the open sessions from my backend
  function loadSessions() {
    fetch('/api/study-sessions')
      .then((response) => {
        if (!response.ok) throw new Error('Please log in again to see your sessions.');
        return response.json();
      })
      .then((data) => {
        // Today's date as "YYYY-MM-DD" in local time
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

        // Upcoming first (soonest at top), then past sessions at the bottom
        const byDate = (a, b) => {
          const aPast = a.date < today;
          const bPast = b.date < today;
          if (aPast !== bPast) return aPast ? 1 : -1;
          return `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
        };

        setSessions([...data.mine].sort(byDate));
        setOpenSessions([...data.open].sort(byDate));
      })
      .catch((err) => setError(err.message));
  }

  React.useEffect(() => {
    loadSessions();
  }, []);

  const [course, setCourse] = React.useState('');
  const [date, setDate] = React.useState('');
  const [time, setTime] = React.useState('');
  const [location, setLocation] = React.useState('');

  async function createSession(e) {
    e.preventDefault();
    const response = await fetch('/api/study-sessions', {
      method: 'post',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ course, date, time, location }),
    });
    if (response.ok) {
      setLiveUpdates((prev) => [`You created ${course}`, ...prev].slice(0, 5));
      notifier.broadcast({ name: localStorage.getItem('userName'), action: 'created', course: course });
      loadSessions();
      setCourse('');
      setDate('');
      setTime('');
      setLocation('');
    }
  }

  async function joinSession(session) {
    const response = await fetch(`/api/study-sessions/${session.id}/join`, { method: 'post' });
    if (response.ok) {
      setLiveUpdates((prev) => [`You joined ${session.course}`, ...prev].slice(0, 5));
      notifier.broadcast({ name: localStorage.getItem('userName'), action: 'joined', course: session.course });
      loadSessions();
    }
  }

  /* Bulletin Board: shared study files */
  const [resources, setResources] = React.useState([]);
  const [selectedFile, setSelectedFile] = React.useState(null);
  const [uploadError, setUploadError] = React.useState('');

  // Load the bulletin board from my backend
  React.useEffect(() => {
    fetch('/api/resources')
      .then((response) => (response.ok ? response.json() : []))
      .then((data) => setResources(data));
  }, []);

  // Send the actual file to the server
  async function uploadResource(e) {
    e.preventDefault();
    setUploadError('');
    const formData = new FormData();
    formData.append('file', selectedFile);
    const response = await fetch('/api/resources', { method: 'post', body: formData });
    if (response.ok) {
      setResources(await response.json());
      setSelectedFile(null);
      e.target.reset();
    } else {
      const body = await response.json();
      setUploadError(body.msg);
    }
  }

  /* Live Updates */
  const [liveUpdates, setLiveUpdates] = React.useState([]);

  // Show real activity from other users, sent over WebSocket
  React.useEffect(() => {
    function handleMessage(msg) {
      if (msg.type === 'comment') return;
      setLiveUpdates((prev) => [`${msg.name} ${msg.action} ${msg.course}`, ...prev].slice(0, 5));
    }
    notifier.addObserver(handleMessage);
    return () => notifier.removeObserver(handleMessage);
  }, []);

  // Today's date as "YYYY-MM-DD" in local time, to compare with session dates
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  return (
    <main className="dashboard">
      <section className="wide">
        <h2>Your Upcoming Study Sessions</h2>
        {error && <p className="text-danger">{error}</p>}
        <table className="table table-striped">
          <thead>
            <tr>
              <th>Course</th>
              <th>Date</th>
              <th>Time</th>
              <th>Location</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id} className={s.date < today ? 'text-muted' : ''}>
                <td>
                  <NavLink to={`/session?id=${s.id}`}>{s.course}</NavLink>
                  {s.date < today && <span className="badge bg-secondary ms-2">Past</span>}
                </td>
                <td>{formatDate(s.date)}</td>
                <td>{formatTime(s.time)}</td>
                <td>{s.location}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Form for creating a new study session */}
      <section>
        <h2>Create a Study Session</h2>
        <form onSubmit={createSession}>
          <label htmlFor="courseName">Course:</label>
          <input type="text" id="courseName" name="courseName" className="form-control" placeholder="e.g. CS 260" required value={course} onChange={(e) => setCourse(e.target.value)} />

          <label htmlFor="sessionDate">Date:</label>
          <input type="date" id="sessionDate" name="sessionDate" className="form-control" required value={date} onChange={(e) => setDate(e.target.value)} />

          <label htmlFor="sessionTime">Time:</label>
          <input type="time" id="sessionTime" name="sessionTime" className="form-control" required value={time} onChange={(e) => setTime(e.target.value)} />

          <label htmlFor="sessionLocation">Location:</label>
          <input type="text" id="sessionLocation" name="sessionLocation" className="form-control" placeholder="e.g. HBLL Room 3102" value={location} onChange={(e) => setLocation(e.target.value)} />

          <button type="submit" className="btn btn-primary">Create Session</button>
        </form>
      </section>

      {/* Available study sessions to JOIN */}
      <section>
        <h2>Join a Study Session</h2>
        {openSessions.length === 0 ? (
          <p>You've joined every open session!</p>
        ) : (
          <ul>
            {openSessions.map((s) => (
              <li key={s.id}>
                {s.course} — {formatDate(s.date)}, {formatTime(s.time)}{' '}
                <button type="button" className="btn btn-sm btn-success" onClick={() => joinSession(s)}>Join</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Bulletin Board */}
      <section>
        <h2>Bulletin Board</h2>
        <p>Shared materials uploaded by students:</p>
        {resources.length === 0 ? (
          <p className="text-muted">No materials shared yet.</p>
        ) : (
          <ul>
            {resources.map((r, i) => (
              <li key={i}>
                {r._id && r.mimetype ? (
                  <a href={`/api/resources/${r._id}/file`} target="_blank" rel="noopener noreferrer">{r.name}</a>
                ) : (
                  r.name
                )}{' '}
                <small className="text-muted">— uploaded by {r.uploader}</small>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={uploadResource}>
          <label htmlFor="resourceFile">Upload a PDF or image (5 MB max):</label>
          <input type="file" id="resourceFile" name="resourceFile" className="form-control"
            accept=".pdf,.png,.jpg,.jpeg,.jfif"
            onChange={(e) => setSelectedFile(e.target.files[0] || null)} />
          {uploadError && <p className="text-danger">{uploadError}</p>}
          <button type="submit" className="btn btn-secondary" disabled={!selectedFile}>Upload</button>
        </form>
      </section>

      {/* Real-time activity updates */}
      <section>
        <h2>Live Updates</h2>
        {liveUpdates.length === 0 ? (
          <p id="liveActivity">Waiting for activity...</p>
        ) : (
          <ul id="liveActivity">
            {liveUpdates.map((msg, i) => (
              <li key={i}>{msg}</li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}