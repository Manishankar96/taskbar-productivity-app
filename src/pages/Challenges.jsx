import "../styles/Challenges.css";
import TwentyOneDay from "../components/challenge/TwentyOneDay";
import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, runTransaction, deleteDoc } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { db } from '../firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { getLocalDateKey } from "../utils/calculations";

const REMINDER_DAYS = [15, 3, 2, 1, 0];
const dayKey = getLocalDateKey;
function localDate(value, time = '12:00') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '') || !/^\d{2}:\d{2}$/.test(time || '')) return null;
  const [y,m,d] = value.split('-').map(Number), [h,min] = time.split(':').map(Number);
  const result = new Date(y,m-1,d,h,min);
  return dayKey(result) === value && h < 24 && min < 60 ? result : null;
}
function nextMonthlyDate(value, anchorDay) {
  const date = localDate(value);
  if (!date) throw new Error('Invalid payment date.');
  const last = new Date(date.getFullYear(), date.getMonth()+2, 0).getDate();
  return dayKey(new Date(date.getFullYear(),date.getMonth()+1,Math.min(anchorDay,last),12));
}
function validatePayment(payment) {
  if (!payment.name?.trim()) throw new Error('Enter a payment name.');
  if (!Number.isFinite(Number(payment.amount)) || Number(payment.amount) <= 0) throw new Error('Enter an amount greater than zero.');
  if (!localDate(payment.dueDate,payment.dueTime)) throw new Error('Enter a valid due date and time.');
  if (!localDate(payment.dueDate,payment.reminderTime)) throw new Error('Choose a reminder time.');
  if (!['once','monthly'].includes(payment.frequency)) throw new Error('Choose a payment frequency.');
}
function paymentReminders(payment) {
  if (payment.status === 'paid') return [];
  const due = localDate(payment.dueDate,payment.dueTime);
  if (!due) return [];
  return REMINDER_DAYS.map(days => {
    const at = localDate(payment.dueDate,days === 0 ? payment.dueTime : payment.reminderTime);
    if (!at) return null;
    at.setDate(at.getDate()-days);
    return { key:`${payment.id}:${days}`, paymentId:payment.id, days, at,
      title: days === 0 ? 'Payment due today' : `Payment due in ${days} day${days === 1 ? '' : 's'}`,
      body:`${payment.name} — ₹${Number(payment.amount).toLocaleString('en-IN')}. Due ${payment.dueDate} at ${payment.dueTime}.` };
  }).filter(Boolean);
}
function checklistProgress(day) {
  const rules=day?.rules || [];
  const completed=rules.filter(rule => day?.checks?.[rule.id] === true).length;
  return { total:rules.length, completed, complete:rules.length > 0 && completed === rules.length };
}

const path = (uid, name, id) => doc(db,'users',uid,name,id);
const settings = uid => path(uid,'challengeSettings','checklist');
function watchChallengeSettings(uid, next, error) {
  return onSnapshot(settings(uid),snap => next(snap.exists() ? snap.data().rules || [] : []),error);
}
function watchChallengeDays(uid, next, error) {
  return onSnapshot(collection(db,'users',uid,'challengeDays'),snap => next(snap.docs.map(d=>({...d.data(),id:d.id}))),error);
}
function watchPayments(uid, next, error) {
  return onSnapshot(collection(db,'users',uid,'challengePayments'),snap => next(snap.docs.map(d=>({...d.data(),id:d.id}))),error);
}
// A past day's labels and checks are never rewritten by template edits.
async function saveRules(uid, rules) {
  const normalized=rules.map(rule=>({id:rule.id,label:rule.label.trim()}));
  if (normalized.length > 40 || normalized.some(r=>!r.label || r.label.length>120)) throw new Error('Use up to 40 rules, each 1–120 characters.');
  const today=dayKey();
  const ref=path(uid,'challengeDays',today);
  await runTransaction(db,async tx=>{
    const existing=await tx.get(ref);
    const old=existing.data()?.checks || {};
    const checks=Object.fromEntries(normalized.map(r=>[r.id, old[r.id] === true]));
    tx.set(settings(uid),{rules:normalized});
    tx.set(ref,{date:today,rules:normalized,checks,updatedAt:new Date().toISOString()});
  });
}
async function setRuleChecked(uid, date, ruleId, checked) {
  if (date !== dayKey()) throw new Error('Only today’s checklist can be changed.');
  await runTransaction(db,async tx=>{
    const ref=path(uid,'challengeDays',date);
    const [daily,template]=await Promise.all([tx.get(ref),tx.get(settings(uid))]);
    const rules=daily.exists() ? daily.data().rules : template.data()?.rules || [];
    if (!rules.some(r=>r.id===ruleId)) throw new Error('This rule changed. Refresh and try again.');
    tx.set(ref,{date,rules,checks:{...(daily.data()?.checks || {}),[ruleId]:checked},updatedAt:new Date().toISOString()});
  });
}
async function savePayment(uid,payment) {
  validatePayment(payment);
  const ref=path(uid,'challengePayments',payment.id);
  await runTransaction(db,async tx=>{
    const existing=await tx.get(ref);
    if (existing.data()?.status==='paid') throw new Error('Paid payments cannot be edited.');
    tx.set(ref,{...payment,name:payment.name.trim(),amount:Number(payment.amount),status:'unpaid',
      anchorDay:existing.data()?.dueDate===payment.dueDate ? (existing.data().anchorDay || Number(payment.dueDate.slice(-2))) : Number(payment.dueDate.slice(-2)),updatedAt:new Date().toISOString()});
  });
}
async function markPaymentPaid(uid,id) {
  await runTransaction(db,async tx=>{
    const ref=path(uid,'challengePayments',id), snap=await tx.get(ref);
    if (!snap.exists()) throw new Error('Payment no longer exists.');
    const payment=snap.data();
    if (payment.status==='paid') return;
    let nextRef,nextSnapshot,nextDate;
    if (payment.frequency==='monthly') {
      nextDate=nextMonthlyDate(payment.dueDate,payment.anchorDay || Number(payment.dueDate.slice(-2)));
      nextRef=path(uid,'challengePayments',`${payment.seriesId}-${nextDate}`);
      nextSnapshot=await tx.get(nextRef);
    }
    tx.update(ref,{status:'paid',paidAt:new Date().toISOString()});
    if (nextRef && !nextSnapshot.exists()) tx.set(nextRef,{...payment,id:nextRef.id,dueDate:nextDate,status:'unpaid',paidAt:null,updatedAt:new Date().toISOString()});
  });
}
async function removePayment(uid,id) { await deleteDoc(path(uid,'challengePayments',id)); }
const SOURCE='taskbar-challenge-payment';
let queue=Promise.resolve(), revision=0;
let status=Capacitor.isNativePlatform() ? 'Enable payment notifications on this device.' : 'Browser reminders require the Challenges page to remain open. Closed-browser push is not configured.';
const notificationStatus=()=>status;
function report(message) { status=message; window.dispatchEvent(new Event('challenge-notification-status')); }
async function enablePaymentNotifications() {
  if (Capacitor.isNativePlatform()) {
    const permission=await LocalNotifications.requestPermissions();
    if (permission.display!=='granted') throw new Error('Notification permission was not granted. Enable it in your device settings.');
  } else {
    if (!('Notification' in window)) throw new Error('This browser does not support notifications. Use the installed Android app for scheduled reminders.');
    if (await Notification.requestPermission()!=='granted') throw new Error('Allow notifications in your browser settings.');
  }
  window.dispatchEvent(new Event('challenge-notification-refresh'));
}
function syncPaymentNotifications(uid,payments) {
  const request=++revision;
  if (!Capacitor.isNativePlatform()) return Promise.resolve();
  queue=queue.catch(()=>{}).then(async()=>{
    if (request!==revision) return;
    const { notifications:pending }=await LocalNotifications.getPending();
    const ours=pending.filter(n=>n.extra?.source===SOURCE);
    if (ours.length) await LocalNotifications.cancel({notifications:ours.map(n=>({id:n.id}))});
    if (!uid || request!==revision) return;
    const permission=await LocalNotifications.checkPermissions();
    if (permission.display!=='granted') { report('Enable notifications to schedule payment reminders on this device.'); return; }
    const other=pending.filter(n=>n.extra?.source!==SOURCE);
    const limit=Capacitor.getPlatform()==='ios' ? Math.max(0,64-other.length) : 500;
    const all=payments.flatMap(paymentReminders).filter(n=>n.at.getTime()>Date.now()).sort((a,b)=>a.at-b.at);
    const selected=all.slice(0,limit), used=new Set(other.map(n=>n.id));
    const notifications=selected.map(n=>{
      let hash=2166136261;
      for (const char of `${uid}:${n.key}`) hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0;
      let id=1000000000+(hash%1000000000);
      while (used.has(id)) id=id===1999999999 ? 1000000000 : id+1;
      used.add(id);
      return {id,title:n.title,body:n.body,schedule:{at:n.at},extra:{source:SOURCE,uid,paymentId:n.paymentId,key:n.key}};
    });
    if (request!==revision) return;
    if (notifications.length) await LocalNotifications.schedule({notifications});
    report(`${notifications.length} payment reminders scheduled on this device.${all.length>limit ? ' Device limit reached; reopen the app later to schedule the remaining reminders.' : ''} Delivery timing depends on device notification and battery settings.`);
  }).catch(error=>{report(`Could not update payment notifications: ${error.message}. Open the app and try enabling notifications again.`);});
  return queue;
}
function checkBrowserPayments(uid,payments) {
  if (!uid || Capacitor.isNativePlatform() || !('Notification' in window) || Notification.permission!=='granted') return;
  const now=Date.now();
  for (const reminder of payments.flatMap(paymentReminders)) {
    // Catch a reminder within the current day, without replaying old reminders.
    if (reminder.at.getTime()>now || now-reminder.at.getTime()>86400000) continue;
    const key=`${SOURCE}:${uid}:${reminder.key}:${reminder.at.getTime()}`;
    try {
      if (localStorage.getItem(key)) continue;
      const notice=new Notification(reminder.title,{body:reminder.body,tag:key});
      notice.onclick=()=>{window.focus();notice.close();};
      localStorage.setItem(key,'sent');
    } catch { report('Browser notification delivery failed. Use the installed Android app for scheduled reminders.'); return; }
  }
}

const uuid=()=>crypto.randomUUID();
const newPayment=()=>({id:uuid(),seriesId:uuid(),name:'',amount:'',dueDate:dayKey(),dueTime:'18:00',reminderTime:'09:00',frequency:'once',notes:'',status:'unpaid'});
const formatDay=value=>localDate(value)?.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}) || value;
export default function Challenges() {
  const {user}=useAuth();
  const [today,setToday]=useState(dayKey),[selectedDate,setSelectedDate]=useState(dayKey);
  const [tab,setTab]=useState(()=>{const t=new URLSearchParams(window.location.search).get('tab');return ['21day','checklist','payments'].includes(t)?t:'21day';}),[rules,setRules]=useState([]),[days,setDays]=useState([]),[payments,setPayments]=useState([]);
  const [ready,setReady]=useState({}),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [draftRules,setDraftRules]=useState(null),[form,setForm]=useState(null),[filter,setFilter]=useState('unpaid');
  const [notificationMessage,setNotificationMessage]=useState(notificationStatus);
  useEffect(()=>{
    const timer=setInterval(()=>setToday(dayKey()),15000);
    return ()=>clearInterval(timer);
  },[]);
  useEffect(()=>setSelectedDate(today),[today]);
  useEffect(()=>{
    const refresh=()=>setNotificationMessage(notificationStatus());
    window.addEventListener('challenge-notification-status',refresh);
    return ()=>window.removeEventListener('challenge-notification-status',refresh);
  },[]);
  useEffect(()=>{
    setRules([]);setDays([]);setPayments([]);setReady({});setError('');setDraftRules(null);setForm(null);
    if(!user)return;
    const fail=e=>setError(`Unable to load Challenges: ${e.message}`);
    const loaded=name=>setReady(previous=>({...previous,[name]:true}));
    const stops=[
      watchChallengeSettings(user.uid,items=>{setRules(items);loaded('rules');},fail),
      watchChallengeDays(user.uid,items=>{setDays(items);loaded('days');},fail),
      watchPayments(user.uid,items=>{setPayments(items);loaded('payments');},fail)
    ];
    return ()=>stops.forEach(stop=>stop());
  },[user?.uid]);
  useEffect(()=>{
    if (!user || !ready.payments) return;
    const refresh=()=>{syncPaymentNotifications(user.uid,payments);checkBrowserPayments(user.uid,payments);};
    refresh();
    const timer=setInterval(()=>checkBrowserPayments(user.uid,payments),30000);
    const resume=()=>{if(document.visibilityState==='visible')refresh();};
    window.addEventListener('challenge-notification-refresh',refresh);
    document.addEventListener('visibilitychange',resume);
    return ()=>{clearInterval(timer);window.removeEventListener('challenge-notification-refresh',refresh);document.removeEventListener('visibilitychange',resume);};
  },[user?.uid,ready.payments,payments]);
  async function perform(action,success) {
    if(busy)return;
    setBusy(true);setError('');setMessage('');
    try {await action();if(success)setMessage(success);} catch(e){setError(e.message || 'Could not save. Please try again.');}
    finally{setBusy(false);}
  }
  const daily=days.find(d=>d.date===selectedDate);
  const shown=daily || (selectedDate===today ? {rules,checks:{}} : null);
  const progress=checklistProgress(shown);
  const history=[...days].sort((a,b)=>b.date.localeCompare(a.date));
  const visiblePayments=payments.filter(p=>filter==='all'||p.status===filter).sort((a,b)=>`${a.dueDate} ${a.dueTime}`.localeCompare(`${b.dueDate} ${b.dueTime}`));
  const loading=!ready.rules||!ready.days||!ready.payments;
  function updateForm(key,value){setForm(previous=>({...previous,[key]:value}));}
  if(!user)return <main className="challenge-page"><h1>Challenges</h1><p>Please sign in to view your checklists and payments.</p></main>;
  return <main className="challenge-page">
    <header className="challenge-heading"><div><p className="challenge-eyebrow">YOUR DAILY COMMITMENTS</p><h1>Challenges</h1><p>Follow your own rules and keep track of payment dates.</p></div></header>
    <nav className="challenge-tabs" aria-label="Challenge sections">
      <button type="button" aria-pressed={tab==='21day'} onClick={()=>setTab('21day')}>🔥 21-Day Challenge</button>
      <button type="button" aria-pressed={tab==='checklist'} onClick={()=>setTab('checklist')}>Daily Checklist</button>
      <button type="button" aria-pressed={tab==='payments'} onClick={()=>setTab('payments')}>EMI & Payments</button>
    </nav>
    {error&&<p role="alert" className="challenge-error">{error}</p>}
    {message&&<p role="status" className="challenge-message">{message}</p>}
    {tab==='21day'&&<TwentyOneDay />}
    {loading&&tab!=='21day'&&<p role="status">Loading your records…</p>}
    {!loading&&tab==='checklist'&&<>
      <section className="challenge-card">
        <div className="challenge-row"><div><h2>{selectedDate===today ? 'Today’s checklist' : 'Daily record'}</h2><p>{formatDay(selectedDate)}</p></div>
          <button type="button" disabled={busy} onClick={()=>setDraftRules(rules.map(r=>({...r})))}>Customize checklist</button></div>
        <div className="challenge-row"><label>View date<input type="date" value={selectedDate} max={today} onChange={e=>{if(e.target.value)setSelectedDate(e.target.value);}} /></label>
          <button type="button" onClick={()=>setSelectedDate(today)}>Today</button></div>
        {shown?.rules.length>0 ? <>
          <p className="challenge-progress-text">{progress.completed} of {progress.total} followed {progress.complete ? '— Day completed ✓' : ''}</p>
          <progress aria-label="Daily checklist progress" value={progress.completed} max={progress.total} />
          <div className="challenge-checklist">{shown.rules.map(rule=><label key={rule.id} className="challenge-check-row">
            <input type="checkbox" checked={shown.checks?.[rule.id]===true} disabled={busy||selectedDate!==today}
              onChange={e=>perform(()=>setRuleChecked(user.uid,today,rule.id,e.target.checked))} />
            <span>{rule.label}</span>
          </label>)}</div>
          <p className="challenge-help">Tick a rule after you followed it for the day. Unchecked means not confirmed. Previous days are read-only.</p>
        </> : <p>{selectedDate===today ? 'Add your own rules using Customize checklist.' : 'No check-in was recorded for this day.'}</p>}
      </section>
      {draftRules!==null&&<section className="challenge-card" aria-labelledby="checklist-editor-title">
        <h2 id="checklist-editor-title">Customize your checklist</h2>
        <p>Changes apply to today and future days. Past daily records stay unchanged.</p>
        <form onSubmit={e=>{e.preventDefault();perform(async()=>{await saveRules(user.uid,draftRules);setDraftRules(null);},'Checklist saved.');}}>
          <fieldset disabled={busy}>
            {draftRules.map((rule,index)=><div className="challenge-rule-editor" key={rule.id}>
              <label>Rule {index+1}<input required maxLength={120} value={rule.label} placeholder="Example: No junk food" onChange={e=>setDraftRules(list=>list.map(r=>r.id===rule.id?{...r,label:e.target.value}:r))}/></label>
              <div className="challenge-actions">
                <button type="button" aria-label={`Move rule ${index+1} up`} disabled={index===0} onClick={()=>setDraftRules(list=>{const next=[...list];[next[index-1],next[index]]=[next[index],next[index-1]];return next;})}>↑</button>
                <button type="button" aria-label={`Move rule ${index+1} down`} disabled={index===draftRules.length-1} onClick={()=>setDraftRules(list=>{const next=[...list];[next[index+1],next[index]]=[next[index],next[index+1]];return next;})}>↓</button>
                <button type="button" onClick={()=>setDraftRules(list=>list.filter(r=>r.id!==rule.id))}>Remove</button>
              </div>
            </div>)}
            <div className="challenge-actions">
              <button type="button" disabled={draftRules.length>=40} onClick={()=>setDraftRules(list=>[...list,{id:uuid(),label:''}])}>+ Add rule</button>
              <button type="submit">Save checklist</button><button type="button" onClick={()=>setDraftRules(null)}>Cancel</button>
            </div>
          </fieldset>
        </form>
      </section>}
      <section className="challenge-card"><h2>Daily history</h2>
        {history.length===0?<p>Your daily results will appear here.</p>:<div className="challenge-history">{history.map(day=>{const p=checklistProgress(day);return <button type="button" key={day.id} onClick={()=>setSelectedDate(day.date)}><span>{formatDay(day.date)}</span><span>{p.total===0?'No rules':`${p.completed}/${p.total} followed`}{p.complete?' ✓':''}</span></button>;})}</div>}
      </section>
    </>}
    {!loading&&tab==='payments'&&<>
      <section className="challenge-card"><div className="challenge-row"><div><h2>EMI & payment reminders</h2><p>15 days before, then 3, 2, 1 days before, and on the due date.</p></div><button type="button" disabled={busy} onClick={()=>setForm(newPayment())}>+ Add payment</button></div>
        <button type="button" disabled={busy} onClick={()=>perform(enablePaymentNotifications,'Notification permission enabled. Scheduling will update shortly.')}>Enable notifications</button>
        <p className="challenge-help" role="status">{notificationMessage}</p>
        <p className="challenge-help">Monthly payments create the next month’s record after you mark the current one paid. Reminders already in the past are not scheduled.</p>
      </section>
      {form&&<section className="challenge-card" aria-labelledby="payment-editor-title"><h2 id="payment-editor-title">Payment details</h2>
        <form onSubmit={e=>{e.preventDefault();perform(async()=>{await savePayment(user.uid,form);setForm(null);},'Payment saved.');}}><fieldset disabled={busy}>
          <div className="challenge-form-grid">
            <label>Payment name<input autoFocus required maxLength={120} value={form.name} onChange={e=>updateForm('name',e.target.value)} placeholder="Example: Bike EMI" /></label>
            <label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e=>updateForm('amount',e.target.value)} /></label>
            <label>Due date<input required type="date" value={form.dueDate} onChange={e=>updateForm('dueDate',e.target.value)} /></label>
            <label>Due time<input required type="time" value={form.dueTime} onChange={e=>updateForm('dueTime',e.target.value)} /></label>
            <label>Earlier reminder time<input required type="time" value={form.reminderTime} onChange={e=>updateForm('reminderTime',e.target.value)} /></label>
            <label>Repeat<select value={form.frequency} onChange={e=>updateForm('frequency',e.target.value)}><option value="once">One-time</option><option value="monthly">Monthly</option></select></label>
          </div>
          <label>Notes (optional)<textarea maxLength={1500} rows={3} value={form.notes} onChange={e=>updateForm('notes',e.target.value)} /></label>
          <p className="challenge-help">The due-date reminder uses the due time. Earlier reminders use your selected reminder time. Times follow this device’s local time zone.</p>
          <div className="challenge-actions"><button type="submit">Save payment</button><button type="button" onClick={()=>setForm(null)}>Cancel</button></div>
        </fieldset></form>
      </section>}
      <section className="challenge-card"><div className="challenge-row"><h2>Payments</h2><label>Show<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="all">All</option></select></label></div>
        {visiblePayments.length===0?<p>No payments in this view.</p>:<div className="challenge-payment-grid">{visiblePayments.map(payment=>{
          const due=localDate(payment.dueDate,payment.dueTime),paid=payment.status==='paid',overdue=!paid&&due&&due.getTime()<Date.now();
          const reminders=paymentReminders(payment).filter(r=>r.at.getTime()>Date.now());
          return <article className="challenge-payment" key={payment.id}>
            <div className="challenge-row"><h3>{payment.name}</h3><span className={`challenge-badge ${paid?'paid':overdue?'overdue':''}`}>{paid?'Paid':overdue?'Overdue':'Upcoming'}</span></div>
            <strong className="challenge-amount">₹{Number(payment.amount).toLocaleString('en-IN')}</strong>
            <p>Due {formatDay(payment.dueDate)} at {payment.dueTime}</p><p>{payment.frequency==='monthly'?'Monthly payment':'One-time payment'}</p>
            {payment.notes&&<p className="challenge-notes">{payment.notes}</p>}
            {!paid&&reminders.length>0&&<details><summary>Reminder schedule</summary><ul>{reminders.map(r=><li key={r.key}>{r.at.toLocaleString('en-IN')} — {r.days===0?'Due date':`${r.days} days before`}</li>)}</ul></details>}
            <div className="challenge-actions">
              {!paid&&<><button type="button" disabled={busy} onClick={()=>{if(window.confirm(`Mark ${payment.name} as paid?${payment.frequency==='monthly'?' This will create next month’s payment.':''}`))perform(()=>markPaymentPaid(user.uid,payment.id),'Payment marked paid. Remaining reminders will be cancelled on connected devices.');}}>Mark as paid</button>
              <button type="button" disabled={busy} onClick={()=>setForm({...payment})}>Edit</button></>}
              <button type="button" disabled={busy} onClick={()=>{if(window.confirm(`Delete ${payment.name}? Its reminders will stop and it will not generate another monthly payment.`))perform(()=>removePayment(user.uid,payment.id),'Payment deleted.');}}>Delete</button>
            </div>
          </article>;
        })}</div>}
      </section>
    </>}
  </main>;
}
