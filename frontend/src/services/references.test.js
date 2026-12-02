import { hasReferences, ReferenceResolutionError, resolveReferences } from './references';

const steps = [{ index: 0, data: { access_token: 'abc', user: { id: 7 }, items: [{ name: 'x' }] } }];

test('a single reference keeps the value type', () => {
  expect(resolveReferences({ id: '{{0.user.id}}' }, steps)).toEqual({ id: 7 });
});

test('an embedded reference becomes text', () => {
  expect(resolveReferences({ path: '/u/{{0.user.id}}', h: 'Bearer {{0.access_token}}' }, steps)).toEqual({
    path: '/u/7',
    h: 'Bearer abc',
  });
});

test('supports list indexes', () => {
  expect(resolveReferences('{{0.items[0].name}}', steps)).toBe('x');
});

test('a missing reference throws a clear error', () => {
  expect(() => resolveReferences('{{0.nope}}', steps)).toThrow(ReferenceResolutionError);
  expect(() => resolveReferences('{{3.a}}', steps)).toThrow(/Step 3/);
});

test('hasReferences', () => {
  expect(hasReferences({ a: ['{{0.x}}'] })).toBe(true);
  expect(hasReferences({ a: 1 })).toBe(false);
});
