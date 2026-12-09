import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, ClipboardList, HeartPulse, LogOut, ShieldCheck, Stethoscope, UserRound, Users } from 'lucide-react';
import { Journal } from './journal.jsx';
import { CareInbox, Directory, Feedback, PatientProfile, Resource, useAction, useResource } from './care.jsx';
import { send } from './api.js';
import './style.css';

function Header({ children }) {
  return <header><div className="header-inner">
    <a className="brand" href="/"><span className="brand-icon"><HeartPulse size={23} /></span>HealthTrack</a>
    {children}
  </div></header>;
}

function SignIn({ onSignIn, openDemo }) {
  const [role, setRole] = useState('patient');
  const [register, setRegister] = useState(false);
  const action = useAction();
  const roleLabel = role === 'patient' ? 'patient' : 'doctor';
  return <>
    <Header>{openDemo && <button className="secondary" onClick={openDemo}>Open demo journal <ArrowRight size={15} /></button>}</Header>
    <main className="entry-layout">
      <section className="welcome">
        <span className="welcome-icon"><HeartPulse size={34} /></span>
        <h1>Your symptoms.<br />Your care team.</h1>
        <p>Keep a record of how you feel, share updates with your doctor, and keep the conversation in one place.</p>
        <div className="welcome-details">
          <span><ClipboardList /> Track symptoms and severity over time</span>
          <span><Users /> Connect with your care team</span>
          <span><ShieldCheck /> Choose which records to share</span>
        </div>
      </section>
      <section className="card auth-card">
        <div className="role-switch" aria-label="Account role">
          <button type="button" aria-pressed={role === 'patient'} disabled={action.busy} onClick={() => { setRole('patient'); action.setMessage(null); }}><UserRound size={17} /> Patient</button>
          <button type="button" aria-pressed={role === 'doctor'} disabled={action.busy} onClick={() => { setRole('doctor'); action.setMessage(null); }}><Stethoscope size={17} /> Doctor</button>
        </div>
        <h2>{register ? 'Create a' : 'Sign in as a'} {roleLabel}{register && ' account'}</h2>
        <form className="stack-form" onSubmit={(event) => {
          event.preventDefault();
          const fields = Object.fromEntries(new FormData(event.currentTarget));
          action.run(() => send(`/api/auth/${register ? 'register' : 'login'}`, { ...fields, role }), ({ user }) => onSignIn(user));
        }}>
          <fieldset disabled={action.busy} className="stack-form">
            {register && <label>Full name<input name="name" autoComplete="name" minLength={2} maxLength={100} required /></label>}
            <label>Email<input name="email" type="email" autoComplete="username" maxLength={254} required /></label>
            <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={10} maxLength={128} required /></label>
            {register && <p className="small">Use at least 10 characters.</p>}
            {register && role === 'doctor' && <>
              <label>Specialty<input name="specialty" minLength={2} maxLength={100} required /></label>
              <label>Clinic or workplace<input name="workplace" maxLength={120} /></label>
              <label>Professional bio<textarea name="bio" rows={2} maxLength={1000} /></label>
            </>}
            <button className="primary">{action.busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
          </fieldset>
          <Feedback message={action.message} />
        </form>
        <button className="text-button" disabled={action.busy} onClick={() => { setRegister(!register); action.setMessage(null); }}>
          {register ? 'Already have an account? Sign in' : 'New to HealthTrack? Create an account'}
        </button>
      </section>
    </main>
  </>;
}

function demoJournalId() {
  const id = new URLSearchParams(window.location.search).get('demo');
  return id && /^[a-zA-Z0-9_-]{1,64}$/.test(id) ? id : null;
}

function Demo({ exit }) {
  const [patientId, setPatientId] = useState(() => demoJournalId() ?? 'demo');
  const [input, setInput] = useState(patientId);
  const [message, setMessage] = useState('');
  return <>
    <Header><button className="secondary" onClick={exit}>Back to sign in</button></Header>
    <main>
      <div className="intro demo-intro">
        <div><h1>Symptom journal</h1><p>Explore the journal with fictional entries.</p></div>
        <form className="patient-form" onSubmit={(event) => {
          event.preventDefault();
          const selected = input.trim();
          if (!/^[a-zA-Z0-9_-]{1,64}$/.test(selected)) return;
          window.history.replaceState(null, '', `?demo=${encodeURIComponent(selected)}`);
          setPatientId(selected);
          setInput(selected);
          setMessage(selected === patientId ? `You’re already viewing ${selected}.` : `Opened journal ${selected}.`);
        }}>
          <label htmlFor="patient"><UserRound size={16} /><span>Patient ID</span></label>
          <input id="patient" value={input} onChange={(event) => { setInput(event.target.value); setMessage(''); }}
            pattern={String.raw`[a-zA-Z0-9_\-]{1,64}`} maxLength={64} required />
          <button className="secondary" type="submit" aria-label="Open patient journal" title="Open patient journal"><ArrowRight size={17} /></button>
        </form>
        <p className="active-patient" role="status">{message || `Viewing demo journal ${patientId}.`}</p>
      </div>
      <Journal key={patientId} patientId={patientId} />
    </main>
  </>;
}

function Dashboard({ user, updateUser }) {
  const isDoctor = user.role === 'doctor';
  const [tab, setTab] = useState(isDoctor ? 'Patients' : 'Symptom journal');
  const action = useAction();
  const tabs = isDoctor ? ['Patients'] : ['Symptom journal', 'Find a doctor', 'Care team', 'Health profile'];
  return <>
    <Header><div className="account-actions">
      <span><UserRound size={16} /> <strong>{user.name}</strong></span>
      <button className="secondary" disabled={action.busy} onClick={() => action.run(() => send('/api/auth/logout'), () => updateUser(null))}>
        <LogOut size={15} /> Sign out
      </button>
    </div></Header>
    <main>
      <div className="intro">
        <p className="dashboard-role">{isDoctor ? 'Doctor dashboard' : 'Patient dashboard'}</p>
        <h1>{tab}</h1>
        <p>{isDoctor ? 'Manage patient connections and review the updates they share.' : 'Track your symptoms, manage your health profile, and stay in touch with your care team.'}</p>
      </div>
      <Feedback message={action.message} />
      {!isDoctor && <nav className="dashboard-nav" aria-label="Patient dashboard">
        {tabs.map((label) => <button key={label} type="button" aria-current={tab === label ? 'page' : undefined} onClick={() => setTab(label)}>{label}</button>)}
      </nav>}
      {tab === 'Symptom journal' && <Journal patientId={user.id} />}
      {tab === 'Find a doctor' && <Directory />}
      {(tab === 'Care team' || tab === 'Patients') && <CareInbox user={user} />}
      {tab === 'Health profile' && <PatientProfile user={user} updateUser={updateUser} />}
    </main>
  </>;
}

function Session({ session }) {
  const [user, setUser] = useState(session.user);
  const [demo, setDemo] = useState(() => session.allowDemo && Boolean(demoJournalId()));
  function toggleDemo(value) {
    window.history.replaceState(null, '', value ? '?demo=demo' : '/');
    setDemo(value);
  }
  if (user) return <Dashboard key={user.id} user={user} updateUser={setUser} />;
  if (demo) return <Demo exit={() => toggleDemo(false)} />;
  return <SignIn onSignIn={setUser} openDemo={session.allowDemo ? () => toggleDemo(true) : null} />;
}

function App() {
  const resource = useResource('/api/auth/session');
  if (!resource.data) return <><Header /><main><Resource resource={resource}>{() => null}</Resource></main></>;
  return <Session session={resource.data} />;
}

createRoot(document.getElementById('root')).render(<App />);
