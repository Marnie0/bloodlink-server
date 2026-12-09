// End-to-end API tests: the real Express app, a real (in-memory) MongoDB replica set,
// and a fake Cloudinary, so nothing outside this machine is touched.
//
//   npm test
//
// The tests run in order and share data: each block builds on the one before it,
// following the life of a blood request from signup to a recorded donation.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

// ------------------------------------------------------------------ setup

process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "test";

// Fake Cloudinary: every upload "succeeds" and returns a fixed https URL
const cloudinary = require("cloudinary").v2;
let uploads = 0;
cloudinary.uploader.upload_stream = (options, done) => ({
  end() {
    uploads += 1;
    done(null, {
      secure_url: `https://res.cloudinary.com/test/${options.folder}/file${uploads}`,
      public_id: `${options.folder}/file${uploads}`,
      resource_type: "image",
      format: "pdf",
    });
  },
});
cloudinary.uploader.destroy = async () => ({ result: "ok" });
cloudinary.utils.private_download_url = (id) =>
  `https://res.cloudinary.com/test/signed/${id}`;

const PDF = Buffer.from("%PDF-1.4\n% test paper\n");
const TEXT = Buffer.from("this is not a document");
const DAY = 24 * 3600 * 1000;

let mongo;
let server;
let base;
let jwt;
let User;
let Hospital;
let Request;
let Donation;

before(async () => {
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  process.env.MONGO_URL = mongo.getUri("bloodlink_test");
  jwt = require("jsonwebtoken");
  User = require("../models/user.model");
  Hospital = require("../models/hospital.model");
  Request = require("../models/request.model");
  Donation = require("../models/donation.model");
  const app = require("../app");
  await require("../config/db.config")();
  await Promise.all([
    User.init(),
    Hospital.init(),
    Request.init(),
    Donation.init(),
  ]);
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await require("mongoose").disconnect();
  await mongo.stop();
});

// One call to the API. `token` logs in as that user, `json` sends JSON, `form` sends multipart.
async function api(method, path, { token, json, form } = {}) {
  const headers = {};
  let body;
  if (token) headers.cookie = `token=${token}`;
  if (json !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(json);
  }
  if (form) {
    body = new FormData();
    for (const [key, value] of Object.entries(form)) {
      if (Buffer.isBuffer(value))
        body.append(
          key,
          new Blob([value], { type: "application/pdf" }),
          "paper.pdf",
        );
      else if (value && value.text !== undefined)
        body.append(
          key,
          new Blob([value.text], { type: value.type }),
          value.name,
        );
      else body.append(key, String(value));
    }
  }
  const res = await fetch(base + path, { method, headers, body });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, body: data, headers: res.headers };
}

// Users are created straight in the database and get a signed cookie token,
// so the login rate limit (10 per 15 minutes) is not hit by setup work.
let phoneSeq = 0;
async function makeUser(name, roles, extra = {}) {
  phoneSeq += 1;
  const user = await User.create({
    name,
    email: `user${phoneSeq}@test.example`,
    phone: `0100${String(phoneSeq).padStart(7, "0")}`,
    password: "not-used-in-tests",
    roles,
    governorate: "القاهرة",
    area: "مدينة نصر",
    location: { type: "Point", coordinates: [31.34, 30.06] },
    termsAcceptedAt: new Date(),
    ...extra,
  });
  return {
    user,
    token: jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET),
  };
}

const s = {}; // shared state between tests

// ------------------------------------------------------------------ 1. basics

test("TC-01 health check answers on /", async () => {
  const r = await api("GET", "/");
  assert.equal(r.status, 200);
  assert.equal(r.body.message, "API RUN SUCCESSFULLY");
});

test("TC-02 unknown route gives 404 in the standard envelope", async () => {
  const r = await api("GET", "/api/nothing-here");
  assert.equal(r.status, 404);
  assert.deepEqual(Object.keys(r.body).sort(), ["data", "message", "status"]);
});

// ------------------------------------------------------------------ 2. signup and login

const signup = {
  name: "Test Donor",
  email: "donor.signup@test.example",
  phone: "01234567890",
  password: "password123",
  roles: ["donor"],
  bloodType: "O-",
  governorate: "القاهرة",
  area: "مدينة نصر",
  terms: true,
};

test("TC-03 register rejects a password shorter than 8 characters", async () => {
  const r = await api("POST", "/api/auth/register", {
    json: { ...signup, password: "short" },
  });
  assert.equal(r.status, 400);
});

test("TC-04 register rejects a donor without a blood type", async () => {
  const { bloodType, ...noType } = signup;
  const r = await api("POST", "/api/auth/register", { json: noType });
  assert.equal(r.status, 400);
});

test("TC-05 register rejects the hospital or admin role", async () => {
  const r = await api("POST", "/api/auth/register", {
    json: { ...signup, roles: ["admin"] },
  });
  assert.equal(r.status, 400);
});

test("TC-06 register creates an account with a member code and no password in the answer", async () => {
  const r = await api("POST", "/api/auth/register", { json: signup });
  assert.equal(r.status, 201);
  assert.match(r.body.data.user.memberCode, /^MB-\d{4}-\d{6}$/);
  assert.equal(r.body.data.user.password, undefined);
});

test("TC-07 register refuses a used email (409)", async () => {
  const r = await api("POST", "/api/auth/register", {
    json: { ...signup, phone: "01234567891" },
  });
  assert.equal(r.status, 409);
});

test("TC-08 login with a wrong password gives 401", async () => {
  const r = await api("POST", "/api/auth/login", {
    json: { email: signup.email, password: "wrong-password" },
  });
  assert.equal(r.status, 401);
});

test("TC-09 login sets an httpOnly cookie that /me accepts", async () => {
  const r = await api("POST", "/api/auth/login", {
    json: { email: signup.email, password: signup.password },
  });
  assert.equal(r.status, 200);
  const cookie = r.headers.get("set-cookie");
  assert.match(cookie, /token=/);
  assert.match(cookie, /HttpOnly/i);
  const token = cookie.match(/token=([^;]+)/)[1];
  const me = await api("GET", "/api/auth/me", { token });
  assert.equal(me.status, 200);
  assert.equal(me.body.data.user.email, signup.email);
});

test("TC-10 /me without a cookie gives 401", async () => {
  const r = await api("GET", "/api/auth/me");
  assert.equal(r.status, 401);
});

test("TC-11 a banned account is refused (403)", async () => {
  const { token } = await makeUser("Banned User", ["requester"], {
    status: "banned",
  });
  const r = await api("GET", "/api/auth/me", { token });
  assert.equal(r.status, 403);
});

test("TC-12 logout clears the cookie", async () => {
  const r = await api("POST", "/api/auth/logout");
  assert.equal(r.status, 200);
  assert.match(r.headers.get("set-cookie"), /token=;/);
});

// ------------------------------------------------------------------ 3. roles

test("setup: admin, partner hospital with staff, listed hospital, requester and donors", async () => {
  s.admin = await makeUser("Admin", ["admin"]);
  s.staff = await makeUser("Hospital Staff", ["hospital"]);
  s.partner = await Hospital.create({
    name: "Partner Hospital",
    governorate: "القاهرة",
    area: "مدينة نصر",
    address: "1 Test Street",
    ownerId: s.staff.user._id,
    status: "approved",
    contact: "Blood bank",
    email: "partner@test.example",
    phone: "01099999999",
    license: "MOH-TEST-1",
    documentUrl: "https://res.cloudinary.com/test/letter.pdf",
    location: { type: "Point", coordinates: [31.345, 30.062] },
  });
  s.listed = await Hospital.create({
    name: "Listed Hospital",
    governorate: "القاهرة",
    area: "شبرا",
    address: "2 Test Street",
    location: { type: "Point", coordinates: [31.249, 30.101] },
  });
  s.requester = await makeUser("Requester", ["requester"]);
  s.donorOpos = await makeUser("Donor O+", ["donor"], { bloodType: "O+" });
  s.donorOneg = await makeUser("Donor O-", ["donor"], { bloodType: "O-" });
  s.donorBpos = await makeUser("Donor B+", ["donor"], { bloodType: "B+" });
  s.both = await makeUser("Donor and requester", ["donor", "requester"], {
    bloodType: "A+",
  });
  assert.equal(
    s.partner.partner,
    true,
    "an approved hospital with an owner is a partner",
  );
  assert.equal(
    s.listed.partner,
    false,
    "a hospital without an owner is not a partner",
  );
});

test("TC-13 a requester cannot open the admin dashboard (403)", async () => {
  const r = await api("GET", "/api/dashboard/overview", {
    token: s.requester.token,
  });
  assert.equal(r.status, 403);
});

test("TC-14 a requester cannot open the hospital portal (403)", async () => {
  const r = await api("GET", "/api/hospital/today", {
    token: s.requester.token,
  });
  assert.equal(r.status, 403);
});

test("TC-15 a requester cannot open donor pages (403)", async () => {
  const r = await api("GET", "/api/donor/requests", {
    token: s.requester.token,
  });
  assert.equal(r.status, 403);
});

// ------------------------------------------------------------------ 4. a request at a partner hospital

const requestForm = (hospitalId, extra = {}) => ({
  hospitalId: hospitalId.toString(),
  patientName: "Test Patient",
  bloodType: "A+",
  units: 1,
  urgency: "urgent",
  neededBy: new Date(Date.now() + 2 * DAY).toISOString(),
  paper: PDF,
  ...extra,
});

test("TC-16 a request without a hospital paper is refused (400)", async () => {
  const { paper, ...noPaper } = requestForm(s.partner._id);
  const r = await api("POST", "/api/requests", {
    token: s.requester.token,
    form: noPaper,
  });
  assert.equal(r.status, 400);
});

test("TC-17 a request for more than 6 units is refused (400)", async () => {
  const r = await api("POST", "/api/requests", {
    token: s.requester.token,
    form: requestForm(s.partner._id, { units: 7 }),
  });
  assert.equal(r.status, 400);
});

test("TC-18 a paper that is not JPG, PNG or PDF is refused (400)", async () => {
  const form = requestForm(s.partner._id, {
    paper: { text: TEXT, type: "application/pdf", name: "fake.pdf" },
  });
  const r = await api("POST", "/api/requests", {
    token: s.requester.token,
    form,
  });
  assert.equal(r.status, 400);
});

test("TC-19 a valid request is created as pending with BL- and PP- numbers", async () => {
  const r = await api("POST", "/api/requests", {
    token: s.requester.token,
    form: requestForm(s.partner._id),
  });
  assert.equal(r.status, 201);
  assert.match(r.body.data.request.referenceCode, /^BL-\d{4}-\d{6}$/);
  assert.equal(r.body.data.request.status, "pending");
  assert.equal(r.body.data.hospital.partner, true);
  s.code = r.body.data.request.referenceCode;
  s.paperId = r.body.data.paper.id;
});

test("TC-20 public status lookup: bad code 400, unknown 404, known 200", async () => {
  assert.equal((await api("GET", "/api/requests/hello/status")).status, 400);
  assert.equal(
    (await api("GET", "/api/requests/BL-2000-000001/status")).status,
    404,
  );
  const r = await api("GET", `/api/requests/${s.code}/status`);
  assert.equal(r.status, 200);
  assert.equal(r.body.data.status, "pending");
});

test("TC-21 a pending request is not public and not shown to donors", async () => {
  const open = await api("GET", "/api/requests");
  assert.equal(
    open.body.data.some((x) => x.id === s.code),
    false,
  );
  const nearby = await api("GET", "/api/donor/requests", {
    token: s.donorOpos.token,
  });
  assert.equal(
    nearby.body.data.requests.some((x) => x.id === s.code),
    false,
  );
});

test("TC-22 the partner hospital sees the paper and confirms it: approved and verified", async () => {
  const list = await api("GET", "/api/hospital/papers", {
    token: s.staff.token,
  });
  assert.equal(list.status, 200);
  assert.ok(list.body.data.papers.some((p) => p.requestCode === s.code));
  const r = await api("PATCH", `/api/hospital/papers/${s.paperId}/confirm`, {
    token: s.staff.token,
    json: {},
  });
  assert.equal(r.status, 200);
  const request = await Request.findOne({ referenceCode: s.code });
  assert.equal(request.status, "approved");
  assert.equal(request.trust, "verified");
});

test("TC-23 confirming the same paper twice gives 409", async () => {
  const r = await api("PATCH", `/api/hospital/papers/${s.paperId}/confirm`, {
    token: s.staff.token,
    json: {},
  });
  assert.equal(r.status, 409);
});

test("TC-24 the requester is notified that the paper was confirmed", async () => {
  const r = await api("GET", "/api/notifications", {
    token: s.requester.token,
  });
  assert.equal(r.status, 200);
  assert.ok(r.body.data.unread >= 1);
});

test("TC-25 the approved request is public and counted in the stats", async () => {
  const open = await api("GET", "/api/requests?urgent=1");
  assert.ok(open.body.data.some((x) => x.id === s.code));
  const stats = await api("GET", "/api/stats/public");
  assert.equal(stats.body.data.activeRequests, 1);
  assert.equal(stats.body.data.partnerHospitals, 1);
});

// ------------------------------------------------------------------ 5. donors

test("TC-26 nearby requests: an O+ donor sees the A+ request, a B+ donor does not", async () => {
  const opos = await api("GET", "/api/donor/requests", {
    token: s.donorOpos.token,
  });
  assert.ok(opos.body.data.requests.some((x) => x.id === s.code));
  const bpos = await api("GET", "/api/donor/requests", {
    token: s.donorBpos.token,
  });
  assert.equal(
    bpos.body.data.requests.some((x) => x.id === s.code),
    false,
  );
});

test("TC-27 an incompatible donor cannot accept (400)", async () => {
  const request = await Request.findOne({ referenceCode: s.code });
  s.requestId = request._id.toString();
  const r = await api("POST", "/api/donations", {
    token: s.donorBpos.token,
    json: { requestId: s.requestId },
  });
  assert.equal(r.status, 400);
});

test("TC-28 a compatible donor accepts and gets an AP- appointment code", async () => {
  const r = await api("POST", "/api/donations", {
    token: s.donorOpos.token,
    json: { requestId: s.requestId },
  });
  assert.equal(r.status, 201);
  assert.match(r.body.data.code, /^AP-\d{4}-\d{6}$/);
  assert.equal(r.body.data.status, "pledged");
  s.donationId = r.body.data.id;
  s.appointment = r.body.data.code;
});

test("TC-29 accepting the same request twice gives 409", async () => {
  const r = await api("POST", "/api/donations", {
    token: s.donorOpos.token,
    json: { requestId: s.requestId },
  });
  assert.equal(r.status, 409);
});

test("TC-30 a full request refuses more donors (409)", async () => {
  const r = await api("POST", "/api/donations", {
    token: s.donorOneg.token,
    json: { requestId: s.requestId },
  });
  assert.equal(r.status, 409);
});

test("TC-31 the donor cancels, the unit is freed, another donor accepts", async () => {
  const cancel = await api("DELETE", `/api/donations/${s.donationId}`, {
    token: s.donorOpos.token,
  });
  assert.equal(cancel.status, 200);
  assert.equal((await Request.findById(s.requestId)).pledgedUnits, 0);
  const r = await api("POST", "/api/donations", {
    token: s.donorOneg.token,
    json: { requestId: s.requestId },
  });
  assert.equal(r.status, 201);
  s.appointment = r.body.data.code;
});

test("TC-32 only the request owner sees the donors and their phone numbers", async () => {
  const mine = await api("GET", `/api/requests/${s.code}/donations`, {
    token: s.requester.token,
  });
  assert.equal(mine.status, 200);
  assert.equal(mine.body.data.donations.length, 1);
  assert.match(mine.body.data.donations[0].donor.phone, /^01/);
  const other = await api("GET", `/api/requests/${s.code}/donations`, {
    token: s.donorBpos.token,
  });
  assert.equal(other.status, 403);
});

test("TC-33 before accepting, a donor sees no requester phone and no patient name", async () => {
  const r = await api("GET", `/api/requests/${s.code}`, {
    token: s.donorBpos.token,
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.requester.phone, null);
  assert.equal(r.body.data.patientName, undefined);
});

test("TC-34 a partner request cannot be self-confirmed (403)", async () => {
  const donation = await Donation.findOne({ code: s.appointment });
  const r = await api("PATCH", `/api/donations/${donation._id}`, {
    token: s.donorOneg.token,
    json: { outcome: "donated" },
  });
  assert.equal(r.status, 403);
});

// ------------------------------------------------------------------ 6. check-in at the hospital

test("TC-35 hospital check-in: a bad code 400, the right code 200", async () => {
  assert.equal(
    (
      await api("POST", "/api/hospital/checkins/scan", {
        token: s.staff.token,
        json: { code: "XYZ" },
      })
    ).status,
    400,
  );
  const r = await api("POST", "/api/hospital/checkins/scan", {
    token: s.staff.token,
    json: { code: s.appointment },
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.status, "pledged");
});

test("TC-36 recording 'donated' completes the request and makes the donor verified", async () => {
  const r = await api(
    "POST",
    `/api/hospital/checkins/${s.appointment}/outcome`,
    {
      token: s.staff.token,
      json: { outcome: "donated" },
    },
  );
  assert.equal(r.status, 200);
  assert.equal((await Request.findById(s.requestId)).status, "completed");
  const profile = await api("GET", "/api/donor/profile", {
    token: s.donorOneg.token,
  });
  assert.equal(profile.body.data.trust, "verified");
  const history = await api("GET", "/api/donor/history", {
    token: s.donorOneg.token,
  });
  assert.equal(history.body.data.donations.length, 1);
});

test("TC-37 an outcome cannot be recorded twice (409)", async () => {
  const r = await api(
    "POST",
    `/api/hospital/checkins/${s.appointment}/outcome`,
    {
      token: s.staff.token,
      json: { outcome: "donated" },
    },
  );
  assert.equal(r.status, 409);
});

// ------------------------------------------------------------------ 7. a request at a non-partner hospital

test("TC-38 admin approves a non-partner paper: the request becomes 'looks valid'", async () => {
  const created = await api("POST", "/api/requests", {
    token: s.both.token,
    form: requestForm(s.listed._id, { bloodType: "AB+", urgency: "normal" }),
  });
  assert.equal(created.status, 201);
  s.code2 = created.body.data.request.referenceCode;
  const short = await api(
    "PATCH",
    `/api/dashboard/papers/${created.body.data.paper.id}`,
    {
      token: s.admin.token,
      json: { status: "approved", reviewNote: "ok" },
    },
  );
  assert.equal(short.status, 400, "a review note needs at least 5 characters");
  const r = await api(
    "PATCH",
    `/api/dashboard/papers/${created.body.data.paper.id}`,
    {
      token: s.admin.token,
      json: { status: "approved", reviewNote: "Paper is clear and signed" },
    },
  );
  assert.equal(r.status, 200);
  const request = await Request.findOne({ referenceCode: s.code2 });
  assert.equal(request.status, "approved");
  assert.equal(request.trust, "looks_valid");
  s.requestId2 = request._id.toString();
});

test("TC-39 a user cannot accept their own request (403)", async () => {
  const r = await api("POST", "/api/donations", {
    token: s.both.token,
    json: { requestId: s.requestId2 },
  });
  assert.equal(r.status, 403);
});

test("TC-40 self-confirm: the donation closes only when both sides say 'donated'", async () => {
  const accept = await api("POST", "/api/donations", {
    token: s.donorOpos.token,
    json: { requestId: s.requestId2 },
  });
  assert.equal(accept.status, 201);
  const id = accept.body.data.id;
  const notAllowed = await api("PATCH", `/api/donations/${id}`, {
    token: s.donorOpos.token,
    json: { outcome: "no_show" },
  });
  assert.equal(notAllowed.status, 400, "a donor may only say 'donated'");
  const donor = await api("PATCH", `/api/donations/${id}`, {
    token: s.donorOpos.token,
    json: { outcome: "donated" },
  });
  assert.equal(donor.body.data.status, "pledged");
  const requester = await api("PATCH", `/api/donations/${id}`, {
    token: s.both.token,
    json: { outcome: "donated" },
  });
  assert.equal(requester.body.data.status, "donated");
  assert.equal(requester.body.data.confirmedBy, "self_confirmed");
});

// ------------------------------------------------------------------ 8. hospital application

test("TC-41 a hospital applies, cannot log in yet, the admin approves it, it becomes a partner", async () => {
  const r = await api("POST", "/api/hospitals/applications", {
    form: {
      hospitalName: "New Partner Hospital",
      licenseNumber: "MOH-NEW-77",
      contactName: "Dr. Test",
      email: "newpartner@test.example",
      phone: "01088888888",
      governorate: "الجيزة",
      address: "3 Test Street",
      password: "password123",
      terms: "true",
      document: PDF,
    },
  });
  assert.equal(r.status, 201);
  assert.match(r.body.data.id, /^HP-\d{4}$/);
  const login = await api("POST", "/api/auth/login", {
    json: { email: "newpartner@test.example", password: "password123" },
  });
  assert.equal(login.status, 403, "a pending hospital account cannot log in");
  const hospital = await Hospital.findOne({ referenceCode: r.body.data.id });
  const review = await api(
    "PATCH",
    `/api/dashboard/hospitals/${hospital._id}`,
    {
      token: s.admin.token,
      json: { status: "approved", note: "License checked" },
    },
  );
  assert.equal(review.status, 200);
  assert.equal((await Hospital.findById(hospital._id)).partner, true);
  assert.equal((await User.findById(hospital.ownerId)).status, "active");
});

// ------------------------------------------------------------------ 9. donor profile pieces

test("TC-42 availability must be a real boolean", async () => {
  const bad = await api("PATCH", "/api/donor/availability", {
    token: s.donorBpos.token,
    json: { available: "no" },
  });
  assert.equal(bad.status, 400);
  const ok = await api("PATCH", "/api/donor/availability", {
    token: s.donorBpos.token,
    json: { available: false },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.available, false);
});

test("TC-43 certificate upload: sent to a partner hospital; refused without consent at a non-partner", async () => {
  const ok = await api("POST", "/api/donor/certificate", {
    token: s.donorBpos.token,
    form: {
      hospitalId: s.partner._id,
      date: "2026-01-15",
      aiConsent: "true",
      file: PDF,
    },
  });
  assert.equal(ok.status, 201);
  assert.match(ok.body.data.referenceNumber, /^BC-\d{4}-\d{6}$/);
  assert.equal(ok.body.data.status, "pending_hospital");
  const noConsent = await api("POST", "/api/donor/certificate", {
    token: s.donorBpos.token,
    form: {
      hospitalId: s.listed._id,
      date: "2026-01-15",
      aiConsent: "false",
      file: PDF,
    },
  });
  assert.equal(noConsent.status, 400);
});

test("TC-44 a certificate date in the future is refused (400)", async () => {
  const r = await api("POST", "/api/donor/certificate", {
    token: s.donorBpos.token,
    form: {
      hospitalId: s.partner._id,
      date: "2099-01-01",
      aiConsent: "true",
      file: PDF,
    },
  });
  assert.equal(r.status, 400);
});

// ------------------------------------------------------------------ 10. notifications and admin lists

test("TC-45 notifications: mark all as read", async () => {
  const r = await api("PATCH", "/api/notifications/read-all", {
    token: s.requester.token,
  });
  assert.equal(r.status, 200);
  const after = await api("GET", "/api/notifications", {
    token: s.requester.token,
  });
  assert.equal(after.body.data.unread, 0);
});

test("TC-46 admin lists are paginated and validate their query", async () => {
  const r = await api("GET", "/api/dashboard/papers?page=1&limit=5", {
    token: s.admin.token,
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.pagination.limit, 5);
  const bad = await api("GET", "/api/dashboard/papers?status=maybe", {
    token: s.admin.token,
  });
  assert.equal(bad.status, 400);
});
