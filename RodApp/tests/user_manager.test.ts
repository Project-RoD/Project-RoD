import { beforeEach, expect, jest, test } from '@jest/globals';

// Stands in for the phone's storage, a bit slow like the real one
const ID = 'rod_user_id_v1';
const mockPhone = { saved: {} as Record<string, string>, cannotRead: false, cannotSave: false };

jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => {
    await new Promise((done) => setTimeout(done, 5));
    if (mockPhone.cannotRead) throw new Error('Cannot read');
    return mockPhone.saved[key] ?? null;
  },
  setItemAsync: async (key: string, value: string) => {
    await new Promise((done) => setTimeout(done, 5));
    if (mockPhone.cannotSave) throw new Error('Cannot save');
    mockPhone.saved[key] = value;
  },
  deleteItemAsync: async (key: string) => { delete mockPhone.saved[key]; },
}));

let mockNextId = 1;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${mockNextId++}` }));

// Loads the code from scratch, like opening the app again
function openApp(): typeof import('../utils/user_manager') {
  jest.resetModules();
  return require('../utils/user_manager');
}

beforeEach(() => {
  Object.assign(mockPhone, { saved: {}, cannotRead: false, cannotSave: false });
});

// Given a phone that has never used RoD
// When two parts of the app ask for the ID at the same time
// Then both get the same ID, and it is the one that was saved
test('two calls at once get the same ID', async () => {
  const app = openApp();

  const [first, second] = await Promise.all([app.getOrCreateUserId(), app.getOrCreateUserId()]);

  expect(first.id).toBe(second.id);
  expect(mockPhone.saved[ID]).toBe(first.id);
});

// Given someone who already uses RoD
// When they open the app
// Then they keep their ID, and don't count as new
test('a returning user keeps their ID', async () => {
  mockPhone.saved = { [ID]: 'existing-id' };

  expect(await openApp().getOrCreateUserId()).toEqual({ id: 'existing-id', isNew: false });
});

// Given a new user who closes the app before picking a level
// When they open it again
// Then they still count as new, so the app asks again
test('a user is new until they pick a level', async () => {
  const first = await openApp().getOrCreateUserId();
  const second = await openApp().getOrCreateUserId();

  expect(first.isNew).toBe(true);
  expect(second).toEqual({ id: first.id, isNew: true });
});

// Given a new user
// When they pick a level
// Then they never count as new again, and keep their ID
test('a user who picked a level is not new', async () => {
  const app = openApp();
  const { id } = await app.getOrCreateUserId();

  await app.levelIsChosen();

  expect(await app.getOrCreateUserId()).toEqual({ id, isNew: false });
  expect(await openApp().getOrCreateUserId()).toEqual({ id, isNew: false });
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

  expect(mockPhone.saved[ID]).toBe(user.id);
});
