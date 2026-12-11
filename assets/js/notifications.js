import { renderShell, sb, currentUser, requireAuth, esc, toast, formatDate } from './core.js';
import { translateDom } from './ui.js';
const root = document.getElementById('notif-root');
async function init() {
  await renderShell('');
  if (!(await requireAuth())) return;
  if (!sb) { root.textContent = 'Connection failed.'; return; }
  const uid = (await currentUser()).id;
  const { data, error } = await sb.from('notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(100);
  if (error) { root.innerHTML = `<div class="card panel"><h2>Notifications are not set up yet</h2><p class="muted small">${esc(error.message)}</p></div>`; return; }
  const unread = (data || []).filter((n) => !n.read).length;
  root.innerHTML = `<div class="section-head"><div><h1>Notifications</h1></div>${unread ? '<button class="btn btn-sm btn-outline" id="n-read">Mark all as read</button>' : ''}</div>
    ${(data || []).map((n) => `<div class="card panel" style="margin-bottom:10px;${n.read ? 'opacity:.7' : 'border-left:4px solid var(--brand)'}"><strong>${esc(n.title)}</strong>
      <div class="muted small">${formatDate(n.created_at, true)}</div>${n.body ? `<p style="margin:6px 0 0">${esc(n.body)}</p>` : ''}</div>`).join('') || '<p class="muted">No notifications yet.</p>'}`;
  translateDom(root);
  const b = document.getElementById('n-read');
  if (b) b.onclick = async () => { const { error: e } = await sb.from('notifications').update({ read: true }).eq('user_id', uid).eq('read', false); if (e) return toast(e.message, 'error'); init(); };
}
init();
