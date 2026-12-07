
import { useState } from 'react';
import { api } from '../api';
import {
  Badge, Card, ErrorBox, Field, Modal, Table,
  useAction, useApi, useToast,
} from '../ui';

const money = (paise: any) =>
  `₹${(Number(paise ?? 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function Subscriptions() {
  const toast = useToast();
  const packagesApi = useApi<any>('/subscriptions');
  const data = packagesApi.data;
  const packages = Array.isArray(data) ? data : data?.items ?? [];
  const [edit, setEdit] = useState<any>(null);
  const [del, setDel] = useState<any>(null);

  const toggle = async (p: any) => {
    try {
      await api.patch(`/subscriptions/${p.id}/status`, { isActive: !p.isActive });
      toast(p.isActive ? 'Package disabled' : 'Package enabled');
      packagesApi.reload();
    } catch (e: any) {
      toast(e.message || 'Could not update package', 'err');
    }
  };

  const remove = async () => {
    try {
      await api.del(`/subscriptions/${del.id}`);
      toast('Package deleted');
      setDel(null);
      packagesApi.reload();
    } catch (e: any) {
      toast(e.message || 'Could not delete package', 'err');
    }
  };

  return (
    <div className="col">
      <div className="page-h">
        <div>
          <h1>Fund Packages</h1>
          <p>Manage package payment amounts and wallet credit values</p>
        </div>
        <button className="btn primary" onClick={() => setEdit('new')}>
          + Create Package
        </button>
      </div>

      <Card title="Fund packages" actions={
        <button className="btn sm" onClick={packagesApi.reload}>Refresh</button>
      }>
        {packagesApi.error ? (
          <ErrorBox msg={packagesApi.error} retry={packagesApi.reload} />
        ) : (
          <Table
            loading={packagesApi.loading}
            rows={packages}
            empty="No fund packages created yet"
            cols={[
              {
                key: 'name', label: 'Package',
                render: (p) => <div><b>{p.name}</b><div className="muted">{p.description}</div></div>,
              },
              {
                key: 'paymentPaise', label: 'User pays', align: 'right',
                render: (p) => <b>{money(p.paymentPaise)}</b>,
              },
              {
                key: 'creditPaise', label: 'Wallet credit', align: 'right',
                render: (p) => <b>{money(p.creditPaise)}</b>,
              },
              {
                key: 'isActive', label: 'Status',
                render: (p) => <Badge v={p.isActive ? 'active' : 'disabled'} />,
              },
              { key: 'sortOrder', label: 'Order', align: 'center' },
              {
                key: 'actions', label: 'Actions',
                render: (p) => <div className="row gap">
                  <button className="btn sm" onClick={() => setEdit(p)}>Edit</button>
                  <button className="btn sm" onClick={() => toggle(p)}>
                    {p.isActive ? 'Disable' : 'Enable'}
                  </button>
                  <button className="btn sm danger" onClick={() => setDel(p)}>Delete</button>
                </div>,
              },
            ]}
          />
        )}
      </Card>

      {edit && <PackageForm
        item={edit === 'new' ? null : edit}
        onClose={() => setEdit(null)}
        onDone={() => { setEdit(null); packagesApi.reload(); }}
      />}

      {del && <Modal title="Delete package?" onClose={() => setDel(null)}>
        <p>Delete <b>{del.name}</b>? Past transactions will remain.</p>
        <div className="row end gap">
          <button className="btn" onClick={() => setDel(null)}>Cancel</button>
          <button className="btn danger" onClick={remove}>Delete</button>
        </div>
      </Modal>}
    </div>
  );
}

function PackageForm({ item, onClose, onDone }: {
  item: any; onClose: () => void; onDone: () => void;
}) {
  const toast = useToast();
  const { run, busy } = useAction();
  const [v, setV] = useState({
    name: item?.name ?? '',
    payment: item ? String(item.paymentPaise / 100) : '',
    credit: item ? String(item.creditPaise / 100) : '',
    description: item?.description ?? '',
    sortOrder: String(item?.sortOrder ?? 0),
  });

  const save = async () => {
    const payment = Number(v.payment);
    const credit = Number(v.credit);
    const order = Number(v.sortOrder);

    if (v.name.trim().length < 2) {
      toast('Package name is required', 'err'); return;
    }
    if (!Number.isFinite(payment) || payment < 1) {
      toast('Enter valid payment amount', 'err'); return;
    }
    if (!Number.isFinite(credit) || credit < 0) {
      toast('Enter valid wallet credit amount', 'err'); return;
    }
    if (!Number.isInteger(order) || order < 0) {
      toast('Enter valid sort order', 'err'); return;
    }

    const body = {
      name: v.name.trim(),
      paymentPaise: Math.round(payment * 100),
      creditPaise: Math.round(credit * 100),
      description: v.description.trim(),
      sortOrder: order,
    };

    const ok = await run(async () => {
      if (item) await api.patch(`/subscriptions/${item.id}`, body);
      else await api.post('/subscriptions', body);
    }, item ? 'Package updated' : 'Package created');

    if (ok) onDone();
  };

  return <Modal title={item ? 'Edit Fund Package' : 'Create Fund Package'} onClose={onClose}>
    <Field label="Package name">
      <input value={v.name} onChange={e => setV({ ...v, name: e.target.value })} placeholder="Example: Gold Package" />
    </Field>
    <div className="fgrid">
      <Field label="User pays (₹)">
        <input type="number" min="1" step="0.01" value={v.payment}
          onChange={e => setV({ ...v, payment: e.target.value })} placeholder="100" />
      </Field>
      <Field label="Wallet credit (₹)">
        <input type="number" min="0" step="0.01" value={v.credit}
          onChange={e => setV({ ...v, credit: e.target.value })} placeholder="100" />
      </Field>
      <Field label="Sort order">
        <input type="number" min="0" value={v.sortOrder}
          onChange={e => setV({ ...v, sortOrder: e.target.value })} />
      </Field>
    </div>
    <Field label="Description">
      <textarea rows={2} value={v.description}
        onChange={e => setV({ ...v, description: e.target.value })}
        placeholder="Package details" />
    </Field>
    <div className="row end gap">
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={busy} onClick={save}>
        {busy ? 'Saving…' : 'Save Package'}
      </button>
    </div>
  </Modal>;
}
