import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ClipboardPlus, HeartHandshake, MessageSquare, RefreshCw, Stethoscope, Users } from 'lucide-react';
import { request, send } from './api.js';
import { TrendChart } from './journal.jsx';
import { dailyAverages } from './trends.js';

const localTime = (value) => new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium', timeStyle: 'short',
}).format(new Date(value));

export function useResource(url) {
  const [state, setState] = useState({ data: null, error: '' });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    request(url, { signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setState({ data, error: '' }); },
      (error) => { if (!controller.signal.aborted) setState({ data: null, error: error.message }); },
    );
    return () => controller.abort();
  }, [url, version]);
  return { ...state, refresh: () => setVersion((previous) => previous + 1) };
}

export function Resource({ resource, children }) {
  if (resource.error) return <div className="load-error"><p role="alert">{resource.error}</p><button className="secondary" type="button" onClick={resource.refresh}>Retry</button></div>;
  if (!resource.data) return <p role="status">Loading…</p>;
  return children(resource.data);
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  async function run(action, success) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      success(await action());
    } catch (error) {
      setMessage({ text: error.message, error: true });
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, setMessage, run };
}

export function Feedback({ message }) {
  if (!message) return null;
  return <p className={`feedback ${message.error ? 'error' : 'success'}`} role={message.error ? 'alert' : 'status'}>{message.text}</p>;
}

export function Heading({ icon: Icon, title, children }) {
  return <div className="card-heading"><span className="icon-box"><Icon size={20} /></span><div><h2>{title}</h2>{children && <p>{children}</p>}</div></div>;
}

function Status({ value }) {
  return <span className={`connection-status status-${value}`}>{value}</span>;
}

export function Directory() {
  const resource = useResource('/api/care/doctors');
  const action = useAction();
  const [statuses, setStatuses] = useState({});
  return (
    <section className="card">
      <Heading icon={Stethoscope} title="Find a doctor">Browse registered doctors and request a connection.</Heading>
      <Feedback message={action.message} />
      <Resource resource={resource}>{({ doctors }) => doctors.length ? (
        <ul className="directory-grid">
          {doctors.map((doctor) => {
            const status = statuses[doctor.id] ?? doctor.status;
            return <li key={doctor.id} className="directory-card">
              <span className="profile-icon"><Stethoscope size={22} /></span>
              <h3>{doctor.name}</h3>
              <p className="profile-specialty">{doctor.specialty}</p>
              {doctor.workplace && <p>{doctor.workplace}</p>}
              {doctor.bio && <p className="readable-text">{doctor.bio}</p>}
              <div className="profile-action">{status ? <Status value={status} /> : (
                <button className="secondary" disabled={action.busy} onClick={() => action.run(
                  () => send('/api/care/connections', { doctorId: doctor.id }),
                  () => setStatuses((previous) => ({ ...previous, [doctor.id]: 'pending' })),
                )}>Request connection <ArrowRight size={15} /></button>
              )}</div>
            </li>;
          })}
        </ul>
      ) : <p className="empty-state">No doctors have registered yet.</p>}</Resource>
    </section>
  );
}

export function PatientProfile({ user, updateUser }) {
  const [history, setHistory] = useState(user.medicalHistory);
  const action = useAction();
  return <section className="card narrow-card">
    <Heading icon={ClipboardPlus} title="My health profile">{user.name}</Heading>
    <form className="stack-form" onSubmit={(event) => {
      event.preventDefault();
      action.run(() => send('/api/care/medical-history', { medicalHistory: history }, 'PUT'), (result) => {
        setHistory(result.medicalHistory);
        updateUser({ ...user, medicalHistory: result.medicalHistory });
        action.setMessage({ text: result.message });
      });
    }}>
      <label htmlFor="medical-history">Medical history</label>
      <p id="history-help">Add relevant past conditions, medications, or allergies. You can choose to include this history in an update to your doctor.</p>
      <textarea id="medical-history" aria-describedby="history-help" rows={6} maxLength={2000} value={history} disabled={action.busy} onChange={(event) => setHistory(event.target.value)} />
      <button className="primary" disabled={action.busy}>Save medical history</button>
      <Feedback message={action.message} />
    </form>
  </section>;
}

export function CareInbox({ user }) {
  const resource = useResource('/api/care/connections');
  const action = useAction();
  const [updatedStatuses, setUpdatedStatuses] = useState({});
  const [selected, setSelected] = useState(null);
  const isDoctor = user.role === 'doctor';

  function respond(id, status) {
    action.run(() => send(`/api/care/connections/${id}`, { status }, 'PUT'), ({ connection }) => {
      setUpdatedStatuses((previous) => ({ ...previous, [id]: connection.status }));
    });
  }

  if (selected) return <Connection user={user} connection={selected} close={() => { setSelected(null); resource.refresh(); }} />;

  function rows(items) {
    return <ul className="connection-list">{items.map((connection) => (
      <li key={connection.id} className="connection-row">
        <div><strong>{isDoctor ? connection.patientName : connection.doctorName}</strong>
          {!isDoctor && <p className="small">{connection.specialty}{connection.workplace && ` · ${connection.workplace}`}</p>}
        </div>
        <div className="row-actions">
          <Status value={connection.status} />
          {isDoctor && connection.status === 'pending' && <>
            <button className="secondary" disabled={action.busy} onClick={() => respond(connection.id, 'declined')}>Decline</button>
            <button className="primary compact" disabled={action.busy} onClick={() => respond(connection.id, 'accepted')}>Accept</button>
          </>}
          {connection.status === 'accepted' && <button className="secondary" onClick={() => setSelected(connection)}>
            {isDoctor ? 'View patient' : 'Open conversation'} <ArrowRight size={15} />
          </button>}
        </div>
      </li>
    ))}</ul>;
  }

  return <section className="card">
    <div className="heading-row">
      <Heading icon={Users} title={isDoctor ? 'Patient connections' : 'My care team'}>{isDoctor ? 'Review requests and open shared patient updates.' : 'Track requests and converse with connected doctors.'}</Heading>
      <button className="secondary" onClick={resource.refresh}><RefreshCw size={15} /> Refresh</button>
    </div>
    <Feedback message={action.message} />
    <Resource resource={resource}>{({ connections }) => {
      const items = connections.map((item) => ({ ...item, status: updatedStatuses[item.id] ?? item.status }));
      const connected = items.filter(({ status }) => status === 'accepted');
      const requests = items.filter(({ status }) => status !== 'accepted');
      return <>
        <h3>{isDoctor ? 'Incoming requests' : 'Connection requests'}</h3>
        {requests.length ? rows(requests) : <p className="empty-state">No connection requests.</p>}
        <h3>{isDoctor ? 'Connected patients' : 'Connected doctors'}</h3>
        {connected.length ? rows(connected) : <p className="empty-state">{isDoctor ? 'No connected patients yet.' : 'No connected doctors yet.'}</p>}
      </>;
    }}</Resource>
  </section>;
}

function Connection({ user, connection, close }) {
  const endpoint = `/api/care/connections/${connection.id}/shares`;
  const resource = useResource(endpoint);
  const [selected, setSelected] = useState(null);
  const [composing, setComposing] = useState(false);
  const isPatient = user.role === 'patient';
  const name = isPatient ? connection.doctorName : connection.patientName;
  function closeThread() {
    setSelected(null);
    resource.refresh();
  }
  if (selected) return <Thread key={selected} id={selected} close={closeThread} />;
  return <section className="card">
    <button className="secondary back" onClick={close}><ArrowLeft size={16} /> Connections</button>
    <div className="heading-row">
      <Heading icon={HeartHandshake} title={name}>{isPatient ? connection.specialty : 'Connected patient'} · Shared health updates</Heading>
      {isPatient && !composing && <button className="primary compact" onClick={() => setComposing(true)}><ClipboardPlus size={17} /> Share health update</button>}
      {!isPatient && <button className="secondary" onClick={resource.refresh}><RefreshCw size={15} /> Refresh</button>}
    </div>
    {composing && <ShareForm user={user} endpoint={endpoint} cancel={() => setComposing(false)} onSent={(id) => {
      setComposing(false);
      setSelected(id);
      resource.refresh();
    }} />}
    <Resource resource={resource}>{({ shares, trend }) => <>
      {!isPatient && trend.length > 0 && <div className="inset shared-trend">
        <h3>Shared severity trend</h3><p>Daily average from shared entries over the last 30 days (UTC).</p>
        <TrendChart days={dailyAverages(trend)} />
      </div>}
      {shares.length ? <ul className="connection-list">{shares.map((share) => (
      <li key={share.id} className="connection-row">
        <div><strong>{share.title}</strong><p className="small">{localTime(share.createdAt)} · {share.replyCount} {share.replyCount === 1 ? 'reply' : 'replies'}</p></div>
        <button className="secondary" onClick={() => setSelected(share.id)}>Read update <ArrowRight size={15} /></button>
      </li>
    ))}</ul> : <p className="empty-state">No health updates have been shared in this connection.</p>}
    </>}</Resource>
  </section>;
}

function ShareForm({ user, endpoint, cancel, onSent }) {
  const resource = useResource(`/api/patients/${user.id}/symptoms`);
  const [symptomIds, setSymptomIds] = useState([]);
  const action = useAction();
  return <form className="stack-form inset" onSubmit={(event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    action.run(() => send(endpoint, {
      title: fields.get('title'), note: fields.get('note'),
      includeHistory: fields.has('includeHistory'), symptomIds,
    }), ({ id }) => onSent(id));
  }}>
    <fieldset disabled={action.busy} className="stack-form">
      <label htmlFor="update-title">Update title</label>
      <input name="title" id="update-title" maxLength={120} required />
      <label htmlFor="update-note">Health note</label>
      <textarea name="note" id="update-note" maxLength={2000} rows={3} placeholder="Add context or a question for your doctor" />
      <h3>Choose symptom entries</h3>
      <Resource resource={resource}>{({ logs }) => logs.length ? <div className="symptom-picker">
        {[...logs].reverse().map((log) => <label className="checkbox-row" key={log.id}>
          <input type="checkbox" checked={symptomIds.includes(log.id)} disabled={symptomIds.length === 50 && !symptomIds.includes(log.id)}
            onChange={(event) => {
              const checked = event.target.checked;
              setSymptomIds((ids) => checked ? [...ids, log.id] : ids.filter((id) => id !== log.id));
            }} />
          <span>{log.description}<small>{log.severity} / 10 · {localTime(log.timestamp)}</small></span>
        </label>)}
      </div> : <p>No entries in your journal yet.</p>}</Resource>
      {user.medicalHistory && <label className="checkbox-row"><input type="checkbox" name="includeHistory" /> Include saved medical history</label>}
      <div className="row-actions"><button className="primary compact">Send update</button><button type="button" className="secondary" onClick={cancel}>Cancel</button></div>
    </fieldset>
    <Feedback message={action.message} />
  </form>;
}

function Thread({ id, close }) {
  const endpoint = `/api/care/shares/${id}`;
  const resource = useResource(endpoint);
  const [body, setBody] = useState('');
  const action = useAction();
  return <section className="card">
    <div className="heading-row">
      <button className="secondary back" onClick={close}><ArrowLeft size={16} /> Health updates</button>
      <button className="secondary" onClick={resource.refresh}><RefreshCw size={15} /> Refresh</button>
    </div>
    <Resource resource={resource}>{({ share, symptoms, replies }) => <>
      <Heading icon={ClipboardPlus} title={share.title}>{share.patientName} to {share.doctorName} · {localTime(share.createdAt)}</Heading>
      {share.note && <div className="inset"><h3>Health note</h3><p className="readable-text">{share.note}</p></div>}
      {share.medicalHistory && <div className="inset"><h3>Shared medical history</h3><p className="readable-text">{share.medicalHistory}</p></div>}
      {symptoms.length > 0 && <div className="table-wrap thread-table"><table>
        <caption>Shared symptoms</caption>
        <thead><tr><th scope="col">Symptom</th><th scope="col">Severity</th><th scope="col">Logged at</th></tr></thead>
        <tbody>{symptoms.map((log) => <tr key={log.id}><td>{log.description}</td><td>{log.severity} / 10</td><td>{localTime(log.timestamp)}</td></tr>)}</tbody>
      </table></div>}
      <Heading icon={MessageSquare} title="Conversation" />
      {replies.length ? <ol className="connection-list">{replies.map((reply) => <li key={reply.id} className="inset reply">
        <strong>{reply.name}</strong> <span className="small muted">· {reply.role} · {localTime(reply.createdAt)}</span>
        <p className="readable-text">{reply.body}</p>
      </li>)}</ol> : <p className="empty-state">No replies yet.</p>}
      <form className="stack-form" onSubmit={(event) => {
        event.preventDefault();
        action.run(() => send(`${endpoint}/replies`, { body }), () => { setBody(''); resource.refresh(); });
      }}>
        <label htmlFor="reply-body">Write a reply</label>
        <textarea id="reply-body" rows={3} maxLength={2000} required value={body} disabled={action.busy} onChange={(event) => setBody(event.target.value)} />
        <button className="primary compact" disabled={action.busy}>Send reply</button>
        <Feedback message={action.message} />
      </form>
    </>}</Resource>
  </section>;
}
