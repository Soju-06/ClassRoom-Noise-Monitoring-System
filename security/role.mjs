// Run on a trusted admin workstation with Application Default Credentials.
// Never place admin credentials in Flutter, in firmware or in this repository.
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const [projectId, uid, role, ...extra] = process.argv.slice(2);
const roles = new Set(['Teacher', 'HOD', 'SuperAdmin', 'Device', 'Remove']);
if (!projectId || !uid || !roles.has(role) || extra.length) {
  console.error('Usage: node security/role.mjs PROJECT_ID AUTH_UID Teacher|HOD|SuperAdmin|Device|Remove');
  process.exit(2);
}
const auth = getAuth(initializeApp({projectId}));
const user = await auth.getUser(uid);
const claims = {...user.customClaims};
delete claims.classroomRole;
delete claims.classroomRoom;
if (role !== 'Remove') claims.classroomRole = role;
if (role === 'Device') claims.classroomRoom = 'S6_CS_B';
await auth.setCustomUserClaims(uid, claims);
await auth.revokeRefreshTokens(uid);
console.log('Claims updated. Sign in again or restart the device. Previously issued ID tokens can remain valid until expiry.');
