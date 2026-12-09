import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowRight, CalendarDays, ChartNoAxesCombined, ClipboardList, HeartPulse, Plus, UserRound } from 'lucide-react';
import { dailyAverages } from './trends.js';
import './style.css';

const dateLabel = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const timeLabel = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
});

async function request(url, options, fallback) {
  const response = await fetch(url, options).catch(() => {
    throw new Error('Could not connect. Check your connection and try again.');
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) throw new Error(payload?.message ?? fallback);
  return payload;
}

function TrendChart({ days }) {
  const width = 640;
  const x = (index) => 34 + index * 582 / 29;
  const y = (value) => 16 + (10 - value) * 19;
  const segments = [];
  let segment = [];
  days.forEach(({ average }, index) => {
    if (average === null) {
      if (segment.length) segments.push(segment);
      segment = [];
    } else {
      segment.push([x(index), y(average)]);
    }
  });
  if (segment.length) segments.push(segment);
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${width} 225`} role="img" aria-label="Daily average severity over the last 30 days">
        {[10, 7, 4, 1].map((value) => (
          <g key={value}>
            <text x="4" y={y(value) + 4}>{value}</text>
            <line x1={34} x2={616} y1={y(value)} y2={y(value)} />
          </g>
        ))}
        {[0, 7, 14, 21, 29].map((index) => (
          <text key={index} x={x(index)} y="219" textAnchor="middle">
            {dateLabel.format(new Date(days[index].date))}
          </text>
        ))}
        {segments.map((points) => (
          <polyline key={points[0][0]} points={points.map((point) => point.join(',')).join(' ')} />
        ))}
        {days.map(({ date, average }, index) => average !== null && (
          <circle key={date} cx={x(index)} cy={y(average)} r="4.5">
            <title>{`${dateLabel.format(new Date(date))}: ${average.toFixed(1)} / 10`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

function Journal({ patientId }) {
  const [logs, setLogs] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    request(`/api/patients/${encodeURIComponent(patientId)}/symptoms`, { signal: controller.signal }, 'Could not load symptom history.')
      .then(({ logs: history }) => {
        if (!controller.signal.aborted) setLogs(history);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.message);
      });
    return () => controller.abort();
  }, [patientId, attempt]);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    if (!description.trim() || severity === null) {
      setFeedback({ error: true, message: !description.trim() ? 'Enter a symptom description.' : 'Select a severity from 1 to 10.' });
      return;
    }
    setFeedback(null);
    setSaving(true);
    try {
      const { log, message } = await request('/api/symptoms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId, description, severity }),
      }, 'Could not save your symptom. Please try again.');
      setLogs((previous) => [...previous, log].sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.id - b.id));
      setDescription('');
      setSeverity(null);
      setFeedback({ message });
    } catch (error) {
      setFeedback({ error: true, message: error.message });
    } finally {
      setSaving(false);
    }
  }

  const days = dailyAverages(logs ?? []);
  const activeDays = days.filter(({ average }) => average !== null).length;
  const recentLogs = (logs ?? []).filter(({ timestamp }) => timestamp.slice(0, 10) >= days[0].date && timestamp.slice(0, 10) <= days[29].date);
  const average = recentLogs.length ? (recentLogs.reduce((sum, log) => sum + log.severity, 0) / recentLogs.length).toFixed(1) : '—';
  const ready = logs !== null;

  return (
    <>
      <div className="metrics">
        {[
          ['Total entries', ready ? logs.length : '—', 'All recorded symptoms', ClipboardList],
          ['Average severity', ready ? average : '—', 'Out of 10 · last 30 days', Activity],
          ['Days tracked', ready ? activeDays : '—', 'With entries · last 30 days', CalendarDays],
        ].map(([label, value, detail, Icon]) => (
          <div className="metric" key={label}>
            <span className="icon-box"><Icon size={19} /></span>
            <div><div className="metric-label">{label}</div><strong>{value}</strong><div className="muted small">{detail}</div></div>
          </div>
        ))}
      </div>
      <div className="workspace">
        <section className="card" aria-labelledby="log-heading">
          <div className="card-heading"><span className="icon-box"><Plus size={21} /></span><div><h2 id="log-heading">Log a symptom</h2><p>Capture how you’re feeling today.</p></div></div>
          <form onSubmit={submit}>
            <fieldset disabled={saving || !ready} className="entry-fields">
              <label htmlFor="description">Symptom description</label>
              <textarea id="description" maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="e.g. A mild headache since this morning" />
              <div className="character-count">{description.length} / 500</div>
              <fieldset className="severity-field">
                <legend>Severity</legend>
                <div className="severity-options">
                  {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                    <label key={value}><input type="radio" name="severity" value={value} checked={severity === value} onChange={() => setSeverity(value)} /><span>{value}</span></label>
                  ))}
                </div>
                <div className="severity-labels"><span>Mild</span><span>Severe</span></div>
              </fieldset>
              <button className="primary" type="submit"><Plus size={17} />{saving ? 'Saving…' : 'Save symptom'}</button>
            </fieldset>
            {feedback && <p className={feedback.error ? 'feedback error' : 'feedback success'} role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
          </form>
        </section>
        <section className="card trends" aria-labelledby="trend-heading">
          <div className="card-heading"><span className="icon-box"><ChartNoAxesCombined size={21} /></span><div><h2 id="trend-heading">Severity trend</h2><p>Daily average over the last 30 days</p></div></div>
          <TrendChart days={days} />
          {ready && !activeDays
            ? <p className="chart-note">Log a symptom to see your first data point.</p>
            : <p className="chart-note"><span className="legend-dot" /> Daily average severity <span className="chart-zone">Dates in UTC</span></p>}
        </section>
      </div>
      <section className="card history" aria-labelledby="history-heading">
        <div className="card-heading"><span className="icon-box"><ClipboardList size={21} /></span><div><h2 id="history-heading">Symptom history</h2><p>Entries appear in the order they were recorded.</p></div></div>
        {loadError ? (
          <div className="load-error">
            <p role="alert">{loadError}</p>
            <button className="secondary" type="button" onClick={() => { setLoadError(''); setAttempt(attempt + 1); }}>Retry</button>
          </div>
        ) : !ready ? <p role="status" className="muted">Loading symptoms…</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Symptom</th><th scope="col">Severity</th><th scope="col">Logged at (UTC)</th></tr></thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td>{log.description}</td>
                  <td><span className={`severity-tag level-${log.severity <= 3 ? 'low' : log.severity <= 6 ? 'mid' : 'high'}`}>{log.severity} / 10</span></td>
                  <td><time dateTime={log.timestamp}>{timeLabel.format(new Date(log.timestamp))}</time></td>
                </tr>
              ))}
              {!logs.length && <tr><td colSpan="3" className="empty">No symptoms logged for this patient yet.</td></tr>}
            </tbody>
          </table></div>
        )}
      </section>
    </>
  );
}

function App() {
  const [patientId, setPatientId] = useState('demo');
  const [input, setInput] = useState(patientId);

  return (
    <>
      <header>
        <div className="header-inner">
          <a className="brand" href="/"><span className="brand-icon"><HeartPulse size={23} /></span>HealthTrack</a>
          <form className="patient-form" onSubmit={(event) => { event.preventDefault(); setPatientId(input); }}>
            <label htmlFor="patient"><UserRound size={16} /> <span>Patient ID</span></label>
            <input id="patient" value={input} onChange={(event) => setInput(event.target.value)} pattern="[a-zA-Z0-9_\-]{1,64}" title="Use 1–64 letters, numbers, underscores or hyphens" maxLength={64} required />
            <button className="secondary" type="submit" aria-label="Open patient journal" title="Open patient journal"><ArrowRight size={17} /></button>
          </form>
        </div>
      </header>
      <main>
        <div className="intro"><h1>Symptom journal</h1><p>Track how you feel over time and bring a clearer picture to your next appointment.</p><p className="active-patient">Viewing patient <strong>{patientId}</strong></p></div>
        <Journal key={patientId} patientId={patientId} />
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
