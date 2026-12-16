import { db } from '../database.js';
import { z } from 'zod';

export class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const positive = z.number().int().positive();
const registration = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().email().max(255).transform(v => v.toLowerCase()),
  phone: z.string().max(30).optional(),
  membershipTypeId: positive,
  method: z.enum(['card','cash','bank_transfer'])
});
export async function registerCustomer(input) {
  const data = registration.parse(input);
  return db.$transaction(async tx => {
    const type = await tx.membershipType.findUnique({where:{id:data.membershipTypeId}});
    if (!type) throw new AppError(404,'Membership type not found');
    const startDate = new Date(new Date().toISOString().slice(0,10));
    const endDate = new Date(startDate);
    endDate.setUTCDate(endDate.getUTCDate()+type.durationDays-1);
    const customer = await tx.customer.create({data:{
      firstName:data.firstName,lastName:data.lastName,email:data.email,phone:data.phone
    }});
    const membership = await tx.membership.create({data:{
      customerId:customer.id,membershipTypeId:type.id,startDate,endDate
    }});
    await tx.payment.create({data:{
      membershipId:membership.id,amount:type.price,method:data.method,status:'completed',paidAt:new Date()
    }});
    return tx.customer.findUnique({where:{id:customer.id},include:{memberships:{include:{membershipType:true,payments:true}}}});
  });
}
export async function updateMembership(id,input) {
  const {status,version}=z.object({status:z.enum(['active','frozen','cancelled']),version:positive}).parse(input);
  const transitions={active:['frozen','cancelled'],frozen:['active','cancelled'],cancelled:[],expired:[]};
  return db.$transaction(async tx=>{
    const initial=await tx.membership.findUnique({where:{id}});
    if(!initial) throw new AppError(404,'Membership not found');
    const owners=await tx.$queryRaw`SELECT id FROM customers WHERE id=${initial.customerId} AND deleted_at IS NULL FOR UPDATE`;
    if(!owners.length) throw new AppError(404,'Customer not found');
    const current=await tx.membership.findUnique({where:{id}});
    if(!current) throw new AppError(404,'Membership not found');
    if(current.version!==version) throw new AppError(409,'Version conflict');
    if(!transitions[current.status].includes(status)) throw new AppError(409,'Invalid status transition');
    if(status==='active' && current.endDate < new Date(new Date().toISOString().slice(0,10))) throw new AppError(409,'Membership expired');
    const result=await tx.membership.updateMany({where:{id,version},data:{status,version:{increment:1}}});
    if(result.count!==1) throw new AppError(409,'Version conflict');
    return tx.membership.findUnique({where:{id},include:{membershipType:true,payments:true}});
  });
}
export async function bookClass(classId,input) {
  const {customerId}=z.object({customerId:positive}).parse(input);
  return db.$transaction(async tx=>{
    const customers=await tx.$queryRaw`SELECT id FROM customers WHERE id=${customerId} AND deleted_at IS NULL FOR UPDATE`;
    if(!customers.length) throw new AppError(404,'Customer not found');
    const rows=await tx.$queryRaw`SELECT id,capacity,starts_at FROM classes WHERE id=${classId} FOR UPDATE`;
    if(!rows.length) throw new AppError(404,'Class not found');
    const cls=rows[0];
    if(cls.starts_at<=new Date()) throw new AppError(409,'Class already started');
    const day=new Date(cls.starts_at.toISOString().slice(0,10));
    const membership=await tx.membership.findFirst({where:{customerId,status:'active',startDate:{lte:day},endDate:{gte:day}}});
    if(!membership) throw new AppError(409,'Active membership required');
    const existing=await tx.enrollment.findUnique({where:{customerId_classId:{customerId,classId}}});
    if(existing && existing.status!=='cancelled') throw new AppError(409,'Already enrolled');
    const count=await tx.enrollment.count({where:{classId,status:{in:['booked','attended']}}});
    if(count>=cls.capacity) throw new AppError(409,'Class is full');
    return existing ? tx.enrollment.update({where:{id:existing.id},data:{status:'booked',bookedAt:new Date()}}) :
      tx.enrollment.create({data:{customerId,classId}});
  });
}
export async function deleteCustomer(id) {
  return db.$transaction(async tx=>{
    const result=await tx.customer.updateMany({where:{id,deletedAt:null},data:{deletedAt:new Date()}});
    if(!result.count) throw new AppError(404,'Customer not found');
    await tx.membership.updateMany({where:{customerId:id,status:{in:['active','frozen']}},data:{status:'cancelled',version:{increment:1}}});
    await tx.enrollment.updateMany({where:{customerId:id,status:'booked'},data:{status:'cancelled'}});
    return {id,deleted:true};
  });
}
export async function deleteEnrollment(id) {
  const result=await db.enrollment.deleteMany({where:{id,status:'cancelled'}});
  if(!result.count) throw new AppError(409,'Only cancelled enrollments can be deleted');
  return {id,deleted:true};
}
const pagination=z.object({limit:z.coerce.number().int().min(1).max(100).default(20),offset:z.coerce.number().int().min(0).default(0)});
export function listCustomers(query) {
  const {limit,offset}=pagination.parse(query);
  const type=query.membershipTypeId===undefined?undefined:z.coerce.number().int().positive().parse(query.membershipTypeId);
  return db.customer.findMany({where:{deletedAt:null,...(type?{memberships:{some:{membershipTypeId:type,status:'active',startDate:{lte:new Date(new Date().toISOString().slice(0,10))},endDate:{gte:new Date(new Date().toISOString().slice(0,10))}}}}:{})},include:{memberships:{include:{membershipType:true}}},orderBy:[{lastName:'asc'},{firstName:'asc'},{id:'asc'}],take:limit,skip:offset});
}
export function listClasses(query) {
  const {limit,offset}=pagination.parse(query);
  return db.gymClass.findMany({where:{startsAt:{gte:new Date()}},include:{instructor:true,room:true},orderBy:[{startsAt:'asc'},{id:'asc'}],take:limit,skip:offset});
}
