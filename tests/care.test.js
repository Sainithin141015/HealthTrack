import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { openDatabase } from '../server/db.js';
import { createApp } from '../server/app.js';

test('only the connected recipients see selected health records and can reply', async () => {
  const db = openDatabase(':memory:');
  const server = createApp(db).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}/api`;
    const password = 'fictional-password';
    async function call(path, { cookie, body, method, status = 200 } = {}) {
      const headers = {};
      if (cookie) headers.cookie = cookie;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetch(url + path, {
        method: method ?? (body === undefined ? 'GET' : 'POST'),
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = await response.json();
      assert.equal(response.status, status, `${path}: ${JSON.stringify(data)}`);
      return { ...data, cookie: response.headers.get('set-cookie')?.split(';')[0] ?? cookie };
    }

    async function register(name, role) {
      return call('/auth/register', {
        body: { name, role, email: `${name.toLowerCase()}@example.test`, password, specialty: 'Family medicine' },
        status: 201,
      });
    }
    const patient = await register('Morgan', 'patient');
    const otherPatient = await register('River', 'patient');
    const doctor = await register('Avery', 'doctor');
    const stranger = await register('Taylor', 'doctor');

    const patientJournal = `/patients/${patient.user.id}/symptoms`;
    await call(patientJournal, { status: 401 });
    await call(patientJournal, { cookie: doctor.cookie, status: 403 });
    await call(patientJournal, { cookie: otherPatient.cookie, status: 403 });
    await call('/symptoms', { cookie: otherPatient.cookie, body: { patientId: patient.user.id, description: 'Spoofed', severity: 4 }, status: 403 });
    const addLog = (cookie, description) => call('/symptoms', { cookie, body: { description, severity: 4 }, status: 201 });
    const { log: shared } = await addLog(patient.cookie, 'Shared headache');
    await addLog(patient.cookie, 'Private symptom');
    const { log: unrelated } = await addLog(otherPatient.cookie, 'Other patient symptom');

    await call('/care/medical-history', { cookie: patient.cookie, body: { medicalHistory: 'Fictional past surgery' }, method: 'PUT' });
    const { doctors } = await call('/care/doctors', { cookie: patient.cookie });
    assert.deepEqual(doctors.map(({ name }) => name), ['Avery', 'Taylor']);
    assert.ok(doctors.every((entry) => !('email' in entry) && !('medicalHistory' in entry)));
    const requestConnection = (doctorId, status = 201) => call('/care/connections', { cookie: patient.cookie, body: { doctorId }, status });
    const { connection } = await requestConnection(doctor.user.id);
    await requestConnection(doctor.user.id, 409);
    const rejected = await requestConnection(stranger.user.id);
    const connectionPath = `/care/connections/${connection.id}`;
    const sharesPath = `${connectionPath}/shares`;
    const decision = (cookie, path, status, httpStatus = 200) => call(path, { cookie, body: { status }, method: 'PUT', status: httpStatus });
    await decision(stranger.cookie, connectionPath, 'accepted', 404);
    await decision(patient.cookie, connectionPath, 'accepted', 403);
    await decision(stranger.cookie, `/care/connections/${rejected.connection.id}`, 'declined');

    const update = { title: 'Weekly update', note: 'Question for my doctor', includeHistory: true, symptomIds: [shared.id] };
    await call(sharesPath, { cookie: patient.cookie, body: update, status: 404 });
    await decision(doctor.cookie, connectionPath, 'accepted');
    await call(patientJournal, { cookie: doctor.cookie, status: 403 });
    await call(sharesPath, { cookie: patient.cookie, body: { ...update, symptomIds: [unrelated.id] }, status: 404 });
    await call(`/care/connections/${rejected.connection.id}/shares`, { cookie: patient.cookie, body: update, status: 404 });
    const { id } = await call(sharesPath, { cookie: patient.cookie, body: update, status: 201 });
    await call(sharesPath, { cookie: patient.cookie, body: update, status: 201 });
    await call('/care/medical-history', { cookie: patient.cookie, body: { medicalHistory: 'New private detail' }, method: 'PUT' });

    const { trend } = await call(sharesPath, { cookie: doctor.cookie });
    assert.deepEqual(trend.map((entry) => entry.id), [shared.id]);
    const thread = `/care/shares/${id}`;
    const record = await call(thread, { cookie: doctor.cookie });
    assert.equal(record.share.medicalHistory, 'Fictional past surgery');
    assert.deepEqual(record.symptoms.map(({ description }) => description), ['Shared headache']);
    await call(thread, { cookie: stranger.cookie, status: 404 });
    await call(thread, { cookie: otherPatient.cookie, status: 404 });
    await call(`${thread}/replies`, { cookie: stranger.cookie, body: { body: 'Unauthorized reply' }, status: 404 });
    await call(`${thread}/replies`, { cookie: doctor.cookie, body: { body: 'Please track how long it lasts.' }, status: 201 });
    const { replies } = await call(`${thread}/replies`, { cookie: patient.cookie, body: { body: 'I can do that.' }, status: 201 });
    assert.deepEqual(replies.map(({ role }) => role), ['doctor', 'patient']);
    assert.equal((await call(thread, { cookie: patient.cookie })).replies[0].body, 'Please track how long it lasts.');

    await call('/auth/login', { body: { role: 'doctor', email: 'morgan@example.test', password }, status: 401 });
    await call('/auth/logout', { cookie: patient.cookie, body: {} });
    await call(patientJournal, { cookie: patient.cookie, status: 401 });
    const signedIn = await call('/auth/login', { body: { role: 'patient', email: 'morgan@example.test', password } });
    assert.equal((await call(patientJournal, { cookie: signedIn.cookie })).logs.length, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  }
});
