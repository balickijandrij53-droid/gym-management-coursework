import { beforeAll, beforeEach, afterAll, test, expect } from '@jest/globals';
import request from 'supertest';
import 'dotenv/config';

if (!process.env.TEST_DATABASE_URL || process.env.TEST_DATABASE_URL === process.env.DATABASE_URL || !new URL(process.env.TEST_DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('A separate TEST_DATABASE_URL ending in _test is required');
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const { db } = await import('../../src/database.js');
const { app } = await import('../../src/app.js');
let type, cls;
beforeAll(async()=>{await db.$connect();});
beforeEach(async()=>{
  await db.$executeRawUnsafe('TRUNCATE customers, membership_types, memberships, instructors, classes, enrollments, payments, rooms, equipment, room_equipment RESTART IDENTITY CASCADE');
  type=await db.membershipType.create({data:{name:'Monthly',durationDays:30,price:1200}});
  const instructor=await db.instructor.create({data:{firstName:'Test',lastName:'Trainer',specialty:'Yoga'}});
  const room=await db.room.create({data:{name:'Studio',capacity:1}});
  cls=await db.gymClass.create({data:{name:'Yoga',capacity:1,durationMins:60,startsAt:new Date(Date.now()+86400000),instructorId:instructor.id,roomId:room.id}});
});
afterAll(async()=>{await db.$disconnect();});
const register=(email='test@example.com',extra={})=>request(app).post('/customers').send({firstName:'Test',lastName:'Client',email,membershipTypeId:type.id,method:'card',...extra});
test('registration creates customer, membership and payment',async()=>{
  const r=await register();expect(r.status).toBe(201);
  expect(r.body.memberships[0].payments[0].amount).toBe('1200');
});
test('duplicate email leaves no extra membership or payment',async()=>{
  await register();expect((await register()).status).toBe(409);
  expect(await db.membership.count()).toBe(1);expect(await db.payment.count()).toBe(1);
});
test('invalid reference and input',async()=>{
  expect((await register('test@example.com',{membershipTypeId:999})).status).toBe(404);
  expect((await register('bad')).status).toBe(400);
  expect(await db.customer.count()).toBe(0);
});
test('transaction rolls back after a later insert fails',async()=>{
  await db.$executeRawUnsafe("ALTER TABLE payments ADD CONSTRAINT test_reject_payment CHECK (amount < 0) NOT VALID");
  try {expect((await register()).status).toBe(500);expect(await db.customer.count()).toBe(0);expect(await db.membership.count()).toBe(0);}
  finally {await db.$executeRawUnsafe('ALTER TABLE payments DROP CONSTRAINT test_reject_payment');}
});
test('optimistic version conflict and invalid transition',async()=>{
  const r=await register();const id=r.body.memberships[0].id;
  expect((await request(app).patch('/memberships/'+id).send({status:'frozen',version:1})).status).toBe(200);
  expect((await request(app).patch('/memberships/'+id).send({status:'active',version:1})).status).toBe(409);
  expect((await request(app).patch('/memberships/'+id).send({status:'frozen',version:2})).status).toBe(409);
});
test('concurrent bookings cannot exceed capacity',async()=>{
  const a=await register('a@example.com'),b=await register('b@example.com');
  const results=await Promise.all([a,b].map(r=>request(app).post('/classes/'+cls.id+'/enrollments').send({customerId:r.body.id})));
  expect(results.map(r=>r.status).sort()).toEqual([201,409]);
  expect(await db.enrollment.count()).toBe(1);
});
test('soft deletion cancels related records and hides customer; hard deletion removes cancelled enrollment',async()=>{
  const r=await register();const id=r.body.id;
  const e=await request(app).post('/classes/'+cls.id+'/enrollments').send({customerId:id});
  expect((await request(app).delete('/enrollments/'+e.body.id)).status).toBe(409);
  expect((await request(app).delete('/customers/'+id)).status).toBe(200);
  expect((await request(app).get('/customers')).body).toEqual([]);
  expect((await request(app).delete('/enrollments/'+e.body.id)).status).toBe(200);
  expect(await db.payment.count()).toBe(1);
});
test('filtered customer list and class schedule',async()=>{
  await register();await register('second@example.com');
  expect((await request(app).get('/customers?membershipTypeId='+type.id+'&limit=1')).body).toHaveLength(1);
  expect((await request(app).get('/classes')).body[0].id).toBe(cls.id);
});
test('analytical reports return expected totals and ranking',async()=>{
  const r=await register();
  await request(app).post('/classes/'+cls.id+'/enrollments').send({customerId:r.body.id});
  const revenue=await request(app).get('/analytics/revenue');
  expect(revenue.status).toBe(200);expect(revenue.body[0].revenue).toBe('1200');
  expect((await request(app).get('/analytics/revenue?minimum=1201')).body).toEqual([]);
  const popular=await request(app).get('/analytics/popular-classes');
  expect(popular.body[0]).toMatchObject({bookings:1,rank:1});
  expect((await request(app).get('/analytics/customer-spending')).body[0]).toMatchObject({spent:'1200',segment:'Basic'});
});
