import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

test('recruitment persists first-year eligibility and optional PDFs through creation, replacement and removal', { timeout: 15_000 }, async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'eduboost-recruitment-test-'));
  const reservation = net.createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  const storage = path.join(directory, 'store.json');
  const server = spawn(process.execPath, [fileURLToPath(new URL('../server/index.js', import.meta.url))], {
    cwd: directory,
    env: { ...process.env, PORT: String(port), STORAGE_FILE: storage, SUPABASE_URL: '',
      SUPABASE_SERVICE_ROLE_KEY: '', OPENAI_API_KEY: '', APP_PASSWORD: 'test-student', PROF_PASSWORD: 'test-professor' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) {
      server.kill();
      await once(server, 'exit');
    }
    await rm(directory, { recursive: true, force: true });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('exit', (code) => reject(new Error(`Test server exited: ${code}`)));
    server.stdout.on('data', (chunk) => { if (chunk.toString().includes('API server running')) resolve(); });
  });
  const request = (endpoint, method = 'GET', body, token) => fetch(`http://127.0.0.1:${port}${endpoint}`, {
    method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const login = await request('/api/auth/prof-login', 'POST', { password: 'test-professor' });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const studentLogin = await request('/api/auth/login', 'POST', { password: 'test-student' });
  const { token: studentToken } = await studentLogin.json();
  const pdfUrl = `data:application/pdf;base64,${Buffer.from('%PDF-1.4\n%%EOF').toString('base64')}`;
  const body = { title: 'Stage en communication', opportunityType: 'STAGE_REMUNERE', companyName: 'Test',
    description: 'Description du stage', applyBy: '2027-06-01', applyUrl: 'mailto:stages@example.com',
    candidateExperienceLevels: ['Étudiant(e)s de 1ère année de baccalauréat en communication'], pdfUrl, pdfName: 'stage.pdf' };

  assert.equal((await request('/api/recruitment', 'POST', body, studentToken)).status, 403);
  const created = await request('/api/recruitment', 'POST', body, token);
  assert.equal(created.status, 201);
  const { offer } = await created.json();
  assert.equal(offer.pdfUrl, pdfUrl);
  assert.equal(offer.pdfName, 'stage.pdf');
  assert.deepEqual(offer.candidateExperienceLevels, body.candidateExperienceLevels);
  const stored = JSON.parse(await readFile(storage, 'utf8'));
  assert.equal(JSON.parse(stored.notes.find((note) => note.id === offer.id).content).pdfUrl, pdfUrl);
  const listed = await (await request('/api/recruitment', 'GET', undefined, studentToken)).json();
  assert.equal(listed.offers.find((entry) => entry.id === offer.id).pdfName, 'stage.pdf');

  const replacement = { ...body, pdfUrl: `data:application/pdf;base64,${Buffer.from('%PDF-1.7\n%%EOF').toString('base64')}`, pdfName: 'nouveau.pdf' };
  const updated = await request(`/api/recruitment/${offer.id}`, 'PUT', replacement, token);
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).offer.pdfUrl, replacement.pdfUrl);
  const invalid = await request(`/api/recruitment/${offer.id}`, 'PUT', { ...body, pdfUrl: 'data:text/html;base64,SGVsbG8=' }, token);
  assert.equal(invalid.status, 400);
  const afterInvalid = await (await request('/api/recruitment', 'GET', undefined, studentToken)).json();
  assert.equal(afterInvalid.offers.find((entry) => entry.id === offer.id).pdfName, 'nouveau.pdf');
  const cleared = await request(`/api/recruitment/${offer.id}`, 'PUT', { ...body, pdfUrl: '', pdfName: '' }, token);
  assert.equal(cleared.status, 200);
  const clearedOffer = (await cleared.json()).offer;
  assert.equal(clearedOffer.pdfUrl, '');
  assert.equal(clearedOffer.pdfName, '');

  const withoutPdf = { ...body };
  delete withoutPdf.pdfUrl;
  delete withoutPdf.pdfName;
  const optional = await request('/api/recruitment', 'POST', withoutPdf, token);
  assert.equal(optional.status, 201);
  assert.equal((await optional.json()).offer.pdfUrl, '');
});
