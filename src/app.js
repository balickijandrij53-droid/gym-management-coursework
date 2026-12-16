import express from 'express';
import { ZodError, z } from 'zod';
import { AppError, registerCustomer, updateMembership, bookClass, deleteCustomer, deleteEnrollment, listCustomers, listClasses } from './services/gym.js';

import { revenue, popularClasses, customerSpending } from './services/analytics.js';

export const app = express();
app.use(express.json());
const run = fn => (req,res,next) => Promise.resolve().then(()=>fn(req,res)).catch(next);
const id = req => z.coerce.number().int().positive().parse(req.params.id);

app.get('/health', (_req,res)=>res.json({status:'ok',service:'gym-management'}));
app.post('/customers',run(async(req,res)=>res.status(201).json(await registerCustomer(req.body))));
app.patch('/memberships/:id',run(async(req,res)=>res.json(await updateMembership(id(req),req.body))));
app.post('/classes/:id/enrollments',run(async(req,res)=>res.status(201).json(await bookClass(id(req),req.body))));
app.delete('/customers/:id',run(async(req,res)=>res.json(await deleteCustomer(id(req)))));
app.delete('/enrollments/:id',run(async(req,res)=>res.json(await deleteEnrollment(id(req)))));
app.get('/customers',run(async(req,res)=>res.json(await listCustomers(req.query))));
app.get('/classes',run(async(req,res)=>res.json(await listClasses(req.query))));

app.get('/analytics/revenue',run(async(req,res)=>res.json(await revenue(req.query))));
app.get('/analytics/popular-classes',run(async(req,res)=>res.json(await popularClasses(req.query))));
app.get('/analytics/customer-spending',run(async(req,res)=>res.json(await customerSpending(req.query))));

app.use((err,_req,res,_next)=>{
  if(err instanceof ZodError) return res.status(400).json({error:'Invalid input',details:err.issues});
  if(err instanceof AppError) return res.status(err.status).json({error:err.message});
  if(err.code==='P2002') return res.status(409).json({error:'Duplicate record'});
  if(err.code==='P2003') return res.status(409).json({error:'Invalid reference'});
  if(err.code==='P2034') return res.status(409).json({error:'Concurrent transaction conflict'});
  if(err.status===400) return res.status(400).json({error:'Invalid request'});
  console.error(err);
  res.status(500).json({error:'Internal server error'});
});
