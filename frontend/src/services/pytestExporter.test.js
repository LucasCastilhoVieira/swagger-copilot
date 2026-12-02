import { exportPytest, toPython } from './pytestExporter';

test('literais Python', () => {
  expect(toPython({ a: null, b: true, c: [1] })).toContain('"a": None');
  expect(toPython({ b: true })).toContain('True');
});

test('flow with login and protected route', () => {
  const code = exportPytest(
    [
      { index: 0, status: 200, command: { method: 'POST', path: '/login', headers: {}, body: { user: 'a' } } },
      {
        index: 1,
        status: 200,
        command: { method: 'GET', path: '/users/{{0.user.id}}', headers: { Authorization: 'Bearer {{0.access_token}}' }, body: null },
      },
      { index: 2, status: 0, command: { method: 'GET', path: '/falhou', headers: {}, body: null } },
    ],
    'http://localhost:8001'
  );
  expect(code).toContain('BASE_URL = "http://localhost:8001"');
  expect(code).toContain('r0 = client.request("POST", "/login"');
  expect(code).toContain(`f"/users/{r0.json()['user']['id']}"`);
  expect(code).toContain(`f"Bearer {r0.json()['access_token']}"`);
  expect(code).not.toContain('/falhou');
});

test('no executed steps produces no code', () => {
  expect(exportPytest([], 'http://x')).toBe('');
});
