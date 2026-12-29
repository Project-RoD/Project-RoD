import { beforeEach, expect, jest, test } from '@jest/globals';

// Stands in for the phone's storage, a bit slow like the real one
const mockPhone = { savedId: null as string | null, cannotRead: false, cannotSave: false };

jest.mock('expo-secure-store', () => ({
  getItemAsync: async () => {
    await new Promise((done) => setTimeout(done, 5));
    if (mockPhone.cannotRead) throw new Error('Cannot read');
    return mockPhone.savedId;
  },
  setItemAsync: async (_key: string, id: string) => {
    await new Promise((done) => setTimeout(done, 5));
    if (mockPhone.cannotSave) throw new Error('Cannot save');
    mockPhone.savedId = id;
  },
}));

let mockNextId = 1;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${mockNextId++}` }));

// Loads the code from scratch, like opening the app again
function openApp(): typeof import('../utils/user_manager') {
  jest.resetModules();
  return require('../utils/user_manager');
}

beforeEach(() => {
  Object.assign(mockPhone, { savedId: null, cannotRead: false, cannotSave: false });
});

// Given a phone that has never used RoD
// When two parts of the app ask for the ID at the same time
// Then both get the same ID, and it is the one that was saved
test('two calls at once get the same ID', async () => {
  const app = openApp();

  const [first, second] = await Promise.all([app.getOrCreateUserId(), app.getOrCreateUserId()]);

  expect(first.id).toBe(second.id);
  expect(mockPhone.savedId).toBe(first.id);
});

// Given someone who already uses RoD
// When they open the app
// Then they keep their ID, and don't count as new
test('a returning user keeps their ID', async () => {
  mockPhone.savedId = 'existing-id';

  expect(await openApp().getOrCreateUserId()).toEqual({ id: 'existing-id', isNew: false });
});

// Given a new user
// When they open the app for the first and the second time
// Then they only count as new the first time
test('a user is only new the first time', async () => {
  const first = await openApp().getOrCreateUserId();
  const second = await openApp().getOrCreateUserId();

  expect(first.isNew).toBe(true);
  expect(second).toEqual({ id: first.id, isNew: false });
});

// Given a phone that can't read or save the ID
// When the app asks for it
// Then it gets an error, never an ID that others could share
test.each(['cannotRead', 'cannotSave'] as const)('no made-up ID when the phone %s', async (problem) => {
  mockPhone[problem] = true;

  await expect(openApp().getOrCreateUserId()).rejects.toThrow();
});

// Given the ID couldn't be saved
// When the phone works again and the user taps "Try again"
// Then they get an ID, and it is saved
test('trying again works', async () => {
  const app = openApp();
  mockPhone.cannotSave = true;
  await expect(app.getOrCreateUserId()).rejects.toThrow();

  mockPhone.cannotSave = false;
  const user = await app.getOrCreateUserId();

  expect(mockPhone.savedId).toBe(user.id);
});
