// End-to-end check of a running API with the demo data loaded
// (pnpm db:seed --demo; set DEMO_ADMIN_PASSWORD here too if it was set
// there). It adds a test memorial, booking and archive.
// Usage: node scripts/smoke.mjs [http://localhost:4000/api]
import { createRequire } from 'node:module';

const sharp = createRequire(import.meta.url)('sharp');
const BASE = process.argv[2] ?? 'http://localhost:4000/api';
const ORIGIN = new URL(BASE).origin;
let failures = 0;

class Client {
  constructor(name) {
    this.name = name;
    this.cookie = '';
  }
  async req(method, path, body, { csrf = true, raw = false, headers = {} } = {}) {
    const h = { ...headers };
    if (this.cookie) h.cookie = this.cookie;
    if (csrf) h['x-requested-with'] = 'fetch';
    let payload;
    if (body !== undefined && !(body instanceof Buffer)) {
      h['content-type'] = 'application/json';
      payload = JSON.stringify(body);
    } else payload = body;
    const res = await fetch(path.startsWith('http') ? path : BASE + path, { method, headers: h, body: payload });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    const text = raw ? null : await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return { status: res.status, json, res };
  }
}

function check(label, cond, detail) {
  if (cond) console.log(`  ok   ${label}`);
  else {
    failures++;
    console.log(`  FAIL ${label}`, detail === undefined ? '' : JSON.stringify(detail).slice(0, 600));
  }
}

const anon = new Client('anon');
const family = new Client('family');
const admin = new Client('admin');

console.log('Places');
for (const [q, expect] of [
  ['jafna', 'Jaffna'],
  ['madras', 'Chennai'],
  ['யாழ்ப்பாணம்', 'Jaffna'],
  ['london, canada', 'London'],
  ['valvetti', 'Valvettithurai'],
  ['tanjore', 'Thanjavur'],
  ['toronto', 'Toronto'],
  ['zurich', 'Zürich'],
  ['kochi', 'Kochi'],
]) {
  const r = await anon.req('GET', `/places?q=${encodeURIComponent(q)}`);
  check(`"${q}" → ${expect}`, r.status === 200 && r.json.places[0]?.name === expect, r.json?.places?.slice(0, 3).map((p) => p.label));
}
const jaffna = (await anon.req('GET', '/places?q=jaffna')).json.places[0];
const toronto = (await anon.req('GET', '/places?q=toronto')).json.places[0];
check('Toronto is in Canada', toronto.countryCode === 'CA', toronto);

console.log('Memorials (public)');
const recent = await anon.req('GET', '/memorials');
check('recent memorials listed', recent.status === 200 && recent.json.memorials.length >= 12, recent.json);
const sivapalanCard = (await anon.req('GET', '/memorials/search?q=sivapalan')).json.memorials[0];
check('card has death place', sivapalanCard?.deathPlace?.name === 'Toronto', sivapalanCard);
for (const [q, expect] of [
  ['sivapalan', 'Kanagaratnam Sivapalan'],
  ['shivapalan', 'Kanagaratnam Sivapalan'],
  ['thangama', 'Thangamma Rasiah'],
  ['arulampalam', 'Ponnambalam Arulampalam'],
  ['சிவபாலன்', 'Kanagaratnam Sivapalan'],
]) {
  const r = await anon.req('GET', `/memorials/search?q=${encodeURIComponent(q)}`);
  check(`search "${q}" → ${expect}`, r.status === 200 && r.json.memorials[0]?.fullName === expect, r.json?.memorials?.slice(0, 3).map((m) => m.fullName));
}
const memorial = await anon.req('GET', `/memorials/${sivapalanCard.slug}`);
const m = memorial.json;
check('memorial page loads', memorial.status === 200 && m.fullName === 'Kanagaratnam Sivapalan', m);
check('journey has 7 stops', m.journey?.length === 7, m.journey?.map((s) => `${s.kind}:${s.place.name}`));
check('death time hidden from public', m.deathTime === null, m.deathTime);
check('cause of death not shown publicly', m.causeOfDeath === null, m.causeOfDeath);
check('remembrance available', m.remembrance?.available === true && m.remembrance.upcoming.length > 0, m.remembrance);
check('archive is heritage', m.archive?.tier === 'heritage', m.archive);
check('tributes counted', m.tributes.counts.lamp >= 23, m.tributes.counts);
check('is marked as sample', m.isSample === true, m.isSample);
console.log('    next thivasam:', JSON.stringify(m.remembrance.nextAnniversary));
const kandasamy = (await anon.req('GET', '/memorials/search?q=kandasamy')).json.memorials[0];
const kv = (await anon.req('GET', `/memorials/${kandasamy.slug}`)).json;
check('private cause hidden', kv.causeOfDeath === null, kv.causeOfDeath);
const annammah = (await anon.req('GET', '/memorials/search?q=annammah')).json.memorials[0];
const av = (await anon.req('GET', `/memorials/${annammah.slug}`)).json;
check('gregorian rule gives death anniversaries', av.remembrance.rule.calendar === 'gregorian' && av.remembrance.upcoming[0]?.kind === 'death_anniversary', av.remembrance.upcoming?.[0]);
check('gregorian anniversary on 15 August', av.remembrance.upcoming[0]?.date?.endsWith('-08-15'), av.remembrance.upcoming?.[0]);
const missing = await anon.req('GET', '/memorials/no-such-person-1900');
check('unknown memorial is 404', missing.status === 404, missing.json);

console.log('Map');
const map = await anon.req('GET', '/map/summary');
check('map summary', map.status === 200 && map.json.places?.features?.length > 0 && map.json.countries?.length > 0, map.json);
console.log('    countries:', map.json.countries?.map((c) => `${c.countryCode}:${c.count ?? c.n}`).join(' '));
const mapPlace = map.json.places.features[0];
const placeId = mapPlace.properties?.id ?? mapPlace.id;
const inPlace = await anon.req('GET', `/map/places/${placeId}`);
check('memorials in a place', inPlace.status === 200, inPlace.json);

console.log('Thithi calculator');
const calc = await anon.req('GET', `/remembrance/calculate?date=2019-09-25&time=14:30&placeId=${jaffna.id}`);
check('calculate works', calc.status === 200 && calc.json.death?.thithi === 27, calc.json);
console.log('    death:', JSON.stringify(calc.json.death).slice(0, 400));
console.log('    next:', JSON.stringify(calc.json.upcoming?.slice(0, 2)));
const future = await anon.req('GET', `/remembrance/calculate?date=2030-01-01&placeId=${jaffna.id}`);
check('future date rejected', future.status === 400, future.json);
const ancestor = await anon.req('GET', '/remembrance/ancestor-days');
check('ancestor days', ancestor.status === 200 && ancestor.json.days.length >= 3, ancestor.json);
console.log('    ', ancestor.json.days.map((o) => `${o.name} ${o.date}`).join('; '));

console.log('Accounts and CSRF');
const noCsrf = await anon.req('POST', '/auth/login', { email: 'family@example.com', password: 'amara-family-demo' }, { csrf: false });
check('POST without X-Requested-With is refused', noCsrf.status === 403, noCsrf.json);
const badLogin = await anon.req('POST', '/auth/login', { email: 'family@example.com', password: 'wrong-password' });
check('wrong password refused', badLogin.status === 401, badLogin.json);
const login = await family.req('POST', '/auth/login', { email: 'family@example.com', password: 'amara-family-demo' });
check('family signs in', login.status === 200 || login.status === 201, login.json);
const me = await family.req('GET', '/auth/me');
check('me', me.json?.user?.email === 'family@example.com', me.json);
const adminLogin = await admin.req('POST', '/auth/login', { email: 'admin@example.com', password: process.env.DEMO_ADMIN_PASSWORD || 'amara-admin-demo' });
check('admin signs in', adminLogin.status < 300, adminLogin.json);
const mine = await family.req('GET', '/memorials/mine');
check('family sees their memorials', mine.json?.memorials?.length >= 18, mine.json?.memorials?.length);
const fullView = await family.req('GET', `/memorials/${kandasamy.slug}`);
check('owner sees private cause', fullView.json.causeOfDeath?.category === 'heart_disease', fullView.json.causeOfDeath);

const email = `smoke-${Date.now()}@example.com`;
const fresh = new Client('fresh');
const signup = await fresh.req('POST', '/auth/signup', { email, password: 'a-good-long-password', displayName: 'Smoke Test' });
check('sign up', signup.status < 300, signup.json);
const short = await new Client('x').req('POST', '/auth/signup', { email: `x${email}`, password: 'short', displayName: 'X' });
check('short password refused', short.status === 400, short.json);

console.log('Create and edit a memorial');
const create = await fresh.req('POST', '/memorials', {
  fullName: 'Test Person Smoke',
  gender: 'male',
  birthDate: '1950-01-02',
  deathDate: '2024-03-05',
  deathTime: '05:10',
  birthPlaceId: jaffna.id,
  deathPlaceId: toronto.id,
  bio: 'Smoke test memorial.',
  causeOfDeath: { category: 'cancer', detail: 'Private detail', visibility: 'private', consent: true },
});
check('memorial created', create.status < 300 && create.json?.slug, create.json);
const created = create.json;
const badDates = await fresh.req('POST', '/memorials', { fullName: 'Bad Dates', birthDate: '2000', deathDate: '1990' });
check('birth after death refused', badDates.status === 400, badDates.json);
const noSuchDay = await fresh.req('POST', '/memorials', { fullName: 'No Such Day', deathDate: '2021-02-29' });
check('a date that does not exist is refused', noSuchDay.status === 400 && String(noSuchDay.json?.message).includes('deathDate'), noSuchDay.json);
const patch = await fresh.req('PATCH', `/memorials/${created.id}`, { deathTime: '23:50' });
check('memorial updated', patch.status < 300, patch.json);
const notMine = await family.req('PATCH', `/memorials/${created.id}`, { bio: 'hijack' });
check('other users cannot edit', notMine.status === 403, notMine.json);
const ev = await fresh.req('POST', `/memorials/${created.id}/life-events`, { kind: 'migrated', title: 'Moved to Canada', placeId: toronto.id, year: 1990 });
check('life event added', ev.status < 300, ev.json);
const rule = await fresh.req('PUT', `/memorials/${created.id}/remembrance-rule`, { calendar: 'tamil_solar', thithiAt: 'sunrise', whenTwice: 'first', ritesPlaceId: toronto.id });
check('remembrance rule changed', rule.status < 300, rule.json);
const manage = await fresh.req('GET', `/memorials/${created.id}/manage`);
check('manage view', manage.status === 200, manage.json);
const view = (await fresh.req('GET', `/memorials/${created.slug}`)).json;
check('owner view has death time', view.deathTime === '23:50', view.deathTime);
check('rule saved', view.remembrance.rule.thithiAt === 'sunrise' && view.remembrance.rule.whenTwice === 'first', view.remembrance.rule);
const confirm = await fresh.req('POST', `/memorials/${created.id}/remembrance-dates/3/confirm`, { familyDate: null });
check('confirm a date', confirm.status < 300, confirm.json);
const exp = await fresh.req('GET', `/memorials/${created.id}/export`);
check('export', exp.status === 200 && exp.json.format === 'amara-memorial-export', exp.json?.format);

console.log('Photos');
const png = await sharp({ create: { width: 1200, height: 900, channels: 3, background: { r: 122, g: 31, b: 43 } } }).jpeg().toBuffer();
const up = await fresh.req('POST', `/memorials/${created.id}/photos/uploads`, { contentType: 'image/jpeg', bytes: png.length, caption: 'Test photo' });
check('upload requested', up.status < 300 && up.json?.upload?.url, up.json);
if (up.json?.upload?.url) {
  const put = await fresh.req('PUT', up.json.upload.url.startsWith('http') ? up.json.upload.url : `${ORIGIN}${up.json.upload.url}`, png, {
    headers: { 'content-type': 'image/jpeg' },
  });
  check('file uploaded', put.status < 300, put.json);
  const done = await fresh.req('POST', `/photos/${up.json.mediaId}/complete`, { setAsPortrait: true });
  check('photo processed', done.status < 300 && done.json?.thumbUrl, done.json);
  if (done.json?.thumbUrl) {
    const img = await fetch(done.json.thumbUrl.startsWith('http') ? done.json.thumbUrl : `${ORIGIN}${done.json.thumbUrl}`);
    check('thumbnail served', img.status === 200 && img.headers.get('content-type')?.includes('webp'), img.status);
  }
  const card = (await anon.req('GET', `/memorials/search?q=test person smoke`)).json.memorials[0];
  check('portrait on card', Boolean(card?.portraitUrl), card);
  const up2 = await fresh.req('POST', `/memorials/${created.id}/photos/uploads`, { contentType: 'image/jpeg', bytes: png.length });
  await fresh.req('PUT', up2.json.upload.url.startsWith('http') ? up2.json.upload.url : `${ORIGIN}${up2.json.upload.url}`, png, { headers: { 'content-type': 'image/jpeg' } });
  await fresh.req('POST', `/photos/${up2.json.mediaId}/complete`, {});
  const before = (await fresh.req('GET', `/memorials/${created.slug}`)).json;
  check('first photo stays the portrait', before.portrait?.id === up.json.mediaId, before.portrait?.id);
  const portrait = await fresh.req('PATCH', `/photos/${up2.json.mediaId}`, { isPortrait: true });
  const after = (await fresh.req('GET', `/memorials/${created.slug}`)).json;
  check('another photo made the portrait', portrait.status < 300 && after.portrait?.id === up2.json.mediaId, after.portrait?.id);
  // Where uploads pass through the API (disk and Netlify Blobs), browsers may send a photo in parts.
  const up3 = await fresh.req('POST', `/memorials/${created.id}/photos/uploads`, { contentType: 'image/jpeg', bytes: png.length });
  if (up3.json?.upload?.url?.includes('/storage/upload/')) {
    const target = up3.json.upload.url.startsWith('http') ? up3.json.upload.url : `${ORIGIN}${up3.json.upload.url}`;
    const size = Math.ceil(png.length / 3);
    let sent = true;
    for (let part = 0; part < 3; part++) {
      const r = await fresh.req('PUT', `${target}?part=${part}&parts=3`, png.subarray(part * size, (part + 1) * size), { headers: { 'content-type': 'image/jpeg' } });
      sent &&= r.status < 300;
    }
    const done3 = await fresh.req('POST', `/photos/${up3.json.mediaId}/complete`, {});
    check('photo sent in parts', sent && done3.status < 300 && done3.json?.width === 1200, done3.json);
  }
}
const traversal = await fetch(`${BASE}/storage/files/originals/x`);
check('originals not public', traversal.status === 404 || traversal.status === 403, traversal.status);

console.log('Tributes');
const lamp = await anon.req('POST', `/memorials/${created.id}/tributes`, { kind: 'lamp', authorName: 'Visitor' });
check('anonymous lamp published', lamp.json?.status === 'published', lamp.json);
const msg = await anon.req('POST', `/memorials/${created.id}/tributes`, { kind: 'message', authorName: 'Visitor', body: 'Rest in peace' });
check('anonymous message waits', msg.json?.status === 'pending', msg.json);
const approve = await fresh.req('POST', `/tributes/${msg.json.id}/approve`);
check('owner approves', approve.json?.status === 'published', approve.json);
const report = await anon.req('POST', '/reports', { targetType: 'tribute', targetId: msg.json.id, reason: 'Testing reports' });
check('report filed', report.status < 300, report.json);

console.log('Reminders');
const sub = await anon.req('POST', `/memorials/${created.id}/reminders`, { email: `remind-${email}`, name: 'Cousin' });
check('subscribe', sub.json?.status === 'confirmation_sent', sub.json);
const outbox = await admin.req('GET', '/admin/outbox');
const confirmMail = outbox.json?.emails?.find((e) => e.to === `remind-${email}`);
check('confirmation email in outbox', Boolean(confirmMail), outbox.json?.emails?.slice(0, 2));
const token = confirmMail?.text?.match(/token=([A-Za-z0-9_-]+)/)?.[1];
const conf = await anon.req('POST', '/reminders/confirm', { token });
check('reminder confirmed', conf.status < 300, conf.json);
const oneClick = await anon.req('POST', `/reminders/one-click-unsubscribe?token=${token}`, Buffer.from('List-Unsubscribe=One-Click'), {
  csrf: false,
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
});
check('one-click unsubscribe from a mail app', oneClick.status === 200, oneClick.json);
const badClick = await anon.req('POST', '/reminders/one-click-unsubscribe?token=not-a-real-token-123', undefined, { csrf: false });
check('unknown unsubscribe token refused', badClick.status === 404, badClick.json);
const famReminders = await family.req('GET', '/reminders/mine');
check('family reminders listed', famReminders.json?.reminders?.length >= 2, famReminders.json);
const thangamma = (await anon.req('GET', '/memorials/search?q=thangamma')).json.memorials[0];
const tv = (await anon.req('GET', `/memorials/${thangamma.slug}`)).json;
const next = tv.remembrance.upcoming[0].date;
const d30 = new Date(Date.parse(next) - 30 * 86400000).toISOString().slice(0, 10);
const run = await admin.req('POST', '/admin/reminders/run', { today: d30 });
check(`reminder run on ${d30}`, run.status < 300 && run.json?.remembrance >= 1, run.json);
const again = await admin.req('POST', '/admin/reminders/run', { today: d30 });
check('second run sends nothing again', again.json?.remembrance === 0, again.json);
const out2 = await admin.req('GET', '/admin/outbox');
const reminderMail = out2.json.emails.find((e) => e.kind.startsWith('reminder.') && e.kind !== 'reminder.confirm');
check('remembrance email written', Boolean(reminderMail), out2.json.emails.slice(0, 3).map((e) => [e.kind, e.subject]));
console.log('    subject:', reminderMail?.subject);
const notAdmin = await family.req('POST', '/admin/reminders/run', {});
check('members cannot run admin tasks', notAdmin.status === 403, notAdmin.json);

console.log('Poojas and payments');
const pk = await anon.req('GET', '/poojas/packages');
check('packages', pk.json?.packages?.length === 5, pk.json);
const tm = await anon.req('GET', '/poojas/temples');
check('temples', tm.json?.temples?.length === 11, tm.json?.temples?.length);
const booking = await fresh.req('POST', '/poojas/bookings', {
  personId: created.id,
  packageCode: 'archanai',
  templeChoice: 'family_temple',
  familyTempleName: 'Pillaiyar Kovil',
  familyTempleTown: 'Jaffna',
  requestedDate: '2027-01-15',
  currency: 'CAD',
  sankalpam: { deceasedName: 'Test Person Smoke' },
  contactName: 'Smoke Test',
  contactEmail: email,
});
check('booking created', booking.status < 300 && booking.json?.checkoutUrl, booking.json);
const orderId = booking.json?.checkoutUrl?.match(/order=([0-9a-f-]+)/)?.[1];
const order = await fresh.req('GET', `/payments/orders/${orderId}`);
check('order summary', order.json?.status === 'pending', order.json);
const pay = await fresh.req('POST', `/payments/orders/${orderId}/demo-complete`);
check('demo payment', pay.status < 300, pay.json);
const b = await fresh.req('GET', `/poojas/bookings/${booking.json.reference}`);
check('booking paid', b.json?.status === 'paid', b.json);
check('booking names the memorial', b.json?.memorial?.id === created.id, b.json?.memorial);
const otherBooking = await family.req('GET', `/poojas/bookings/${booking.json.reference}`);
check('others cannot see booking', otherBooking.status === 404 || otherBooking.status === 403, otherBooking.status);
const adminBookings = await admin.req('GET', '/admin/bookings');
check('admin sees bookings', adminBookings.json?.bookings?.length >= 3, adminBookings.json?.bookings?.length);
const setStatus = await admin.req('PATCH', `/admin/bookings/${b.json.id}`, { status: 'confirmed', adminNote: 'Booked' });
check('admin confirms booking', setStatus.json?.status === 'confirmed', setStatus.json);

console.log('Archive');
const plans = await anon.req('GET', '/archive/plans');
check('plans', plans.json?.plans?.length === 2, plans.json);
const buy = await fresh.req('POST', '/archive/purchase', { personId: created.id, tier: 'family', currency: 'USD' });
check('archive checkout', buy.status < 300 && buy.json?.checkoutUrl, buy.json);
await fresh.req('POST', `/payments/orders/${buy.json.orderId}/demo-complete`);
const status = await anon.req('GET', `/archive/memorials/${created.id}`);
check('archived for 100 years', status.json?.endsOn?.startsWith(String(new Date().getUTCFullYear() + 100)), status.json);
const twice = await fresh.req('POST', '/archive/purchase', { personId: created.id, tier: 'heritage', currency: 'USD' });
check('cannot archive twice', twice.status === 400, twice.json);
const mineAfter = (await fresh.req('GET', '/memorials/mine')).json.memorials;
check('my memorials show the archive', mineAfter.find((x) => x.id === created.id)?.archivedUntil === status.json?.endsOn, mineAfter);

console.log('Admin');
const overview = await admin.req('GET', '/admin/overview');
check('overview', overview.status === 200, overview.json);
console.log('   ', JSON.stringify(overview.json));
const pending = await admin.req('GET', '/admin/tributes/pending');
check('pending tributes', pending.status === 200 && pending.json.tributes.length >= 1, pending.json);
const reports = await admin.req('GET', '/admin/reports');
check('reports', reports.status === 200 && reports.json.reports?.length >= 1, reports.json);
const orders = await admin.req('GET', '/admin/orders');
check('orders', orders.status === 200 && orders.json.orders.length >= 4, orders.json?.orders?.length);
const logout = await fresh.req('POST', '/auth/logout');
check('logout', logout.status < 300, logout.json);
const meAfter = await fresh.req('GET', '/auth/me');
check('signed out', meAfter.json?.user === null, meAfter.json);

console.log(failures === 0 ? '\nAll checks passed' : `\n${failures} checks failed`);
process.exit(failures === 0 ? 0 : 1);
