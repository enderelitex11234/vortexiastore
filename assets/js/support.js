import { renderShell, sb, currentUser, requireAuth, esc, toast, formatDate } from './core.js';
import { translateDom } from './ui.js';
const root = document.getElementById('support-root');
const $ = (id) => document.getElementById(id);
const pill = (s) => `<span class="pill ${s === 'open' ? 'pending' : 'paid'}">${esc(s)}</span>`;
async function init() {
  await renderShell('');
  if (!(await requireAuth())) return;
  if (!sb) { root.textContent = 'Connection failed.'; return; }
  const uid = (await currentUser()).id;
  const { data, error } = await sb.from('support_tickets').select('*').eq('user_id', uid).order('created_at', { ascending: false });
  if (error) { root.innerHTML = `<div class="card panel"><h2>Support is not set up yet</h2><p class="muted small">${esc(error.message)}</p></div>`; return; }
  root.innerHTML = `<div class="section-head"><div><h1>Support</h1><p class="muted">Ask a question or report a problem. We reply here.</p></div></div>
    <div class="card panel" style="max-width:720px;margin-bottom:18px"><h3 style="margin-top:0">New ticket</h3>
      <div class="field"><label>Subject</label><input class="input" id="t-sub" maxlength="120"></div>
      <div class="field"><label>Message (include your order ID if you have one)</label><textarea class="input" id="t-msg" rows="4" maxlength="2000"></textarea></div>
      <button class="btn" id="t-go">Send ticket</button></div>
    <h3>My tickets</h3>${(data || []).map((t) => `<div class="card panel" style="margin-bottom:12px"><div class="spread"><strong>${esc(t.subject)}</strong>${pill(t.status)}</div>
      <div class="muted small">${formatDate(t.created_at, true)}</div><p style="white-space:pre-wrap">${esc(t.message)}</p>
      ${t.admin_reply ? `<div class="notice"><strong>Reply:</strong><br>${esc(t.admin_reply).replace(/\n/g, '<br>')}</div>` : ''}</div>`).join('') || '<p class="muted">No tickets yet.</p>'}`;
  translateDom(root);
  $('t-go').onclick = async () => {
    const subject = $('t-sub').value.trim(), message = $('t-msg').value.trim();
    if (subject.length < 3 || message.length < 5) return toast('Write a subject and a message', 'error');
    const { error: e } = await sb.from('support_tickets').insert({ user_id: uid, subject, message });
    if (e) return toast(e.message, 'error');
    toast('Ticket sent', 'success'); init();
  };
}
init();
