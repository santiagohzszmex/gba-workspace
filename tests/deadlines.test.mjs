import assert from 'node:assert/strict';
import {deadlineStatus,deliveryGroup,deliverySummary,mexicoInstant,deadlineInput,deadlineDate} from '../src/workspace/deadlines.mjs';
import {calendarDate,calendarDay,calendarMonth,monthDays,indexCalendarDays,busiestCalendarDays} from '../src/workspace/calendarModel.mjs';
const now='2026-10-17T18:00:00Z',task={state:'assigned',current_version:0};
const cases=[['sin fecha',null,'none'],['en plazo','2026-10-21','on-track'],['48 h exactas','2026-10-19T18:00:00Z','soon'],['vence pronto','2026-10-18','soon'],['hoy','2026-10-17','today'],['vencida','2026-10-15','late']];
for(const [name,due_at,key]of cases)assert.equal(deadlineStatus({...task,due_at},now).key,key,name);
assert.equal(deadlineStatus({...task,due_at:'2026-10-15'},now).text,'Vencida hace 2 días');
const delivered={state:'review',current_version:1,first_submitted_at:'2026-10-17T17:00:00Z',submitted_deadline_known:true,submitted_due_at:'2026-10-17T18:00:00Z',due_at:'2026-10-15T18:00:00Z'};
assert.equal(deadlineStatus(delivered,now).key,'on-time','deadline changed after submission does not rewrite punctuality');
assert.equal(deadlineStatus({...delivered,first_submitted_at:'2026-10-19T19:00:00Z'},now).text,'Con 2 días de retraso');
assert.equal(deadlineStatus({...delivered,submitted_due_at:null},now).key,'none');
assert.equal(deadlineStatus({...delivered,submitted_deadline_known:false},now).key,'unknown');
assert.equal(deliveryGroup({...delivered,state:'changes_requested'}),'pending');assert.equal(deliveryGroup({...delivered,state:'blocked',blocked_from:'in_qa'}),'delivered');assert.equal(deliveryGroup({...delivered,state:'archived',current_version:0}),'pending');
assert.equal(mexicoInstant('2026-10-17'),'2026-10-18T05:59:00.000Z');
assert.equal(mexicoInstant('2022-04-02'),'2022-04-03T05:59:00.000Z');assert.equal(mexicoInstant('2022-04-03'),'2022-04-04T04:59:00.000Z');
assert.equal(mexicoInstant('2022-10-29'),'2022-10-30T04:59:00.000Z');assert.equal(mexicoInstant('2022-10-30'),'2022-10-31T05:59:00.000Z');
assert.throws(()=>mexicoInstant('2022-04-03','02:30'),/no existe/);assert.throws(()=>mexicoInstant('2026-02-30'),/inválida/);
assert.deepEqual(deadlineInput('2026-10-18T05:59:00Z',false),{date:'2026-10-17',time:''});assert.match(deadlineDate('2026-10-17'),/sáb/);
assert.deepEqual(deliverySummary([task,delivered,{...task,due_at:'2026-10-15'}],now),{total:3,delivered:1,pending:2,late:1,soon:0});
console.log('PASS: deadline case table, exact 48 hours, immutable first deadline, returned work, absent history, date-only Mexico and historical DST.');

const april = calendarDay('2026-04-01');
const may = calendarMonth(april, 1);
const days = monthDays(april);
assert.equal(calendarDate(days[0]).toISOString().slice(0,10), '2026-03-30');
assert.equal(calendarDate(days.at(-1)).toISOString().slice(0,10), '2026-05-03');
assert.equal(monthDays(calendarDay('2027-02-01')).length, 28);
assert.equal(calendarDay('2026-05-01T05:59:00Z'), may - 1);
assert.equal(calendarDay('2026-05-01T06:00:00Z'), may);
const entries = [
 {start:may-1,end:may+1,planned:true},
 {start:may-1,end:may-1,planned:true},
 {start:may-1,end:may-1,planned:false},
 {start:may,end:may,planned:true},
 {start:may,end:may,planned:true},
];
const index = indexCalendarDays(days, entries);
assert.deepEqual(index.get(may+1), [entries[0]]);
assert.deepEqual(busiestCalendarDays(index, april, april), [{day:may-1,count:2}]);
assert.deepEqual(busiestCalendarDays(index, may, april), []);
console.log('PASS: Monday-first calendar, Mexico midnight, multi-day events and workload excluding completed dates, carry-over and adjacent months.');
