// import { useEffect, useState } from 'react';
// import { api } from '../api';
// import { useAuth } from '../auth';
// import { Card, DownloadMenu, ErrorBox, Pager, ReasonModal, Segmented, Stat, Table, fmtDT, fmtN, todayStr, useApi, usePaged, useToast } from '../ui';

// const inr = (n?: number | null) => (n === null || n === undefined ? '—' : `₹${Number(n).toLocaleString('en-IN')}`);
// const tone = (s?: string) => {
//   const v = (s ?? '').toLowerCase();
//   return ['approved', 'success', 'completed', 'paid'].includes(v) ? 'good' : ['pending', 'processing'].includes(v) ? 'warn' : ['rejected', 'failed', 'cancelled'].includes(v) ? 'bad' : 'info';
// };

// type Act = { row: any; action: 'approve' | 'reject' | 'pay' };

// /** Full payout details (bank / UPI). Sirf payout karne ke liye. */
// function DetailsModal({ id, onClose }: { id: string; onClose: () => void }) {
//   const [d, setD] = useState<any>(null);
//   const [err, setErr] = useState('');
//   const toast = useToast();
//   useEffect(() => { api.get(`/withdrawals/${id}`).then(setD).catch((e) => setErr(e.message)); }, [id]);

//   const copy = (v: string) => { navigator.clipboard?.writeText(v); toast('Copied'); };
//   const Row = ({ k, v, c }: { k: string; v?: any; c?: boolean }) => v ? (
//     <div className="row gap" style={{ justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(128,128,128,.18)' }}>
//       <span style={{ opacity: .65 }}>{k}</span>
//       <span className="row gap"><b>{v}</b>{c && <button className="btn sm" onClick={() => copy(String(v))}>Copy</button>}</span>
//     </div>
//   ) : null;

//   const p = d?.payout;
//   return (
//     <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: '#000a', display: 'grid', placeItems: 'center', zIndex: 60, padding: 16 }}>
//       <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(480px,100%)' }}>
//         <Card actions={<button className="btn sm" onClick={onClose}>Close</button>}>
//           {err ? <ErrorBox msg={err} /> : !d ? <p>Loading…</p> : (
//             <div className="col">
//               <h3 style={{ margin: 0 }}>{inr(d.amount)} <span className={`badge ${tone(d.status)}`}>{d.status}</span></h3>
//               <Row k="User" v={`#${d.user?.id ?? ''} · ${d.user?.username ?? '—'}`} />
//               <Row k="Mobile" v={d.user?.mobile} c />
//               <Row k="Method" v={p?.type === 'bank' ? 'Bank account' : 'UPI'} />
//               <Row k="Holder name" v={p?.holder_name} c />
//               <Row k="Bank" v={p?.bank_name} />
//               <Row k="Account number" v={p?.account_number} c />
//               <Row k="IFSC" v={p?.ifsc} c />
//               <Row k="UPI ID" v={p?.upi_id} c />
//               <Row k="Requested" v={fmtDT(d.created_at)} />
//               <Row k="UTR" v={d.utr} />
//               <Row k="Reject reason" v={d.reject_reason} />
//             </div>
//           )}
//         </Card>
//       </div>
//     </div>
//   );
// }

// /** Shared page for /funds (money added) and /withdrawals (money paid out). */
// function WalletPage({ kind }: { kind: 'funds' | 'withdrawals' }) {
//   const { can } = useAuth(); const toast = useToast();
//   const isW = kind === 'withdrawals';
//   const [from, setFrom] = useState(todayStr()); const [to, setTo] = useState(todayStr());
//   const { f, set, setPage } = usePaged({ from: todayStr(), to: todayStr() });
//   const range = { from, to };
//   const sum = useApi<any>(`/${kind}/summary`, range, { live: true });
//   const list = useApi<any>(`/${kind}`, { ...f, from, to }, { live: true });
//   const [act, setAct] = useState<Act | null>(null);
//   const [detail, setDetail] = useState<string | null>(null);
//   const s = sum.data;
//   const canAct = isW && can('withdrawals.write');

//   const cols: any[] = [
//     { key: 'created_at', label: 'Time', render: (r: any) => fmtDT(r.created_at) },
//     { key: 'user', label: 'User', render: (r: any) => `#${r.user_id} · ${r.username ?? '—'}` },
//     { key: 'amount', label: 'Amount', align: 'right', render: (r: any) => <b style={{ color: isW ? 'var(--bad)' : 'var(--good)' }}>{isW ? '−' : '+'}{inr(r.amount)}</b> },
//     { key: 'method', label: 'Method', render: (r: any) => r.method ?? r.upi_id ?? '—' },
//     { key: 'ref', label: 'Reference', render: (r: any) => r.reference ?? r.utr ?? '—' },
//     { key: 'status', label: 'Status', render: (r: any) => <span className={`badge ${tone(r.status)}`}>{r.status}</span> },
//     ...(canAct ? [{ key: 'a', label: '', render: (r: any) => <div className="row gap">
//       {r.status === 'pending' && <button className="btn sm primary" onClick={() => setAct({ row: r, action: 'approve' })}>Approve</button>}
//       {(r.status === 'pending' || r.status === 'approved') && <button className="btn sm primary" onClick={() => setAct({ row: r, action: 'pay' })}>Mark paid</button>}
//       {(r.status === 'pending' || r.status === 'approved') && <button className="btn sm danger" onClick={() => setAct({ row: r, action: 'reject' })}>Reject</button>}
//       <button className="btn sm" onClick={() => setDetail(String(r.id))}>Details</button>
//     </div> }] : []),
//   ];

//   const statusOpts = isW
//     ? [{ v: '', l: 'All' }, { v: 'pending', l: 'Pending' }, { v: 'approved', l: 'Approved' }, { v: 'paid', l: 'Paid' }, { v: 'rejected', l: 'Rejected' }]
//     : [{ v: '', l: 'All' }, { v: 'pending', l: 'Pending' }, { v: 'success', l: 'Success' }, { v: 'failed', l: 'Failed' }];

//   const titleOf = (a: Act['action']) => a === 'approve' ? 'Approve withdrawal' : a === 'pay' ? 'Mark as paid' : 'Reject withdrawal';
//   const doneOf = (a: Act['action']) => a === 'approve' ? 'Approved' : a === 'pay' ? 'Marked as paid' : 'Rejected (balance refunded)';

//   return <div className="col">
//     <div className="page-h">
//       <div><h1>{isW ? 'Withdrawals' : 'Funds added'}</h1><p>{isW ? 'Payout requests from users: approve, pay with UTR, or reject with a reason' : 'Every deposit made by users'}</p></div>
//       <div className="row gap wrap">
//         <input type="date" value={from} max={to} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From" style={{ width: 'auto' }} />
//         <input type="date" value={to} min={from} max={todayStr()} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To" style={{ width: 'auto' }} />
//         {can('reports.read') && <DownloadMenu label="Export" onPick={(format) => api.download(`/${kind}/export`, { from, to, status: f.status, format })} />}
//       </div>
//     </div>
//     {sum.error && <ErrorBox msg={sum.error} retry={sum.reload} />}
//     <div className="grid gstat">
//       <Stat label={isW ? 'Total requested' : 'Total added'} value={inr(s?.total_amount)} sub={`${fmtN(s?.count)} ${isW ? 'requests' : 'deposits'}`} tone={isW ? 'bad' : 'good'} />
//       <Stat label="Pending" value={fmtN(s?.pending_count)} sub={inr(s?.pending_amount)} />
//       {isW && <Stat label="Approved" value={fmtN(s?.approved_count)} sub={inr(s?.approved_amount)} />}
//       {isW && <Stat label="Paid" value={fmtN(s?.paid_count)} sub={inr(s?.paid_amount)} tone="good" />}
//       {isW && <Stat label="Rejected" value={fmtN(s?.rejected_count)} sub={inr(s?.rejected_amount)} tone="bad" />}
//     </div>
//     <Card actions={<Segmented value={f.status ?? ''} onChange={(v) => set({ status: v || undefined })} options={statusOpts} />}>
//       {list.error ? <ErrorBox msg={list.error} retry={list.reload} /> : <Table loading={list.loading} rows={list.data?.items} cols={cols} empty={`No ${isW ? 'withdrawals' : 'deposits'} in this range`} />}
//       <Pager data={list.data} onPage={setPage} />
//     </Card>

//     {act && <ReasonModal
//       title={titleOf(act.action)}
//       danger={act.action === 'reject'}
//       submitLabel={act.action === 'approve' ? 'Approve' : act.action === 'pay' ? 'Confirm paid' : 'Reject'}
//       intro={act.action === 'pay'
//         ? `${inr(act.row.amount)} · user #${act.row.user_id}. Neeche box me UTR / reference number daalein.`
//         : `${inr(act.row.amount)} · user #${act.row.user_id}`}
//       onClose={() => setAct(null)}
//       onSubmit={async (reason) => {
//         try {
//           await api.post(`/withdrawals/${act.row.id}/status`, { action: act.action, reason, utr: act.action === 'pay' ? reason : undefined });
//           toast(doneOf(act.action)); list.reload(); sum.reload(); return true;
//         } catch (e: any) { toast(e.message, 'err'); return false; }
//       }} />}

//     {detail && <DetailsModal id={detail} onClose={() => setDetail(null)} />}
//   </div>;
// }

// export const FundsPage = () => <WalletPage kind="funds" />;
// export const WithdrawalsPage = () => <WalletPage kind="withdrawals" />;

















import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import {
  Card,
  DownloadMenu,
  ErrorBox,
  Pager,
  ReasonModal,
  Segmented,
  Stat,
  Table,
  fmtDT,
  fmtN,
  todayStr,
  useApi,
  usePaged,
  useToast,
} from '../ui';
import { WithdrawAmounts } from './WithdrawAmounts';

const inr = (n?: number | null) =>
  n === null || n === undefined
    ? '—'
    : `₹${Number(n).toLocaleString('en-IN')}`;

const tone = (s?: string) => {
  const v = (s ?? '').toLowerCase();

  return ['approved', 'success', 'completed', 'paid'].includes(v)
    ? 'good'
    : ['pending', 'processing', 'sending'].includes(v)
      ? 'warn'
      : ['rejected', 'failed', 'cancelled'].includes(v)
        ? 'bad'
        : 'info';
};

type Act = {
  row: any;
  action: 'approve' | 'reject' | 'pay' | 'fail';
};

/** Full payout details (bank / UPI). Sirf payout ke liye. */
function DetailsModal({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState('');
  const toast = useToast();

  useEffect(() => {
    api
      .get(`/withdrawals/${id}`)
      .then(setD)
      .catch((e) => setErr(e.message));
  }, [id]);

  const copy = (v: string) => {
    navigator.clipboard?.writeText(v);
    toast('Copied');
  };

  const Row = ({
    k,
    v,
    c,
  }: {
    k: string;
    v?: any;
    c?: boolean;
  }) =>
    v ? (
      <div
        className="row gap"
        style={{
          justifyContent: 'space-between',
          padding: '8px 0',
          borderBottom: '1px solid rgba(128,128,128,.18)',
        }}
      >
        <span style={{ opacity: 0.65 }}>{k}</span>

        <span className="row gap">
          <b>{v}</b>
          {c && (
            <button
              className="btn sm"
              onClick={() => copy(String(v))}
            >
              Copy
            </button>
          )}
        </span>
      </div>
    ) : null;

  const p = d?.payout;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: '#000a',
        display: 'grid',
        placeItems: 'center',
        zIndex: 60,
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: 'min(480px,100%)' }}
      >
        <Card
          actions={
            <button className="btn sm" onClick={onClose}>
              Close
            </button>
          }
        >
          {err ? (
            <ErrorBox msg={err} />
          ) : !d ? (
            <p>Loading…</p>
          ) : (
            <div className="col">
              <h3 style={{ margin: 0 }}>
                {inr(d.amount)}{' '}
                <span className={`badge ${tone(d.status)}`}>
                  {d.status}
                </span>
              </h3>

              <Row
                k="User"
                v={`#${d.user?.id ?? ''} · ${d.user?.username ?? '—'}`}
              />
              <Row k="Mobile" v={d.user?.mobile} c />
              <Row
                k="Method"
                v={p?.type === 'bank' ? 'Bank account' : 'UPI'}
              />
              <Row k="Holder name" v={p?.holder_name} c />
              <Row k="Bank" v={p?.bank_name} />
              <Row k="Account number" v={p?.account_number} c />
              <Row k="IFSC" v={p?.ifsc} c />
              <Row k="UPI ID" v={p?.upi_id} c />
              <Row k="Requested" v={fmtDT(d.created_at)} />
              <Row k="UTR" v={d.utr} />
              <Row k="Reject reason" v={d.reject_reason} />
              <Row k="Gateway status" v={d.gatewayStatus ?? d.gateway_status} />
              <Row k="Gateway error" v={d.gatewayError ?? d.gateway_error} />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/** Shared page for /funds and /withdrawals. */
function WalletPage({
  kind,
}: {
  kind: 'funds' | 'withdrawals';
}) {
  const { can } = useAuth();
  const toast = useToast();

  const isW = kind === 'withdrawals';

  const [from, setFrom] = useState(todayStr());
  const [to, setTo] = useState(todayStr());

  const { f, set, setPage } = usePaged({
    from: todayStr(),
    to: todayStr(),
  });

  const range = { from, to };

  const sum = useApi<any>(`/${kind}/summary`, range, {
    live: true,
  });

  const list = useApi<any>(
    `/${kind}`,
    { ...f, from, to },
    { live: true }
  );

  const [act, setAct] = useState<Act | null>(null);
  const [detail, setDetail] = useState<string | null>(null);

  const s = sum.data;
  const canAct = isW && can('withdrawals.write');

  const titleOf = (a: Act['action']) =>
    ({
      approve: 'Approve withdrawal',
      pay: 'Mark as paid',
      reject: 'Reject withdrawal',
      fail: 'SlikPay me FAILED confirm kiya?',
    })[a];

  const doneOf = (a: Act['action']) =>
    ({
      approve: 'Approved, status check karein',
      pay: 'Marked as paid',
      reject: 'Rejected (refunded)',
      fail: 'Marked failed',
    })[a];

  const cols: any[] = [
    {
      key: 'created_at',
      label: 'Time',
      render: (r: any) => fmtDT(r.created_at),
    },
    {
      key: 'user',
      label: 'User',
      render: (r: any) => `#${r.user_id} · ${r.username ?? '—'}`,
    },
    {
      key: 'amount',
      label: 'Amount',
      align: 'right',
      render: (r: any) => (
        <b
          style={{
            color: isW ? 'var(--bad)' : 'var(--good)',
          }}
        >
          {isW ? '−' : '+'}
          {inr(r.amount)}
        </b>
      ),
    },
    {
      key: 'method',
      label: 'Method',
      render: (r: any) => r.method ?? r.upi_id ?? '—',
    },
    {
      key: 'ref',
      label: 'Reference',
      render: (r: any) => r.reference ?? r.utr ?? '—',
    },
    {
      key: 'status',
      label: 'Status',
      render: (r: any) => (
        <span className={`badge ${tone(r.status)}`}>
          {r.status}
        </span>
      ),
    },

    ...(canAct
      ? [
          {
            key: 'a',
            label: '',
            render: (r: any) => {
              const g = r.gateway_status;
              const ap = r.status === 'approved';

              const btn = (
                action: Act['action'],
                label: string,
                cls = 'primary'
              ) => (
                <button
                  className={`btn sm ${cls}`}
                  onClick={() => setAct({ row: r, action })}
                >
                  {label}
                </button>
              );

              return (
                <div className="row gap wrap">
                  {r.status === 'pending' &&
                    btn('approve', 'Approve & Pay')}

                  {ap && g === 'failed' &&
                    btn('approve', 'Retry')}

                  {ap && g !== 'sending' &&
                    btn('pay', 'Mark paid')}

                  {(r.status === 'pending' ||
                    (ap && (!g || g === 'failed'))) &&
                    btn('reject', 'Reject', 'danger')}

                  {ap &&
                    ['sending', 'sent', 'unknown'].includes(g) &&
                    btn('fail', 'Mark failed', 'danger')}

                  <button
                    className="btn sm"
                    onClick={() => setDetail(String(r.id))}
                  >
                    Details
                  </button>

                  {g && ap && (
                    <small title={r.gateway_error ?? ''}>
                      SlikPay: {g}
                    </small>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
  ];

  const statusOpts = isW
    ? [
        { v: '', l: 'All' },
        { v: 'pending', l: 'Pending' },
        { v: 'approved', l: 'Approved' },
        { v: 'paid', l: 'Paid' },
        { v: 'rejected', l: 'Rejected' },
      ]
    : [
        { v: '', l: 'All' },
        { v: 'pending', l: 'Pending' },
        { v: 'success', l: 'Success' },
        { v: 'failed', l: 'Failed' },
      ];

  return (
    <div className="col">
      <div className="page-h">
        <div>
          <h1>{isW ? 'Withdrawals' : 'Funds added'}</h1>
          <p>
            {isW
              ? 'Payout requests from users: approve, pay with UTR, or reject with a reason'
              : 'Every deposit made by users'}
          </p>
        </div>

        <div className="row gap wrap">
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            aria-label="From"
            style={{ width: 'auto' }}
          />

          <input
            type="date"
            value={to}
            min={from}
            max={todayStr()}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            aria-label="To"
            style={{ width: 'auto' }}
          />

          {can('reports.read') && (
            <DownloadMenu
              label="Export"
              onPick={(format) =>
                api.download(`/${kind}/export`, {
                  from,
                  to,
                  status: f.status,
                  format,
                })
              }
            />
          )}
        </div>
      </div>

      {sum.error && <ErrorBox msg={sum.error} retry={sum.reload} />}

      {canAct && <WithdrawAmounts />}

      <div className="grid gstat">
        <Stat
          label={isW ? 'Total requested' : 'Total added'}
          value={inr(s?.total_amount)}
          sub={`${fmtN(s?.count)} ${isW ? 'requests' : 'deposits'}`}
          tone={isW ? 'bad' : 'good'}
        />

        <Stat
          label="Pending"
          value={fmtN(s?.pending_count)}
          sub={inr(s?.pending_amount)}
        />

        {isW && (
          <Stat
            label="Approved"
            value={fmtN(s?.approved_count)}
            sub={inr(s?.approved_amount)}
          />
        )}

        {isW && (
          <Stat
            label="Paid"
            value={fmtN(s?.paid_count)}
            sub={inr(s?.paid_amount)}
            tone="good"
          />
        )}

        {isW && (
          <Stat
            label="Rejected"
            value={fmtN(s?.rejected_count)}
            sub={inr(s?.rejected_amount)}
            tone="bad"
          />
        )}
      </div>

      <Card
        actions={
          <Segmented
            value={f.status ?? ''}
            onChange={(v) => set({ status: v || undefined })}
            options={statusOpts}
          />
        }
      >
        {list.error ? (
          <ErrorBox msg={list.error} retry={list.reload} />
        ) : (
          <Table
            loading={list.loading}
            rows={list.data?.items}
            cols={cols}
            empty={`No ${isW ? 'withdrawals' : 'deposits'} in this range`}
          />
        )}

        <Pager data={list.data} onPage={setPage} />
      </Card>

      {act && (
        <ReasonModal
          title={titleOf(act.action)}
          danger={act.action === 'reject' || act.action === 'fail'}
          submitLabel={titleOf(act.action)}
          intro={
            act.action === 'pay'
              ? `${inr(act.row.amount)} · user #${act.row.user_id}. Neeche box me UTR / reference number daalein.`
              : act.action === 'fail'
                ? `${inr(act.row.amount)} · user #${act.row.user_id}. Gateway par FAILED confirm karne ke baad hi proceed karein.`
                : `${inr(act.row.amount)} · user #${act.row.user_id}`
          }
          onClose={() => setAct(null)}
          onSubmit={async (reason) => {
            try {
              await api.post(
                `/withdrawals/${act.row.id}/status`,
                {
                  action: act.action,
                  reason,
                  utr: act.action === 'pay' ? reason : undefined,
                }
              );

              toast(doneOf(act.action));
              setAct(null);
              list.reload();
              sum.reload();

              return true;
            } catch (e: any) {
              toast(e.message, 'err');
              return false;
            }
          }}
        />
      )}

      {detail && (
        <DetailsModal
          id={detail}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
}

export const FundsPage = () => <WalletPage kind="funds" />;

export const WithdrawalsPage = () => (
  <WalletPage kind="withdrawals" />
);
