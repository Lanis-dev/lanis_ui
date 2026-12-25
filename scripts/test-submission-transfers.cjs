const assert = require('node:assert/strict');
const loadTestApi = require('./load-test-api.cjs');
const test = require('node:test');
const axios = require('axios');

// Exercise the real courses API methods through Axios' config merging and body
// transformation, with an adapter that captures requests instead of sending them.
function captureClient(data = { success: true, files: [] }) {
  const requests = [];
  const apiClient = axios.create({
    timeout: 30000,
    headers: { 'Content-Type': 'application/json' },
    adapter: async config => {
      requests.push(config);
      return { data, status: 200, statusText: 'OK', headers: {}, config };
    },
  });
  return { api: loadTestApi(apiClient).coursesAPI, requests };
}

const detail = { course_id: '42', entry_id: '7', upload_id: '9' };

test('submission uploads preserve multipart bytes without the ordinary request deadline', async () => {
  const { api, requests } = captureClient();
  const controller = new AbortController();
  await api.uploadSubmissionFiles('test-token', detail,
    [new File(['original file bytes'], 'Prüfung.pdf', { type: 'application/pdf' })], controller.signal);
  const request = requests[0];
  assert.equal(request.url, '/meinunterricht/submissions/upload');
  assert.equal(request.timeout, 0);
  assert.equal(request.signal, controller.signal);
  assert.equal(request.headers.get('X-Session-Token'), 'test-token');
  assert(request.data instanceof FormData);
  for (const [key, value] of Object.entries(detail)) assert.equal(request.data.get(key), value);
  const uploaded = request.data.getAll('files');
  assert.equal(uploaded.length, 1);
  assert.equal(uploaded[0].name, 'Prüfung.pdf');
  assert.equal(await uploaded[0].text(), 'original file bytes');
  await api.getSubmissions('test-token');
  assert.equal(requests[1].timeout, 30000, 'Ordinary reads keep their existing deadline');
});

test('submission uploads remain cancellable before sending a request', async () => {
  const { api, requests } = captureClient();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(api.uploadSubmissionFiles('test-token', detail,
    [new File(['pdf'], 'work.pdf')], controller.signal), error => axios.isCancel(error));
  assert.equal(requests.length, 0);
});


test('submission downloads preserve blob data without the ordinary request deadline', async () => {
  const blob = new Blob(['downloaded file bytes'], { type: 'application/pdf' });
  const { api, requests } = captureClient(blob);
  const controller = new AbortController();
  const result = await api.downloadSubmissionFile('test-token', 'file/ref?value=1', controller.signal);
  const request = requests[0];
  assert.equal(request.url, '/meinunterricht/submissions/file/file%2Fref%3Fvalue%3D1');
  assert.equal(request.timeout, 0);
  assert.equal(request.signal, controller.signal);
  assert.equal(request.responseType, 'blob');
  assert.equal(request.headers.get('X-Session-Token'), 'test-token');
  assert.equal(result, blob);
});

test('submission downloads remain cancellable before sending a request', async () => {
  const { api, requests } = captureClient();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(api.downloadSubmissionFile('test-token', 'ref', controller.signal),
    error => axios.isCancel(error));
  assert.equal(requests.length, 0);
});

test('submission deletion uses the session token without collecting a password', async () => {
  const { api, requests } = captureClient({ success: true, code: '1' });
  const controller = new AbortController();
  const result = await api.deleteSubmissionFile('test-token', detail, '123', controller.signal);
  const request = requests[0];
  assert.equal(request.method, 'delete');
  assert.equal(request.url, '/meinunterricht/submissions/file');
  assert.equal(request.headers.get('X-Session-Token'), 'test-token');
  assert.equal(request.signal, controller.signal);
  assert(request.data instanceof FormData);
  for (const [key, value] of Object.entries(detail)) assert.equal(request.data.get(key), value);
  assert.equal(request.data.get('file_index'), '123');
  assert.equal(request.data.has('password'), false);
  assert.equal(result.success, true);
});
