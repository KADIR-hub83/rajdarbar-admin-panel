import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Avatar, Badge, Card, Col, DownloadMenu, ErrorBox, Pager, Table, fmtDT, fmtN, useApi, useDebounced, usePaged } from '../ui';

export default function Users() {
  const nav = useNavigate();
  const { f, set, setPage } = usePaged({ sort: 'created_at', dir: 'desc' });
  const [q, setQ] = useState('');
  const search = useDebounced(q);
  const params = { ...f, search: search || undefined };
  const { data, loading, error, reload } = useApi('/users', params, { live: true });
  const onSort = (k: string) => set({ sort: k, dir: f.sort === k && f.dir === 'desc' ? 'asc' : 'desc' });
  const cols: Col[] = [
    { key: 'id', label: 'User ID', sort: 'id' },
    { key: 'avatar', label: 'Profile', render: (u) => <Avatar name={u.username} url={u.avatar_url} /> },
    { key: 'username', label: 'Username', sort: 'username', render: (u) => <div><b>{u.username}</b>{u.full_name && <div className="muted">{u.full_name}</div>}</div> },
    { key: 'mobile', label: 'Mobile' }, { key: 'email', label: 'Email' },
    { key: 'created_at', label: 'Registered', sort: 'created_at', render: (u) => fmtDT(u.created_at) },
    { key: 'last_active_at', label: 'Last active', sort: 'last_active_at', render: (u) => fmtDT(u.last_active_at) },
    { key: 'status', label: 'Status', sort: 'status', render: (u) => <Badge v={u.status} /> },
    { key: 'balance', label: 'Points', sort: 'balance', align: 'right', render: (u) => fmtN(u.balance) },
    { key: 'action', label: 'Action', render: (u) => <button className="btn sm" onClick={(e) => { e.stopPropagation(); nav(`/users/${u.id}`); }}>View</button> },
  ];
  return <div className="col">
    <div className="page-h"><div><h1>User management</h1><p>{data ? `${fmtN(data.total)} users` : ' '}</p></div>
      <DownloadMenu onPick={(format) => api.download('/users/export', { format, search: search || undefined, status: f.status })} /></div>
    <Card>
      <div className="toolbar">
        <input className="search" placeholder="Search by name, username, email, mobile or user ID…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <select value={f.status ?? ''} onChange={(e) => set({ status: e.target.value || undefined })} aria-label="Filter by status">
          <option value="">All statuses</option>{['pending', 'active', 'suspended', 'blocked', 'deleted'].map((s) => <option key={s}>{s}</option>)}</select>
        <select value={f.pageSize} onChange={(e) => set({ pageSize: Number(e.target.value) })} aria-label="Rows per page">{[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}</select>
      </div>
      {error ? <ErrorBox msg={error} retry={reload} /> : <Table cols={cols} rows={data?.items} loading={loading} onRow={(u) => nav(`/users/${u.id}`)} sort={{ key: f.sort, dir: f.dir }} onSort={onSort} empty="No users match your filters" />}
      <Pager data={data} onPage={setPage} />
    </Card>
  </div>;
}
