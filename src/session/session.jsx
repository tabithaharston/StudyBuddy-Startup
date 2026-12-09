import React from 'react';
import { useSearchParams } from 'react-router-dom';
import './session.css';
import { notifier } from '../notifier';
import { formatTime, formatDate } from '../format';

export function Session() {
  const [participants, setParticipants] = React.useState([]);

  const [rsvp, setRsvp] = React.useState('');
  async function submitRsvp(e) {
    e.preventDefault();
    const response = await fetch(`/api/study-sessions/${sessionId}/rsvp`, {
      method: 'post',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: rsvp }),
    });
    if (response.ok) setParticipants(await response.json());
  }

  const [comments, setComments] = React.useState([]);

  const [newComment, setNewComment] = React.useState('');
  async function postComment(e) {
    e.preventDefault();
    const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const response = await fetch(`/api/study-sessions/${sessionId}/comments`, {
      method: 'post',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: newComment, time }),
    });
    if (response.ok) {
      const updated = await response.json();
      setComments(updated);
      setNewComment('');
      // Tell everyone else viewing this session about the new comment
      notifier.broadcast({ type: 'comment', sessionId: sessionId, comment: updated[updated.length - 1] });
    }
  }

  // Which session to show comes from the URL (?id=101)
  const [searchParams] = useSearchParams();
  const [sessionId, setSessionId] = React.useState(searchParams.get('id'));
  const [session, setSession] = React.useState(null);
  const [error, setError] = React.useState('');


  // All the sessions I've joined, for the dropdown
  const [mySessions, setMySessions] = React.useState([]);
  React.useEffect(() => {
    fetch('/api/study-sessions')
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => setMySessions([...data.mine].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))))
      .catch(() => { });
  }, []);

  // If no session was picked, show the first session I've joined
  React.useEffect(() => {
    if (sessionId) return;
    fetch('/api/study-sessions')
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => {
        if (data.mine.length > 0) setSessionId(String(data.mine[0].id));
        else setError("You haven't joined any study sessions yet.");
      })
      .catch(() => setError('Please log in to view study sessions.'));
  }, [sessionId]);

  // Load this session's details, participants, and comments from my backend
  React.useEffect(() => {
    if (!sessionId) return;
    fetch(`/api/study-sessions/${sessionId}`)
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => {
        setSession(data);
        setParticipants(data.participants);
        setComments(data.comments);
      })
      .catch(() => setError('Could not load this study session.'));
  }, [sessionId]);

  // Show new comments from other users in real time
  React.useEffect(() => {
    function handleMessage(msg) {
      if (msg.type === 'comment' && String(msg.sessionId) === String(sessionId)) {
        setComments((prev) => [...prev, msg.comment]);
      }
    }
    notifier.addObserver(handleMessage);
    return () => notifier.removeObserver(handleMessage);
  }, [sessionId]);

  return (
    <main className="session-page">
      {/* Session details: picture beside the table */}
      <section className="wide">
        <div className="session-header">
          <img
            className="session-image"
            src="https://img.magnific.com/free-vector/watercolor-business-meeting_23-2147551752.jpg?semt=ais_hybrid&w=740&q=80"
            alt="Study group"
          />
          <div>
            {mySessions.length > 1 && (
              <select
                className="form-select mb-2"
                value={sessionId || ''}
                onChange={(e) => {
                  setSessionId(e.target.value);
                  setRsvp('');
                }}
              >
                {mySessions.map((s) => (
                  <option key={s.id} value={s.id}>{s.course}</option>
                ))}
              </select>
            )}
            <h2>{error || (session ? session.course : 'Loading study session...')}</h2>
          </div>
        </div>
        <table className="table table-striped">
          <tbody>
            <tr>
              <th>Date</th>
              <td>{formatDate(session?.date)}</td>
            </tr>
            <tr>
              <th>Time</th>
              <td>{formatTime(session?.time)}</td>
            </tr>
            <tr>
              <th>Location</th>
              <td>{session?.location}</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* RSVP and Participants side by side */}
      <section>
        <h2>RSVP</h2>
        <form onSubmit={submitRsvp}>
          <label htmlFor="rsvpYes">Going?</label>
          <input type="radio" id="rsvpYes" name="rsvp" checked={rsvp === 'Going'} onChange={() => setRsvp('Going')} /> Yes
          <input type="radio" id="rsvpNo" name="rsvp" checked={rsvp === 'Not going'} onChange={() => setRsvp('Not going')} /> No
          <button type="submit" className="ms-3" disabled={!rsvp}>Submit</button>
        </form>
      </section>

      <section>
        <h2>Participants</h2>
        <table className="table table-striped">
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((p) => (
              <tr key={p.name}>
                <td>{p.name}</td>
                <td>{p.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Comments, full width, chat style */}
      <section className="wide">
        <h2>Comments</h2>
        <ul className="comment-list">
          {comments.length === 0 && <li className="text-muted">No comments yet. Start the conversation!</li>}
          {comments.map((c, i) => (
            <li key={i} className="comment">
              <div className="comment-meta">
                <strong>{c.author}</strong> <span>{c.time}</span>
              </div>
              <div>{c.text}</div>
            </li>
          ))}
        </ul>
        <form onSubmit={postComment}>
          <textarea rows={3} value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Write a comment..."></textarea>
          <button type="submit" disabled={!newComment.trim()}>Post</button>
        </form>
      </section>
    </main>
  );
}  