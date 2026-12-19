// Security test matrix documenting Dirty Dozen rejection assertions for firestore.rules.
// Matches scenarios specified in security_spec.md.

export interface DirtyDozenScenario {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenTests: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Unauthenticated user writing to portfolio_meta',
    collectionPath: '/portfolio_meta/main',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 2,
    name: 'Unverified email spoofing admin account',
    collectionPath: '/projects/proj-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 3,
    name: 'Ghost field injection on project document',
    collectionPath: '/projects/proj-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 4,
    name: 'Invalid path ID poisoning attempt',
    collectionPath: '/projects/invalid$id',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 5,
    name: 'Contact message created with read=true',
    collectionPath: '/contact_messages/msg-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 6,
    name: 'Contact message created with forged createdAt timestamp',
    collectionPath: '/contact_messages/msg-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 7,
    name: 'Non-admin attempting to list contact messages (PII leak)',
    collectionPath: '/contact_messages',
    operation: 'list',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 8,
    name: 'Non-admin attempting self-promotion in /admins',
    collectionPath: '/admins/user-123',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 9,
    name: 'Mutation attempting to overwrite immutable createdAt',
    collectionPath: '/projects/proj-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 10,
    name: 'Oversized contact message > 4000 characters',
    collectionPath: '/contact_messages/msg-2',
    operation: 'create',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 11,
    name: 'Non-admin marking contact message as read',
    collectionPath: '/contact_messages/msg-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED'
  },
  {
    id: 12,
    name: 'Unauthenticated read of private /portfolio_config/admin',
    collectionPath: '/portfolio_config/admin',
    operation: 'get',
    expected: 'PERMISSION_DENIED'
  }
];
