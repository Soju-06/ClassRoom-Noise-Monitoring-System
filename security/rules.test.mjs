import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { ref, get, set } from 'firebase/database';

const rules = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('Classroom access policy', async t => {
  // Never use production services or ambient credentials.
  const env = await initializeTestEnvironment({
    projectId: 'demo-classroom',
    database: { host: '127.0.0.1', port: 9000, rules: rules('database.rules.json') },
    firestore: { host: '127.0.0.1', port: 8080, rules: rules('firestore.rules') },
  });
  t.after(() => env.cleanup());
  await env.clearFirestore();
  await env.clearDatabase();
  function client(ctx) {
    const db = ctx.database();
    const fs = ctx.firestore();
    return {
      field: (key = '') => ref(db, 'classroom_status/S6_CS_B' + key),
      record: path => doc(fs, path),
    };
  }
  const role = (classroomRole, classroomRoom = 'S6_CS_B') => client(
    env.authenticatedContext(classroomRole + classroomRoom, { classroomRole, classroomRoom }));
  const teacher = role('Teacher'), admin = role('SuperAdmin'), hod = role('HOD');
  const device = role('Device'), other = role('Device', 'other');
  const guest = client(env.unauthenticatedContext());
  const unknown = client(env.authenticatedContext('unassigned'));
  const settings = 'system_settings/config';
  for (const u of [guest, unknown, device, other, teacher, admin, hod]) {
    await assertFails(getDoc(u.record('users/legacy')));
    await assertFails(setDoc(u.record('users/self'), { role: 'SuperAdmin' }));
    await assertFails(getDoc(u.record('other/secret')));
  }
  for (const u of [guest, unknown, device, other]) {
    await assertFails(get(u.field()));
    await assertFails(getDoc(u.record(settings)));
    await assertFails(setDoc(u.record(settings), {alert2_thresh: 60}));
  }
  await assertFails(set(other.field('/decibels'), 80));
  await assertSucceeds(set(device.field('/decibels'), 80));
  await assertSucceeds(set(device.field('/isUnlocked'), true));
  await assertSucceeds(set(device.field('/isTeacherPresent'), false));
  for (const invalid of [0, 101, 42.5, null, '60']) {
    await assertFails(set(device.field('/decibels'), invalid));
  }
  await assertFails(set(device.field('/isUnlocked'), 1));
  await assertFails(set(device.field('/extra'), true));
  for (const u of [guest, unknown, teacher, hod, admin]) {
    await assertFails(set(u.field('/decibels'), 80));
  }
  for (const u of [teacher, admin, hod]) {
    await assertSucceeds(get(u.field()));
    await assertSucceeds(getDoc(u.record(settings)));
  }
  await assertSucceeds(setDoc(admin.record(settings), {alert2_thresh: 65}));
  await assertFails(setDoc(admin.record(settings), {alert2_thresh: 200}));
  await assertFails(setDoc(admin.record(settings), {extra: true}));
  await assertFails(setDoc(teacher.record(settings), {alert2_thresh: 65}));
  await assertFails(setDoc(hod.record(settings), {alert2_thresh: 65}));
  const member = {name: 'Example', code: 'EX'};
  await assertSucceeds(setDoc(hod.record('faculty/sample'), member));
  await assertFails(deleteDoc(teacher.record('faculty/sample')));
  await assertSucceeds(deleteDoc(hod.record('faculty/sample')));
  await assertSucceeds(setDoc(teacher.record('timetable/Mon'), {periods: []}));
  await assertFails(setDoc(admin.record('timetable/Mon'), {periods: []}));
  const alert = {room: 'S6 CS B', level: 80, timestamp: serverTimestamp()};
  await assertSucceeds(setDoc(teacher.record('management_alerts/a'), alert));
  await assertFails(setDoc(teacher.record('management_alerts/a'), alert));
  await assertFails(setDoc(device.record('management_alerts/b'), alert));
  await assertFails(setDoc(hod.record('management_alerts/c'), {...alert, level: 200}));
});
