import 'dotenv/config';
import { db } from '../src/database.js';
import { registerCustomer, bookClass } from '../src/services/gym.js';

async function seed() {
  const types = {};
  for (const [name,durationDays,price] of [['Місячний',30,1200],['Квартальний',90,3000],['Річний',365,10000],['Разовий',1,150]]) {
    types[name]=await db.membershipType.upsert({where:{name},update:{},create:{name,durationDays,price}});
  }
  const room=await db.room.upsert({where:{name:'Зал групових занять'},update:{},create:{name:'Зал групових занять',capacity:20}});
  const equipment=await db.equipment.upsert({where:{name:'Килимок'},update:{},create:{name:'Килимок'}});
  await db.roomDevice.upsert({where:{roomId_equipmentId:{roomId:room.id,equipmentId:equipment.id}},update:{},create:{roomId:room.id,equipmentId:equipment.id,quantity:20}});
  let trainer=await db.instructor.findFirst({where:{firstName:'Марія',lastName:'Іваненко'}});
  if(!trainer) trainer=await db.instructor.create({data:{firstName:'Марія',lastName:'Іваненко',specialty:'Йога'}});
  let cls=await db.gymClass.findFirst({where:{name:'Ранкова йога',instructorId:trainer.id,startsAt:{gt:new Date()}}});
  if(!cls) cls=await db.gymClass.create({data:{name:'Ранкова йога',instructorId:trainer.id,roomId:room.id,capacity:15,durationMins:60,startsAt:new Date(Date.now()+86400000)}});
  for(const [firstName,lastName,email,type] of [['Ірина','Бондар','iryna@example.com','Річний'],['Максим','Шевченко','maksym@example.com','Місячний'],['Олена','Коваль','olena@example.com','Квартальний']]){
    let customer=await db.customer.findUnique({where:{email}});
    if(!customer) customer=await registerCustomer({firstName,lastName,email,membershipTypeId:types[type].id,method:'card'});
    const existing=await db.enrollment.findUnique({where:{customerId_classId:{customerId:customer.id,classId:cls.id}}});
    if(!existing && !customer.deletedAt && await db.membership.findFirst({where:{customerId:customer.id,status:'active',endDate:{gte:new Date(cls.startsAt.toISOString().slice(0,10))}}})) await bookClass(cls.id,{customerId:customer.id});
  }
  console.log('Demo data ready');
}
try { await seed(); } finally { await db.$disconnect(); }
