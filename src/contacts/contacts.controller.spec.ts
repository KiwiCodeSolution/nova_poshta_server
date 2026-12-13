import { ContactsController } from './contacts.controller';

describe('ContactsController', () => {
  const service = { createContact: jest.fn(), getAllContacts: jest.fn() };
  const controller = new ContactsController(service as any);

  it('створюється', () => {
    expect(controller).toBeDefined();
  });
});
